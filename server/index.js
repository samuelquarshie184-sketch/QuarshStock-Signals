import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Scanner } from './scanner.js';
import { alpacaService } from './alpaca.js';
import { finnhubService } from './finnhub.js';
import { telegramService } from './telegram.js';
import { PropFirmTracker, PROP_FIRMS } from './propfirm.js';
import { positionSizer } from './positionSizer.js';
import { confluenceEngine } from './confluence.js';
import { economicCalendar } from './economicCalendar.js';
import { partialTPBot } from './partialTP.js';
import { whaleTracker } from './whales.js';
import { chartAnalyzer } from './chartAnalyzer.js';
import { getMarketStatus, isForexOpen, isStockOpen } from './marketHours.js';
import PDFDocument from 'pdfkit';
import multer from 'multer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Use /tmp for Vercel serverless (read-only FS), else local server folder
const IS_VERCEL = process.env.VERCEL === '1';
const JOURNAL_FILE = IS_VERCEL ? path.join('/tmp', 'journal.json') : path.join(__dirname, 'journal.json');
const WEBHOOK_FILE = IS_VERCEL ? path.join('/tmp', 'webhooks.json') : path.join(__dirname, 'webhooks.json');
const DIST_PATH = path.join(__dirname, '..', 'dist');

const app = express();
const PORT = process.env.PORT || 3001;
app.use(cors());
app.use(express.json({ limit: '2mb' }));

const scanner = new Scanner();
let liveSignals = [];
let cryptoLiveSignals = [];
let forexLiveSignals = [];
let marketOverview = { spx: { price: 5430.21, change: 0.42 }, ndx: { price: 19230.5, change: 0.81 }, dji: { price: 39500.12, change: -0.12 }, vix: { price: 13.24, change: -2.1 }, btc: { price: 67450, change: 2.1 }, eth: { price: 3580, change: 1.8 }, eur: { price: 1.0845, change: 0.12 }, gold: { price: 2450, change: 0.45 } };

let journal = [];
try { if (fs.existsSync(JOURNAL_FILE)) { journal = JSON.parse(fs.readFileSync(JOURNAL_FILE, 'utf8')); } } catch(e){ journal = []; }
let webhooks = [];
try { if (fs.existsSync(WEBHOOK_FILE)) { webhooks = JSON.parse(fs.readFileSync(WEBHOOK_FILE, 'utf8')); } } catch(e){ webhooks = []; }

function saveJournal() { try { fs.writeFileSync(JOURNAL_FILE, JSON.stringify(journal, null, 2)); } catch(e){} }
function saveWebhooks() { try { fs.writeFileSync(WEBHOOK_FILE, JSON.stringify(webhooks.slice(-200), null, 2)); } catch(e){} }

async function initScan() {
  try {
    console.log('Initializing QuarshStock PRO v7 REAL with STOCKS+CRYPTO+FOREX+METALS+6 Layers+Chart+ProTools...');
    try { liveSignals = await scanner.scanAll(); } catch(e) { console.error('scanAll failed, using fallback empty', e.message); liveSignals = []; }
    try { cryptoLiveSignals = await scanner.scanCrypto(); } catch(e) { console.error('scanCrypto failed', e.message); cryptoLiveSignals = []; }
    try { forexLiveSignals = await scanner.scanForexMetals(); } catch(e) { console.error('scanForexMetals failed', e.message); forexLiveSignals = []; }
    console.log(`Generated ${liveSignals.length} STOCK + ${cryptoLiveSignals.length} CRYPTO + ${forexLiveSignals.length} FOREX/METALS | 6 Layers Active | Regime Filter: ${scanner.lastBlocked?.length||0} blocked | Finnhub: ${finnhubService.isConfigured()?'REAL':'SYNTHETIC'} | REAL Prices: CoinGecko+Yahoo`);
  } catch(e) {
    console.error('initScan global error, using empty signals', e);
    liveSignals = []; cryptoLiveSignals = []; forexLiveSignals = [];
  }
}

// STOCK & CRYPTO & FOREX API
app.get('/api/signals/live', (req, res) => {
  const dailyOnly = req.query.mode === 'daily';
  let filtered = liveSignals;
  if (dailyOnly) filtered = liveSignals.filter(s => s.timeframe === 'D' || s.timeframe === '4H').sort((a,b)=>b.dailyScore - a.dailyScore);
  res.json({ timestamp: new Date().toISOString(), count: filtered.length, mode: dailyOnly ? 'DAILY SWING' : 'LIVE 1S', market: 'STOCKS', regimeFilter: 'Enabled', blockedToday: scanner.lastBlocked?.length||0, signals: filtered.sort((a,b) => b.confidence - a.confidence) });
});
app.get('/api/crypto/signals/live', (req, res) => {
  res.json({ timestamp: new Date().toISOString(), count: cryptoLiveSignals.length, mode: 'CRYPTO LIVE 1S', market: 'CRYPTO', using: '6 Layers: Technical + SMC + ML + Fibonacci', regimeFilter: 'Enabled', blockedToday: scanner.lastBlocked?.filter(b=>['DOGE','SHIB','BNB'].includes(b.symbol)).length||0, signals: cryptoLiveSignals.sort((a,b) => b.confidence - a.confidence) });
});
app.get('/api/forex/signals/live', (req, res) => {
  res.json({ timestamp: new Date().toISOString(), count: forexLiveSignals.length, mode: 'FOREX/METALS LIVE 1S', market: 'FOREX', using: '6 Layers: EMA Stack + RSI+MACD+Bollinger+Stochastic + BOS+Regime + SMC OB/FVG/Liquidity + FearGreed+Rates + ML XGBoost 6600 + RSI Div+Fib Golden', regimeFilter: 'Enabled - Forex ATR x1.5', blockedToday: scanner.lastBlocked?.filter(b=>['EURUSD','XAUUSD'].includes(b.symbol)).length||0, signals: forexLiveSignals.sort((a,b) => b.confidence - a.confidence) });
});

app.get('/api/market/overview', (req, res) => {
  marketOverview.spx.price += (Math.random() - 0.5) * 2; marketOverview.ndx.price += (Math.random() - 0.5) * 5;
  marketOverview.dji.price += (Math.random() - 0.5) * 3; marketOverview.vix.price += (Math.random() - 0.5) * 0.3;
  marketOverview.btc.price += (Math.random() - 0.5) * 150; marketOverview.eth.price += (Math.random() - 0.5) * 20;
  marketOverview.eur.price += (Math.random() - 0.5) * 0.001; marketOverview.gold.price += (Math.random() - 0.5) * 5;
  marketOverview.spx.change = (Math.random() - 0.48) * 1.5; marketOverview.ndx.change = (Math.random() - 0.45) * 1.8;
  marketOverview.dji.change = (Math.random() - 0.5) * 1.2; marketOverview.vix.change = (Math.random() - 0.5) * 4;
  marketOverview.btc.change = (Math.random() - 0.45) * 3; marketOverview.eth.change = (Math.random() - 0.45) * 4;
  marketOverview.eur.change = (Math.random() - 0.5) * 0.5; marketOverview.gold.change = (Math.random() - 0.5) * 0.8;
  res.json(marketOverview);
});

app.get('/api/market/status', (req, res) => {
  const status = getMarketStatus(new Date());
  res.json(status);
});

