export function getMarketStatus(now = new Date()) {
  const utc = new Date(now.toISOString());
  const utcDay = utc.getUTCDay(); // 0 Sun, 1 Mon, 5 Fri, 6 Sat
  const utcHours = utc.getUTCHours();
  const utcMinutes = utc.getUTCMinutes();
  const utcTimeMinutes = utcHours * 60 + utcMinutes;

  // Forex hours: Open Sunday 22:00 UTC to Friday 22:00 UTC
  // Close: Friday 22:00 UTC to Sunday 22:00 UTC
  let forexOpen = true;
  let forexReason = 'Open - London/NY Session';
  let forexNextOpen = null;
  let forexNextClose = null;
  
  if (utcDay === 6) { // Saturday
    forexOpen = false;
    forexReason = 'Closed - Weekend';
    // Next open Sunday 22:00 UTC
    const nextOpen = new Date(utc);
    nextOpen.setUTCDate(utc.getUTCDate() + (7 - utcDay) % 7);
    nextOpen.setUTCHours(22,0,0,0);
    if (utcDay === 6) nextOpen.setUTCDate(utc.getUTCDate() + 1); // Sunday
    forexNextOpen = nextOpen.toISOString();
  } else if (utcDay === 0) { // Sunday
    if (utcHours < 22) {
      forexOpen = false;
      forexReason = 'Closed - Opens Sunday 22:00 UTC';
      const nextOpen = new Date(utc);
      nextOpen.setUTCHours(22,0,0,0);
      forexNextOpen = nextOpen.toISOString();
    } else {
      forexOpen = true;
      forexReason = 'Open - Sydney Session Starts';
      const nextClose = new Date(utc);
      // Next Friday 22:00
      const daysUntilFriday = (5 - utcDay + 7) % 7;
      nextClose.setUTCDate(utc.getUTCDate() + daysUntilFriday);
      nextClose.setUTCHours(22,0,0,0);
      forexNextClose = nextClose.toISOString();
    }
  } else if (utcDay === 5) { // Friday
    if (utcHours >= 22) {
      forexOpen = false;
      forexReason = 'Closed - Weekend - Friday Close 22:00 UTC';
      const nextOpen = new Date(utc);
      nextOpen.setUTCDate(utc.getUTCDate() + 2); // Sunday
      nextOpen.setUTCHours(22,0,0,0);
      forexNextOpen = nextOpen.toISOString();
    } else {
      forexOpen = true;
      forexReason = `Open - Friday, closes today 22:00 UTC in ${22 - utcHours}h`;
      const nextClose = new Date(utc);
      nextClose.setUTCHours(22,0,0,0);
      forexNextClose = nextClose.toISOString();
    }
  } else {
    // Mon-Thu open
    forexOpen = true;
    const hour = utcHours;
    let session = '';
    if (hour >= 22 || hour < 8) session = 'Sydney + Asian Session';
    else if (hour >= 8 && hour < 13) session = 'London Session - High Volatility';
    else if (hour >= 13 && hour < 22) session = 'London/NY Overlap - Highest Volatility';
    forexReason = `Open - ${session}`;
  }

  // Stocks: US Market 13:30 - 20:00 UTC (9:30-16:00 ET) Mon-Fri
  let stocksOpen = false;
  let stocksReason = '';
  if (utcDay >= 1 && utcDay <= 5) {
    const marketOpen = 13*60+30; // 13:30 UTC
    const marketClose = 20*60; // 20:00 UTC
    if (utcTimeMinutes >= marketOpen && utcTimeMinutes < marketClose) {
      stocksOpen = true;
      stocksReason = 'Open - US Market Open 13:30-20:00 UTC (9:30-16:00 ET)';
    } else if (utcTimeMinutes < marketOpen) {
      stocksOpen = false;
      stocksReason = `Closed - Opens today ${Math.floor(marketOpen/60)}:${String(marketOpen%60).padStart(2,'0')} UTC in ${Math.round((marketOpen - utcTimeMinutes)/60*10)/10}h`;
    } else {
      stocksOpen = false;
      stocksReason = 'Closed - US Market Closed 20:00 UTC, reopens tomorrow 13:30 UTC';
    }
  } else {
    stocksOpen = false;
    stocksReason = 'Closed - Weekend - US Stocks closed';
  }

  // Crypto: 24/7 always open
  const cryptoOpen = true;
  const cryptoReason = 'Open - 24/7 Crypto never closes';

  // Metals: Similar to forex but with slight different hours, generally same as forex + 1h
  let metalsOpen = forexOpen;
  let metalsReason = forexReason.replace('Forex', 'Metals');
  if (forexOpen) metalsReason = 'Open - Metals trading (Gold/Silver)';

  // Calculate time until forex open if closed
  let forexCountdown = null;
  if (!forexOpen && forexNextOpen) {
    const diff = new Date(forexNextOpen).getTime() - now.getTime();
    const hours = Math.floor(diff / (1000*60*60));
    const mins = Math.floor((diff % (1000*60*60)) / (1000*60));
    forexCountdown = `${hours}h ${mins}m until forex reopens`;
  }

  return {
    timestamp: now.toISOString(),
    utc: utc.toISOString(),
    isFriday: utcDay === 5,
    isWeekend: utcDay === 0 || utcDay === 6,
    forex: {
      open: forexOpen,
      reason: forexReason,
      nextOpen: forexNextOpen,
      nextClose: forexNextClose,
      countdown: forexCountdown,
      sessions: {
        sydney: utcHours >= 22 || utcHours < 7,
        tokyo: utcHours >= 0 && utcHours < 9,
        london: utcHours >= 8 && utcHours < 17,
        newYork: utcHours >= 13 && utcHours < 22,
      },
      liveSessions: (() => {
        const sessions = [];
        if (utcHours >= 22 || utcHours < 8) sessions.push('Sydney/Asian');
        if (utcHours >= 0 && utcHours < 9) sessions.push('Tokyo');
        if (utcHours >= 8 && utcHours < 17) sessions.push('London');
        if (utcHours >= 13 && utcHours < 22) sessions.push('New York');
        return sessions.length ? sessions : ['Closed'];
      })(),
    },
    stocks: {
      open: stocksOpen,
      reason: stocksReason,
    },
    crypto: {
      open: cryptoOpen,
      reason: cryptoReason,
    },
    metals: {
      open: metalsOpen,
      reason: metalsReason,
    },
    summary: `Forex: ${forexOpen?'🟢 OPEN':'🔴 CLOSED'} | Stocks: ${stocksOpen?'🟢 OPEN':'🔴 CLOSED'} | Crypto: 🟢 OPEN 24/7 | Metals: ${metalsOpen?'🟢 OPEN':'🔴 CLOSED'}`,
  };
}

export function isForexOpen(now = new Date()) {
  return getMarketStatus(now).forex.open;
}

export function isStockOpen(now = new Date()) {
  return getMarketStatus(now).stocks.open;
}
