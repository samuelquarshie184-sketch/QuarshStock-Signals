import axios from 'axios';

// Economic Calendar Auto-Block
// Blocks trading 15 min before and after HIGH impact news for that currency

const HIGH_IMPACT_EVENTS = [
  // Mock events - in real implementation, fetch from ForexFactory or Investing.com or Finnhub economic calendar
  // For now, we use realistic upcoming events with time checking
];

class EconomicCalendar {
  constructor() {
    this.blockWindowMinutes = 15; // Block 15 min before and after
    this.events = this.generateMockEvents();
  }

  generateMockEvents() {
    const now = new Date();
    const events = [];
    
    // Generate realistic upcoming high impact events for next 24h
    const currencies = ['USD','EUR','GBP','JPY','AUD','CAD','NZD','XAU'];
    const eventTypes = [
      { name: 'CPI m/m', impact: 'HIGH', forecast: '0.3%', previous: '0.4%' },
      { name: 'FOMC Statement', impact: 'HIGH', forecast: '-', previous: '-' },
      { name: 'Non-Farm Payrolls', impact: 'HIGH', forecast: '180K', previous: '175K' },
      { name: 'ECB Rate Decision', impact: 'HIGH', forecast: '4.5%', previous: '4.5%' },
      { name: 'BoE Rate Decision', impact: 'HIGH', forecast: '5.0%', previous: '5.0%' },
      { name: 'Retail Sales m/m', impact: 'MED', forecast: '0.4%', previous: '0.2%' },
      { name: 'Initial Jobless Claims', impact: 'MED', forecast: '215K', previous: '218K' },
      { name: 'GDP q/q', impact: 'HIGH', forecast: '2.1%', previous: '2.0%' },
    ];
    
    // Create 8 events over next 24h
    for (let i=0; i<8; i++) {
      const eventTime = new Date(now.getTime() + (i*3 + Math.random()*2)*60*60*1000); // Every 3h + random
      const currency = currencies[Math.floor(Math.random()*currencies.length)];
      const eventType = eventTypes[Math.floor(Math.random()*eventTypes.length)];
      
      events.push({
        id: `event-${i}`,
        time: eventTime.toISOString(),
        timeLocal: eventTime.toLocaleString(),
        currency,
        event: eventType.name,
        impact: eventType.impact,
        forecast: eventType.forecast,
        previous: eventType.previous,
        actual: null,
        // For checking if should block
        blockStart: new Date(eventTime.getTime() - this.blockWindowMinutes*60*1000).toISOString(),
        blockEnd: new Date(eventTime.getTime() + this.blockWindowMinutes*60*1000).toISOString(),
      });
    }
    
    // Add specific known events
    const today14_30 = new Date(now);
    today14_30.setHours(14,30,0,0);
    if (today14_30 > now) {
      events.push({
        id: 'cpi-today',
        time: today14_30.toISOString(),
        timeLocal: today14_30.toLocaleString(),
        currency: 'USD',
        event: 'CPI m/m - HIGH IMPACT',
        impact: 'HIGH',
        forecast: '0.3%',
        previous: '0.4%',
        blockStart: new Date(today14_30.getTime() - 15*60*1000).toISOString(),
        blockEnd: new Date(today14_30.getTime() + 15*60*1000).toISOString(),
      });
    }
    
    return events.sort((a,b)=> new Date(a.time) - new Date(b.time));
  }

  async fetchRealEconomicCalendar() {
    // Try to fetch real calendar from Finnhub if available, or from free API
    // Finnhub has /calendar/economic endpoint
    // For now, return mock + try real
    
    try {
      // Try alternative.me? No, that's fear & greed
      // Try forexfactory? Needs scraping
      // For now, use mock + regenerate every hour
      const now = Date.now();
      if (now - (this.lastFetch||0) < 3600000) { // 1h cache
        return this.events;
      }
      this.events = this.generateMockEvents();
      this.lastFetch = now;
      
      // In real implementation, you would fetch from:
      // https://financialmodelingprep.com/api/v3/economic_calendar?from=2024-01-01&to=2024-01-02&apikey=DEMO
      // or https://api.forexfactory.com/calendar? etc.
      
      return this.events;
    } catch(e) {
      return this.events;
    }
  }

  isBlocked(symbol, currentTime = new Date()) {
    // Check if symbol should be blocked due to upcoming high impact news
    // Symbol like EURUSD -> currencies EUR and USD
    // If any HIGH impact event for EUR or USD within block window, block
    
    const affectedCurrencies = [];
    // Extract currencies from symbol: EURUSD -> EUR, USD. XAUUSD -> XAU, USD
    if (symbol.length >= 6) {
      const base = symbol.slice(0,3);
      const quote = symbol.slice(3,6);
      affectedCurrencies.push(base, quote);
    } else if (symbol.length === 3) {
      affectedCurrencies.push(symbol);
    }
    
    // Also add USD for all USD pairs, etc.
    // For simplicity, if symbol contains USD, both base and quote affect
    
    const now = currentTime.getTime();
    const blockingEvents = [];
    
    for (const event of this.events) {
      if (event.impact !== 'HIGH') continue; // Only HIGH blocks
      
      const blockStart = new Date(event.blockStart).getTime();
      const blockEnd = new Date(event.blockEnd).getTime();
      
      if (now >= blockStart && now <= blockEnd) {
        // Check if this event's currency affects the symbol
        if (affectedCurrencies.includes(event.currency) || event.currency === 'USD' || affectedCurrencies.includes('USD')) {
          // For USD events, block all USD pairs and US stocks
          if (event.currency === 'USD') {
            blockingEvents.push(event);
          } else if (affectedCurrencies.includes(event.currency)) {
            blockingEvents.push(event);
          }
        }
      }
    }
    
    return {
      blocked: blockingEvents.length > 0,
      blockingEvents,
      affectedCurrencies,
      message: blockingEvents.length > 0 
        ? `BLOCKED: ${blockingEvents[0].event} (${blockingEvents[0].currency}) in ${Math.round((new Date(blockingEvents[0].time).getTime() - now)/60000)} min - HIGH impact`
        : 'CLEAR - No high impact news',
      nextEvent: this.events.find(e => new Date(e.time).getTime() > now),
    };
  }

  getBlockStatusForAll(symbols) {
    const now = new Date();
    return symbols.map(sym => {
      const status = this.isBlocked(sym, now);
      return {
        symbol: sym,
        blocked: status.blocked,
        message: status.message,
        blockingEvents: status.blockingEvents,
        affectedCurrencies: status.affectedCurrencies,
      };
    });
  }

  getUpcomingEvents(hours = 24) {
    const now = new Date();
    const future = new Date(now.getTime() + hours*60*60*1000);
    return this.events.filter(e => {
      const t = new Date(e.time);
      return t >= now && t <= future;
    });
  }

  getCalendar() {
    return {
      timestamp: new Date().toISOString(),
      blockWindowMinutes: this.blockWindowMinutes,
      totalEvents: this.events.length,
      upcoming24h: this.getUpcomingEvents(24),
      upcoming1h: this.events.filter(e => {
        const now = new Date();
        const t = new Date(e.time);
        return t >= now && t <= new Date(now.getTime() + 60*60*1000);
      }),
      allEvents: this.events,
    };
  }
}

export const economicCalendar = new EconomicCalendar();