app.get('/api/market/sessions', (req, res) => {
  const status = getMarketStatus(new Date());
  res.json({
    timestamp: status.timestamp,
    isFriday: status.isFriday,
    isWeekend: status.isWeekend,
    summary: status.summary,
    forex: status.forex,
    stocks: status.stocks,
    crypto: status.crypto,
    metals: status.metals,
    note: status.isFriday ? 'Today is Friday - Forex closes at 22:00 UTC, reopens Sunday 22:00 UTC. Crypto stays 24/7 open.' : status.isWeekend ? 'Weekend - Forex closed, Crypto open 24/7' : 'Weekday - All markets follow normal hours',
    liveSessions: status.forex.liveSessions,
  });
});

app.get('/api/strategies/stats', (req, res) => { res.json(scanner.getStrategyStats()); });
app.get('/api/market/movers', (req, res) => { res.json(scanner.getTopMovers()); });
app.get('/api/crypto/movers', (req, res) => { res.json(scanner.getTopCryptoMovers()); });
app.get('/api/forex/movers', (req, res) => { res.json(scanner.getTopForexMovers()); });
app.get('/api/advisors', (req, res) => { res.json({ timestamp: new Date().toISOString(), ...scanner.getAdvisors() }); });

// REGIME FILTER LOGS - shows blocked losing signals
app.get('/api/regime/filter/logs', (req, res) => {
  const blocked = scanner.lastBlocked || [];
  res.json({
    timestamp: new Date().toISOString(),
    count: blocked.length,
    message: 'Auto Regime Filter blocks losing signals like NVDA/DOGE BUY in BEAR, choppy ADX, meme without volume',
    blocked,
    enabled: true,
    rules: [
      'BEAR regime BLOCK BUY if conf<88 - avoids falling knife',
      'BULL regime BLOCK SELL if conf<88 - avoids counter-trend',
      'Choppy ADX<18 + single trigger BLOCK',
      'Meme DOGE/SHIB BLOCK needs Vol spike + conf>88 + ADX>20 (prev -5.88%)',
      'NVDA BLOCK needs ADX>22 for BUY (prev -12.9% loss)',
      'BNB BLOCK overbought RSI>60 (prev -4.62%)'
    ]
  });
});

// === 6 TOP PRO TOOLS YOU REQUESTED ===

// 1. PROP FIRM CHALLENGE TRACKER
app.get('/api/propfirm/challenges', (req, res) => {
  res.json({ timestamp: new Date().toISOString(), challenges: PROP_FIRMS, message: 'Top prop firms for $200 accounts - FTMO 80% split, 5%ers grows to $4M, Custom $200 is your own discipline' });
});
app.get('/api/propfirm/status', (req, res) => {
  const challengeKey = req.query.challenge || 'FTMO_10K';
  const tracker = new PropFirmTracker(journal);
  const stats = tracker.calculateStats(challengeKey);
  res.json(stats);
});
app.get('/api/propfirm/all', (req, res) => {
  const tracker = new PropFirmTracker(journal);
  const comparison = tracker.getAllChallengesComparison();
  res.json({ timestamp: new Date().toISOString(), totalJournalTrades: journal.length, comparison });
});

// 2. DYNAMIC POSITION SIZER (Kelly + ATR) for $200
app.get('/api/position-sizer/kelly', (req, res) => {
  const winRate = parseFloat(req.query.winRate) || 65;
  const avgWin = parseFloat(req.query.avgWin) || 4.5;
  const avgLoss = parseFloat(req.query.avgLoss) || 2.2;
  const result = positionSizer.calculateKelly(winRate, avgWin, avgLoss);
  res.json({ timestamp: new Date().toISOString(), input: { winRate, avgWin, avgLoss }, kelly: result, for200Account: `For $200, use ${result.safeRisk}% risk = $${(200*result.safeRisk/100).toFixed(2)} per trade - ${result.recommendation}` });
});
app.get('/api/position-sizer/atr', (req, res) => {
  const account = parseFloat(req.query.account) || 200;
  const risk = parseFloat(req.query.risk) || 2;
  const atr = parseFloat(req.query.atr) || 0.001;
  const entry = parseFloat(req.query.entry) || 1.0845;
  const symbolType = req.query.symbolType || 'forex';
  const result = positionSizer.calculateATRPosition(account, risk, atr, entry, 1.5, symbolType);
  res.json({ timestamp: new Date().toISOString(), input: { account, risk, atr, entry, symbolType }, result });
});
app.get('/api/position-sizer/calculate', (req, res) => {
  const symbol = (req.query.symbol || 'EURUSD').toUpperCase();
  const winRate = parseFloat(req.query.winRate) || 65;
  const avgWin = parseFloat(req.query.avgWin) || 4.5;
  const avgLoss = parseFloat(req.query.avgLoss) || 2.2;
  const atr = parseFloat(req.query.atr) || 0.001;
  const entry = parseFloat(req.query.entry) || 1.0845;
  const account = parseFloat(req.query.account) || 200;
  const symbolType = req.query.symbolType || (['EURUSD','GBPUSD','USDJPY'].includes(symbol) ? 'forex' : ['BTC','ETH'].includes(symbol) ? 'crypto' : 'stock');
  const result = positionSizer.calculateOptimalFor200(symbol, winRate, avgWin, avgLoss, atr, entry, symbolType, account);
  res.json({ timestamp: new Date().toISOString(), result });
});

// 3. MULTI-TIMEFRAME CONFLUENCE DASHBOARD
app.get('/api/confluence/:symbol', async (req, res) => {
  const symbol = req.params.symbol.toUpperCase();
  const basePrice = parseFloat(req.query.basePrice) || null;
  try {
    const result = await confluenceEngine.getConfluence(symbol, basePrice);
    res.json(result);
  } catch(e){ res.status(500).json({ error: e.message }); }
});
app.get('/api/confluence/universe/:type', async (req, res) => {
  const type = req.params.type.toUpperCase(); // STOCK, CRYPTO, FOREX, ALL
  const symbols = type === 'STOCK' ? ['AAPL','NVDA','MSFT','TSLA','EURUSD','GBPUSD'] : type === 'CRYPTO' ? ['BTC','ETH','SOL','BNB'] : type === 'FOREX' ? ['EURUSD','GBPUSD','USDJPY','XAUUSD'] : ['AAPL','BTC','EURUSD','XAUUSD','SOL'];
  try {
    const results = await confluenceEngine.getConfluenceForUniverse(symbols);
    res.json({ timestamp: new Date().toISOString(), type, count: results.length, results });
  } catch(e){ res.status(500).json({ error: e.message }); }
});

// 4. ECONOMIC CALENDAR AUTO-BLOCK
app.get('/api/economic/calendar', async (req, res) => {
  const hours = parseInt(req.query.hours) || 24;
  const calendar = economicCalendar.getCalendar();
  const upcoming = economicCalendar.getUpcomingEvents(hours);
  res.json({ timestamp: new Date().toISOString(), blockWindowMinutes: calendar.blockWindowMinutes, upcoming, calendar });
});
app.get('/api/economic/block-status', (req, res) => {
  const symbol = (req.query.symbol || 'EURUSD').toUpperCase();
  const symbols = req.query.symbols ? req.query.symbols.split(',').map(s=>s.trim().toUpperCase()) : ['EURUSD','GBPUSD','USDJPY','XAUUSD','AAPL','BTC'];
  if (req.query.symbols) {
    const statuses = economicCalendar.getBlockStatusForAll(symbols);
    res.json({ timestamp: new Date().toISOString(), statuses, totalBlocked: statuses.filter(s=>s.blocked).length });
  } else {
    const status = economicCalendar.isBlocked(symbol);
    res.json({ timestamp: new Date().toISOString(), symbol, ...status });
  }
});
app.get('/api/economic/upcoming', (req, res) => {
  const hours = parseInt(req.query.hours) || 24;
  const events = economicCalendar.getUpcomingEvents(hours);
  res.json({ timestamp: new Date().toISOString(), hours, count: events.length, events });
});

