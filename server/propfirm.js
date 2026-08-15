import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Prop Firm Challenges Config - Top firms
export const PROP_FIRMS = {
  FTMO_10K: {
    name: 'FTMO $10K Challenge',
    accountSize: 10000,
    profitTargetPhase1: 8, // 8% = $800
    profitTargetPhase2: 5, // 5% = $500
    maxDailyLoss: 5, // 5% = $500 daily
    maxTotalLoss: 10, // 10% = $1000 total
    minTradingDays: 4,
    maxTradingDays: 30,
    description: 'Most popular - 80% profit split after passing'
  },
  FTMO_25K: {
    name: 'FTMO $25K Challenge',
    accountSize: 25000,
    profitTargetPhase1: 8,
    profitTargetPhase2: 5,
    maxDailyLoss: 5,
    maxTotalLoss: 10,
    minTradingDays: 4,
    maxTradingDays: 30,
    description: 'Best for $200 accounts scaling'
  },
  FIVE_PERCENTERS_5K: {
    name: '5%ers $5K Instant',
    accountSize: 5000,
    profitTargetPhase1: 10, // 10% growth to double
    maxDailyLoss: 3,
    maxTotalLoss: 6,
    minTradingDays: 0,
    description: 'Instant funding - no challenge, 50% split, grows to $4M'
  },
  THE_FUNDED_TRADER_10K: {
    name: 'The Funded Trader $10K',
    accountSize: 10000,
    profitTargetPhase1: 8,
    maxDailyLoss: 5,
    maxTotalLoss: 10,
    minTradingDays: 3,
    description: 'TFT - 80% split, 1:100 leverage'
  },
  MY_FOREX_FUNDS_10K: {
    name: 'My Forex Funds $10K',
    accountSize: 10000,
    profitTargetPhase1: 8,
    maxDailyLoss: 5,
    maxTotalLoss: 12,
    minTradingDays: 0,
    description: 'MFF - Fast funding'
  },
  CUSTOM_200: {
    name: 'Custom $200 Challenge (Your Account)',
    accountSize: 200,
    profitTargetPhase1: 20, // 20% = $40 profit target - realistic for $200
    maxDailyLoss: 6, // 6% = $12 daily max loss - matches our risk advisor
    maxTotalLoss: 12, // 12% = $24 total max loss
    minTradingDays: 5,
    maxTradingDays: 30,
    description: 'Your own $200 account discipline - If you can pass this, you can pass FTMO'
  }
};

export class PropFirmTracker {
  constructor(journal) {
    this.journal = journal || [];
  }

