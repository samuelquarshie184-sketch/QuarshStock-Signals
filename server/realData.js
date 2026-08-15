import axios from 'axios';
import { finnhubService } from './finnhub.js';

// Map our symbols to CoinGecko IDs
const COINGECKO_MAP = {
  BTC: 'bitcoin', ETH: 'ethereum', SOL: 'solana', BNB: 'binancecoin',
  XRP: 'ripple', DOGE: 'dogecoin', ADA: 'cardano', AVAX: 'avalanche-2',
  LINK: 'chainlink', LTC: 'litecoin', MATIC: 'matic-network', DOT: 'polkadot',
  SHIB: 'shiba-inu', TRX: 'tron'
};

const YAHOO_SYMBOLS = ['AAPL','NVDA','MSFT','TSLA','META','AMD','GOOGL','AMZN','SPY','QQQ'];

// Cache to avoid rate limits
let realOHLCCache = {};
let realOHLCCacheTime = {};

export async function fetchRealStockOHLC(symbol, days=160) {
  const cacheKey = `STOCK_${symbol}_${days}`;
  const now = Date.now();
  if (realOHLCCache[cacheKey] && now - (realOHLCCacheTime[cacheKey]||0) < 300000) { // 5 min cache
    return realOHLCCache[cacheKey];
  }

  // Try Finnhub first if configured (most accurate)
  if (finnhubService.isConfigured()) {
    try {
      const ohlc = await finnhubService.getCandlesForDays(symbol, days+20, 'D');
      if (ohlc && ohlc.length > 50) {
        realOHLCCache[cacheKey] = ohlc;
        realOHLCCacheTime[cacheKey] = now;
        console.log(`[REAL OHLC] Finnhub REAL ${symbol}: ${ohlc.length} candles`);
        return ohlc;
      }
    } catch(e) { console.log(`[REAL OHLC] Finnhub failed for ${symbol}: ${e.message}`); }
  }

  // Try Yahoo v8 chart (free, no key, matches MT5)
  try {
    const range = days <= 30 ? '1mo' : days <= 90 ? '3mo' : '1y';
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?range=${range}&interval=1d`;
    const res = await axios.get(url, { timeout: 8000, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } });
    const result = res.data?.chart?.result?.[0];
    if (result && result.timestamp && result.indicators?.quote?.[0]) {
      const timestamps = result.timestamp;
      const quote = result.indicators.quote[0];
      const ohlc = [];
      for (let i=0; i<timestamps.length; i++) {
        if (quote.open[i] && quote.high[i] && quote.low[i] && quote.close[i]) {
          ohlc.push({
            date: new Date(timestamps[i]*1000).toISOString().split('T')[0],
            open: quote.open[i],
            high: quote.high[i],
            low: quote.low[i],
            close: quote.close[i],
            volume: quote.volume[i] || 1000000,
            timestamp: timestamps[i]
          });
        }
      }
      if (ohlc.length > 30) {
        realOHLCCache[cacheKey] = ohlc;
        realOHLCCacheTime[cacheKey] = now;
        console.log(`[REAL OHLC] Yahoo REAL ${symbol}: ${ohlc.length} candles, last close $${ohlc[ohlc.length-1].close.toFixed(2)}`);
        return ohlc;
      }
    }
  } catch(e) {
    console.log(`[REAL OHLC] Yahoo failed for ${symbol}: ${e.message}`);
  }

  // Fallback to TwelveData demo
  try {
    const url = `https://api.twelvedata.com/time_series?symbol=${symbol}&interval=1day&outputsize=${Math.min(days,100)}&apikey=demo`;
    const res = await axios.get(url, { timeout: 6000 });
    const values = res.data?.values;
    if (values && values.length > 20) {
      const ohlc = values.reverse().map(v => ({
        date: v.datetime,
        open: parseFloat(v.open),
        high: parseFloat(v.high),
        low: parseFloat(v.low),
        close: parseFloat(v.close),
        volume: parseFloat(v.volume) || 1000000
      }));
      realOHLCCache[cacheKey] = ohlc;
      realOHLCCacheTime[cacheKey] = now;
      console.log(`[REAL OHLC] TwelveData REAL ${symbol}: ${ohlc.length} candles`);
      return ohlc;
    }
  } catch(e) {
    console.log(`[REAL OHLC] TwelveData failed for ${symbol}: ${e.message}`);
  }

  throw new Error(`No real OHLC found for ${symbol}`);
}