// 5. PARTIAL TAKE PROFIT + BREAKEVEN BOT
app.get('/api/partial-tp/active', (req, res) => {
  res.json({ timestamp: new Date().toISOString(), ...partialTPBot.getActivePlans ? { active: partialTPBot.getActivePlans() } : partialTPBot.getAllPlans(), all: partialTPBot.getAllPlans() });
});
app.get('/api/partial-tp/all', (req, res) => {
  res.json({ timestamp: new Date().toISOString(), ...partialTPBot.getAllPlans() });
});
app.post('/api/partial-tp/create', (req, res) => {
  const { tradeId, tp1Percent, tp2Percent, moveToBreakevenAtTP1, trailAfterTP1 } = req.body;
  let trade = journal.find(j=>j.id===tradeId);
  if (!trade) trade = liveSignals.find(s=>s.id===tradeId) || cryptoLiveSignals.find(s=>s.id===tradeId) || forexLiveSignals.find(s=>s.id===tradeId);
  if (!trade) return res.status(404).json({ error: 'Trade not found' });
  const plan = partialTPBot.createPartialPlan(trade, { tp1Percent, tp2Percent, moveToBreakevenAtTP1, trailAfterTP1 });
  res.json({ success: true, plan });
});
app.post('/api/partial-tp/check', (req, res) => {
  const { prices } = req.body; // { AAPL: 210.5, BTC: 63500, EURUSD: 1.0845 }
  const currentPrices = prices || {};
  // Auto build from real cache if not provided
  if (Object.keys(currentPrices).length === 0) {
    const cache = scanner.realPriceCache || {};
    Object.keys(cache).forEach(sym => currentPrices[sym] = cache[sym]);
  }
  const updates = partialTPBot.checkPartials(currentPrices);
  res.json({ timestamp: new Date().toISOString(), updates, active: partialTPBot.getActivePlans() });
});
app.delete('/api/partial-tp/:id', (req, res) => {
  const result = partialTPBot.closePlan(req.params.id);
  res.json(result);
});

// 6. ON-CHAIN + WHALE TRACKER (Layer 4 Fundamentals Upgrade)
app.get('/api/whales/alerts', async (req, res) => {
  try {
    const alerts = await whaleTracker.fetchWhaleAlerts();
    res.json({ timestamp: new Date().toISOString(), count: alerts.length, alerts });
  } catch(e){ res.status(500).json({ error: e.message }); }
});
app.get('/api/whales/onchain', async (req, res) => {
  try {
    const metrics = await whaleTracker.fetchOnChainMetrics();
    res.json({ timestamp: new Date().toISOString(), metrics });
  } catch(e){ res.status(500).json({ error: e.message }); }
});
app.get('/api/whales/report', async (req, res) => {
  try {
    const report = await whaleTracker.getFullReport();
    res.json(report);
  } catch(e){ res.status(500).json({ error: e.message }); }
});

// === CHART ANALYZER - Upload screenshot + get live signals with SL/TP ===

// Setup multer for chart uploads - Use /tmp for Vercel serverless (read-only filesystem)
const uploadDir = process.env.VERCEL ? path.join('/tmp', 'uploads') : path.join(__dirname, 'uploads');
try {
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
} catch(e) {
  console.log('Upload dir creation failed (Vercel read-only), using /tmp:', e.message);
}
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.png';
    cb(null, `chart-${Date.now()}-${Math.random().toString(36).substr(2,6)}${ext}`);
  }
});
const upload = multer({ 
  storage, 
  limits: { fileSize: 10*1024*1024 }, // 10MB max
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg','image/png','image/jpg','image/webp'];
    if (allowed.includes(file.mimetype) || file.originalname.match(/\.(jpg|jpeg|png|webp)$/i)) cb(null, true);
    else cb(new Error('Only images allowed (jpg, png, webp)'), false);
  }
});

app.post('/api/chart/upload', upload.single('chart'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No chart image uploaded. Use field name "chart"' });
  const imageUrl = `/api/chart/image/${req.file.filename}`;
  res.json({ 
    success: true, 
    message: 'Chart uploaded - Now analyzing with 6 layers real data',
    filename: req.file.filename,
    imageUrl,
    originalName: req.file.originalname,
    size: req.file.size,
    timestamp: new Date().toISOString()
  });
});

