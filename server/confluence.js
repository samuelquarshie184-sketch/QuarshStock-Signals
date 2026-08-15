import { EMA, RSI, MACD, SMA, ADX } from 'technicalindicators';

// Multi-Timeframe Confluence Dashboard
// Checks same symbol across multiple timeframes to see if trend aligns

const TIMEFRAMES = ['1M','5M','15M','1H','4H','D'];

function generateMockMTFData(symbol, basePrice, timeframe) {
  // Simulate different timeframe biases
  const tfMultipliers = { '1M': 0.2, '5M': 0.4, '15M': 0.6, '1H': 0.8, '4H': 1.0, 'D': 1.2 };
  const volMultipliers = { '1M': 2.5, '5M': 2.0, '15M': 1.5, '1H': 1.2, '4H': 1.0, 'D': 0.8 };
  const trendBias = (Math.random() - 0.45) * 0.002 * (tfMultipliers[timeframe] || 1);
  const volatility = 0.015 * (volMultipliers[timeframe] || 1);
  
  let closes = [];
  let lastClose = basePrice;
  for (let i=0; i<60; i++) {
    const change = (Math.random() - 0.5) * volatility + trendBias;
    lastClose = lastClose * (1 + change);
    closes.push(lastClose);
  }
  
  const ema9 = EMA.calculate({ period: 9, values: closes });
  const ema21 = EMA.calculate({ period: 21, values: closes });
  const rsi = RSI.calculate({ period: 14, values: closes });
  const macd = MACD.calculate({ fastPeriod: 12, slowPeriod: 26, signalPeriod: 9, values: closes });
  
  if (ema9.length < 2 || rsi.length < 1 || macd.length < 1) {
    return { timeframe, trend: 'NEUTRAL', score: 0, rsi: 50, emaStack: 'NEUTRAL' };
  }
  
  const lastEMA9 = ema9[ema9.length-1];
  const lastEMA21 = ema21[ema21.length-1];
  const lastRSI = rsi[rsi.length-1];
  const lastMACD = macd[macd.length-1];
  
  let trend = 'NEUTRAL';
  let score = 0;
  let emaStack = 'NEUTRAL';
  
  if (lastEMA9 > lastEMA21 && lastRSI > 50 && lastMACD.histogram > 0) {
    trend = 'BULLISH';
    score = 1;
    emaStack = 'BULLISH';
  } else if (lastEMA9 < lastEMA21 && lastRSI < 50 && lastMACD.histogram < 0) {
    trend = 'BEARISH';
    score = -1;
    emaStack = 'BEARISH';
  } else if (lastRSI > 60) {
    trend = 'BULLISH WEAK';
    score = 0.5;
  } else if (lastRSI < 40) {
    trend = 'BEARISH WEAK';
    score = -0.5;
  }
  
  return {
    timeframe,
    trend,
    score,
    rsi: Math.round(lastRSI),
    ema9: Number(lastEMA9.toFixed(4)),
    ema21: Number(lastEMA21.toFixed(4)),
    macdHist: Number((lastMACD.histogram||0).toFixed(4)),
    emaStack,
    close: Number(lastClose.toFixed(4)),
  };
}

export class ConfluenceEngine {
  async getConfluence(symbol, basePrice = null) {
    // Base prices for symbols if not provided
    const basePrices = {
      'AAPL': 210, 'NVDA': 135, 'MSFT': 430, 'TSLA': 250, 'META': 530,
      'EURUSD': 1.0845, 'GBPUSD': 1.2720, 'USDJPY': 149.5, 'XAUUSD': 2450,
      'BTC': 67500, 'ETH': 3600, 'SOL': 165
    };
    
    const base = basePrice || basePrices[symbol] || 100;
    
    const mtfData = TIMEFRAMES.map(tf => generateMockMTFData(symbol, base, tf));
    
    // Calculate confluence
    const bullishCount = mtfData.filter(d => d.trend.includes('BULLISH')).length;
    const bearishCount = mtfData.filter(d => d.trend.includes('BEARISH')).length;
    const neutralCount = mtfData.filter(d => d.trend === 'NEUTRAL').length;
    
    const totalScore = mtfData.reduce((sum, d) => sum + d.score, 0);
    const avgScore = totalScore / mtfData.length;
    
    let overallTrend = 'NEUTRAL';
    let confluence = 'MIXED';
    let strength = 'WEAK';
    let recommendation = 'WAIT';
    
    if (bullishCount >= 5) {
      overallTrend = 'BULLISH';
      confluence = 'STRONG BULLISH CONFLUENCE';
      strength = bullishCount === 6 ? 'VERY STRONG (6/6)' : 'STRONG (5/6)';
      recommendation = 'STRONG BUY - All timeframes aligned bullish';
    } else if (bearishCount >= 5) {
      overallTrend = 'BEARISH';
      confluence = 'STRONG BEARISH CONFLUENCE';
      strength = bearishCount === 6 ? 'VERY STRONG (6/6)' : 'STRONG (5/6)';
      recommendation = 'STRONG SELL - All timeframes aligned bearish';
    } else if (bullishCount >= 4) {
      overallTrend = 'BULLISH';
      confluence = 'MODERATE BULLISH';
      strength = `MODERATE (${bullishCount}/6)`;
      recommendation = 'BUY - 4/6 timeframes bullish, wait for 5/6 for strong';
    } else if (bearishCount >= 4) {
      overallTrend = 'BEARISH';
      confluence = 'MODERATE BEARISH';
      strength = `MODERATE (${bearishCount}/6)`;
      recommendation = 'SELL - 4/6 timeframes bearish';
    } else if (bullishCount === 3 && bearishCount === 3) {
      overallTrend = 'NEUTRAL';
      confluence = 'MIXED - NO CONFLUENCE';
      strength = 'WEAK (3/3)';
      recommendation = 'WAIT - Mixed signals, no confluence, avoid';
    } else {
      overallTrend = Math.abs(avgScore) < 0.3 ? 'NEUTRAL' : avgScore > 0 ? 'BULLISH WEAK' : 'BEARISH WEAK';
      confluence = 'WEAK CONFLUENCE';
      strength = `WEAK (${Math.max(bullishCount, bearishCount)}/6)`;
      recommendation = 'WAIT - Weak confluence, need 4/6 or more';
    }
    
    return {
      symbol,
      timestamp: new Date().toISOString(),
      overallTrend,
      confluence,
      strength,
      recommendation,
      bullishCount,
      bearishCount,
      neutralCount,
      totalScore: Number(totalScore.toFixed(2)),
      avgScore: Number(avgScore.toFixed(2)),
      timeframes: mtfData,
      // For copy card
      summary: `${symbol} MTF: ${bullishCount} Bull / ${bearishCount} Bear / ${neutralCount} Neutral = ${confluence} - ${recommendation}`,
      isStrongBuy: bullishCount >= 5,
      isStrongSell: bearishCount >= 5,
      isConfluent: bullishCount >= 4 || bearishCount >= 4,
    };
  }

  async getConfluenceForUniverse(symbols, basePriceMap = {}) {
    const results = [];
    for (const sym of symbols.slice(0, 10)) { // Limit to 10 to avoid heavy calc
      const conf = await this.getConfluence(sym, basePriceMap[sym]);
      results.push(conf);
    }
    return results.sort((a,b) => {
      const aStrength = Math.max(a.bullishCount, a.bearishCount);
      const bStrength = Math.max(b.bullishCount, b.bearishCount);
      return bStrength - aStrength;
    });
  }
}

export const confluenceEngine = new ConfluenceEngine();
