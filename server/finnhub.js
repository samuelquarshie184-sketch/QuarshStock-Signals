import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CONFIG_FILE = path.join(__dirname, 'finnhub_config.json');

class FinnhubService {
  constructor() {
    this.config = this.loadConfig();
  }

  loadConfig() {
    try {
      if (fs.existsSync(CONFIG_FILE)) {
        return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
      }
    } catch {}
    return {
      apiKey: process.env.FINNHUB_KEY || '',
      enabled: !!process.env.FINNHUB_KEY,
    };
  }

  saveConfig(newConfig) {
    this.config = { ...this.config, ...newConfig };
    try {
      fs.writeFileSync(CONFIG_FILE, JSON.stringify(this.config, null, 2), 'utf8');
    } catch(e){ console.error('finnhub config save error', e); }
    return this.config;
  }

  isConfigured() {
    return !!(this.config.apiKey && this.config.apiKey.length > 10);
  }

  getMaskedKey() {
    if (!this.config.apiKey) return '';
    const k = this.config.apiKey;
    return k.slice(0,4) + '****' + k.slice(-4);
  }

  // Fetch real historical candles from Finnhub
  async getCandles(symbol, resolution='D', fromUnix, toUnix) {
    if (!this.isConfigured()) throw new Error('Finnhub API key not configured. Use /api/finnhub/config to set.');

    // Map crypto symbols to Finnhub format: BTC -> BINANCE:BTCUSDT, but Finnhub stock endpoint also supports crypto with BINANCE prefix
    let finnhubSymbol = symbol;
    const cryptoMap = {
      'BTC': 'BINANCE:BTCUSDT',
      'ETH': 'BINANCE:ETHUSDT',
      'SOL': 'BINANCE:SOLUSDT',
      'BNB': 'BINANCE:BNBUSDT',
      'XRP': 'BINANCE:XRPUSDT',
      'DOGE': 'BINANCE:DOGEUSDT',
      'ADA': 'BINANCE:ADAUSDT',
      'AVAX': 'BINANCE:AVAXUSDT',
      'LINK': 'BINANCE:LINKUSDT',
      'LTC': 'BINANCE:LTCUSDT',
      'MATIC': 'BINANCE:MATICUSDT',
      'DOT': 'BINANCE:DOTUSDT',
      'SHIB': 'BINANCE:SHIBUSDT',
      'TRX': 'BINANCE:TRXUSDT',
    };
    if (cryptoMap[symbol]) finnhubSymbol = cryptoMap[symbol];

    const url = `https://finnhub.io/api/v1/stock/candle?symbol=${encodeURIComponent(finnhubSymbol)}&resolution=${resolution}&from=${fromUnix}&to=${toUnix}&token=${this.config.apiKey}`;
    
    try {
      const res = await axios.get(url, { timeout: 10000 });
      const data = res.data;
      
      if (data.s === 'no_data' || !data.c || data.c.length === 0) {
        throw new Error(`No data for ${symbol} (${finnhubSymbol}) from Finnhub. Try different symbol or expand date range.`);
      }
      if (data.s !== 'ok') {
        throw new Error(`Finnhub error: ${data.s} - ${JSON.stringify(data)}`);
      }

      // Convert to OHLC format
      const ohlc = [];
      for (let i=0; i<data.c.length; i++) {
        ohlc.push({
          date: new Date(data.t[i]*1000).toISOString().split('T')[0],
          close: data.c[i],
          high: data.h[i],
          low: data.l[i],
          open: data.o[i],
          volume: data.v[i],
          timestamp: data.t[i]
        });
      }
      return ohlc;
    } catch(e){
      const msg = e.response?.data?.error || e.message;
      throw new Error(`Finnhub fetch failed for ${symbol}: ${msg}`);
    }
  }

  async getCandlesForDays(symbol, days=500, resolution='D') {
    const to = Math.floor(Date.now()/1000);
    const from = to - (days + 50) * 86400; // +50 buffer for indicators, 86400 sec per day
    // For intraday resolutions, need different calc
    return this.getCandles(symbol, resolution, from, to);
  }

  async testConnection() {
    if (!this.isConfigured()) return { success: false, error: 'No API key' };
    try {
      // Test with AAPL quote
      const res = await axios.get(`https://finnhub.io/api/v1/quote?symbol=AAPL&token=${this.config.apiKey}`, { timeout: 8000 });
      return { success: true, data: res.data, message: 'Finnhub connected - Real data ready!', keyMasked: this.getMaskedKey() };
    } catch(e){
      return { success: false, error: e.response?.data?.error || e.message };
    }
  }
}

export const finnhubService = new FinnhubService();