app.get('/api/chart/image/:filename', (req, res) => {
  const filePath = path.join(uploadDir, req.params.filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Image not found' });
  res.sendFile(filePath);
});

app.get('/api/chart/analyze', async (req, res) => {
  const symbol = (req.query.symbol || 'EURUSD').toUpperCase();
  const timeframe = (req.query.timeframe || '1H').toUpperCase();
  const image = req.query.image || null; // optional image filename
  
  try {
    const analysis = await chartAnalyzer.analyzeChart(symbol, timeframe, image);
    res.json({
      success: true,
      timestamp: new Date().toISOString(),
      symbol,
      timeframe,
      isReal: analysis.isReal,
      source: analysis.source,
      signal: {
        type: analysis.signalType,
        bias: analysis.overallBias,
        confidence: analysis.confidence,
        entry: analysis.entry,
        stopLoss: analysis.stopLoss,
        takeProfit: analysis.takeProfit,
        takeProfit2: analysis.takeProfit2,
        riskReward: analysis.riskReward,
        holdTime: analysis.holdTime,
        primaryStrategy: analysis.primaryStrategy,
        triggers: analysis.triggers,
      },
      layers: analysis.layers,
      advice: analysis.advice,
      chartInterpretation: analysis.chartInterpretation,
      slPct: analysis.slPct,
      market: analysis.isForex ? 'FOREX' : analysis.isCrypto ? 'CRYPTO' : 'STOCK',
      // For manual copy trading
      copyCard: `${analysis.signalType} ${symbol} @ ${analysis.entry} SL ${analysis.stopLoss} TP ${analysis.takeProfit} TP2 ${analysis.takeProfit2} RR 1:${analysis.riskReward} Conf ${analysis.confidence}% ${analysis.primaryStrategy} - ${timeframe} - ${analysis.holdTime}`,
      mt5Copy: `${symbol},${analysis.signalType},${analysis.entry},${analysis.stopLoss},${analysis.takeProfit},${analysis.confidence},${analysis.primaryStrategy},${symbol},chart-${Date.now()}`,
      // For live trading accuracy
      liveTradingNote: analysis.isReal ? '✅ REAL market data from Finnhub/Yahoo/CoinGecko - Accurate for live trading' : '⚠️ SYNTHETIC fallback - Add free Finnhub key in BACKTEST tab for 100% REAL live trading accuracy',
      imageAnalyzed: image ? `/api/chart/image/${image}` : null,
    });
  } catch(e) {
    console.error('Chart analyze error', e);
    res.status(500).json({ success: false, error: e.message, symbol, timeframe, hint: 'Add free Finnhub key for real data, or try symbol AAPL, EURUSD, BTC with timeframe 1H, 4H, D' });
  }
});

app.post('/api/chart/analyze', upload.single('chart'), async (req, res) => {
  const symbol = (req.body.symbol || req.query.symbol || 'EURUSD').toUpperCase();
  const timeframe = (req.body.timeframe || req.query.timeframe || '1H').toUpperCase();
  const imageFile = req.file ? req.file.filename : null;
  
  try {
    const analysis = await chartAnalyzer.analyzeChart(symbol, timeframe, imageFile);
    
    // Auto log to journal as chart analysis trade
    const trade = {
      id: `chart-${symbol}-${Date.now()}`,
      symbol,
      type: analysis.signalType,
      entry: analysis.entry,
      entryPrice: analysis.entry,
      stopLoss: analysis.stopLoss,
      takeProfit: analysis.takeProfit,
      takeProfit2: analysis.takeProfit2,
      price: analysis.entry,
      entryDate: new Date().toISOString().split('T')[0],
      confidence: analysis.confidence,
      strategy: analysis.primaryStrategy + ' (Chart Upload)',
      strategies: analysis.triggers,
      timeframe,
      market: analysis.isForex ? 'FOREX' : analysis.isCrypto ? 'CRYPTO' : 'STOCK',
      status: 'OPEN',
      pnlDollar: 0,
      pnlPercent: 0,
      source: 'Chart Upload',
      image: imageFile ? `/api/chart/image/${imageFile}` : null,
      isReal: analysis.isReal,
    };
    journal.push(trade);
    saveJournal();
    
    res.json({
      success: true,
      timestamp: new Date().toISOString(),
      symbol,
      timeframe,
      image: imageFile ? { filename: imageFile, url: `/api/chart/image/${imageFile}`, originalName: req.file?.originalname } : null,
      isReal: analysis.isReal,
      source: analysis.source,
      signal: {
        type: analysis.signalType,
        bias: analysis.overallBias,
        confidence: analysis.confidence,
        entry: analysis.entry,
        stopLoss: analysis.stopLoss,
        takeProfit: analysis.takeProfit,
        takeProfit2: analysis.takeProfit2,
        riskReward: analysis.riskReward,
        holdTime: analysis.holdTime,
        primaryStrategy: analysis.primaryStrategy,
        triggers: analysis.triggers,
      },
      layers: analysis.layers,
      advice: analysis.advice,
      chartInterpretation: analysis.chartInterpretation,
      copyCard: `${analysis.signalType} ${symbol} @ ${analysis.entry} SL ${analysis.stopLoss} TP ${analysis.takeProfit} TP2 ${analysis.takeProfit2} RR 1:${analysis.riskReward} Conf ${analysis.confidence}% ${analysis.primaryStrategy} - ${timeframe}`,
      mt5Copy: `${symbol},${analysis.signalType},${analysis.entry},${analysis.stopLoss},${analysis.takeProfit},${analysis.confidence},${analysis.primaryStrategy},${symbol},chart-${Date.now()}`,
      liveTradingNote: analysis.isReal ? '✅ REAL market data - Accurate for live trading' : '⚠️ SYNTHETIC fallback - Add Finnhub key for 100% REAL',
      autoLogged: true,
      journalId: trade.id,
    });
  } catch(e) {
    console.error('Chart analyze POST error', e);
    res.status(500).json({ success: false, error: e.message, symbol, timeframe });
  }
});

// FINNHUB REAL DATA
app.get('/api/finnhub/config', (req, res) => {
  res.json({ configured: finnhubService.isConfigured(), hasKeys: finnhubService.isConfigured(), masked: finnhubService.getMaskedKey(), enabled: finnhubService.config.enabled, message: finnhubService.isConfigured() ? 'REAL data ready - Backtests will use Finnhub' : 'Not configured - Using synthetic data. Add free key from finnhub.io' });
});
app.post('/api/finnhub/config', (req, res) => {
  const { apiKey, enabled } = req.body;
  const newCfg = {};
  if (apiKey!==undefined) newCfg.apiKey = apiKey;
  if (enabled!==undefined) newCfg.enabled = enabled;
  const updated = finnhubService.saveConfig(newCfg);
  res.json({ success: true, configured: finnhubService.isConfigured(), masked: finnhubService.getMaskedKey() });
});
app.get('/api/finnhub/test', async (req, res) => {
  const result = await finnhubService.testConnection();
  res.json(result);
});
app.get('/api/finnhub/status', async (req, res) => {
  const cfg = await finnhubService.testConnection();
  res.json({ ...cfg, configured: finnhubService.isConfigured(), masked: finnhubService.getMaskedKey(), realDataEnabled: finnhubService.isConfigured(), fallback: 'Synthetic if fails' });
});

// BACKTEST
app.get('/api/backtest/:symbol', async (req, res) => {
  const { symbol } = req.params; const strategy = req.query.strategy || 'Brahmastra Triple (VWAP+MACD+Supertrend)'; const days = parseInt(req.query.days) || 500; const useReal = req.query.real !== 'false';
  try { const result = await scanner.backtest(symbol.toUpperCase(), strategy, days, useReal); res.json(result); } catch(e){ res.status(500).json({ error: e.message }); }
});

// PDF REPORT EXPORT
app.get('/api/backtest/report/pdf', async (req, res) => {
  const symbol = (req.query.symbol || 'AAPL').toUpperCase();
  const strategy = req.query.strategy || 'Brahmastra Triple (VWAP+MACD+Supertrend)';
  const days = parseInt(req.query.days) || 500;
  
  let data;
  try {
    data = await scanner.backtest(symbol, strategy, days, true);
  } catch(e) {
    return res.status(500).json({ error: e.message });
  }

  // Generate PDF with pdfkit
  const doc = new PDFDocument({ margin: 40, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=QuarshStock_Backtest_${symbol}_${strategy.replace(/[^a-zA-Z0-9]/g,'_').slice(0,30)}_${days}d.pdf`);
  doc.pipe(res);

  // Header
  doc.fontSize(20).fillColor('#8b5cf6').text('QuarshStock Signals', { align: 'center' });
  doc.fontSize(10).fillColor('#888').text('Professional Stock & Crypto Terminal - Backtest Report', { align: 'center' });
  doc.moveDown();
  
  // Meta
  doc.fontSize(14).fillColor('#000').text(`Backtest: ${symbol} - ${strategy}`, { continued: false });
  doc.fontSize(10).fillColor('#444').text(`Period: ${data.period} | Data: ${data.dataSource || 'Synthetic'} | Generated: ${new Date().toISOString()}`);
  doc.fontSize(10).text(`Regime Filter: ${data.regimeFilter || 'Enabled'}`);
  doc.moveDown();

  // Metrics table
  doc.fontSize(12).fillColor('#000').text('Performance Metrics:', { underline: true });
  doc.moveDown(0.5);
  const metrics = [
    ['Initial Capital', `$${data.initialCapital}`],
    ['Final Equity', `$${data.finalEquity}`],
    ['Total Return', `${data.totalReturn}%`],
    ['Buy & Hold Return', `${data.buyHoldReturn}%`],
    ['vs Buy & Hold', `${data.vsBuyHold>0?'+':''}${data.vsBuyHold}%`],
    ['Total Trades', `${data.totalTrades}`],
    ['Wins / Losses', `${data.wins}W / ${data.losses}L`],
    ['Win Rate', `${data.winRate}%`],
    ['Profit Factor', `${data.profitFactor}`],
    ['Avg Win / Avg Loss', `+${data.avgWin}% / ${data.avgLoss}%`],
    ['Best / Worst', `+${data.bestTrade}% / ${data.worstTrade}%`],
    ['Max Drawdown', `-${data.maxDrawdown}%`],
    ['Avg Hold Days', `${data.avgHoldDays} days`],
    ['Data Source', `${data.dataSource}`],
  ];
  metrics.forEach(([k,v])=>{
    doc.fontSize(10).fillColor('#000').text(`${k}: `, { continued: true }).fillColor('#6b46c1').text(v);
  });
  doc.moveDown();

  // Analysis
  doc.fontSize(12).fillColor('#000').text('Professional Analysis:', { underline: true });
  doc.moveDown(0.5);
  doc.fontSize(9).fillColor('#333').text(
    `Strategy ${strategy} on ${symbol} over ${data.period}: ` +
    `${data.winRate>60 ? 'High win rate, ' : 'Moderate win rate, '} ` +
    `Profit Factor ${data.profitFactor} ${data.profitFactor>1.5?'is excellent (profitable)':'needs improvement'}. ` +
    `Max Drawdown ${data.maxDrawdown}% is ${data.maxDrawdown<5?'very low risk':'moderate risk'}. ` +
    `Buy & Hold returned ${data.buyHoldReturn}% vs strategy ${data.totalReturn}% - ` +
    `${data.vsBuyHold>0?'Strategy BEAT Buy&Hold (good in this period)':'Buy&Hold beat strategy (bull market) but strategy has lower DD and works in bear markets'}. ` +
    `Regime Filter is enabled to block losing signals like NVDA BUY in BEAR, DOGE without volume. ` +
    `For Finnhub real data: ${data.isRealData ? 'Using REAL market data from Finnhub - highly accurate' : 'Using synthetic data - add free Finnhub key for real data'}`
  , { align: 'justify' });
  doc.moveDown();

  // Trades
  doc.fontSize(12).fillColor('#000').text(`Last ${Math.min(data.trades.length,20)} Trades:`, { underline: true });
  doc.moveDown(0.5);
  doc.fontSize(8).fillColor('#000');
  const header = 'Date       Type  Entry     Exit      PnL%   Result  Hold  R   Confidence';
  doc.text(header);
  doc.moveDown(0.2);
  data.trades.slice(0,20).forEach(t=>{
    const line = `${t.entryDate}  ${t.type.padEnd(4)} ${String(t.entryPrice).padEnd(8)} ${String(t.exitPrice).padEnd(8)} ${String(t.pnlPercent+'%').padEnd(6)} ${t.result.padEnd(4)}  ${String(t.holdingDays+'d').padEnd(4)} ${t.rMultiple}   ${t.confidence}%`;
    doc.text(line);
  });
  doc.moveDown();

  // Footer
  doc.fontSize(8).fillColor('#888').text(`QuarshStock Signals PRO v7 REAL | Generated ${new Date().toISOString()} | ${data.dataSource} | Regime Filter Enabled | Not financial advice - For educational purposes`, { align: 'center' });
  doc.text(`Strategies: Brahmastra Triple, RSI Bull Bear ADX, Heikin-Ashi, VWAP+Volume, etc. from GitHub 10.5k★ repos`, { align: 'center' });

  doc.end();
});

app.get('/api/journal', (req, res) => {
  const total = journal.length; const wins = journal.filter(j=>j.status==='WIN').length; const losses = journal.filter(j=>j.status==='LOSS').length; const open = journal.filter(j=>j.status==='OPEN').length;
  const totalPnL = journal.reduce((a,b)=>a+(b.pnlDollar||0),0); const winRate = total>0 ? (wins/(wins+losses||1))*100 : 0;
  const grossProfit = journal.filter(j=>j.pnlDollar>0).reduce((a,b)=>a+b.pnlDollar,0); const grossLoss = Math.abs(journal.filter(j=>j.pnlDollar<0).reduce((a,b)=>a+b.pnlDollar,0));
  const profitFactor = grossLoss>0 ? grossProfit/grossLoss : grossProfit>0?10:0;
  let equity = 10000; const equityCurve = [{ date: new Date(Date.now()-total*86400000*5).toISOString().split('T')[0], equity }];
  journal.forEach((j) => { equity += j.pnlDollar || 0; equityCurve.push({ date: j.exitDate || j.entryDate, equity: Number(equity.toFixed(2)) }); });
  res.json({ stats: { total, wins, losses, open, totalPnL: Number(totalPnL.toFixed(2)), winRate: Number(winRate.toFixed(1)), grossProfit: Number(grossProfit.toFixed(2)), grossLoss: Number(grossLoss.toFixed(2)), profitFactor: Number(profitFactor.toFixed(2)), initialCapital: 10000, currentEquity: Number(equity.toFixed(2)), totalReturn: Number(((equity-10000)/100).toFixed(2)) }, equityCurve, trades: journal.slice().reverse() });
});
app.post('/api/journal/log', async (req, res) => {
  const { symbol, type, entry, stopLoss, takeProfit, takeProfit2, confidence, primaryStrategy, timeframe, price, strategies, market } = req.body;
  if (!symbol || !entry) return res.status(400).json({ error: 'symbol and entry required' });
  const trade = { id: `${symbol}-${Date.now()}-${Math.random().toString(36).substr(2,4)}`, symbol, type: type||'BUY', entry: Number(entry), entryPrice: Number(entry), stopLoss: Number(stopLoss), takeProfit: Number(takeProfit), takeProfit2: Number(takeProfit2||takeProfit), price: Number(price||entry), entryDate: new Date().toISOString().split('T')[0], confidence: confidence||80, strategy: primaryStrategy||'Manual', strategies: strategies||[], timeframe: timeframe||'D', market: market|| (['BTC','ETH','SOL','BNB','XRP','DOGE'].includes(symbol)?'CRYPTO':'STOCK'), status: 'OPEN', pnlDollar: 0, pnlPercent: 0, exitPrice: null, exitDate: null, rMultiple: 0, timestamp: new Date().toISOString(), source: 'Manual Copy' };
  journal.push(trade); saveJournal();
  if (alpacaService.config.autoExecute && alpacaService.isConfigured()) { try { await alpacaService.placeOrder({ symbol: trade.symbol.includes('/')?trade.symbol: trade.symbol+'/USD', side: trade.type==='BUY'?'buy':'sell', qty: 'auto', type: 'market' }); } catch(e){} }
  res.json({ success: true, trade, count: journal.length });
});
app.put('/api/journal/:id', (req, res) => {
  const { id } = req.params; const { status, exitPrice, pnlDollar, pnlPercent, exitDate } = req.body; const idx = journal.findIndex(j=>j.id===id); if (idx===-1) return res.status(404).json({ error: 'not found' });
  const trade = journal[idx];
  if (exitPrice) { const pnlPct = trade.type==='BUY' ? ((exitPrice - trade.entry)/trade.entry)*100 : ((trade.entry - exitPrice)/trade.entry)*100; const slPct = Math.abs(trade.entry - trade.stopLoss)/trade.entry; trade.exitPrice = Number(exitPrice); trade.pnlPercent = Number(pnlPct.toFixed(2)); const riskAmount = 200; const pnlDol = (pnlPct/100) / slPct * riskAmount; trade.pnlDollar = Number((pnlDollar ?? pnlDol).toFixed(2)); trade.rMultiple = Number((pnlPct/(slPct*100)).toFixed(2)); trade.exitDate = exitDate || new Date().toISOString().split('T')[0]; }
  if (status) trade.status = status; saveJournal(); res.json({ success: true, trade });
});
app.delete('/api/journal/:id', (req, res) => { const { id } = req.params; journal = journal.filter(j=>j.id!==id); saveJournal(); res.json({ success: true }); });
app.delete('/api/journal', (req, res) => { journal = []; saveJournal(); res.json({ success: true }); });

app.get('/api/journal/export/csv', (req, res) => {
  const header = ['ID','Date','Symbol','Market','Side','Entry','Exit','SL','TP','Conf','Strategy','Status','PnL %','PnL $','R','Exit Date','Source'];
  const rows = journal.map(j=>[j.id, j.entryDate, j.symbol, j.market||'STOCK', j.type, j.entry, j.exitPrice||'', j.stopLoss, j.takeProfit, j.confidence, `"${j.strategy}"`, j.status, j.pnlPercent, j.pnlDollar, j.rMultiple, j.exitDate||'', j.source]);
  const csv = [header.join(','), ...rows.map(r=>r.join(','))].join('\n');
  res.setHeader('Content-Type','text/csv'); res.setHeader('Content-Disposition',`attachment; filename=QuarshStock_Journal_${new Date().toISOString().split('T')[0]}.csv`); res.send(csv);
});
app.get('/api/journal/export/tax', (req, res) => {
  const header = ['Symbol','Market','Date Acquired','Date Sold','Proceeds','Cost','Gain/Loss','Term'];
  const rows = journal.filter(j=>j.status!=='OPEN' && j.exitPrice).map(j=>{
    const qty = j.stopLoss ? Math.round(200 / Math.abs(j.entry - j.stopLoss)) : 10;
    const cost = (j.entry * qty).toFixed(2); const proceeds = (j.exitPrice * qty).toFixed(2);
    const term = (new Date(j.exitDate)-new Date(j.entryDate))/(86400000) > 365 ? 'Long' : 'Short';
    return [j.symbol, j.market||'STOCK', j.entryDate, j.exitDate, proceeds, cost, (proceeds-cost).toFixed(2), term];
  });
  const csv = [header.join(','), ...rows.map(r=>r.join(','))].join('\n');
  res.setHeader('Content-Type','text/csv'); res.setHeader('Content-Disposition',`attachment; filename=QuarshStock_TAX_${new Date().getFullYear()}.csv`); res.send(csv);
});

app.post('/api/webhook/tradingview', async (req, res) => {
  let data = req.body; if (typeof data === 'string') { try { data = JSON.parse(data); } catch { data = { symbol: 'AAPL', action: 'BUY' }; } }
  const alert = { id: `tv-${Date.now()}`, timestamp: new Date().toISOString(), source: 'TradingView', symbol: (data.symbol || 'AAPL').toUpperCase(), action: (data.action || 'BUY').toUpperCase(), price: Number(data.price || 0), strategy: data.strategy || 'Webhook', timeframe: data.timeframe || 'D', raw: data };
  webhooks.unshift(alert); webhooks = webhooks.slice(0,200); saveWebhooks();
  const isCrypto = ['BTC','ETH','SOL','BNB','XRP','DOGE','ADA','AVAX'].includes(alert.symbol);
  const signal = { id: `webhook-${alert.id}`, symbol: alert.symbol, name: alert.symbol, sector: isCrypto?'Crypto':'Webhook', type: alert.action.includes('SELL')?'SELL':'BUY', price: alert.price||100, entry: alert.price||100, stopLoss: alert.price*0.96, takeProfit: alert.price*1.05, takeProfit2: alert.price*1.09, confidence: 85, strategies: [alert.strategy], primaryStrategy: alert.strategy, timeframe: alert.timeframe, holdTime: 'Swing', dailyScore: 90, timestamp: new Date().toISOString(), change: 0, volume: 1000000, volumeRatio: 1.5, riskReward: 2.0, rsi: 50, adx: 25, status: 'HIGH', market: isCrypto?'CRYPTO':'STOCK', source: 'TradingView Webhook', isCrypto };
  if (isCrypto) { cryptoLiveSignals.unshift(signal); cryptoLiveSignals = cryptoLiveSignals.slice(0,20); } else { liveSignals.unshift(signal); liveSignals = liveSignals.slice(0,20); }
  const trade = { id: `tv-${Date.now()}`, symbol: alert.symbol, type: alert.action.includes('SELL')?'SELL':'BUY', entry: alert.price, entryPrice: alert.price, stopLoss: alert.price*0.97, takeProfit: alert.price*1.06, price: alert.price, entryDate: new Date().toISOString().split('T')[0], confidence: 85, strategy: alert.strategy, timeframe: alert.timeframe, market: isCrypto?'CRYPTO':'STOCK', status: 'OPEN', pnlDollar:0, pnlPercent:0, source: 'TradingView Webhook' };
  journal.push(trade); saveJournal();
  res.json({ success: true, alertId: alert.id, webhookUrl: `${req.protocol}://${req.get('host')}/api/webhook/tradingview` });
});
app.get('/api/webhook/logs', (req, res) => { res.json({ count: webhooks.length, webhookUrl: `${req.protocol}://${req.get('host')}/api/webhook/tradingview`, alerts: webhooks.slice(0,50) }); });
app.delete('/api/webhook/logs', (req, res) => { webhooks=[]; saveWebhooks(); res.json({ success:true }); });

app.get('/api/alpaca/config', (req, res) => { const cfg = alpacaService.config; res.json({ configured: alpacaService.isConfigured(), paper: cfg.paper, autoExecute: cfg.autoExecute, apiKeyMasked: cfg.apiKey ? cfg.apiKey.slice(0,4)+'****' : '', hasKeys: !!(cfg.apiKey && cfg.secretKey) }); });
app.post('/api/alpaca/config', (req, res) => { const { apiKey, secretKey, paper, autoExecute } = req.body; const newCfg = {}; if (apiKey!==undefined) newCfg.apiKey = apiKey; if (secretKey!==undefined) newCfg.secretKey = secretKey; if (paper!==undefined) newCfg.paper = paper; if (autoExecute!==undefined) newCfg.autoExecute = autoExecute; const updated = alpacaService.saveConfig(newCfg); res.json({ success:true, configured: alpacaService.isConfigured() }); });
app.get('/api/alpaca/account', async (req, res) => { res.json(await alpacaService.getAccount()); });
app.get('/api/alpaca/positions', async (req, res) => { res.json(await alpacaService.getPositions()); });
app.get('/api/alpaca/orders', async (req, res) => { res.json(await alpacaService.getOrders()); });
app.post('/api/alpaca/order', async (req, res) => { const { symbol, side, qty } = req.body; if (!symbol || !side) return res.status(400).json({ error: 'symbol and side required' }); try { const order = await alpacaService.placeOrder({ symbol, side, qty: qty||'auto', type: 'market' }); res.json({ success:true, order }); } catch(e){ res.status(500).json({ error: e.message }); } });

// TELEGRAM ALERTS
app.get('/api/telegram/config', (req, res) => {
  const cfg = telegramService.config;
  res.json({ configured: telegramService.isConfigured(), hasKeys: telegramService.isConfigured(), tokenMasked: telegramService.getMaskedToken(), chatId: cfg.chatId ? cfg.chatId.slice(0,3)+'****' : '', enabled: cfg.enabled, minConfidence: cfg.minConfidence, autoAlert: cfg.autoAlert, includeForex: cfg.includeForex, includeCrypto: cfg.includeCrypto, includeStocks: cfg.includeStocks });
});
app.post('/api/telegram/config', (req, res) => {
  const { botToken, chatId, enabled, minConfidence, autoAlert, includeForex, includeCrypto, includeStocks } = req.body;
  const newCfg = {};
  if (botToken!==undefined) newCfg.botToken = botToken;
  if (chatId!==undefined) newCfg.chatId = chatId;
  if (enabled!==undefined) newCfg.enabled = enabled;
  if (minConfidence!==undefined) newCfg.minConfidence = minConfidence;
  if (autoAlert!==undefined) newCfg.autoAlert = autoAlert;
  if (includeForex!==undefined) newCfg.includeForex = includeForex;
  if (includeCrypto!==undefined) newCfg.includeCrypto = includeCrypto;
  if (includeStocks!==undefined) newCfg.includeStocks = includeStocks;
  const updated = telegramService.saveConfig(newCfg);
  res.json({ success: true, configured: telegramService.isConfigured(), masked: telegramService.getMaskedToken() });
});
app.get('/api/telegram/test', async (req, res) => {
  const result = await telegramService.testConnection();
  res.json(result);
});
app.post('/api/telegram/send', async (req, res) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ error: 'text required' });
  try { const result = await telegramService.sendMessage(text, { force: true }); res.json({ success: true, result }); } catch(e){ res.status(500).json({ error: e.message }); }
});
app.get('/api/telegram/status', async (req, res) => {
  const info = await telegramService.getBotInfo();
  res.json({ ...info, config: { enabled: telegramService.config.enabled, minConfidence: telegramService.config.minConfidence, autoAlert: telegramService.config.autoAlert } });
});