  calculateStats(challengeKey = 'FTMO_10K') {
    const challenge = PROP_FIRMS[challengeKey] || PROP_FIRMS.FTMO_10K;
    const accountSize = challenge.accountSize;
    
    // Calculate from journal
    const total = this.journal.length;
    const wins = this.journal.filter(j=>j.status==='WIN').length;
    const losses = this.journal.filter(j=>j.status==='LOSS').length;
    const totalPnL = this.journal.reduce((a,b)=>a+(b.pnlDollar||0),0);
    
    // Scale PnL to challenge account size (journal is based on $10k model with $200 risk per trade, so $200 risk = 2% of $10k)
    // For $200 account, risk $4 = 2%
    // For $10k prop, risk should be 2% = $200 per trade
    // So scale factor = challenge account / 10000 * (200/10000?) Let's simplify: 
    // Journal pnl is based on $200 risk per trade on $10k account. For prop, risk 2% of prop account.
    // So prop PnL = journal pnlDollar * (propAccount * 0.02 / 200)
    const riskPerTradeProp = accountSize * 0.02; // 2% of prop
    const journalRiskPerTrade = 200; // Our journal uses $200 risk per trade
    const scaleFactor = riskPerTradeProp / journalRiskPerTrade;
    const scaledPnL = totalPnL * scaleFactor;
    const scaledEquity = accountSize + scaledPnL;
    
    const profitTargetAmount = accountSize * challenge.profitTargetPhase1 / 100;
    const profitProgress = Math.min(100, Math.max(0, (scaledPnL / profitTargetAmount) * 100));
    
    // Daily loss calculation
    const dailyGroups = {};
    this.journal.forEach(trade => {
      const date = trade.entryDate || trade.timestamp?.split('T')[0] || new Date().toISOString().split('T')[0];
      if (!dailyGroups[date]) dailyGroups[date] = 0;
      dailyGroups[date] += trade.pnlDollar || 0;
    });
    
    // Scale daily PnL too
    let worstDailyLoss = 0;
    let bestDailyProfit = 0;
    Object.values(dailyGroups).forEach(dailyPnL => {
      const scaledDaily = dailyPnL * scaleFactor;
      if (scaledDaily < worstDailyLoss) worstDailyLoss = scaledDaily;
      if (scaledDaily > bestDailyProfit) bestDailyProfit = scaledDaily;
    });
    
    const maxDailyLossAmount = accountSize * challenge.maxDailyLoss / 100;
    const maxTotalLossAmount = accountSize * challenge.maxTotalLoss / 100;
    
    const dailyLossProgress = Math.min(100, Math.abs(worstDailyLoss) / maxDailyLossAmount * 100);
    const totalLossProgress = scaledPnL < 0 ? Math.min(100, Math.abs(scaledPnL) / maxTotalLossAmount * 100) : 0;
    
    const tradingDays = Object.keys(dailyGroups).length;
    const daysProgress = Math.min(100, (tradingDays / challenge.minTradingDays) * 100);
    
    // Overall status
    let status = 'IN_PROGRESS';
    let statusColor = 'amber';
    if (scaledPnL >= profitTargetAmount && tradingDays >= challenge.minTradingDays && Math.abs(worstDailyLoss) <= maxDailyLossAmount && scaledPnL > -maxTotalLossAmount) {
      status = 'PASSED ✅';
      statusColor = 'emerald';
    } else if (Math.abs(worstDailyLoss) > maxDailyLossAmount || scaledPnL < -maxTotalLossAmount) {
      status = 'FAILED ❌ Daily or Total Loss Hit';
      statusColor = 'red';
    } else if (profitProgress >= 100) {
      status = 'PROFIT TARGET HIT - Need Min Days';
      statusColor = 'blue';
    }
    
    return {
      challengeKey,
      challenge,
      accountSize,
      journalStats: {
        totalTrades: total,
        wins,
        losses,
        totalPnL: Number(totalPnL.toFixed(2)),
        scaledPnL: Number(scaledPnL.toFixed(2)),
        scaledEquity: Number(scaledEquity.toFixed(2)),
        winRate: total>0 ? Number((wins/(wins+losses||1)*100).toFixed(1)) : 0,
      },
      propStats: {
        profitTargetAmount,
        profitProgress: Number(profitProgress.toFixed(1)),
        worstDailyLoss: Number(worstDailyLoss.toFixed(2)),
        bestDailyProfit: Number(bestDailyProfit.toFixed(2)),
        maxDailyLossAmount,
        maxTotalLossAmount,
        dailyLossProgress: Number(dailyLossProgress.toFixed(1)),
        totalLossProgress: Number(totalLossProgress.toFixed(1)),
        tradingDays,
        daysProgress: Number(daysProgress.toFixed(1)),
        minTradingDays: challenge.minTradingDays,
        status,
        statusColor,
        remainingProfit: Number((profitTargetAmount - scaledPnL).toFixed(2)),
        remainingDailyLoss: Number((maxDailyLossAmount - Math.abs(worstDailyLoss)).toFixed(2)),
        remainingTotalLoss: Number((maxTotalLossAmount + scaledPnL).toFixed(2)), // since scaledPnL negative if loss
      },
      dailyBreakdown: Object.entries(dailyGroups).map(([date, pnl])=>({
        date,
        pnl: Number(pnl.toFixed(2)),
        scaledPnL: Number((pnl*scaleFactor).toFixed(2)),
        trades: this.journal.filter(j=> (j.entryDate||'').includes(date) || j.timestamp?.includes(date)).length
      })).slice(-14).reverse(),
      scaleFactor,
    };
  }

  getAllChallengesComparison() {
    return Object.keys(PROP_FIRMS).map(key => {
      const stats = this.calculateStats(key);
      return {
        key,
        name: stats.challenge.name,
        accountSize: stats.accountSize,
        profitTarget: stats.propStats.profitTargetAmount,
        scaledPnL: stats.journalStats.scaledPnL,
        progress: stats.propStats.profitProgress,
        status: stats.propStats.status,
        statusColor: stats.propStats.statusColor,
        tradingDays: stats.propStats.tradingDays,
        winRate: stats.journalStats.winRate,
      };
    }).sort((a,b)=>b.progress - a.progress);
  }
}