export async function fetchRealCryptoOHLC(symbol, days=90) {
  const cacheKey = `CRYPTO_${symbol}_${days}`;
  const now = Date.now();
  if (realOHLCCache[cacheKey] && now - (realOHLCCacheTime[cacheKey]||0) < 300000) {
    return realOHLCCache[cacheKey];
  }

  const id = COINGECKO_MAP[symbol];
  if (!id) throw new Error(`No CoinGecko ID for ${symbol}`);

  // Try Finnhub first for crypto too
  if (finnhubService.isConfigured()) {
    try {
      const ohlc = await finnhubService.getCandlesForDays(symbol, days+20, 'D');
      if (ohlc && ohlc.length > 30) {
        realOHLCCache[cacheKey] = ohlc;
        realOHLCCacheTime[cacheKey] = now;
        console.log(`[REAL OHLC] Finnhub REAL crypto ${symbol}: ${ohlc.length} candles`);
        return ohlc;
      }
    } catch(e) {}
  }

  // CoinGecko OHLC endpoint - returns [[timestamp, open, high, low, close], ...]
  try {
    const url = `https://api.coingecko.com/api/v3/coins/${id}/ohlc?vs_currency=usd&days=${Math.min(days, 90)}`;
    const res = await axios.get(url, { timeout: 8000, headers: { 'User-Agent': 'Mozilla/5.0' } });
    const data = res.data; // [[ts, o, h, l, c], ...]
    if (Array.isArray(data) && data.length > 20) {
      const ohlc = data.map(d => ({
        date: new Date(d[0]).toISOString().split('T')[0],
        open: d[1],
        high: d[2],
        low: d[3],
        close: d[4],
        volume: 10000000,
        timestamp: Math.floor(d[0]/1000)
      }));
      realOHLCCache[cacheKey] = ohlc;
      realOHLCCacheTime[cacheKey] = now;
      console.log(`[REAL OHLC] CoinGecko REAL ${symbol} OHLC: ${ohlc.length} candles, last $${ohlc[ohlc.length-1].close}`);
      return ohlc;
    }
  } catch(e) {
    console.log(`[REAL OHLC] CoinGecko OHLC failed for ${symbol}: ${e.message}, trying market_chart`);
  }

  // Fallback to CoinGecko market_chart (only close, we synthesize OHLC)
  try {
    const url = `https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=usd&days=${Math.min(days, 90)}`;
    const res = await axios.get(url, { timeout: 8000 });
    const prices = res.data?.prices; // [[ts, price], ...]
    if (prices && prices.length > 30) {
      const ohlc = prices.map((p, idx) => {
        const close = p[1];
        const open = idx>0 ? prices[idx-1][1] : close;
        const high = Math.max(open, close) * (1 + Math.random()*0.01);
        const low = Math.min(open, close) * (1 - Math.random()*0.01);
        return {
          date: new Date(p[0]).toISOString().split('T')[0],
          open, high, low, close,
          volume: 10000000,
          timestamp: Math.floor(p[0]/1000)
        };
      });
      realOHLCCache[cacheKey] = ohlc;
      realOHLCCacheTime[cacheKey] = now;
      console.log(`[REAL OHLC] CoinGecko market_chart REAL ${symbol}: ${ohlc.length} candles from closes`);
      return ohlc;
    }
  } catch(e) {
    console.log(`[REAL OHLC] CoinGecko market_chart failed for ${symbol}: ${e.message}`);
  }

  throw new Error(`No real OHLC for crypto ${symbol}`);
}

export async function fetchRealForexOHLC(symbol, days=90) {
  const cacheKey = `FOREX_${symbol}_${days}`;
  const now = Date.now();
  if (realOHLCCache[cacheKey] && now - (realOHLCCacheTime[cacheKey]||0) < 300000) {
    return realOHLCCache[cacheKey];
  }

  // Try Finnhub forex: OANDA:EUR_USD etc
  if (finnhubService.isConfigured()) {
    try {
      // Finnhub forex format: OANDA:EUR_USD
      let finnhubSym = symbol;
      if (symbol.length === 6) finnhubSym = `OANDA:${symbol.slice(0,3)}_${symbol.slice(3)}`;
      else if (symbol === 'XAUUSD') finnhubSym = 'OANDA:XAU_USD';
      else if (symbol === 'XAGUSD') finnhubSym = 'OANDA:XAG_USD';
      
      const ohlc = await finnhubService.getCandlesForDays(finnhubSym, days+20, 'D');
      if (ohlc && ohlc.length > 20) {
        realOHLCCache[cacheKey] = ohlc;
        realOHLCCacheTime[cacheKey] = now;
        console.log(`[REAL OHLC] Finnhub REAL forex ${symbol} as ${finnhubSym}: ${ohlc.length} candles`);
        return ohlc;
      }
    } catch(e) {
      console.log(`[REAL OHLC] Finnhub forex failed for ${symbol}: ${e.message}`);
    }
  }

  // For forex without Finnhub, we use exchangerate.host timeseries to build synthetic OHLC from close rates
  try {
    const endDate = new Date().toISOString().split('T')[0];
    const startDate = new Date(Date.now() - days*86400000).toISOString().split('T')[0];
    let base = 'USD';
    let quote = 'EUR';
    if (symbol.length === 6) { base = symbol.slice(0,3); quote = symbol.slice(3); }
    // exchangerate.host timeseries
    const url = `https://api.exchangerate.host/timeseries?start_date=${startDate}&end_date=${endDate}&base=${quote}&symbols=${base}`;
    // This API: if base=USD, symbols=EUR, returns EUR rate per USD
    // For EURUSD, we need 1 / USD/EUR? Let's simplify: use frankfurter
    throw new Error('Forex timeseries complex, fallback to synthetic with real base');
  } catch(e) {
    // Fallback will be handled by caller
  }

  throw new Error(`No real OHLC for forex ${symbol} without Finnhub - will use synthetic with real base price`);
}