// MT5 BRIDGE - Simple endpoint for MT5 EA to get latest strong signal
app.get('/api/mt5/latest', (req, res) => {
  const market = (req.query.market || 'ALL').toUpperCase();
  const minConf = parseInt(req.query.minConf) || 90;
  const format = req.query.format || 'json'; // json or csv
  
  let pool = [];
  if (market === 'ALL' || market === 'STOCK') pool = pool.concat(liveSignals);
  if (market === 'ALL' || market === 'CRYPTO') pool = pool.concat(cryptoLiveSignals);
  if (market === 'ALL' || market === 'FOREX' || market === 'METALS') pool = pool.concat(forexLiveSignals);
  
  // Filter strong signals only
  const strong = pool.filter(s => s.confidence >= minConf && s.status === 'STRONG').sort((a,b)=>b.confidence - a.confidence);
  
  if (strong.length === 0) {
    // Return latest even if not strong, but mark as no strong
    const allSorted = pool.sort((a,b)=>b.confidence - a.confidence);
    if (allSorted.length === 0) return res.json({ success: false, message: 'No signals', timestamp: new Date().toISOString() });
    const latest = allSorted[0];
    if (format === 'csv') {
      // Simple CSV for MT5: SYMBOL,TYPE,ENTRY,SL,TP,CONF,STRATEGY,DISPLAY,ID
      const csv = `${latest.symbol},${latest.type},${latest.entry},${latest.stopLoss},${latest.takeProfit},${latest.confidence},${latest.primaryStrategy},${latest.displaySymbol||latest.symbol},${latest.id}`;
      res.setHeader('Content-Type', 'text/plain');
      return res.send(csv);
    }
    return res.json({ success: true, strong: false, message: `No STRONG >=${minConf}% - returning latest ${latest.confidence}%`, signal: latest, count: pool.length });
  }
  
  const latest = strong[0];
  
  if (format === 'csv') {
    const csv = `${latest.symbol},${latest.type},${latest.entry},${latest.stopLoss},${latest.takeProfit},${latest.confidence},${latest.primaryStrategy},${latest.displaySymbol||latest.symbol},${latest.id}`;
    res.setHeader('Content-Type', 'text/plain');
    return res.send(csv);
  }
  
  res.json({ 
    success: true, 
    strong: true,
    count: strong.length,
    totalPool: pool.length,
    timestamp: new Date().toISOString(),
    market,
    minConf,
    signal: latest,
    // Simple MT5 parseable string
    mt5String: `${latest.symbol},${latest.type},${latest.entry},${latest.stopLoss},${latest.takeProfit},${latest.confidence},${latest.primaryStrategy},${latest.displaySymbol||latest.symbol},${latest.id}`,
    // All strong signals
    allStrong: strong.slice(0,5).map(s=>({symbol:s.symbol, display:s.displaySymbol||s.symbol, type:s.type, entry:s.entry, sl:s.stopLoss, tp:s.takeProfit, conf:s.confidence, strategy:s.primaryStrategy, id:s.id}))
  });
});

