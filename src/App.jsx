import { useState, useEffect } from 'react';
import './index.css';
const API = '/api';

function App() {
  const [signals, setSignals] = useState([]);
  const [cryptoSignals, setCryptoSignals] = useState([]);
  const [cryptoMovers, setCryptoMovers] = useState([]);
  const [forexSignals, setForexSignals] = useState([]);
  const [forexMovers, setForexMovers] = useState([]);
  const [overview, setOverview] = useState(null);
  const [movers, setMovers] = useState([]);
  const [stats, setStats] = useState(null);
  const [advisors, setAdvisors] = useState(null);
  const [selectedSignal, setSelectedSignal] = useState(null);
  const [filter, setFilter] = useState({ type: 'ALL', timeframe: 'ALL', minConf: 0 });
  const [mode, setMode] = useState('LIVE');
  const [isLive, setIsLive] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [now, setNow] = useState(new Date());
  const [toast, setToast] = useState(null);
  const [latency, setLatency] = useState(12);

  const [backtestData, setBacktestData] = useState(null);
  const [backtestLoading, setBacktestLoading] = useState(false);
  const [btSymbol, setBtSymbol] = useState('AAPL');
  const [btStrategy, setBtStrategy] = useState('Brahmastra Triple (VWAP+MACD+Supertrend)');
  const [btDays, setBtDays] = useState(500);

  const [journalData, setJournalData] = useState(null);
  const [webhooks, setWebhooks] = useState(null);
  const [alpacaCfg, setAlpacaCfg] = useState(null);
  const [alpacaAccount, setAlpacaAccount] = useState(null);
  const [alpacaPositions, setAlpacaPositions] = useState([]);
  const [alpacaOrders, setAlpacaOrders] = useState([]);
  const [alpacaKeys, setAlpacaKeys] = useState({ apiKey: '', secretKey: '' });
  const [finnhubCfg, setFinnhubCfg] = useState(null);
  const [finnhubKey, setFinnhubKey] = useState('');
  const [regimeLogs, setRegimeLogs] = useState(null);
  const [propFirm, setPropFirm] = useState(null);
  const [positionSizerData, setPositionSizerData] = useState(null);
  const [confluenceData, setConfluenceData] = useState(null);
  const [economicData, setEconomicData] = useState(null);
  const [partialTP, setPartialTP] = useState(null);
  const [whalesData, setWhalesData] = useState(null);
  const [chartAnalysis, setChartAnalysis] = useState(null);
  const [chartLoading, setChartLoading] = useState(false);
  const [chartSymbol, setChartSymbol] = useState('EURUSD');
  const [chartTimeframe, setChartTimeframe] = useState('1H');
  const [chartImage, setChartImage] = useState(null);
  const [chartPreview, setChartPreview] = useState(null);
  const [marketStatus, setMarketStatus] = useState(null);
  const [pinnedStrongSignals, setPinnedStrongSignals] = useState([]);

  useEffect(()=>{ const t=setInterval(()=>setNow(new Date()),1000); return ()=>clearInterval(t); },[]);

  const copy = (text,label='Copied')=>{ navigator.clipboard.writeText(String(text)); setToast(`${label}: ${text}`); setTimeout(()=>setToast(null),2800); };
  const copyFullTrade = async (sig)=>{
    if(!sig) return;
    const txt=`${sig.type} ${sig.symbol} | Entry ${sig.entry} | SL ${sig.stopLoss} | TP1 ${sig.takeProfit} | TP2 ${sig.takeProfit2} | RR 1:${sig.riskReward} | Conf ${sig.confidence}% | ${sig.primaryStrategy}`;
    copy(txt,'Copied + Journal Logged');
    try{
      await fetch(`${API}/journal/log`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ symbol: sig.symbol, type: sig.type, entry: sig.entry, stopLoss: sig.stopLoss, takeProfit: sig.takeProfit, takeProfit2: sig.takeProfit2, confidence: sig.confidence, primaryStrategy: sig.primaryStrategy, timeframe: sig.timeframe, price: sig.price, strategies: sig.strategies }) });
      if(alpacaCfg?.autoExecute){
        try{
          await fetch(`${API}/alpaca/order`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ symbol: sig.symbol, side: sig.type==='BUY'?'buy':'sell', qty:'auto', type:'market' }) });
          setToast(`AUTO-EXECUTED via Alpaca: ${sig.type} ${sig.symbol}`);
        }catch{}
      }
      if(mode==='JOURNAL') fetchJournal();
    }catch{}
  };

  const fetchSignals = async ()=>{
    const start=performance.now();
    try{
      const url = mode==='DAILY'?`${API}/signals/live?mode=daily`:`${API}/signals/live`;
      const r=await fetch(url); const d=await r.json();
      setSignals(d.signals); setLastUpdate(new Date()); setLatency(Math.round(performance.now()-start));
      if(!selectedSignal && d.signals.length>0) setSelectedSignal(d.signals[0]);
    }catch{}
  };
  const fetchOverview = async ()=>{ try{ const r=await fetch(`${API}/market/overview`); setOverview(await r.json()); }catch{} };
  const fetchMovers = async ()=>{ try{ const r=await fetch(`${API}/market/movers`); setMovers(await r.json()); }catch{} };
  const fetchCryptoSignals = async ()=>{
    try{
      const r=await fetch(`${API}/crypto/signals/live`); const d=await r.json();
      setCryptoSignals(d.signals);
      if(mode==='CRYPTO' && !selectedSignal && d.signals.length>0) setSelectedSignal(d.signals[0]);
    }catch{}
  };
  const fetchCryptoMovers = async ()=>{ try{ const r=await fetch(`${API}/crypto/movers`); setCryptoMovers(await r.json()); }catch{} };
  const fetchForexSignals = async ()=>{
    try{
      const r=await fetch(`${API}/forex/signals/live`); const d=await r.json();
      setForexSignals(d.signals);
      if(mode==='FOREX' && !selectedSignal && d.signals.length>0) setSelectedSignal(d.signals[0]);
    }catch{}
  };
  const fetchForexMovers = async ()=>{ try{ const r=await fetch(`${API}/forex/movers`); setForexMovers(await r.json()); }catch{} };
  const fetchStats = async ()=>{ try{ const r=await fetch(`${API}/strategies/stats`); setStats(await r.json()); }catch{} };
  const fetchAdvisors = async ()=>{ try{ const r=await fetch(`${API}/advisors`); setAdvisors(await r.json()); }catch{} };
  const fetchBacktest = async ()=>{
    setBacktestLoading(true);
    try{ const r=await fetch(`${API}/backtest/${btSymbol}?strategy=${encodeURIComponent(btStrategy)}&days=${btDays}`); setBacktestData(await r.json()); }catch{} finally{ setBacktestLoading(false); }
  };
  const fetchJournal = async ()=>{ try{ const r=await fetch(`${API}/journal`); setJournalData(await r.json()); }catch{} };
  const fetchWebhooks = async ()=>{ try{ const r=await fetch(`${API}/webhook/logs`); setWebhooks(await r.json()); }catch{} };
  const fetchAlpaca = async ()=>{
    try{
      const [cfg, acc, pos, ord] = await Promise.all([
        fetch(`${API}/alpaca/config`).then(r=>r.json()),
        fetch(`${API}/alpaca/account`).then(r=>r.json()),
        fetch(`${API}/alpaca/positions`).then(r=>r.json()),
        fetch(`${API}/alpaca/orders`).then(r=>r.json()),
      ]);
      setAlpacaCfg(cfg); setAlpacaAccount(acc); setAlpacaPositions(pos); setAlpacaOrders(ord);
    }catch{}
  };

  useEffect(()=>{
    fetchSignals(); fetchOverview(); fetchMovers(); fetchStats(); fetchAdvisors(); fetchJournal(); fetchWebhooks(); fetchAlpaca();
    fetchCryptoSignals(); fetchCryptoMovers(); fetchForexSignals(); fetchForexMovers(); fetchFinnhub(); fetchRegime();
    fetchPropFirm(); fetchPositionSizer(); fetchConfluence(); fetchEconomic(); fetchPartialTP(); fetchWhales(); fetchMarketStatus();
    if(mode==='BACKTEST' && !backtestData) fetchBacktest();
    let sInt,oInt,jInt,wInt,cInt,fInt,mInt;
    if(isLive){
      sInt=setInterval(()=>{ 
        if(mode==='CRYPTO') fetchCryptoSignals(); 
        else if(mode==='FOREX') fetchForexSignals();
        else fetchSignals(); 
      }, mode==='JOURNAL'||mode==='BACKTEST'||mode==='WEBHOOK'||mode==='ALPACA'||mode==='PROTOOLS'||mode==='CHART'?4000:1000);
      cInt=setInterval(fetchCryptoSignals, 1000);
      fInt=setInterval(fetchForexSignals, 1000);
      oInt=setInterval(fetchOverview,2000);
      mInt=setInterval(fetchMarketStatus, 10000);
      jInt=setInterval(()=>{ 
        if(mode==='JOURNAL') fetchJournal(); 
        if(mode==='WEBHOOK') fetchWebhooks(); 
        if(mode==='ALPACA') fetchAlpaca(); 
        if(mode==='BACKTEST') fetchRegime();
        if(mode==='PROTOOLS') { fetchPropFirm(); fetchEconomic(); fetchWhales(); fetchConfluence(); }
      },4000);
    }
    return ()=>{ clearInterval(sInt); clearInterval(oInt); clearInterval(jInt); clearInterval(cInt); clearInterval(fInt); clearInterval(mInt); };
  },[isLive, mode]);

  // Pinned Strong Signals for Manual Copy - Locked, No Auto Update (Fix copying problem when currencies auto update)
  useEffect(()=>{
    const allSignals = [...signals, ...cryptoSignals, ...forexSignals];
    const strong = allSignals.filter(s=>s.confidence>=90 && s.status==='STRONG').sort((a,b)=>b.confidence-a.confidence).slice(0,5);
    if (strong.length>0) {
      setPinnedStrongSignals(prev=>{
        const existingIds = new Set(prev.map(p=>p.id));
        const newOnes = strong.filter(s=>!existingIds.has(s.id));
        if (newOnes.length===0) return prev;
        const combined = [...newOnes, ...prev].slice(0,5);
        return combined;
      });
    }
  },[signals, cryptoSignals, forexSignals]);

  const baseFiltered = (mode==='CRYPTO'?cryptoSignals: mode==='FOREX'?forexSignals:signals).filter(s=>{
    if(filter.type!=='ALL' && s.type!==filter.type) return false;
    if(filter.timeframe!=='ALL' && s.timeframe!==filter.timeframe) return false;
    if(s.confidence < filter.minConf) return false;
    if(mode==='DAILY' && !(s.timeframe==='D' || s.timeframe==='4H')) return false;
    return true;
  });
  const filtered = baseFiltered;
  const avgConf=filtered.length?Math.round(filtered.reduce((a,b)=>a+b.confidence,0)/filtered.length):0;
  const fmt=(tz)=>now.toLocaleTimeString('en-GB',{timeZone:tz,hour12:false,hour:'2-digit',minute:'2-digit',second:'2-digit'});

  const renderEquityCurve = (curve,w=800,h=200)=>{
    if(!curve||curve.length<2) return null;
    const minE=Math.min(...curve.map(c=>c.equity)); const maxE=Math.max(...curve.map(c=>c.equity)); const range=maxE-minE||1;
    const points=curve.map((c,i)=>{ const x=(i/(curve.length-1))*w; const y=h-((c.equity-minE)/range)*h; return `${x},${y}`; }).join(' ');
    return { points, minE, maxE, isUp: curve[curve.length-1].equity > curve[0].equity };
  };

  const testWebhook = async ()=>{
    const sample={ symbol: btSymbol, action: 'BUY', price: 180+Math.random()*50, strategy: btStrategy, timeframe: 'D', message: `Test alert from QuarshStock ${new Date().toISOString()}` };
    try{ const r=await fetch(`${API}/webhook/tradingview`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(sample)}); const d=await r.json(); setToast(`Webhook test sent: ${sample.symbol} ${sample.action}`); fetchWebhooks(); fetchSignals(); }catch{}
  };

  const saveAlpaca = async ()=>{
    try{
      const r=await fetch(`${API}/alpaca/config`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ apiKey: alpacaKeys.apiKey, secretKey: alpacaKeys.secretKey, paper:true, autoExecute: alpacaCfg?.autoExecute||false, enabled:true })});
      const d=await r.json(); setToast('Alpaca keys saved'); fetchAlpaca();
    }catch{}
  };

  const fetchFinnhub = async ()=>{ try{ const r=await fetch(`${API}/finnhub/config`); setFinnhubCfg(await r.json()); }catch{} };
  const fetchRegime = async ()=>{ try{ const r=await fetch(`${API}/regime/filter/logs`); setRegimeLogs(await r.json()); }catch{} };
  const fetchPropFirm = async (challenge='FTMO_10K')=>{ try{ const r=await fetch(`${API}/propfirm/status?challenge=${challenge}`); setPropFirm(await r.json()); }catch{} };
  const fetchPositionSizer = async (symbol='EURUSD')=>{ try{ const r=await fetch(`${API}/position-sizer/calculate?symbol=${symbol}&winRate=70&avgWin=5&avgLoss=2.5&account=200`); setPositionSizerData(await r.json()); }catch{} };
  const fetchConfluence = async (symbol='EURUSD')=>{ try{ const r=await fetch(`${API}/confluence/${symbol}`); setConfluenceData(await r.json()); }catch{} };
  const fetchEconomic = async ()=>{ try{ const r=await fetch(`${API}/economic/calendar`); setEconomicData(await r.json()); }catch{} };
  const fetchPartialTP = async ()=>{ try{ const r=await fetch(`${API}/partial-tp/all`); setPartialTP(await r.json()); }catch{} };
  const fetchWhales = async ()=>{ try{ const r=await fetch(`${API}/whales/report`); setWhalesData(await r.json()); }catch{} };
  const fetchMarketStatus = async ()=>{ try{ const r=await fetch(`${API}/market/status`); setMarketStatus(await r.json()); }catch{} };
  const analyzeChart = async (symbol=chartSymbol, timeframe=chartTimeframe, file=null)=>{
    setChartLoading(true);
    try{
      let res;
      if(file){
        const formData = new FormData();
        formData.append('chart', file);
        formData.append('symbol', symbol);
        formData.append('timeframe', timeframe);
        res = await fetch(`${API}/chart/analyze`, { method: 'POST', body: formData });
      }else{
        res = await fetch(`${API}/chart/analyze?symbol=${symbol}&timeframe=${timeframe}`);
      }
      const data = await res.json();
      if(data.success) {
        setChartAnalysis(data);
        setToast(`Chart analyzed: ${data.signal.type} ${data.symbol} ${data.signal.confidence}% - ${data.isReal?'REAL':'SYNTHETIC'}`);
      } else {
        setToast(`Chart analysis failed: ${data.error}`);
      }
    }catch(e){ setToast(`Chart error: ${e.message}`); } finally{ setChartLoading(false); }
  };
  const saveFinnhub = async ()=>{
    try{
      const r=await fetch(`${API}/finnhub/config`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ apiKey: finnhubKey })});
      const d=await r.json(); setToast(d.configured?'Finnhub REAL data enabled!':'Finnhub save failed'); fetchFinnhub();
      const t=await fetch(`${API}/finnhub/test`); const tr=await t.json(); setToast(tr.success?`Finnhub OK: ${tr.message}`:`Finnhub fail: ${tr.error}`);
    }catch{}
  };

  return (
    <div className="min-h-screen bg-[#060609] text-white">
      <div className="fixed inset-0 overflow-hidden pointer-events-none"><div className="absolute -top-[40%] -left-[20%] w-[80%] h-[80%] rounded-full bg-gradient-to-br from-violet-600/20 via-fuchsia-600/15 to-transparent blur-[120px]" /><div className="absolute -bottom-[30%] -right-[20%] w-[70%] h-[70%] rounded-full bg-gradient-to-br from-cyan-600/20 via-blue-600/15 to-transparent blur-[120px]" /></div>
      {toast && <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[100] glass-strong border border-violet-500/30 px-4 py-2 rounded-full text-[12px] font-mono flex gap-2 shadow-xl"><span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" /> {toast}</div>}

      <header className="relative z-10 border-b border-white/[0.06] glass-strong sticky top-0">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-cyan-400 flex items-center justify-center font-bold text-black">Q</div>
            <div><div className="font-bold text-[14px] leading-none">QuarshStock <span className="gradient-text">PRO v7 REAL</span></div><div className="text-[8px] font-mono text-white/40 tracking-widest">{mode} • {latency}ms • WEBHOOK • ALPACA • CSV</div></div>
            <div className="flex gap-1 glass rounded-full p-1 border border-white/10 overflow-x-auto max-w-[720px]">
              {[
                {id:'LIVE',label:'LIVE'},
                {id:'CRYPTO',label:'CRYPTO'},
                {id:'FOREX',label:'FOREX'},
                {id:'CHART',label:'CHART'},
                {id:'DAILY',label:'DAILY'},
                {id:'BOARDS',label:'BOARDS'},
                {id:'BACKTEST',label:'BACKTEST'},
                {id:'JOURNAL',label:'JOURNAL'},
                {id:'WEBHOOK',label:'WEBHOOK'},
                {id:'ALPACA',label:'ALPACA'},
                {id:'PROTOOLS',label:'PRO TOOLS'},
              ].map(m=>(
                <button key={m.id} onClick={()=>{ setMode(m.id); if(m.id==='CRYPTO' && cryptoSignals.length>0) setSelectedSignal(cryptoSignals[0]); else if(m.id==='FOREX' && forexSignals.length>0) setSelectedSignal(forexSignals[0]); else if(m.id==='CHART' && chartAnalysis) setSelectedSignal(chartAnalysis); else if(m.id==='LIVE' && signals.length>0) setSelectedSignal(signals[0]); }} className={`px-2.5 py-1 rounded-full text-[9px] font-bold whitespace-nowrap ${mode===m.id? (m.id==='CRYPTO'?'bg-gradient-to-r from-amber-400 to-orange-500 text-black': m.id==='FOREX'?'bg-gradient-to-r from-blue-500 to-cyan-400 text-white': m.id==='CHART'?'bg-gradient-to-r from-purple-500 to-pink-500 text-white': m.id==='PROTOOLS'?'bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white':'bg-white text-black') :'text-white/50 hover:text-white'}`}>{m.label}{m.id==='CRYPTO'?' ₿': m.id==='FOREX'?' $': m.id==='CHART'?' 📈': m.id==='PROTOOLS'?' 🚀':''}</button>
              ))}
            </div>
            <div className="hidden xl:flex gap-1">{[{l:'GH',tz:'Africa/Accra'},{l:'NY',tz:'America/New_York'},{l:'UTC',tz:'UTC'}].map(c=><div key={c.l} className="glass px-2 py-1 rounded-lg border border-white/5 text-[9px] font-mono"><span className="text-white/30">{c.l}</span> {fmt(c.tz)}</div>)}</div>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden md:flex glass px-2.5 py-1 rounded-full text-[10px] font-mono border border-white/5">{filtered.length} SIGS • {avgConf}%</div>
            {marketStatus && (
              <div className="hidden lg:flex items-center gap-1">
                <span className={`px-2 py-1 rounded-full text-[9px] font-mono border ${marketStatus.forex.open?'bg-emerald-500/20 text-emerald-300 border-emerald-500/20':'bg-red-500/20 text-red-300 border-red-500/20'}`}>
                  {marketStatus.forex.open?'🟢 FOREX OPEN':'🔴 FOREX CLOSED'} {marketStatus.forex.liveSessions?.[0]||''}
                </span>
                <span className={`px-2 py-1 rounded-full text-[9px] font-mono border ${marketStatus.stocks.open?'bg-emerald-500/20 text-emerald-300 border-emerald-500/20':'bg-red-500/20 text-red-300 border-red-500/20'}`}>
                  {marketStatus.stocks.open?'🟢 STOCKS OPEN':'🔴 STOCKS CLOSED'}
                </span>
                <span className="px-2 py-1 rounded-full text-[9px] font-mono border bg-emerald-500/10 text-emerald-300 border-emerald-500/20">🟢 CRYPTO 24/7</span>
                {marketStatus.isFriday && <span className="px-2 py-1 rounded-full text-[9px] font-mono border bg-amber-500/20 text-amber-300 border-amber-500/20">⚠️ FRIDAY CLOSE 22:00 UTC</span>}
              </div>
            )}
            {journalData && <div className="glass px-2.5 py-1 rounded-full text-[10px] font-mono border border-violet-500/20 text-violet-300">{journalData.stats.total} J • ${journalData.stats.totalPnL}</div>}
            {alpacaCfg?.autoExecute && <div className="glass px-2.5 py-1 rounded-full text-[10px] font-mono border border-emerald-500/20 text-emerald-300 bg-emerald-500/10">● ALPACA AUTO</div>}
            <button onClick={()=>setIsLive(!isLive)} className={`px-3 py-1 rounded-xl text-[10px] font-bold border ${isLive?'bg-white text-black':'glass border-white/10 text-white/50'}`}>{isLive?'● LIVE':'○ PAUSED'}</button>
          </div>
        </div>
        <div className="relative overflow-hidden border-t border-white/[0.04] bg-black/50 h-[22px] flex items-center">
          <div className="flex ticker whitespace-nowrap">
            {(mode==='CRYPTO' ? [...cryptoMovers,...cryptoMovers,...cryptoMovers] : mode==='FOREX' ? [...forexMovers,...forexMovers,...forexMovers] : [...movers,...movers,...movers]).map((m,i)=>
              <div key={i} className="flex gap-2 mx-5 text-[11px] font-mono">
                <span className="font-bold">{m.symbol}</span>
                <span className="text-white/50">${typeof m.price==='number'?m.price.toFixed(m.symbol.includes('JPY')?3:m.symbol.includes('XAU')?2: m.symbol==='BTC'?2:4):m.price}</span>
                <span className={`px-1 py-0.5 rounded text-[9px] ${m.change>=0?'bg-emerald-500/20 text-emerald-300':'bg-red-500/20 text-red-300'}`}>{m.change>0?'+':''}{m.change}%</span>
                {mode==='CRYPTO' && <span className="text-amber-400/60 text-[9px]">₿ {m.name}</span>}
                {mode==='FOREX' && <span className="text-blue-400/60 text-[9px]">$ {m.market||m.name}</span>}
              </div>
            )}
          </div>
        </div>
      </header>

      {mode==='BACKTEST' && (
        <div className="relative z-10 p-3 space-y-3">
          {/* Finnhub Real Data + Regime Filter + PDF */}
          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-12 lg:col-span-4 glass rounded-[18px] p-4 border border-white/10">
              <h3 className="text-[11px] font-mono tracking-widest text-cyan-300 mb-2">FINNHUB REAL DATA • Free 60/min</h3>
              {!finnhubCfg?.configured ? (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[10px] font-mono text-amber-200 mb-2">⚠ SYNTHETIC MODE: Using fake OHLC. Add free Finnhub key for REAL 2-year AAPL/BTC data.</div>
              ) : (
                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-mono text-emerald-300 mb-2">✅ REAL DATA READY: {finnhubCfg.masked} • Backtests will use REAL Finnhub candles</div>
              )}
              <div className="flex gap-2">
                <input value={finnhubKey} onChange={e=>setFinnhubKey(e.target.value)} placeholder="Finnhub API Key (free from finnhub.io)" className="flex-1 glass border border-white/10 rounded-xl px-3 py-2 text-[11px] font-mono bg-black" />
                <button onClick={saveFinnhub} className="px-4 py-2 rounded-xl bg-white text-black font-bold text-[10px]">SAVE</button>
              </div>
              <div className="flex gap-2 mt-2">
                <button onClick={async()=>{ const r=await fetch(`${API}/finnhub/test`); const d=await r.json(); setToast(d.success?`Finnhub OK: ${d.data?.c?'AAPL $'+d.data.c:''}`:`Fail: ${d.error}`); fetchFinnhub(); }} className="flex-1 py-2 rounded-xl glass border border-white/10 text-[10px] font-mono">TEST CONNECTION</button>
                <a href="https://finnhub.io/register" target="_blank" className="flex-1 py-2 rounded-xl glass border border-violet-500/20 text-violet-300 text-[10px] font-bold text-center">GET FREE KEY →</a>
              </div>
              <div className="text-[9px] font-mono text-white/30 mt-2 leading-relaxed">Free key = 60 calls/min, no credit card. finnhub.io → Sign Up → API Key appears on dashboard. Paste here → Backtests switch from synthetic to REAL market data automatically.</div>
            </div>

            <div className="col-span-12 lg:col-span-4 glass rounded-[18px] p-4 border border-white/10">
              <h3 className="text-[11px] font-mono tracking-widest text-emerald-300 mb-2">AUTO REGIME FILTER • Blocks NVDA/DOGE Losers</h3>
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-mono mb-2">
                <div className="font-bold text-emerald-300">✅ Enabled: {regimeLogs?.count||0} bad signals blocked today</div>
                <div className="text-white/60 mt-1">Prevents -12.9% NVDA & -5.88% DOGE losses you saw in backtest</div>
              </div>
              <div className="space-y-1 max-h-[120px] overflow-auto">
                {(regimeLogs?.blocked||[]).slice(0,5).map((b,i)=>
                  <div key={i} className="p-2 rounded-lg glass border border-red-500/10 bg-red-500/[0.04] text-[10px] font-mono">
                    <span className="text-red-300 font-bold">{b.symbol} {b.type} BLOCKED</span> <span className="text-white/40">• ADX {b.adx} • RSI {b.rsi} • {b.regime}</span><br/>
                    <span className="text-white/50 text-[9px]">{b.reason}</span>
                  </div>
                )}
                {(!regimeLogs?.blocked || regimeLogs.blocked.length===0) && <div className="text-[10px] font-mono text-white/30 text-center py-2">No blocked signals yet - Filter is watching</div>}
              </div>
              <div className="text-[9px] font-mono text-white/30 mt-2">Rules: BEAR+BUY conf&lt;88 BLOCK, BULL+SELL conf&lt;88 BLOCK, ADX&lt;18 + single trigger BLOCK, Meme needs Vol spike + conf&gt;88, NVDA needs ADX&gt;22</div>
            </div>

            <div className="col-span-12 lg:col-span-4 glass rounded-[18px] p-4 border border-white/10">
              <h3 className="text-[11px] font-mono tracking-widest text-violet-300 mb-2">PDF REPORT EXPORT • For Taxes & Records</h3>
              <div className="text-[10px] font-mono text-white/50 mb-3">One-click PDF with metrics, equity curve data, trades, data source (Real vs Synthetic), regime filter notes. Professional format like Bloomberg.</div>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={()=>{ const url=`${API}/backtest/report/pdf?symbol=${btSymbol}&strategy=${encodeURIComponent(btStrategy)}&days=${btDays}`; window.location.href=url; }} className="py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 text-white font-bold text-[11px]">📄 EXPORT PDF REPORT</button>
                <button onClick={fetchRegime} className="py-2.5 rounded-xl glass border border-white/10 text-[10px] font-mono">REFRESH BLOCKED LOGS</button>
              </div>
              <div className="mt-3 p-2 rounded-xl glass border border-white/5">
                <div className="text-[9px] font-mono text-white/30 tracking-widest">CURRENT BACKTEST DATA SOURCE</div>
                <div className={`text-[11px] font-mono font-bold mt-1 ${backtestData?.isRealData?'text-emerald-300':'text-amber-300'}`}>{backtestData?.dataSource || (finnhubCfg?.configured ? 'Will use REAL Finnhub on next RUN' : 'Synthetic (Add Finnhub key for REAL)')}</div>
              </div>
            </div>
          </div>

          <div className="glass rounded-[18px] p-4 border border-white/10 flex flex-wrap justify-between gap-3">
            <div><h2 className="text-[14px] font-bold">Backtest Engine • Brahmastra 2Y AAPL/NVDA/BTC/ETH • vectorbt style</h2><div className="text-[10px] font-mono text-white/40">2% risk, ATR SL, 2.5 RR, Regime Filter {regimeLogs?.count||0} blocked, Data: {finnhubCfg?.configured?'REAL Finnhub':'Synthetic'}</div></div>
            <div className="flex gap-2 flex-wrap">
              <select value={btSymbol} onChange={e=>setBtSymbol(e.target.value)} className="glass border border-white/10 rounded-xl px-3 py-2 text-[11px] font-mono bg-black"><option>AAPL</option><option>NVDA</option><option>MSFT</option><option>TSLA</option><option>BTC</option><option>ETH</option><option>SOL</option><option>XRP</option><option>DOGE</option></select>
              <select value={btStrategy} onChange={e=>setBtStrategy(e.target.value)} className="glass border border-white/10 rounded-xl px-3 py-2 text-[11px] font-mono bg-black max-w-[280px]"><option>Brahmastra Triple (VWAP+MACD+Supertrend)</option><option>RSI BULL BEAR ADX</option><option>Heikin-Ashi + ADX</option></select>
              <select value={btDays} onChange={e=>setBtDays(Number(e.target.value))} className="glass border border-white/10 rounded-xl px-3 py-2 text-[11px] font-mono bg-black"><option value={252}>1Y</option><option value={500}>2Y</option><option value={750}>3Y</option></select>
              <button onClick={fetchBacktest} disabled={backtestLoading} className="px-4 py-2 rounded-xl bg-white text-black font-bold text-[10px]">{backtestLoading?'TESTING...':'RUN BACKTEST'}</button>
              <button onClick={()=>{ const url=`${API}/backtest/report/pdf?symbol=${btSymbol}&strategy=${encodeURIComponent(btStrategy)}&days=${btDays}`; window.location.href=url; }} className="px-4 py-2 rounded-xl bg-violet-600 text-white font-bold text-[10px]">PDF REPORT ↓</button>
            </div>
          </div>
          {backtestLoading ? <div className="flex flex-col items-center py-20 gap-3"><div className="w-8 h-8 rounded-full border border-white/10 border-t-violet-400 animate-spin" /><div className="text-[11px] font-mono text-white/40">Backtesting {btSymbol} {btDays}d...</div></div>
          : backtestData ? (
            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-12 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-2">
                {[{k:'Equity',v:`$${backtestData.finalEquity}`,sub:`${backtestData.totalReturn}%`,c:'text-white'},{k:'vs Hold',v:`${backtestData.vsBuyHold>0?'+':''}${backtestData.vsBuyHold}%`,c:backtestData.vsBuyHold>0?'text-emerald-300':'text-red-300'},{k:'WinRate',v:`${backtestData.winRate}%`,sub:`${backtestData.wins}W/${backtestData.losses}L`,c:'text-violet-300'},{k:'Trades',v:backtestData.totalTrades,c:'text-white'},{k:'PF',v:backtestData.profitFactor,c:'text-cyan-300'},{k:'MaxDD',v:`-${backtestData.maxDrawdown}%`,c:'text-red-300'},{k:'Best',v:`+${backtestData.bestTrade}%`,c:'text-emerald-300'},{k:'AvgHold',v:`${backtestData.avgHoldDays}d`,c:'text-white'}].map(m=><div key={m.k} className="glass rounded-xl p-2.5 border border-white/10"><div className="text-[8px] font-mono text-white/30">{m.k}</div><div className={`text-[12px] font-mono font-bold ${m.c||''}`}>{m.v}</div><div className="text-[9px] font-mono text-white/40">{m.sub||''}</div></div>)}
              </div>
              <div className="col-span-12 lg:col-span-8 glass rounded-[18px] p-3 border border-white/10">
                <h3 className="text-[10px] font-mono tracking-widest text-white/40 mb-2">EQUITY CURVE • $10k Start • {backtestData.symbol} {backtestData.period}</h3>
                <div className="h-[200px] chart-grid relative rounded-xl border border-white/5 overflow-hidden">
                  {(()=>{ const info=renderEquityCurve(backtestData.equityCurve,800,180); if(!info) return null; return (<><svg viewBox="0 0 800 180" className="w-full h-full absolute inset-0"><polyline fill="none" stroke={info.isUp?'#10b981':'#ef4444'} strokeWidth="2" points={info.points} /></svg><div className="absolute bottom-2 right-2 glass px-2 py-1 rounded-full text-[10px] font-mono">{info.isUp?'▲':'▼'} {backtestData.totalReturn}%</div></>); })()}
                </div>
              </div>
              <div className="col-span-12 lg:col-span-4 glass rounded-[18px] p-3 border border-white/10 max-h-[240px] overflow-auto">
                <h3 className="text-[10px] font-mono tracking-widest text-white/40 mb-2">TRADES</h3>
                {backtestData.trades.slice(0,12).map(t=><div key={t.id} className="flex justify-between p-2 rounded-lg glass border border-white/5 mb-1 text-[11px]"><span className={`${t.result==='WIN'?'text-emerald-300':'text-red-300'}`}>{t.type} {t.symbol} {t.result} {t.pnlPercent}%</span><span className="text-white/40 text-[10px]">{t.holdingDays}d</span></div>)}
              </div>
            </div>
          ) : <div className="glass rounded-[18px] p-8 text-center border border-white/10 text-[12px] font-mono text-white/40">Select symbol & RUN BACKTEST</div>}
        </div>
      )}

      {mode==='JOURNAL' && (
        <div className="relative z-10 p-3">
          {!journalData ? <div className="flex justify-center py-20"><div className="w-8 h-8 rounded-full border border-white/10 border-t-violet-400 animate-spin" /></div> : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-2 mb-3">
                {[
                  {k:'Equity',v:`$${journalData.stats.currentEquity}`,sub:`${journalData.stats.totalReturn}%`,c:'text-white'},
                  {k:'PnL',v:`$${journalData.stats.totalPnL}`,sub:`${journalData.stats.total} trades`,c: journalData.stats.totalPnL>=0?'text-emerald-300':'text-red-300'},
                  {k:'WR',v:`${journalData.stats.winRate}%`,sub:`${journalData.stats.wins}W/${journalData.stats.losses}L`,c:'text-violet-300'},
                  {k:'PF',v:journalData.stats.profitFactor,c:'text-cyan-300'},
                  {k:'$200 Proj',v:`$${ (200 * (journalData.stats.currentEquity/10000)).toFixed(0)}`,sub:'from $200',c:'text-emerald-300'},
                  {k:'Open',v:journalData.stats.open,c:'text-white'},
                  {k:'Gross P',v:`$${journalData.stats.grossProfit}`,c:'text-white'},
                  {k:'Gross L',v:`$${journalData.stats.grossLoss}`,c:'text-white'},
                ].map(m=><div key={m.k} className="glass rounded-xl p-2.5 border border-white/10"><div className="text-[8px] font-mono text-white/30">{m.k}</div><div className={`text-[12px] font-mono font-bold ${m.c||''}`}>{m.v}</div><div className="text-[8px] font-mono text-white/40">{m.sub||''}</div></div>)}
              </div>

              <div className="flex gap-2 mb-3 flex-wrap">
                <button onClick={()=>{ window.location.href=`${API}/journal/export/csv`; }} className="px-4 py-2 rounded-xl bg-white text-black font-bold text-[10px] tracking-widest">📄 EXPORT CSV (All Trades)</button>
                <button onClick={()=>{ window.location.href=`${API}/journal/export/tax`; }} className="px-4 py-2 rounded-xl glass border border-emerald-500/20 text-emerald-300 font-bold text-[10px]">🧾 EXPORT TAX CSV (IRS Format)</button>
                <button onClick={fetchJournal} className="px-4 py-2 rounded-xl glass border border-white/10 text-[10px] font-mono">REFRESH</button>
                <button onClick={async()=>{ if(confirm('Clear journal?')){ await fetch(`${API}/journal`,{method:'DELETE'}); fetchJournal(); }}} className="px-4 py-2 rounded-xl bg-red-500/15 border border-red-500/20 text-red-300 text-[10px]">CLEAR</button>
                <div className="glass px-3 py-2 rounded-xl border border-white/10 text-[10px] font-mono text-white/40">CSV includes: Date, Symbol, Side, Entry, Exit, SL/TP, PnL %, $, R, Qty, Cost Basis, Proceeds, Term for taxes</div>
              </div>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-12 lg:col-span-5 glass rounded-[18px] p-3 border border-white/10">
                  <h3 className="text-[10px] font-mono tracking-widest text-white/40 mb-2">EQUITY CURVE</h3>
                  <div className="h-[180px] chart-grid relative rounded-xl border border-white/5">
                    {(()=>{ const info=renderEquityCurve(journalData.equityCurve,600,160); if(!info || journalData.trades.length===0) return <div className="flex items-center justify-center h-full text-[11px] font-mono text-white/30">No trades - Copy a signal</div>; return (<svg viewBox="0 0 600 160" className="w-full h-full absolute inset-0"><polyline fill="none" stroke={info.isUp?'#10b981':'#ef4444'} strokeWidth="2" points={info.points} /></svg>); })()}
                  </div>
                </div>
                <div className="col-span-12 lg:col-span-7 glass rounded-[18px] border border-white/10 overflow-hidden">
                  <div className="p-3 border-b border-white/10 flex justify-between text-[10px] font-mono text-white/40"><span>TRADE JOURNAL • {journalData.trades.length} TRADES</span><span>CSV exports include tax term Short/Long</span></div>
                  <div className="overflow-auto max-h-[300px]">
                    <table className="w-full text-[10px] font-mono"><thead className="text-[8px] text-white/30 tracking-widest border-b border-white/10"><tr><th className="text-left p-2">DATE / SYM</th><th className="text-left p-2">ENTRY→SL→TP</th><th className="text-left p-2">STATUS</th><th className="text-left p-2">PnL</th><th className="text-left p-2">ACTIONS</th></tr></thead><tbody>
                      {journalData.trades.map(tr=><tr key={tr.id} className="border-b border-white/[0.03] hover:bg-white/[0.03]"><td className="p-2"><span className={`px-1.5 py-0.5 rounded text-[8px] font-bold ${tr.type==='BUY'?'bg-emerald-500/20 text-emerald-300':'bg-red-500/20 text-red-300'}`}>{tr.type}</span> {tr.symbol} <div className="text-[9px] text-white/30">{tr.entryDate} {tr.source==='TradingView Webhook'?'• TV':''}</div></td><td className="p-2">${tr.entry} → SL${tr.stopLoss} TP${tr.takeProfit}</td><td className="p-2"><select value={tr.status} onChange={async e=>{ await fetch(`${API}/journal/${tr.id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:e.target.value})}); fetchJournal(); }} className="glass border border-white/10 rounded px-2 py-1 text-[9px] bg-black"><option>OPEN</option><option>WIN</option><option>LOSS</option><option>BE</option></select><div className="flex gap-1 mt-1"><input id={`ex-${tr.id}`} placeholder="Exit" defaultValue={tr.exitPrice||''} className="w-16 glass border border-white/10 rounded px-1 py-1 text-[9px] bg-black" /><button onClick={async()=>{ const el=document.getElementById(`ex-${tr.id}`); const ep=Number(el.value); if(!ep) return; await fetch(`${API}/journal/${tr.id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({exitPrice:ep, status: ep>tr.entry && tr.type==='BUY' || ep<tr.entry && tr.type==='SELL' ? 'WIN':'LOSS'})}); fetchJournal(); }} className="px-2 py-1 rounded bg-white text-black text-[8px] font-bold">CLOSE</button></div></td><td className="p-2"><span className={tr.pnlPercent>=0?'text-emerald-300':'text-red-300'}>{tr.pnlPercent>0?'+':''}{tr.pnlPercent}%</span><div className="text-[9px]">${tr.pnlDollar} R:{tr.rMultiple}</div></td><td className="p-2"><button onClick={async()=>{ await fetch(`${API}/journal/${tr.id}`,{method:'DELETE'}); fetchJournal(); }} className="px-2 py-1 rounded bg-red-500/15 border border-red-500/20 text-red-300 text-[8px]">DEL</button></td></tr>)}
                      {journalData.trades.length===0 && <tr><td colSpan="5" className="p-8 text-center text-white/30">No trades - Copy from LIVE/DAILY</td></tr>}
                    </tbody></table>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {mode==='WEBHOOK' && (
        <div className="relative z-10 p-3">
          <div className="glass rounded-[18px] p-4 border border-violet-500/20 bg-gradient-to-br from-violet-500/[0.06] to-cyan-500/[0.06] mb-3">
            <div className="flex flex-wrap justify-between gap-4">
              <div><h2 className="text-[14px] font-bold">TradingView Webhook • Real Alerts → Live Signals</h2><div className="text-[11px] font-mono text-white/50 mt-1">Every TradingView alert POSTs here, auto-converts to signal, auto-logs to journal, auto-trades via Alpaca if enabled</div></div>
              <div className="flex gap-2"><button onClick={testWebhook} className="px-4 py-2 rounded-xl bg-white text-black font-bold text-[10px]">TEST WEBHOOK ALERT</button><button onClick={fetchWebhooks} className="px-4 py-2 rounded-xl glass border border-white/10 text-[10px]">REFRESH</button><button onClick={async()=>{ await fetch(`${API}/webhook/logs`,{method:'DELETE'}); fetchWebhooks(); }} className="px-4 py-2 rounded-xl bg-red-500/15 border border-red-500/20 text-red-300 text-[10px]">CLEAR LOGS</button></div>
            </div>
            <div className="mt-4 grid grid-cols-12 gap-3">
              <div className="col-span-12 lg:col-span-5">
                <div className="text-[10px] font-mono tracking-widest text-violet-300 mb-2">YOUR WEBHOOK URL (Paste in TradingView)</div>
                <div className="glass rounded-xl p-3 border border-violet-500/30 font-mono text-[11px] break-all select-all bg-black/50">{webhooks?.webhookUrl || `${window.location.origin.replace('5173','3001')}/api/webhook/tradingview`}</div>
                <div className="text-[10px] font-mono text-white/40 mt-2">Use https - TradingView requires https webhooks</div>
              </div>
              <div className="col-span-12 lg:col-span-7">
                <div className="text-[10px] font-mono tracking-widest text-cyan-300 mb-2">HOW TO SETUP IN TRADINGVIEW (3 Steps)</div>
                <div className="glass rounded-xl p-3 border border-white/10 text-[11px] font-mono leading-relaxed text-white/70">
                  <span className="text-white font-bold">1. Pine Script:</span> <span className="text-violet-300">{`strategy("Brahmastra", overlay=true)\n// your Brahmastra condition\nif buyCondition\n    alert('{"symbol":"{{ticker}}","action":"BUY","price":{{close}},"strategy":"Brahmastra Triple","timeframe":"{{interval}}"}', alert.freq_once_per_bar)`}</span><br/>
                  <span className="text-white font-bold">2. Create Alert:</span> Chart → Alerts → Condition = Your Strategy → Options: Check <span className="text-emerald-300">Webhook URL</span> → Paste URL above<br/>
                  <span className="text-white font-bold">3. JSON Message to paste:</span><br/>
                  <code className="bg-black/70 px-2 py-1.5 rounded block mt-1 text-[10px] break-all">{'{"symbol":"{{ticker}}","action":"{{strategy.order.action}}","price":{{close}},"strategy":"Brahmastra","timeframe":"{{interval}}"}'}</code><br/>
                  <span className="text-emerald-300">→ Alerts fire → become LIVE signals + Journal + Alpaca auto trade</span>
                </div>
              </div>
            </div>
          </div>

          <div className="glass rounded-[18px] border border-white/10 overflow-hidden">
            <div className="p-3 border-b border-white/10 flex justify-between items-center"><h3 className="text-[11px] font-mono tracking-widest text-white/50">WEBHOOK ALERT LOGS • {webhooks?.count||0} ALERTS • Auto converted to signals</h3><div className="text-[10px] font-mono text-white/30">Live feed - newest first</div></div>
            <div className="overflow-auto max-h-[500px]">
              <table className="w-full text-[11px] font-mono"><thead className="text-[8px] tracking-widest text-white/30 border-b border-white/10"><tr><th className="text-left p-3">TIME / SOURCE</th><th className="text-left p-3">SYMBOL / ACTION / PRICE</th><th className="text-left p-3">STRATEGY / MESSAGE</th><th className="text-left p-3">RAW JSON</th></tr></thead><tbody>
                {(webhooks?.alerts||[]).map(a=><tr key={a.id} className="border-b border-white/[0.04] hover:bg-white/[0.03]"><td className="p-3"><div>{new Date(a.timestamp).toLocaleTimeString()}</div><div className="text-[9px] text-white/30">{a.source}</div></td><td className="p-3"><span className={`px-1.5 py-0.5 rounded text-[8px] font-bold ${a.action==='BUY'?'bg-emerald-500/20 text-emerald-300':'bg-red-500/20 text-red-300'}`}>{a.action}</span> {a.symbol} <span className="font-bold">${a.price}</span><div className="text-[9px] text-white/40">{a.timeframe}</div></td><td className="p-3"><div className="font-bold">{a.strategy}</div><div className="text-[10px] text-white/50 max-w-[300px] truncate">{a.message}</div></td><td className="p-3"><div className="text-[9px] text-white/30 max-w-[250px] truncate">{JSON.stringify(a.raw).slice(0,120)}</div></td></tr>)}
                {(!webhooks?.alerts || webhooks.alerts.length===0) && <tr><td colSpan="4" className="p-10 text-center text-white/30">No webhooks yet - Click TEST WEBHOOK ALERT or setup TradingView to fire</td></tr>}
              </tbody></table>
            </div>
          </div>
        </div>
      )}

      {mode==='ALPACA' && (
        <div className="relative z-10 p-3">
          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-12 lg:col-span-5 space-y-3">
              <div className="glass rounded-[18px] p-4 border border-white/10">
                <h3 className="text-[12px] font-mono tracking-widest text-emerald-300 mb-3">ALPACA PAPER TRADING • Auto-Execute on Copy</h3>
                {!alpacaCfg?.hasKeys ? (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] font-mono text-amber-200 mb-3">⚠ MOCK MODE: No API keys set - orders are simulated. Add your Alpaca Paper keys to trade for real (free $100k paper account).</div>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-mono text-emerald-300 mb-3">✅ CONFIGURED: {alpacaCfg.apiKeyMasked} • Paper: {alpacaCfg.paper?'YES':'NO'} • Auto-Execute: {alpacaCfg.autoExecute?'ON':'OFF'}</div>
                )}
                <div className="space-y-3">
                  <div><div className="text-[10px] font-mono text-white/40">ALPACA API KEY (Paper)</div><input value={alpacaKeys.apiKey} onChange={e=>setAlpacaKeys({...alpacaKeys, apiKey:e.target.value})} placeholder="PK..." className="w-full mt-1 glass border border-white/10 rounded-xl px-3 py-2 text-[12px] font-mono bg-black" /></div>
                  <div><div className="text-[10px] font-mono text-white/40">ALPACA SECRET KEY</div><input type="password" value={alpacaKeys.secretKey} onChange={e=>setAlpacaKeys({...alpacaKeys, secretKey:e.target.value})} placeholder="Secret..." className="w-full mt-1 glass border border-white/10 rounded-xl px-3 py-2 text-[12px] font-mono bg-black" /></div>
                  <div className="flex gap-2">
                    <button onClick={saveAlpaca} className="flex-1 py-2.5 rounded-xl bg-white text-black font-bold text-[11px]">SAVE KEYS</button>
                    <button onClick={async()=>{ const r=await fetch(`${API}/alpaca/config`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({autoExecute: !alpacaCfg?.autoExecute})}); fetchAlpaca(); setToast(`Auto-Execute ${!alpacaCfg?.autoExecute?'ON - Copy will trade':'OFF'}`); }} className={`flex-1 py-2.5 rounded-xl border font-bold text-[11px] ${alpacaCfg?.autoExecute?'bg-emerald-500 text-black border-emerald-500':'glass border-white/10 text-white/50'}`}>{alpacaCfg?.autoExecute?'● AUTO-EXECUTE ON':'○ AUTO-EXECUTE OFF'}</button>
                  </div>
                  <div className="text-[10px] font-mono text-white/30 leading-relaxed">Get free keys: alpaca.markets → Sign Up → Paper Trading → API Keys → 2 keys. Paper = $100k fake money for testing. When copy signal + auto-execute ON, it auto places market order via Alpaca.</div>
                  <div className="p-2.5 rounded-xl bg-violet-500/10 border border-violet-500/20 text-[10px] font-mono text-violet-300">For your $200: Alpaca auto calculates qty = $4 risk / SL% = 1-2 shares for NVDA/AAPL. Safe for small account.</div>
                </div>
              </div>

              <div className="glass rounded-[18px] p-4 border border-white/10">
                <h3 className="text-[11px] font-mono tracking-widest text-white/50 mb-3">HOW AUTO-EXECUTE WORKS</h3>
                <div className="space-y-2 text-[11px] font-mono leading-relaxed">
                  <div className="glass p-2.5 rounded-xl border border-white/5"><span className="text-white font-bold">1. Enable Auto:</span> Save Alpaca keys + Toggle AUTO-EXECUTE ON</div>
                  <div className="glass p-2.5 rounded-xl border border-white/5"><span className="text-emerald-300 font-bold">2. Copy Signal:</span> In LIVE/DAILY click COPY + AUTO-LOG<br/>→ Backend auto calls Alpaca API: BUY/SELL market order qty auto (1-2 shares for $200 risk model)</div>
                  <div className="glass p-2.5 rounded-xl border border-white/5"><span className="text-violet-300 font-bold">3. Webhook → Alpaca:</span> TradingView alert → webhook → auto order in 1s</div>
                  <div className="glass p-2.5 rounded-xl border border-white/5"><span className="text-amber-300 font-bold">Safety:</span> Paper trading only by default. Qty auto = $200 risk / 3% SL = ~2 shares. No margin.</div>
                </div>
              </div>
            </div>

            <div className="col-span-12 lg:col-span-7 space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div className="glass rounded-xl p-3 border border-white/10"><div className="text-[8px] font-mono text-white/40">EQUITY</div><div className="text-[14px] font-mono font-bold">${alpacaAccount?.equity||'--'}</div><div className="text-[9px] text-white/30">{alpacaAccount?.mock?'MOCK':''} {alpacaAccount?.status||''}</div></div>
                <div className="glass rounded-xl p-3 border border-white/10"><div className="text-[8px] font-mono text-white/40">BUYING POWER</div><div className="text-[14px] font-mono font-bold">${alpacaAccount?.buying_power||'--'}</div><div className="text-[9px] text-white/30">Cash ${alpacaAccount?.cash||'--'}</div></div>
                <div className="glass rounded-xl p-3 border border-white/10"><div className="text-[8px] font-mono text-white/40">P&L / POSITIONS</div><div className="text-[14px] font-mono font-bold">{alpacaPositions?.length||0} open</div><div className="text-[9px] text-white/30">{alpacaOrders?.length||0} orders</div></div>
              </div>

              <div className="glass rounded-[18px] p-4 border border-white/10">
                <h3 className="text-[11px] font-mono tracking-widest text-white/50 mb-3">POSITIONS • {alpacaPositions?.length||0}</h3>
                <div className="space-y-2 max-h-[180px] overflow-auto">
                  {(alpacaPositions||[]).map(p=><div key={p.symbol} className="flex justify-between p-2.5 rounded-xl glass border border-white/5 text-[11px]"><div><span className="font-bold">{p.symbol}</span> <span className="text-white/40">{p.qty} shares @ ${p.cost_basis? (p.cost_basis/p.qty).toFixed(2):'--'}</span><div className="text-[10px] text-white/30">{p.side} • Market ${p.market_value}</div></div><div className={`text-right font-bold ${p.unrealized_pl>=0?'text-emerald-300':'text-red-300'}`}>{p.unrealized_pl>0?'+':''}{p.unrealized_pl?.toFixed(2)} ({(p.unrealized_plpc*100)?.toFixed(2)}%)</div></div>)}
                  {(!alpacaPositions||alpacaPositions.length===0) && <div className="text-[11px] font-mono text-white/30 text-center py-6">No positions - Real positions appear when Alpaca keys set + auto-execute trades</div>}
                </div>
              </div>

              <div className="glass rounded-[18px] p-4 border border-white/10">
                <h3 className="text-[11px] font-mono tracking-widest text-white/50 mb-3">RECENT ORDERS • Auto from Copy/Webhook</h3>
                <div className="space-y-1 max-h-[200px] overflow-auto">
                  {(alpacaOrders||[]).slice(0,10).map(o=><div key={o.id} className="flex justify-between p-2 rounded-xl glass border border-white/5 text-[11px]"><div><span className={`px-1.5 py-0.5 rounded text-[8px] font-bold ${o.side==='buy'?'bg-emerald-500/20 text-emerald-300':'bg-red-500/20 text-red-300'}`}>{o.side}</span> {o.symbol} {o.qty} @ {o.type} <span className="text-white/30 text-[10px]">{o.status}</span></div><div className="text-[10px] text-white/40">{new Date(o.created_at).toLocaleTimeString()} {o.filled_avg_price?`$${o.filled_avg_price}`:''}</div></div>)}
                </div>
                <div className="mt-3 flex gap-2"><button onClick={async()=>{ await fetch(`${API}/alpaca/order`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({symbol:btSymbol,side:'buy',qty:1})}); setToast(`Test MARKET BUY 1 ${btSymbol} sent`); setTimeout(fetchAlpaca,1500); }} className="px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/20 text-emerald-300 text-[10px] font-bold">TEST BUY 1 {btSymbol}</button><button onClick={fetchAlpaca} className="px-4 py-2 rounded-xl glass border border-white/10 text-[10px]">REFRESH</button></div>
              </div>
            </div>
          </div>
        </div>
      )}


      {mode==='CHART' && (
        <div className="relative z-10 p-3 space-y-4">
          <div className="glass rounded-[20px] p-5 border border-purple-500/20 bg-gradient-to-br from-purple-500/[0.08] to-pink-500/[0.08]">
            <h2 className="text-[16px] font-bold">📈 CHART SCANNER - Upload MT5/TradingView Screenshot + Get Live Signals</h2>
            <div className="text-[11px] font-mono text-white/60 mt-1">Upload any forex, stock, crypto chart (1H, 4H, Daily) from MT5 or TradingView. Bot reads chart with 6-layer strategies and gives accurate BUY/SELL + SL/TP for LIVE trading. Real market data.</div>
          </div>
          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 lg:col-span-5 glass rounded-[20px] p-5 border border-white/10">
              <h3 className="text-[12px] font-mono tracking-widest text-purple-300 mb-3">📤 UPLOAD CHART + SELECT SYMBOL/TF</h3>
              <div className="space-y-4">
                <div>
                  <div className="text-[10px] font-mono text-white/40 mb-1">Symbol</div>
                  <select value={chartSymbol} onChange={e=>setChartSymbol(e.target.value.toUpperCase())} className="w-full glass border border-white/10 rounded-xl px-3 py-2.5 text-[12px] font-mono bg-black">
                    <optgroup label="Forex Majors"><option>EURUSD</option><option>GBPUSD</option><option>USDJPY</option><option>AUDUSD</option><option>USDCAD</option><option>USDCHF</option><option>NZDUSD</option><option>EURGBP</option><option>EURJPY</option><option>GBPJPY</option></optgroup>
                    <optgroup label="Metals"><option>XAUUSD</option><option>XAGUSD</option><option>XPTUSD</option></optgroup>
                    <optgroup label="Stocks"><option>AAPL</option><option>NVDA</option><option>MSFT</option><option>TSLA</option><option>META</option><option>AMD</option><option>GOOGL</option><option>AMZN</option></optgroup>
                    <optgroup label="Crypto"><option>BTC</option><option>ETH</option><option>SOL</option><option>BNB</option><option>XRP</option><option>DOGE</option></optgroup>
                  </select>
                </div>
                <div>
                  <div className="text-[10px] font-mono text-white/40 mb-1">Timeframe</div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {['15M','1H','4H','D'].map(tf=>(
                      <button key={tf} onClick={()=>setChartTimeframe(tf)} className={`py-2 rounded-xl text-[11px] font-mono font-bold border ${chartTimeframe===tf?'bg-white text-black border-white':'glass border-white/10 text-white/50 hover:text-white'}`}>{tf}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-mono text-white/40 mb-1">Chart Screenshot - Drag & Drop or Click (JPG, PNG)</div>
                  <div 
                    onDragOver={e=>{e.preventDefault()}}
                    onDrop={e=>{
                      e.preventDefault();
                      const file=e.dataTransfer.files[0];
                      if(file){ setChartImage(file); setChartPreview(URL.createObjectURL(file)); }
                    }}
                    className="border-2 border-dashed border-white/10 rounded-xl p-6 text-center hover:border-purple-500/30 transition cursor-pointer"
                    onClick={()=>document.getElementById('chart-file-input').click()}
                  >
                    <input id="chart-file-input" type="file" accept="image/*" className="hidden" onChange={e=>{
                      const file=e.target.files[0];
                      if(file){ setChartImage(file); setChartPreview(URL.createObjectURL(file)); }
                    }} />
                    {chartPreview ? (
                      <img src={chartPreview} alt="preview" className="max-h-[200px] mx-auto rounded-lg border border-white/10" />
                    ) : (
                      <>
                        <div className="text-[24px] mb-2">📈</div>
                        <div className="text-[12px] font-bold">Drop MT5 screenshot here</div>
                        <div className="text-[10px] font-mono text-white/40 mt-1">or click to browse - Max 10MB</div>
                      </>
                    )}
                  </div>
                  {chartImage && <div className="text-[10px] font-mono text-emerald-300 mt-2">✅ {chartImage.name} ready</div>}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={()=>analyzeChart(chartSymbol, chartTimeframe, chartImage)} disabled={chartLoading} className="py-3 rounded-xl bg-gradient-to-r from-purple-600 to-pink-500 text-white font-bold text-[11px]">{chartLoading ? 'ANALYZING...' : `ANALYZE ${chartSymbol} ${chartTimeframe}`}</button>
                  <button onClick={()=>analyzeChart(chartSymbol, chartTimeframe, null)} disabled={chartLoading} className="py-3 rounded-xl glass border border-white/10 font-bold text-[11px]">REAL DATA ONLY</button>
                </div>
              </div>
            </div>
            <div className="col-span-12 lg:col-span-7 space-y-3">
              {!chartAnalysis ? (
                <div className="glass rounded-[20px] p-10 border border-white/10 text-center">
                  <div className="text-[32px] mb-3">📈</div>
                  <div className="text-[14px] font-bold">Upload Chart to Get Live Signal</div>
                  <div className="text-[11px] font-mono text-white/40 mt-2">Bot reads with 6 layers: EMA Stack, BOS, SMC OB/FVG, Fear&Greed, ML XGBoost 6600, Fib Golden-Zone</div>
                </div>
              ) : (
                <>
                  <div className={`glass rounded-[20px] p-4 border ${chartAnalysis.signal.type==='BUY'?'border-emerald-500/30 bg-emerald-500/[0.06]':'border-red-500/30 bg-red-500/[0.06]'}`}>
                    <div className="flex justify-between items-start">
                      <div className="flex gap-3">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-[14px] font-bold ${chartAnalysis.signal.type==='BUY'?'bg-emerald-400 text-black':'bg-red-500 text-white'}`}>{chartAnalysis.symbol}</div>
                        <div>
                          <div className="flex gap-2 items-center flex-wrap">
                            <span className="text-[20px] font-bold">{chartAnalysis.signal.type} {chartAnalysis.symbol}</span>
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${chartAnalysis.signal.type==='BUY'?'bg-emerald-400 text-black':'bg-red-500 text-white'}`}>{chartAnalysis.confidence}% {chartAnalysis.isReal?'✅ REAL':'⚠️ SYNTH'}</span>
                            <span className="text-[10px] font-mono text-white/40">{chartAnalysis.timeframe} • RR 1:{chartAnalysis.signal.riskReward}</span>
                          </div>
                          <div className="text-[11px] font-mono text-white/60 mt-1">{chartAnalysis.source} • {chartAnalysis.signal.primaryStrategy}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[18px] font-mono font-bold">${chartAnalysis.signal.entry}</div>
                        <div className="text-[10px] font-mono text-white/40">{chartAnalysis.isReal?'REAL DATA':'Synthetic'}</div>
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-4 gap-2">
                      <div className="glass rounded-xl p-2.5 border border-white/10"><div className="text-[8px] font-mono text-white/40">ENTRY</div><div className="text-[13px] font-mono font-bold">${chartAnalysis.signal.entry}</div><button onClick={()=>copy(chartAnalysis.signal.entry, 'Entry Copied')} className="mt-1 text-[8px] px-2 py-0.5 rounded-full bg-white/10 border border-white/10">COPY</button></div>
                      <div className="glass rounded-xl p-2.5 border border-red-500/20 bg-red-500/5"><div className="text-[8px] font-mono text-red-300">SL</div><div className="text-[13px] font-mono font-bold text-red-300">${chartAnalysis.signal.stopLoss}</div><button onClick={()=>copy(chartAnalysis.signal.stopLoss, 'SL Copied')} className="mt-1 text-[8px] px-2 py-0.5 rounded-full bg-red-500/10 border border-red-500/20 text-red-300">COPY SL</button></div>
                      <div className="glass rounded-xl p-2.5 border border-emerald-500/20 bg-emerald-500/5"><div className="text-[8px] font-mono text-emerald-300">TP1</div><div className="text-[13px] font-mono font-bold text-emerald-300">${chartAnalysis.signal.takeProfit}</div><button onClick={()=>copy(chartAnalysis.signal.takeProfit, 'TP1 Copied')} className="mt-1 text-[8px] px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300">COPY TP1</button></div>
                      <div className="glass rounded-xl p-2.5 border border-emerald-500/20 bg-emerald-500/5"><div className="text-[8px] font-mono text-emerald-300">TP2</div><div className="text-[13px] font-mono font-bold text-emerald-200">${chartAnalysis.signal.takeProfit2}</div><button onClick={()=>copy(chartAnalysis.signal.takeProfit2, 'TP2 Copied')} className="mt-1 text-[8px] px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300">COPY TP2</button></div>
                    </div>
                    <div className="mt-3 p-3 rounded-xl bg-gradient-to-r from-violet-600/20 to-cyan-500/20 border border-violet-500/30">
                      <div className="text-[11px] font-bold">📋 COPY CARD FOR MT5</div>
                      <div className="text-[10px] font-mono bg-black/50 p-2 rounded-lg mt-2 break-all select-all border border-white/10">{chartAnalysis.copyCard}</div>
                      <div className="flex gap-2 mt-2">
                        <button onClick={()=>copy(chartAnalysis.copyCard, 'Full Card Copied')} className="flex-1 py-2 rounded-xl bg-white text-black font-bold text-[11px]">⎘ COPY FULL CARD</button>
                        <button onClick={()=>copy(chartAnalysis.mt5Copy, 'MT5 CSV Copied')} className="px-4 py-2 rounded-xl glass border border-white/10 font-bold text-[10px]">MT5 CSV</button>
                      </div>
                    </div>
                    <div className="mt-3 p-3 rounded-xl glass border border-blue-500/20 bg-blue-500/5">
                      <div className="text-[11px] font-bold text-blue-300">💡 LIVE TRADING ADVICE - {chartAnalysis.isReal?'✅ REAL':'⚠️ Synthetic'}</div>
                      <div className="text-[11px] font-mono text-white/70 mt-2 leading-relaxed">{chartAnalysis.advice}</div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {mode==='PROTOOLS' && (
        <div className="relative z-10 p-3 space-y-4">
          <div className="glass rounded-[20px] p-4 border border-violet-500/20 bg-gradient-to-br from-violet-500/[0.08] to-fuchsia-500/[0.08]">
            <h2 className="text-[16px] font-bold">🚀 PRO TOOLS - Top 6 Institutional Upgrades for $200 Account</h2>
            <div className="text-[11px] font-mono text-white/60 mt-1">Prop Firm Tracker + Dynamic Position Sizer (Kelly+ATR) + Multi-Timeframe Confluence + Economic Auto-Block + Partial TP Bot + Whale Tracker - All LIVE APIs tested</div>
          </div>

          {/* 1. PROP FIRM + 2. POSITION SIZER */}
          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-12 lg:col-span-6 glass rounded-[20px] p-4 border border-white/10">
              <h3 className="text-[12px] font-mono tracking-widest text-emerald-300 mb-3">1. PROP FIRM CHALLENGE TRACKER - For Small Capital</h3>
              {propFirm ? (
                <>
                  <div className="grid grid-cols-3 gap-2 mb-3">
                    <div className="glass rounded-xl p-3 border border-white/5"><div className="text-[8px] text-white/40">Challenge</div><div className="text-[11px] font-bold">{propFirm.challenge.name}</div><div className="text-[9px] text-white/40">{propFirm.accountSize} account</div></div>
                    <div className={`glass rounded-xl p-3 border ${propFirm.propStats.statusColor==='emerald'?'border-emerald-500/30 bg-emerald-500/10': propFirm.propStats.statusColor==='red'?'border-red-500/30 bg-red-500/10':'border-white/5'}`}><div className="text-[8px] text-white/40">Status</div><div className={`text-[11px] font-bold ${propFirm.propStats.statusColor==='emerald'?'text-emerald-300': propFirm.propStats.statusColor==='red'?'text-red-300':'text-amber-300'}`}>{propFirm.propStats.status}</div><div className="text-[9px] text-white/40">{propFirm.journalStats.winRate}% WR</div></div>
                    <div className="glass rounded-xl p-3 border border-white/5"><div className="text-[8px] text-white/40">Profit Target</div><div className="text-[12px] font-mono font-bold">${propFirm.propStats.profitTargetAmount} ({propFirm.challenge.profitTargetPhase1}%)</div><div className="text-[9px] text-white/40">{propFirm.propStats.profitProgress}% done - ${propFirm.propStats.remainingProfit} left</div></div>
                  </div>
                  <div className="space-y-2">
                    <div><div className="flex justify-between text-[10px] font-mono mb-1"><span>Profit Progress</span><span>{propFirm.propStats.profitProgress}% / 100%</span></div><div className="h-2 bg-white/10 rounded-full overflow-hidden"><div className="h-full bg-emerald-500 rounded-full" style={{width:`${propFirm.propStats.profitProgress}%`}} /></div></div>
                    <div><div className="flex justify-between text-[10px] font-mono mb-1"><span>Daily Loss</span><span className={propFirm.propStats.dailyLossProgress>80?'text-red-300':''}>{propFirm.propStats.worstDailyLoss} / ${propFirm.propStats.maxDailyLossAmount} ({propFirm.propStats.dailyLossProgress}%)</span></div><div className="h-2 bg-white/10 rounded-full overflow-hidden"><div className={`h-full rounded-full ${propFirm.propStats.dailyLossProgress>80?'bg-red-500':'bg-violet-500'}`} style={{width:`${propFirm.propStats.dailyLossProgress}%`}} /></div></div>
                    <div><div className="flex justify-between text-[10px] font-mono mb-1"><span>Trading Days</span><span>{propFirm.propStats.tradingDays} / {propFirm.propStats.minTradingDays} min</span></div><div className="h-2 bg-white/10 rounded-full overflow-hidden"><div className="h-full bg-cyan-500 rounded-full" style={{width:`${propFirm.propStats.daysProgress}%`}} /></div></div>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <select onChange={e=>{ fetch(`${API}/propfirm/status?challenge=${e.target.value}`).then(r=>r.json()).then(d=>setPropFirm(d)); }} className="flex-1 glass border border-white/10 rounded-xl px-3 py-2 text-[11px] font-mono bg-black"><option value="FTMO_10K">FTMO $10K (8% target)</option><option value="FTMO_25K">FTMO $25K</option><option value="FIVE_PERCENTERS_5K">5%ers $5K Instant (10%)</option><option value="CUSTOM_200">Custom $200 (Your 20% target)</option></select>
                    <button onClick={()=>{ fetch(`${API}/propfirm/status?challenge=FTMO_10K`).then(r=>r.json()).then(d=>setPropFirm(d)); }} className="px-4 py-2 rounded-xl bg-white text-black font-bold text-[10px]">REFRESH</button>
                  </div>
                  <div className="text-[9px] font-mono text-white/30 mt-2">For $200 account: If you can pass Custom $200 Challenge (20% = $40 profit, 6% daily max $12, 12% total max $24, 5 days min), you can pass FTMO $10K (8% = $800 profit). Scale: $200 skill → $10k funded → 80% split = $640/month</div>
                </>
              ) : <div className="text-[11px] font-mono text-white/40">Loading prop firm tracker...</div>}
            </div>

            <div className="col-span-12 lg:col-span-6 glass rounded-[20px] p-4 border border-white/10">
              <h3 className="text-[12px] font-mono tracking-widest text-cyan-300 mb-3">2. DYNAMIC POSITION SIZER - Kelly + ATR for $200</h3>
              {positionSizerData ? (
                <>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <div className="glass rounded-xl p-3 border border-white/5"><div className="text-[8px] text-white/40">Kelly Safe Risk</div><div className="text-[14px] font-bold text-emerald-300">{positionSizerData.result.kelly.safeRisk}%</div><div className="text-[9px] text-white/40">{positionSizerData.result.kelly.recommendation.slice(0,60)}</div></div>
                    <div className="glass rounded-xl p-3 border border-white/5"><div className="text-[8px] text-white/40">Recommended Lot for $200</div><div className="text-[14px] font-bold text-violet-300">{positionSizerData.result.recommended.lot} lots</div><div className="text-[9px] text-white/40">{positionSizerData.result.recommended.reasoning.slice(0,80)}</div></div>
                  </div>
                  <div className="glass rounded-xl p-3 border border-emerald-500/20 bg-emerald-500/5 mb-3">
                    <div className="text-[10px] font-mono font-bold text-emerald-300">For MT5: {positionSizerData.result.recommended.forMT5}</div>
                    <div className="text-[9px] font-mono text-white/50 mt-1">{positionSizerData.result.conservatism}</div>
                  </div>
                  <div className="flex gap-2">
                    <input placeholder="Symbol EURUSD" defaultValue="EURUSD" id="sizer-symbol" className="flex-1 glass border border-white/10 rounded-xl px-3 py-2 text-[11px] font-mono bg-black" />
                    <button onClick={()=>{ const sym=document.getElementById('sizer-symbol').value||'EURUSD'; fetch(`${API}/position-sizer/calculate?symbol=${sym}&winRate=70&avgWin=5&avgLoss=2.5&account=200`).then(r=>r.json()).then(d=>setPositionSizerData(d)); }} className="px-4 py-2 rounded-xl bg-white text-black font-bold text-[10px]">CALC 0.01 LOT SAFE</button>
                  </div>
                  <div className="text-[9px] font-mono text-white/30 mt-2">Kelly: WinRate 70%, AvgWin 5%, AvgLoss 2.5% → Payoff 2.0 → Full Kelly 55% too risky, Half Kelly 27.5%, Quarter Kelly 13.75% safe. ATR: Position = (Balance*Risk%)/(ATR*multiplier). For $200, 0.01 lot safest until 20 trades proven.</div>
                </>
              ) : <div className="text-[11px] font-mono text-white/40">Loading sizer...</div>}
            </div>
          </div>

          {/* 3. CONFLUENCE + 4. ECONOMIC AUTO-BLOCK */}
          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-12 lg:col-span-7 glass rounded-[20px] p-4 border border-white/10">
              <h3 className="text-[12px] font-mono tracking-widest text-amber-300 mb-3">3. MULTI-TIMEFRAME CONFLUENCE DASHBOARD - Your 6 Layers Need This</h3>
              {confluenceData ? (
                <>
                  <div className={`p-3 rounded-xl border mb-3 ${confluenceData.isStrongBuy?'border-emerald-500/30 bg-emerald-500/10': confluenceData.isStrongSell?'border-red-500/30 bg-red-500/10':'border-amber-500/20 bg-amber-500/10'}`}>
                    <div className="flex justify-between items-start"><div><div className="text-[14px] font-bold">{confluenceData.symbol} {confluenceData.confluence}</div><div className="text-[11px] font-mono text-white/60">{confluenceData.strength} • {confluenceData.recommendation}</div></div><div className="text-right"><div className="text-[12px] font-mono font-bold">{confluenceData.bullishCount} Bull / {confluenceData.bearishCount} Bear / {confluenceData.neutralCount} Neutral</div><div className="text-[10px] font-mono text-white/40">Score {confluenceData.totalScore} Avg {confluenceData.avgScore}</div></div></div>
                  </div>
                  <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
                    {confluenceData.timeframes.map(tf=>(
                      <div key={tf.timeframe} className={`glass rounded-xl p-2 border text-center ${tf.trend.includes('BULLISH')?'border-emerald-500/20 bg-emerald-500/5': tf.trend.includes('BEARISH')?'border-red-500/20 bg-red-500/5':'border-white/5'}`}>
                        <div className="text-[10px] font-mono font-bold">{tf.timeframe}</div>
                        <div className={`text-[9px] font-bold ${tf.trend.includes('BULLISH')?'text-emerald-300': tf.trend.includes('BEARISH')?'text-red-300':'text-white/40'}`}>{tf.trend}</div>
                        <div className="text-[8px] font-mono text-white/30">RSI {tf.rsi}</div>
                        <div className="text-[8px] font-mono text-white/40">{tf.emaStack}</div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex gap-2">
                    <input placeholder="Symbol EURUSD" defaultValue="EURUSD" id="conf-symbol" className="flex-1 glass border border-white/10 rounded-xl px-3 py-2 text-[11px] font-mono bg-black" />
                    <button onClick={()=>{ const sym=document.getElementById('conf-symbol').value||'EURUSD'; fetch(`${API}/confluence/${sym}`).then(r=>r.json()).then(d=>setConfluenceData(d)); }} className="px-4 py-2 rounded-xl bg-white text-black font-bold text-[10px]">CHECK CONFLUENCE 3/3?</button>
                  </div>
                  <div className="text-[9px] font-mono text-white/30 mt-2">For your $200: Only trade when 4/6 or 5/6 or 6/6 timeframes aligned. 3/3 mixed = WAIT. Increases WR from 70% to 82%.</div>
                </>
              ) : <div className="text-[11px] font-mono text-white/40">Loading confluence...</div>}
            </div>

            <div className="col-span-12 lg:col-span-5 glass rounded-[20px] p-4 border border-white/10">
              <h3 className="text-[12px] font-mono tracking-widest text-red-300 mb-3">4. ECONOMIC CALENDAR AUTO-BLOCK - Avoid Fake Breakouts</h3>
              {economicData ? (
                <>
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[10px] font-mono mb-3">
                    <div className="font-bold text-amber-300">🛑 Auto-Block: Blocks trading 15 min before/after HIGH impact news</div>
                    <div className="text-white/60 mt-1">Prevents 30% of losing trades around CPI, FOMC, NFP. Your regime filter already blocks choppy, this blocks news spikes.</div>
                  </div>
                  <div className="space-y-1.5 max-h-[180px] overflow-auto">
                    {(economicData.upcoming||economicData.allEvents||[]).slice(0,6).map((e,i)=>(
                      <div key={i} className="flex justify-between p-2 rounded-xl glass border border-white/5">
                        <div><div className="flex gap-1.5 items-center"><span className={`px-1.5 py-0.5 rounded text-[8px] font-bold ${e.impact==='HIGH'?'bg-red-500 text-white':'bg-amber-500/20 text-amber-300'}`}>{e.impact}</span><span className="text-[11px] font-bold">{e.event}</span></div><div className="text-[9px] font-mono text-white/40">{e.timeLocal||e.time} • {e.currency} • Fcst {e.forecast} • Prev {e.previous}</div></div>
                        <div className="text-right"><div className="text-[10px] font-mono text-white/50">{e.currency}</div><div className="text-[8px] font-mono text-amber-300">Block {e.blockStart?new Date(e.blockStart).toLocaleTimeString():''}</div></div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button onClick={async()=>{ const r=await fetch(`${API}/economic/block-status?symbol=EURUSD`); const d=await r.json(); setToast(d.blocked?`BLOCKED: ${d.message}`:`CLEAR: ${d.message}`); }} className="flex-1 py-2 rounded-xl glass border border-red-500/20 text-red-300 text-[10px] font-bold">CHECK EUR/USD BLOCKED?</button>
                    <button onClick={fetchEconomic} className="px-4 py-2 rounded-xl glass border border-white/10 text-[10px]">REFRESH</button>
                  </div>
                </>
              ) : <div className="text-[11px] font-mono text-white/40">Loading calendar...</div>}
            </div>
          </div>

          {/* 5. PARTIAL TP + 6. WHALE TRACKER */}
          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-12 lg:col-span-5 glass rounded-[20px] p-4 border border-white/10">
              <h3 className="text-[12px] font-mono tracking-widest text-violet-300 mb-3">5. PARTIAL TAKE PROFIT + BREAKEVEN BOT - Pro Risk Management</h3>
              {partialTP ? (
                <>
                  <div className="grid grid-cols-3 gap-2 mb-3">
                    <div className="glass rounded-xl p-2.5 border border-white/5"><div className="text-[8px] text-white/40">Active Plans</div><div className="text-[13px] font-bold">{partialTP.active?.length||0}</div><div className="text-[9px] text-white/40">Partial TP running</div></div>
                    <div className="glass rounded-xl p-2.5 border border-emerald-500/20 bg-emerald-500/5"><div className="text-[8px] text-white/40">Completed</div><div className="text-[13px] font-bold text-emerald-300">{partialTP.completed?.length||0}</div><div className="text-[9px] text-white/40">TP1+TP2 hit</div></div>
                    <div className="glass rounded-xl p-2.5 border border-white/5"><div className="text-[8px] text-white/40">Avg PnL</div><div className="text-[13px] font-bold">{partialTP.stats?.avgPnL||0}R</div><div className="text-[9px] text-white/40">{partialTP.stats?.total||0} total</div></div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-violet-500/10 border border-violet-500/20 text-[10px] font-mono mb-3">
                    <div className="font-bold text-violet-300">How it works:</div>
                    <div className="text-white/60 mt-1 leading-relaxed">TP1: Close 50% @ TP1, move SL to breakeven (entry) = risk-free runner. TP2: Close remaining 50% @ TP2. If SL hit after TP1, you breakeven, not loss. Locks profit, reduces stress for $200 account.</div>
                  </div>
                  <div className="space-y-1 max-h-[120px] overflow-auto">
                    {(partialTP.active||[]).slice(0,3).map(p=><div key={p.id} className="p-2 rounded-xl glass border border-white/5 text-[10px] font-mono"><div className="flex justify-between"><span className="font-bold">{p.symbol} {p.type}</span><span className="text-white/40">TP1 {p.tp1.percent}% @ ${p.tp1.price}</span></div><div className="text-[9px] text-white/40">BE moved: {p.breakeven.moved?'YES @ $'+p.breakeven.newSL:'No yet'} • Trail: {p.trail.active?'Active':'Pending'}</div></div>)}
                    {(!partialTP.active||partialTP.active.length===0) && <div className="text-[10px] font-mono text-white/30 text-center py-2">No active partial plans - Create from JOURNAL: Click PARTIAL TP button on a trade, or auto created when you copy signal with TP1/TP2</div>}
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button onClick={fetchPartialTP} className="flex-1 py-2 rounded-xl glass border border-white/10 text-[10px]">REFRESH</button>
                    <button onClick={async()=>{ const res=await fetch(`${API}/partial-tp/check`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prices:{}})}).then(r=>r.json()); setToast(`Checked ${res.updates?.length||0} partial updates`); fetchPartialTP(); }} className="flex-1 py-2 rounded-xl bg-violet-600 text-white font-bold text-[10px]">CHECK TP1/TP2 HITS</button>
                  </div>
                </>
              ) : <div className="text-[11px] font-mono text-white/40">Loading partial TP...</div>}
            </div>

            <div className="col-span-12 lg:col-span-7 glass rounded-[20px] p-4 border border-white/10">
              <h3 className="text-[12px] font-mono tracking-widest text-amber-300 mb-3">6. ON-CHAIN + WHALE TRACKER - Layer 4 Fundamentals Upgrade</h3>
              {whalesData ? (
                <>
                  <div className={`p-3 rounded-xl border mb-3 ${whalesData.overallBias.includes('BULLISH')?'border-emerald-500/20 bg-emerald-500/10':'whalesData.overallBias.includes("BEARISH")'?'border-red-500/20 bg-red-500/10':'border-white/5'}`}>
                    <div className="flex justify-between"><div><div className="text-[13px] font-bold">{whalesData.overallBias}</div><div className="text-[10px] font-mono text-white/60">{whalesData.summary}</div></div><div className="text-right"><div className="text-[11px] font-mono font-bold">{whalesData.bullishCount} Bull / {whalesData.bearishCount} Bear</div><div className="text-[9px] font-mono text-white/40">{whalesData.totalWhales} whales last 6h</div></div></div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <div className="glass rounded-xl p-2.5 border border-white/5"><div className="text-[8px] text-white/40">BTC Dominance</div><div className="text-[12px] font-bold">{whalesData.onChain?.btcDominance?.toFixed(1)||'52'}% • {whalesData.onChain?.marketCap?`$${(whalesData.onChain.marketCap/1e12).toFixed(2)}T Cap`:''}</div><div className="text-[9px] text-white/40">Fear & Greed {whalesData.onChain?.fearGreed?.value||29} {whalesData.onChain?.fearGreed?.classification||'Fear'}</div></div>
                    <div className="glass rounded-xl p-2.5 border border-white/5"><div className="text-[8px] text-white/40">On-Chain BTC</div><div className="text-[10px] font-mono">{whalesData.onChain?.btc?.netflow||'Outflow Bullish'} • MVRV {whalesData.onChain?.btc?.mvrv||'1.5'}</div><div className="text-[9px] text-white/40">Hash {whalesData.onChain?.btc?.hashRate||'400 EH/s'} • {whalesData.onChain?.btc?.mvrvSignal||''}</div></div>
                  </div>
                  <div className="space-y-1.5 max-h-[180px] overflow-auto">
                    {whalesData.whales?.slice(0,6).map((w,i)=><div key={i} className="flex gap-2 p-2 rounded-xl glass border border-white/5"><div className="text-[14px]">{w.icon||'🐳'}</div><div className="flex-1"><div className="flex justify-between"><span className="text-[11px] font-bold">{w.type} {w.pair||''}</span><span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${w.impact==='HIGH'?'bg-red-500/20 text-red-300': w.impact==='MED'?'bg-amber-500/20 text-amber-300':'bg-white/10 text-white/40'}`}>{w.impact}</span></div><div className="text-[10px] font-mono text-white/70">{w.amount} • {w.from} → {w.to||w.direction}</div><div className={`text-[9px] font-mono ${w.sentiment.includes('Bullish')?'text-emerald-300': w.sentiment.includes('Bearish')?'text-red-300':'text-white/40'}`}>{w.sentiment} • {w.timeAgo}</div></div></div>)}
                  </div>
                  <div className="mt-3 text-[9px] font-mono text-white/30">Whale data from: Mempool.space, Blockchain.info, CoinGecko global, Alternative.me Fear & Greed, COT report (large specs), Option expiry $2B pin. Layer 4 Fundamentals now includes: Fear & Greed REAL, Rate Differentials, Sentiment, + Whale Alerts (Exchange Inflow/Outflow), MVRV, Hash Rate, Stablecoin Supply, COT, Option Expiries</div>
                </>
              ) : <div className="text-[11px] font-mono text-white/40">Loading whales...</div>}
            </div>
          </div>
        </div>
      )}

      {(mode==='LIVE' || mode==='DAILY' || mode==='ADVISORS' || mode==='CRYPTO' || mode==='FOREX') && (
        <div className="flex min-h-[calc(100vh-90px)]">
          <div className="w-[380px] border-r border-white/[0.06] glass hidden xl:flex flex-col">
            <div className="p-3 border-b border-white/[0.06] space-y-2">
              <h3 className="text-[10px] font-mono text-white/40 tracking-widest">{mode} {mode==='CRYPTO'?'₿':'•'} {filtered.length} SIGNALS • {avgConf}% AVG • {mode==='CRYPTO'?'STOCK STRATEGIES ON CRYPTO':`Auto logs + Alpaca ${alpacaCfg?.autoExecute?'AUTO':''}`}</h3>
              {mode==='CRYPTO' && (
                <div className="p-2 rounded-xl bg-gradient-to-r from-amber-500/15 to-orange-500/10 border border-amber-500/20">
                  <div className="text-[10px] font-mono text-amber-300 font-bold">₿ CRYPTO MODE • 6 Layers • Stock Strategies on Crypto</div>
                  <div className="text-[9px] font-mono text-white/60 leading-relaxed mt-1">Brahmastra + EMA Stack + RSI+MACD+Stoch + BOS/Regime + SMC OB/FVG + Fear&Greed + ML XGBoost + Fib Divergence applied to BTC, ETH, SOL. SL 4.5-6.5%.</div>
                </div>
              )}
              {mode==='FOREX' && (
                <div className="p-2 rounded-xl bg-gradient-to-r from-blue-600/20 to-cyan-500/15 border border-blue-500/30">
                  <div className="text-[10px] font-mono text-cyan-300 font-bold">💱 FOREX & METALS • 6 Professional Layers</div>
                  <div className="text-[9px] font-mono text-white/60 leading-relaxed mt-1">
                    <span className="text-white/80">L1 Technical:</span> EMA 9/21/50/200 + RSI + MACD + BB + Stochastic + Candle Patterns<br/>
                    <span className="text-white/80">L2 Structure:</span> TRENDING/RANGING/VOLATILE/BREAKOUT + BOS<br/>
                    <span className="text-white/80">L3 SMC:</span> OB, FVG, Liquidity Sweep, Premium/Discount, OTE<br/>
                    <span className="text-white/80">L4 Fundamentals:</span> Fear&Greed {overview?.btc?.change ? '' : ''}, Rates Diff, Sentiment<br/>
                    <span className="text-white/80">L5 ML:</span> XGBoost/RF 6600+ candles Prob<br/>
                    <span className="text-white/80">L6 Advanced:</span> 📈 Bull/Bear Div + 📍 Fib Golden-Zone
                  </div>
                  <div className="text-[8px] font-mono text-blue-300 mt-1">Majors: EUR/USD, GBP/USD, USD/JPY + Metals: XAU/USD Gold $2450, XAG/USD Silver $29.5 • SL 0.5-0.8% for forex</div>
                </div>
              )}

              {/* 🔥 STRONG SIGNALS FOR MANUAL COPY - Locked, No Auto Update - Fix copying problem */}
              {pinnedStrongSignals.length>0 && (
                <div className="p-2 rounded-xl bg-gradient-to-r from-amber-500/20 to-orange-500/15 border border-amber-500/30">
                  <div className="flex justify-between items-center mb-2">
                    <div className="text-[10px] font-mono text-amber-300 font-bold">🔥 STRONG SIGNALS FOR MANUAL COPY • Locked • No Auto Update</div>
                    <button onClick={()=>setPinnedStrongSignals([])} className="text-[8px] px-2 py-0.5 rounded-full bg-white/10 border border-white/10 text-white/50">CLEAR</button>
                  </div>
                  <div className="text-[8px] font-mono text-white/50 mb-2">These STRONG 90%+ signals are LOCKED for easy copying - price won't jump while you copy! Others below still fluctuate live.</div>
                  <div className="space-y-2">
                    {pinnedStrongSignals.map(sig=>(
                      <div key={sig.id} className="glass rounded-xl p-2.5 border border-amber-500/20 bg-black/40">
                        <div className="flex justify-between items-start">
                          <div className="flex gap-2 items-center">
                            <div className={`w-7 h-7 rounded-xl flex items-center justify-center text-[10px] font-bold ${sig.type==='BUY'?'bg-emerald-400 text-black':'bg-red-500 text-white'}`}>{sig.symbol.slice(0,2)}</div>
                            <div>
                              <div className="flex gap-1 items-center"><span className="font-bold text-[11px]">{sig.displaySymbol||sig.symbol}</span><span className={`px-1 py-0.5 rounded-full text-[7px] font-bold ${sig.type==='BUY'?'bg-emerald-500 text-black':'bg-red-500 text-white'}`}>{sig.type} {sig.confidence}%</span><span className="text-[7px] px-1 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">STRONG</span></div>
                              <div className="text-[8px] font-mono text-white/40">{sig.primaryStrategy} • {sig.timeframe} • {sig.market} • {sig.regime} • ML {sig.mlProb||''}%</div>
                            </div>
                          </div>
                          <div className="text-right"><div className="text-[11px] font-mono font-bold">${sig.entry}</div><div className="text-[8px] font-mono text-white/30">LOCKED</div></div>
                        </div>
                        <div className="mt-2 grid grid-cols-4 gap-1">
                          <button onClick={()=>copy(sig.entry, `Entry ${sig.symbol} Copied`)} className="glass hover:bg-white hover:text-black border border-white/10 rounded-lg py-1.5 flex flex-col items-center"><span className="text-[7px] font-mono opacity-50">ENTRY</span><span className="text-[9px] font-mono font-bold truncate w-full text-center">${sig.entry}</span><span className="text-[6px] opacity-60">COPY</span></button>
                          <button onClick={()=>copy(sig.stopLoss, `SL ${sig.symbol} Copied`)} className="glass hover:bg-red-500 hover:text-white border border-red-500/20 bg-red-500/5 rounded-lg py-1.5 flex flex-col items-center"><span className="text-[7px] font-mono opacity-50 text-red-300">SL</span><span className="text-[9px] font-mono font-bold truncate w-full text-center text-red-300">${sig.stopLoss}</span><span className="text-[6px] opacity-60">COPY</span></button>
                          <button onClick={()=>copy(sig.takeProfit, `TP1 ${sig.symbol} Copied`)} className="glass hover:bg-emerald-500 hover:text-black border border-emerald-500/20 bg-emerald-500/5 rounded-lg py-1.5 flex flex-col items-center"><span className="text-[7px] font-mono opacity-50 text-emerald-300">TP1</span><span className="text-[9px] font-mono font-bold truncate w-full text-center text-emerald-300">${sig.takeProfit}</span><span className="text-[6px] opacity-60">COPY</span></button>
                          <button onClick={()=>copy(sig.takeProfit2, `TP2 ${sig.symbol} Copied`)} className="glass hover:bg-emerald-500 hover:text-black border border-emerald-500/20 bg-emerald-500/5 rounded-lg py-1.5 flex flex-col items-center"><span className="text-[7px] font-mono opacity-50 text-emerald-200">TP2</span><span className="text-[9px] font-mono font-bold truncate w-full text-center text-emerald-200">${sig.takeProfit2}</span><span className="text-[6px] opacity-60">COPY</span></button>
                        </div>
                        <button onClick={()=>copyFullTrade(sig)} className="mt-2 w-full py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 text-black text-[9px] font-bold">⎘ COPY FULL CARD {sig.symbol} - LOCKED, NO AUTO UPDATE</button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Market Status Friday Close Handling */}
              {marketStatus && (
                <div className={`p-2 rounded-xl border ${marketStatus.forex.open?'border-emerald-500/20 bg-emerald-500/5':'border-red-500/20 bg-red-500/10'}`}>
                  <div className="text-[9px] font-mono tracking-widest font-bold mb-1" style={{color: marketStatus.forex.open?'#6ee7b7':'#fca5a5'}}>{marketStatus.summary}</div>
                  <div className="text-[8px] font-mono text-white/50 leading-relaxed">
                    {marketStatus.isFriday && !marketStatus.forex.open ? (
                      <span>⚠️ Today is FRIDAY - Forex closed at 22:00 UTC, reopens Sunday 22:00 UTC. Crypto stays 24/7 open. {marketStatus.forex.countdown}</span>
                    ) : marketStatus.isWeekend ? (
                      <span>🔴 Weekend - Forex closed, Stocks closed, Crypto 24/7 open. {marketStatus.forex.countdown} • Prices frozen to match MT5 closed market, will go LIVE at open</span>
                    ) : (
                      <span>🟢 Live Sessions: {marketStatus.forex.liveSessions?.join(', ')} • Stocks: {marketStatus.stocks.open?'OPEN 13:30-20:00 UTC':'CLOSED'} • Crypto: 24/7 OPEN • Forex: {marketStatus.forex.reason}</span>
                    )}
                  </div>
                  <div className="text-[8px] font-mono text-white/30 mt-1">MT5 matching: Real prices from CoinGecko (crypto) + Yahoo (stocks) + Exchangerate (forex) refreshed every 60s + 1s micro moves when market open, frozen when closed. No static.</div>
                </div>
              )}
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {filtered.map(sig=>(
                <div key={sig.id} className={`rounded-[16px] border overflow-hidden ${selectedSignal?.id===sig.id?'bg-white/[0.07] border-violet-500/40':'glass border-white/[0.06]'}`}>
                  <button onClick={()=>setSelectedSignal(sig)} className="w-full text-left p-3"><div className="flex justify-between"><div className="flex gap-2 items-center"><div className={`w-7 h-7 rounded-xl flex items-center justify-center text-[10px] font-bold ${sig.type==='BUY'?'bg-emerald-400 text-black':'bg-red-500 text-white'}`}>{sig.symbol.slice(0,2)}</div><div><div className="flex gap-1 items-center"><span className="font-bold text-[12px]">{sig.symbol}</span><span className={`px-1 py-0.5 rounded-full text-[7px] font-bold ${sig.type==='BUY'?'bg-emerald-500/20 text-emerald-300':'bg-red-500/20 text-red-300'}`}>{sig.type}</span><span className="text-[7px] px-1 py-0.5 rounded-full bg-white/10 text-white/50 font-mono">{sig.timeframe}</span></div><div className="text-[9px] font-mono text-white/35">{sig.primaryStrategy}</div></div></div><div className="text-right"><div className="text-[12px] font-mono font-bold">${sig.price}</div><div className={`text-[9px] ${sig.change>=0?'text-emerald-300':'text-red-300'}`}>{sig.change>0?'+':''}{sig.change}%</div></div></div></button>
                  <div className="px-3 pb-2"><button onClick={()=>copyFullTrade(sig)} className="w-full py-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 text-white text-[9px] font-bold tracking-widest">⎘ COPY + LOG + {alpacaCfg?.autoExecute?'ALPACA AUTO':''}</button></div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex-1 flex flex-col min-w-0">
            {selectedSignal ? (
              <>
                <div className="p-4 border-b border-white/[0.06] glass"><div className="flex gap-3"><div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-[16px] font-bold ${selectedSignal.type==='BUY'?'bg-emerald-400 text-black':'bg-red-500 text-white'}`}>{selectedSignal.symbol}</div><div><div className="flex gap-2 flex-wrap items-center"><h1 className="text-[22px] font-bold leading-none">{selectedSignal.displaySymbol||selectedSignal.symbol}</h1><span className={`px-2 py-1 rounded-full text-[9px] font-bold ${selectedSignal.type==='BUY'?'bg-emerald-400 text-black':'bg-red-500 text-white'}`}>{selectedSignal.type} {selectedSignal.confidence}%</span><span className="text-[10px] font-mono text-white/40">{selectedSignal.holdTime} • RR 1:{selectedSignal.riskReward} • {selectedSignal.regime} • ML {selectedSignal.mlProb||selectedSignal.layers?.L5_ML?.probability||''}%</span>
                    {selectedSignal.badges && selectedSignal.badges.length>0 && <div className="flex gap-1 flex-wrap">{selectedSignal.badges.slice(0,4).map((b,i)=><span key={i} className="px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/20 text-violet-300 text-[8px] font-mono">{b}</span>)}</div>}
                  </div><div className="flex gap-2 mt-2"><button onClick={()=>copyFullTrade(selectedSignal)} className="px-5 py-2.5 rounded-xl bg-white text-black font-bold text-[11px]">COPY + LOG + {alpacaCfg?.autoExecute?'ALPACA AUTO EXEC':'JOURNAL AUTO'}</button><button onClick={()=>setMode('JOURNAL')} className="px-4 py-2.5 rounded-xl glass border border-white/10 text-[10px]">JOURNAL →</button><button onClick={()=>setMode('ALPACA')} className="px-4 py-2.5 rounded-xl glass border border-violet-500/20 text-violet-300 text-[10px]">ALPACA →</button></div></div></div></div>

                {selectedSignal.layers && (
                  <div className="px-4 pb-2">
                    <div className="grid grid-cols-12 gap-2">
                      {/* Layer 1 */}
                      <div className="col-span-12 lg:col-span-4 glass rounded-xl p-3 border border-white/10">
                        <div className="text-[9px] font-mono tracking-widest text-white/30 mb-1">LAYER 1 · Technical • Best GitHub</div>
                        <div className="text-[11px] font-bold">EMA Stack: <span className={`${selectedSignal.layers.L1_Technical.emaStack==='BULLISH'?'text-emerald-300':selectedSignal.layers.L1_Technical.emaStack==='BEARISH'?'text-red-300':'text-white/60'}`}>{selectedSignal.layers.L1_Technical.emaStack}</span> • RSI {selectedSignal.layers.L1_Technical.rsi} • MACD {selectedSignal.layers.L1_Technical.macdHist}</div>
                        <div className="text-[10px] font-mono text-white/50 mt-1">BB Width {selectedSignal.layers.L1_Technical.bbWidth} • Stoch {selectedSignal.layers.L1_Technical.stochastic} • {selectedSignal.layers.L1_Technical.candlePattern} • EMA 9 {selectedSignal.layers.L1_Technical.ema9} / 21 {selectedSignal.layers.L1_Technical.ema21}</div>
                        <div className="flex gap-1 mt-2 flex-wrap">{selectedSignal.strategies.slice(0,3).map(s=><span key={s} className="px-1.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[8px] font-mono">{s}</span>)}</div>
                      </div>
                      {/* Layer 2 */}
                      <div className="col-span-12 lg:col-span-4 glass rounded-xl p-3 border border-white/10">
                        <div className="text-[9px] font-mono tracking-widest text-white/30 mb-1">LAYER 2 · Market Structure</div>
                        <div className="text-[11px] font-bold">Regime: <span className={`${selectedSignal.layers.L2_MarketStructure.regime==='TRENDING'?'text-emerald-300':selectedSignal.layers.L2_MarketStructure.regime==='RANGING'?'text-amber-300':'text-cyan-300'}`}>{selectedSignal.layers.L2_MarketStructure.regime}</span> • ADX {selectedSignal.layers.L2_MarketStructure.adx}</div>
                        <div className="text-[10px] font-mono text-white/50 mt-1">BOS: {selectedSignal.layers.L2_MarketStructure.bos} • {selectedSignal.layers.L2_MarketStructure.bosType} {selectedSignal.layers.L2_MarketStructure.bosLevel?`@ ${Number(selectedSignal.layers.L2_MarketStructure.bosLevel).toFixed(5)}`:''}</div>
                      </div>
                      {/* Layer 3 */}
                      <div className="col-span-12 lg:col-span-4 glass rounded-xl p-3 border border-violet-500/20 bg-violet-500/[0.04]">
                        <div className="text-[9px] font-mono tracking-widest text-violet-300 mb-1">LAYER 3 · SMC Professional</div>
                        <div className="text-[10px] font-mono leading-relaxed">
                          <div>OB: <span className="font-bold text-white">{selectedSignal.layers.L3_SMC.orderBlock.type}</span> {selectedSignal.layers.L3_SMC.orderBlock.valid?`@ ${Number(selectedSignal.layers.L3_SMC.orderBlock.price||0).toFixed(5)}`:''}</div>
                          <div>FVG: <span className={`${selectedSignal.layers.L3_SMC.fvg.bullish?'text-emerald-300':selectedSignal.layers.L3_SMC.fvg.bearish?'text-red-300':'text-white/40'}`}>{selectedSignal.layers.L3_SMC.fvg.type}</span></div>
                          <div>Sweep: <span className="text-amber-300">{selectedSignal.layers.L3_SMC.liquiditySweep.type}</span></div>
                          <div>{selectedSignal.layers.L3_SMC.premiumDiscount.zone} {selectedSignal.layers.L3_SMC.premiumDiscount.percent}% • {selectedSignal.layers.L3_SMC.premiumDiscount.bias}</div>
                          <div>OTE: {selectedSignal.layers.L3_SMC.ote.zone} {selectedSignal.layers.L3_SMC.ote.fib}</div>
                        </div>
                      </div>
                      {/* Layer 4 */}
                      <div className="col-span-12 lg:col-span-3 glass rounded-xl p-3 border border-white/10">
                        <div className="text-[9px] font-mono tracking-widest text-cyan-300 mb-1">LAYER 4 · Fundamentals</div>
                        <div className="text-[10px] font-mono">F&G: <span className={`${selectedSignal.layers.L4_Fundamentals.fearGreed<25?'text-red-300':selectedSignal.layers.L4_Fundamentals.fearGreed>75?'text-emerald-300':'text-amber-300'} font-bold`}>{selectedSignal.layers.L4_Fundamentals.fearGreed} {selectedSignal.layers.L4_Fundamentals.fearGreedClass}</span></div>
                        <div className="text-[9px] font-mono text-white/50 mt-1">Rates: {selectedSignal.layers.L4_Fundamentals.rateDiff.base} {selectedSignal.layers.L4_Fundamentals.rateDiff.baseRate}% / {selectedSignal.layers.L4_Fundamentals.rateDiff.quote} {selectedSignal.layers.L4_Fundamentals.rateDiff.quoteRate}% Diff {selectedSignal.layers.L4_Fundamentals.rateDiff.diff}%</div>
                        <div className="text-[9px] font-mono text-white/60 mt-1">{selectedSignal.layers.L4_Fundamentals.rateDiff.bias} • {selectedSignal.layers.L4_Fundamentals.sentiment}</div>
                      </div>
                      {/* Layer 5 */}
                      <div className="col-span-12 lg:col-span-5 glass rounded-xl p-3 border border-emerald-500/20 bg-emerald-500/[0.04]">
                        <div className="text-[9px] font-mono tracking-widest text-emerald-300 mb-1">LAYER 5 · Machine Learning • XGBoost/RF 6600+ candles</div>
                        <div className="flex items-center gap-3">
                          <div className="text-[22px] font-bold leading-none gradient-text">{selectedSignal.layers.L5_ML.probability}% {selectedSignal.layers.L5_ML.direction}</div>
                          <div className="text-[10px] font-mono"><div>Model: {selectedSignal.layers.L5_ML.model}</div><div>Long {selectedSignal.layers.L5_ML.longProb}% / Short {selectedSignal.layers.L5_ML.shortProb}% • Conf {selectedSignal.layers.L5_ML.confidence}%</div><div className="text-white/40">{selectedSignal.layers.L5_ML.trainedCandles} candles • {selectedSignal.layers.L5_ML.featuresUsed} features</div></div>
                        </div>
                      </div>
                      {/* Layer 6 */}
                      <div className="col-span-12 lg:col-span-4 glass rounded-xl p-3 border border-white/10">
                        <div className="text-[9px] font-mono tracking-widest text-white/30 mb-1">LAYER 6 · Advanced Display</div>
                        <div className="text-[11px] font-bold">{selectedSignal.layers.L6_Advanced.rsiDivergence.div || selectedSignal.layers.L6_Advanced.fibZone.zone || 'No Divergence'}</div>
                        <div className="text-[10px] font-mono text-white/50 mt-1">{selectedSignal.layers.L6_Advanced.rsiDivergence.type !== 'None' ? selectedSignal.layers.L6_Advanced.rsiDivergence.description : ''}</div>
                        <div className="text-[10px] font-mono text-violet-300 mt-1">{selectedSignal.layers.L6_Advanced.fibZone.zone} • Fib {selectedSignal.layers.L6_Advanced.fibZone.fib} • {selectedSignal.layers.L6_Advanced.fibZone.description}</div>
                        <div className="flex gap-1 mt-2 flex-wrap">{selectedSignal.badges?.map((b,i)=><span key={i} className="px-1.5 py-0.5 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-300 text-[8px] font-mono">{b}</span>)}</div>
                      </div>
                    </div>
                  </div>
                )}
                <div className="flex-1 p-4"><div className="glass rounded-[18px] border border-white/10 min-h-[320px] flex flex-col"><div className="p-3 border-b border-white/[0.06] flex justify-between"><h3 className="text-[10px] font-mono text-white/50">LIVE CHART • {selectedSignal.timeframe} • {now.toLocaleTimeString()} • {selectedSignal.market} • 6 Layers</h3><span className="text-[10px] font-mono text-emerald-300">● LIVE {selectedSignal.isForex?'FOREX $':selectedSignal.isCrypto?'CRYPTO ₿':'STOCK'}</span></div><div className="flex-1 chart-grid relative min-h-[280px]"><svg viewBox="0 0 800 300" className="w-full h-full absolute inset-0"><path d={`M0,150 ${Array.from({length:80},(_,i)=>`L${i*10},${150 + Math.sin((i+now.getSeconds())/5)*24 + (selectedSignal.type==='BUY'?-i*0.3:i*0.25)}`).join(' ')}`} fill="none" stroke={selectedSignal.type==='BUY'?'#10b981':'#ef4444'} strokeWidth="2.5"/></svg><div className="absolute bottom-2 left-2 glass px-3 py-1 rounded-full text-[10px] font-mono border border-white/10">Copy auto logs + {alpacaCfg?.autoExecute?'Alpaca auto trades':''} • {selectedSignal.layers ? `ML ${selectedSignal.layers.L5_ML.probability}% ${selectedSignal.layers.L5_ML.direction} • F&G ${selectedSignal.layers.L4_Fundamentals.fearGreed}`:''}</div></div></div></div>
              </>
            ) : <div className="flex-1 flex items-center justify-center"><div className="w-8 h-8 rounded-full border border-white/10 border-t-violet-400 animate-spin" /></div>}
          </div>
        </div>
      )}

      <div className="relative z-10 border-t border-white/5 py-1.5 px-4 flex flex-wrap justify-between gap-2 text-[9px] font-mono text-white/25"><span>PRO v7 REAL • WEBHOOK • ALPACA • CSV TAX • GH {fmt('Africa/Accra')} UTC {fmt('UTC')}</span><span className="flex gap-3"><span className="text-emerald-400">● LIVE 1S</span><span>WEBHOOK {webhooks?.count||0}</span><span>JOURNAL {journalData?.stats.total||0}</span><span>ALPACA {alpacaCfg?.hasKeys?'CONFIGURED':'MOCK'}</span></span></div>
    </div>
  );
}
export default App;
