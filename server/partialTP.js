import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PARTIAL_FILE = path.join(__dirname, 'partial_tp.json');

class PartialTPBot {
  constructor() {
    this.activePartials = this.loadPartials();
  }

  loadPartials() {
    try {
      if (fs.existsSync(PARTIAL_FILE)) {
        return JSON.parse(fs.readFileSync(PARTIAL_FILE, 'utf8'));
      }
    } catch {}
    return [];
  }

  savePartials() {
    try {
      fs.writeFileSync(PARTIAL_FILE, JSON.stringify(this.activePartials, null, 2));
    } catch(e){}
  }

  // Create partial TP plan for a trade
  createPartialPlan(trade, options = {}) {
    const {
      tp1Percent = 50, // Close 50% at TP1
      tp2Percent = 50, // Close 50% at TP2
      moveToBreakevenAtTP1 = true,
      trailAfterTP1 = false,
    } = options;

    const plan = {
      id: `partial-${trade.id}`,
      tradeId: trade.id,
      symbol: trade.symbol,
      type: trade.type,
      entry: trade.entry,
      stopLoss: trade.stopLoss,
      takeProfit: trade.takeProfit,
      takeProfit2: trade.takeProfit2,
      originalSL: trade.stopLoss,
      status: 'ACTIVE',
      tp1: {
        price: trade.takeProfit,
        percent: tp1Percent,
        qtyPercent: tp1Percent,
        status: 'PENDING',
        hit: false,
        hitTime: null,
      },
      tp2: {
        price: trade.takeProfit2 || trade.takeProfit * 1.5,
        percent: tp2Percent,
        qtyPercent: tp2Percent,
        status: 'PENDING',
        hit: false,
        hitTime: null,
      },
      breakeven: {
        enabled: moveToBreakevenAtTP1,
        moved: false,
        movedTime: null,
        originalSL: trade.stopLoss,
      },
      trail: {
        enabled: trailAfterTP1,
        active: false,
      },
      createdAt: new Date().toISOString(),
      currentPrice: trade.entry,
      pnl: 0,
    };

    this.activePartials.push(plan);
    this.savePartials();
    
    console.log(`[PARTIAL TP] Created plan for ${trade.symbol} ${trade.type} - TP1 ${tp1Percent}% @ $${trade.takeProfit}, TP2 ${tp2Percent}% @ $${trade.takeProfit2}, BE at TP1: ${moveToBreakevenAtTP1}`);
    
    return plan;
  }

  // Simulate checking if TP1 hit based on current price
  checkPartials(currentPrices) {
    // currentPrices: { AAPL: 210.5, BTC: 63500, etc }
    const updates = [];
    
    for (const plan of this.activePartials) {
      if (plan.status !== 'ACTIVE') continue;
      
      const currentPrice = currentPrices[plan.symbol] || plan.currentPrice;
      plan.currentPrice = currentPrice;
      
      // Check TP1 hit
      if (plan.tp1.status === 'PENDING') {
        const tp1Hit = (plan.type === 'BUY' && currentPrice >= plan.tp1.price) || 
                       (plan.type === 'SELL' && currentPrice <= plan.tp1.price);
        if (tp1Hit) {
          plan.tp1.status = 'HIT';
          plan.tp1.hit = true;
          plan.tp1.hitTime = new Date().toISOString();
          plan.pnl += (plan.tp1.percent / 100) * 2; // Simulate 2R for TP1
          
          // Move SL to breakeven
          if (plan.breakeven.enabled && !plan.breakeven.moved) {
            plan.breakeven.moved = true;
            plan.breakeven.movedTime = new Date().toISOString();
            plan.stopLoss = plan.entry; // Move SL to entry = breakeven
            plan.breakeven.newSL = plan.entry;
          }
          
          // Activate trailing
          if (plan.trail.enabled) {
            plan.trail.active = true;
          }
          
          updates.push({ planId: plan.id, symbol: plan.symbol, event: 'TP1_HIT', tp: plan.tp1.price, action: `Closed ${plan.tp1.percent}% @ TP1, moved SL to BE @ $${plan.entry}` });
        }
      }
      
      // Check TP2 hit
      if (plan.tp2.status === 'PENDING' && plan.tp1.status === 'HIT') {
        const tp2Hit = (plan.type === 'BUY' && currentPrice >= plan.tp2.price) || 
                       (plan.type === 'SELL' && currentPrice <= plan.tp2.price);
        if (tp2Hit) {
          plan.tp2.status = 'HIT';
          plan.tp2.hit = true;
          plan.tp2.hitTime = new Date().toISOString();
          plan.pnl += (plan.tp2.percent / 100) * 4; // 4R for TP2 runner
          plan.status = 'COMPLETED';
          updates.push({ planId: plan.id, symbol: plan.symbol, event: 'TP2_HIT', tp: plan.tp2.price, action: `Closed remaining ${plan.tp2.percent}% @ TP2 - Trade completed!` });
        }
      }
      
      // Check SL hit (if not breakeven moved, or if after breakeven, SL is entry)
      const slHit = (plan.type === 'BUY' && currentPrice <= plan.stopLoss) || 
                    (plan.type === 'SELL' && currentPrice >= plan.stopLoss);
      if (slHit && plan.status === 'ACTIVE') {
        if (plan.breakeven.moved) {
          // Hit breakeven, not loss
          plan.status = 'BREAKEVEN';
          updates.push({ planId: plan.id, symbol: plan.symbol, event: 'BE_HIT', action: `Hit breakeven @ $${plan.entry} after TP1 - Scratch trade` });
        } else {
          plan.status = 'STOPPED';
          updates.push({ planId: plan.id, symbol: plan.symbol, event: 'SL_HIT', action: `Stopped at SL $${plan.stopLoss}` });
        }
      }
    }
    
    if (updates.length > 0) {
      this.savePartials();
      console.log(`[PARTIAL TP] Updates: ${updates.map(u=>`${u.symbol} ${u.event}`).join(', ')}`);
    }
    
    return updates;
  }

  getActivePlans() {
    return this.activePartials.filter(p=>p.status==='ACTIVE');
  }

  getAllPlans() {
    return {
      active: this.activePartials.filter(p=>p.status==='ACTIVE'),
      completed: this.activePartials.filter(p=>p.status==='COMPLETED'),
      breakeven: this.activePartials.filter(p=>p.status==='BREAKEVEN'),
      stopped: this.activePartials.filter(p=>p.status==='STOPPED'),
      all: this.activePartials,
      stats: {
        total: this.activePartials.length,
        active: this.activePartials.filter(p=>p.status==='ACTIVE').length,
        completed: this.activePartials.filter(p=>p.status==='COMPLETED').length,
        avgPnL: this.activePartials.length ? (this.activePartials.reduce((sum,p)=>sum+p.pnl,0)/this.activePartials.length).toFixed(2) : 0,
      }
    };
  }

  closePlan(planId) {
    this.activePartials = this.activePartials.filter(p=>p.id!==planId);
    this.savePartials();
    return { success: true };
  }

  // For Alpaca/MT5 integration - actual order placement for partials would go here
  async executePartialCloseOnBroker(plan, percent, price, brokerService) {
    // This would place a limit order to close X% at TP price
    // For Alpaca: close 50% position at limit TP1
    // For MT5: close partial via OrderClose with volume percent
    console.log(`[PARTIAL TP] Would close ${percent}% of ${plan.symbol} at $${price} on broker`);
    return { mock: true, symbol: plan.symbol, percent, price };
  }
}

export const partialTPBot = new PartialTPBot();