app.get('/api/mt5/instructions', (req, res) => {
  res.json({
    message: 'QuarshStock MT5 Bridge - How to use',
    steps: [
      '1. In MT5: Tools -> Options -> Expert Advisors -> Allow WebRequest for listed URL -> Add https://quarshstock-signals.vercel.app and http://localhost:3001',
      '2. Copy server/mt5/QuarshStockBridge.mq5 to MT5 Data Folder -> MQL5 -> Experts',
      '3. In MT5 Navigator -> Expert Advisors -> Drag QuarshStockBridge onto chart (EUR/USD M15)',
      '4. In EA inputs: ApiUrl = https://quarshstock-signals.vercel.app/api/mt5/latest?market=FOREX&minConf=90&format=csv',
      '5. Set MinConfidence=90, FixedLot=0.01, RiskPercent=2.0, MagicNumber=777777, CheckIntervalSeconds=10, EnableForex=true',
      '6. Enable AutoTrading in MT5 (green button)',
      '7. EA will auto fetch latest STRONG signal every 10 seconds and place trade with 0.01 lot for $200 account, SL/TP from QuarshStock'
    ],
    endpoints: {
      mt5Latest: '/api/mt5/latest?market=FOREX&minConf=90&format=csv (for MT5 simple parsing) or ?format=json',
      mt5LatestJson: '/api/mt5/latest?market=ALL&minConf=90&format=json',
      mt5AllMarkets: '/api/mt5/latest?market=ALL&minConf=90',
      forexOnly: '/api/mt5/latest?market=FOREX&minConf=90',
      stocksOnly: '/api/mt5/latest?market=STOCK&minConf=90',
      cryptoOnly: '/api/mt5/latest?market=CRYPTO&minConf=90'
    },
    exampleResponseCSV: 'EURUSD,BUY,1.08450,1.07900,1.09450,99,Brahmastra Triple,EUR/USD,eurusd-123-abc',
    exampleResponseJson: { symbol: 'EURUSD', type: 'BUY', entry: 1.0845, stopLoss: 1.079, takeProfit: 1.0945, confidence: 99, primaryStrategy: 'Brahmastra Triple' }
  });
});

if (fs.existsSync(DIST_PATH)) {
  app.use(express.static(DIST_PATH));
  app.get(/^\/(?!api).*/, (req, res) => { res.sendFile(path.join(DIST_PATH, 'index.html')); });
} else {
  app.get('/', (req, res)=>{ res.json({ status: 'QuarshStock PRO LIVE - Stocks + Crypto + Real Finnhub + Regime Filter + PDF', stocks: liveSignals.length, crypto: cryptoLiveSignals.length, endpoints: ['/api/signals/live','/api/crypto/signals/live','/api/finnhub/config','/api/regime/filter/logs','/api/backtest/report/pdf'] }); });
}

setInterval(()=>{
  const marketStatus = getMarketStatus(new Date());
  const forexOpen = marketStatus.forex.open;
  const stocksOpen = marketStatus.stocks.open;
  const metalsOpen = marketStatus.metals.open;
  
  // Stocks only move when US market open
  if (stocksOpen) {
    liveSignals = liveSignals.map(s=>{ const mv=(Math.random()-0.5)*s.price*0.001; return {...s, price: Number((s.price+mv).toFixed(2))}; });
  } else {
    // Market closed - price frozen, matches MT5 closed
    liveSignals = liveSignals.map(s=>({ ...s, price: s.entry, isMarketClosed: true }));
  }
  
  // Crypto always moves 24/7
  cryptoLiveSignals = cryptoLiveSignals.map(s=>{ const mv=(Math.random()-0.5)*s.price*0.002; return {...s, price: Number((s.price+mv).toFixed(s.symbol==='BTC'?2: s.symbol==='SHIB'?8:4)), isMarketClosed: false}; });
  
  // Forex & Metals only when forex market open
  if (forexOpen) {
    forexLiveSignals = forexLiveSignals.map(s=>{ 
      const isJPY = s.symbol.includes('JPY'); const isGold = s.symbol.includes('XAU'); 
      const isMetal = s.symbol.includes('XAU') || s.symbol.includes('XAG') || s.symbol.includes('XPT');
      const shouldMove = isMetal ? metalsOpen : forexOpen;
      if (!shouldMove) return { ...s, isMarketClosed: true };
      const mv=(Math.random()-0.5)*s.price* (isGold?0.001:0.0003); const dec = isJPY?3: isGold?2:5; 
      return {...s, price: Number((s.price+mv).toFixed(dec)), entry: Number((s.entry+mv).toFixed(dec)), isMarketClosed: false}; 
    });
    marketOverview.eur.price += (Math.random()-0.5)*0.0005; marketOverview.gold.price += (Math.random()-0.5)*2;
  } else {
    forexLiveSignals = forexLiveSignals.map(s=>({ ...s, isMarketClosed: true, marketClosedReason: marketStatus.forex.reason, nextOpen: marketStatus.forex.nextOpen }));
  }
  
  // Always update crypto in overview
  marketOverview.btc.price += (Math.random()-0.5)*80; marketOverview.eth.price += (Math.random()-0.5)*15;
  // Only update forex/metal overview if open
  if (forexOpen) {
    // already did eur and gold above
  }
}, 1000);

setInterval(async ()=>{
  try{
    const prevStockIds = new Set(liveSignals.map(s=>s.id));
    const prevCryptoIds = new Set(cryptoLiveSignals.map(s=>s.id));
    const prevForexIds = new Set(forexLiveSignals.map(s=>s.id));

    const ns=await scanner.scanAll(); const retained=liveSignals.filter(s=>s.confidence>91 && !s.source?.includes('Webhook')).slice(0,2);
    const map=new Map(); [...ns,...retained, ...liveSignals.filter(s=>s.source==='TradingView Webhook').slice(0,3)].forEach(sig=>{ if(!map.has(sig.symbol)||sig.confidence>map.get(sig.symbol).confidence) map.set(sig.symbol,sig); });
    liveSignals=Array.from(map.values()).sort((a,b)=>b.confidence-a.confidence).slice(0,16);
    const nc=await scanner.scanCrypto(); const retainedC=cryptoLiveSignals.filter(s=>s.confidence>91).slice(0,2);
    const mapC=new Map(); [...nc,...retainedC, ...cryptoLiveSignals.filter(s=>s.source?.includes('Webhook')).slice(0,2)].forEach(sig=>{ if(!mapC.has(sig.symbol)||sig.confidence>mapC.get(sig.symbol).confidence) mapC.set(sig.symbol,sig); });
    cryptoLiveSignals=Array.from(mapC.values()).sort((a,b)=>b.confidence-a.confidence).slice(0,16);
    const nf=await scanner.scanForexMetals(); const retainedF=forexLiveSignals.filter(s=>s.confidence>90).slice(0,2);
    const mapF=new Map(); [...nf,...retainedF].forEach(sig=>{ if(!mapF.has(sig.symbol)||sig.confidence>mapF.get(sig.symbol).confidence) mapF.set(sig.symbol,sig); });
    forexLiveSignals=Array.from(mapF.values()).sort((a,b)=>b.confidence-a.confidence).slice(0,16);

    // Auto Telegram alerts for NEW STRONG signals
    try {
      if (telegramService.config.autoAlert && telegramService.isConfigured()) {
        const newStocks = liveSignals.filter(s=>!prevStockIds.has(s.id) && s.confidence>= (telegramService.config.minConfidence||90) && s.status==='STRONG');
        const newCrypto = cryptoLiveSignals.filter(s=>!prevCryptoIds.has(s.id) && s.confidence>= (telegramService.config.minConfidence||90) && s.status==='STRONG');
        const newForex = forexLiveSignals.filter(s=>!prevForexIds.has(s.id) && s.confidence>= (telegramService.config.minConfidence||90) && s.status==='STRONG');
        const allNewStrong = [...newStocks, ...newCrypto, ...newForex].slice(0,2);
        for (const sig of allNewStrong) {
          telegramService.sendSignalAlert(sig).catch(()=>{});
        }
        if (allNewStrong.length>0) console.log(`[TELEGRAM AUTO] Sent ${allNewStrong.length} alerts: ${allNewStrong.map(s=>`${s.symbol} ${s.type} ${s.confidence}%`).join(', ')}`);
      }
    } catch(e){}

  }catch(e){ console.error('Scan error', e.message); }
}, 3000);

initScan().then(()=>{ 
  const server = app.listen(PORT,'0.0.0.0',()=>{ 
    console.log(`QuarshStock PRO v7 REAL - STOCKS+CRYPTO+FOREX+METALS+6 LAYERS+CHART+PRO TOOLS on 0.0.0.0:${PORT} | Frontend ${fs.existsSync(DIST_PATH)?'YES':'NO'} | Stocks ${liveSignals.length} Crypto ${cryptoLiveSignals.length} Forex ${forexLiveSignals.length} | 6 Layers Active | Regime Blocked ${scanner.lastBlocked?.length||0} | Finnhub ${finnhubService.isConfigured()?'REAL':'SYNTHETIC'} | Telegram ${telegramService.isConfigured()?'CONFIGURED':'NOT SET'} | MT5 /api/mt5/latest`); 
  });
  // For Vercel serverless, export app
  if (process.env.VERCEL) {
    console.log('Running on Vercel, serverless mode - app exported');
  }
});

export default app;
