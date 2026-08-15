export class PositionSizer {
  // Kelly Criterion: f* = (bp - q) / b
  // where b = odds received (avgWin/avgLoss), p = win prob, q = 1-p
  calculateKelly(winRatePercent, avgWinPercent, avgLossPercent) {
    const p = winRatePercent / 100;
    const q = 1 - p;
    const b = Math.abs(avgWinPercent / avgLossPercent); // payoff ratio
    
    if (b <= 0) return { kelly: 0, halfKelly: 0, quarterKelly: 0, message: 'Invalid payoff ratio' };
    
    const kelly = (b * p - q) / b; // Full Kelly
    const halfKelly = kelly / 2;
    const quarterKelly = kelly / 4;
    
    let recommendation = '';
    if (kelly < 0) recommendation = 'Negative edge - Don\'t trade or fix strategy';
    else if (kelly < 0.02) recommendation = 'Very small edge - Use 0.5% risk max';
    else if (kelly < 0.1) recommendation = `Good edge - Use Quarter Kelly ${ (quarterKelly*100).toFixed(2)}% or Half Kelly ${(halfKelly*100).toFixed(2)}%`;
    else recommendation = `Strong edge - Use Half Kelly ${(halfKelly*100).toFixed(2)}% for safety (Full Kelly ${(kelly*100).toFixed(2)}% too risky)`;
    
    return {
      winRate: winRatePercent,
      avgWin: avgWinPercent,
      avgLoss: Math.abs(avgLossPercent),
      payoffRatio: Number(b.toFixed(2)),
      kelly: Number((kelly*100).toFixed(2)), // as %
      halfKelly: Number((halfKelly*100).toFixed(2)),
      quarterKelly: Number((quarterKelly*100).toFixed(2)),
      recommendation,
      safeRisk: Number((quarterKelly*100).toFixed(2)), // Safe to use quarter Kelly
    };
  }

  // ATR Position Sizing
  calculateATRPosition(accountBalance, riskPercent, atrValue, entryPrice, atrMultiplier = 1.5, symbolType = 'forex') {
    const riskAmount = accountBalance * riskPercent / 100;
    
    // ATR-based stop: SL = ATR * multiplier
    const atrStopDistance = atrValue * atrMultiplier;
    const stopLoss = entryPrice - atrStopDistance; // For BUY, example
    const stopLossPercent = (atrStopDistance / entryPrice) * 100;
    
    // Position size: riskAmount / (ATR * multiplier in $)
    // For forex: ATR in price, need to convert to $ risk per lot
    
    // Simplified: Assume $10 per pip per lot for forex majors (approx)
    // More accurate would use tick value, but for $200 account we use simplified
    
    let riskPerUnit;
    if (symbolType === 'forex') {
      // Forex: 1 pip = 0.0001, $10 per pip per lot for majors
      // ATR stop in pips = ATR / 0.0001
      const atrPips = atrStopDistance / 0.0001;
      riskPerUnit = atrPips * 10; // $ risk per 1 lot
    } else if (symbolType === 'crypto') {
      // Crypto: risk per 1 BTC = ATR distance * 1
      riskPerUnit = atrStopDistance * 1;
    } else {
      // Stocks: risk per 1 share = ATR stop distance
      riskPerUnit = atrStopDistance;
    }
    
    if (riskPerUnit <= 0) {
      return { error: 'Invalid ATR or risk' };
    }
    
    const positionSize = riskAmount / riskPerUnit; // in lots or shares or BTC
    
    // For $200 account, cap and adjust
    let lotSize;
    let units;
    let recommendation = '';
    
    if (symbolType === 'forex') {
      lotSize = positionSize; // in lots
      // For $200, 0.01 lot is safest
      const maxLot = 0.05;
      const minLot = 0.01;
      lotSize = Math.max(minLot, Math.min(maxLot, lotSize));
      
      if (lotSize > 0.03) recommendation = `High volatility - ATR ${atrValue.toFixed(5)} wide SL ${atrStopDistance.toFixed(5)} (${stopLossPercent.toFixed(2)}%) - Use max 0.02 lot for $200 to stay safe`;
      else recommendation = `ATR ${atrValue.toFixed(5)} - Good for 0.01-0.02 lot with $${riskAmount} risk`;
      
      units = `${lotSize.toFixed(2)} lots`;
    } else if (symbolType === 'crypto') {
      units = `${positionSize.toFixed(4)} BTC/ETH`;
      lotSize = positionSize;
      recommendation = `Crypto ATR $${atrValue.toFixed(2)} - Position ${positionSize.toFixed(4)} coins for $${riskAmount} risk`;
    } else {
      units = `${Math.floor(positionSize)} shares`;
      lotSize = Math.floor(positionSize);
      recommendation = `Stock ATR $${atrValue.toFixed(2)} - ${Math.floor(positionSize)} shares for $${riskAmount} risk`;
    }
    
    return {
      accountBalance,
      riskPercent,
      riskAmount,
      atrValue,
      atrMultiplier,
      atrStopDistance: Number(atrStopDistance.toFixed(5)),
      stopLossPercent: Number(stopLossPercent.toFixed(2)),
      stopLossPrice: Number(stopLoss.toFixed(5)),
      positionSize: Number(lotSize.toFixed(2)),
      units,
      recommendation,
      symbolType,
      // For MT5 copy card
      mt5Lot: Number(lotSize.toFixed(2)),
      for200Account: {
        suggestedLot: symbolType === 'forex' ? 0.01 : symbolType === 'crypto' ? 0.001 : 1,
        risk: '$4 for 2% of $200',
        safe: 'Use 0.01 lot for $200 safest'
      }
    };
  }

  // Dynamic sizer combining Kelly + ATR for $200 account
  calculateOptimalFor200(symbol, winRate, avgWin, avgLoss, atr, entryPrice, symbolType='forex', accountBalance=200) {
    const kelly = this.calculateKelly(winRate, avgWin, avgLoss);
    const atrPos = this.calculateATRPosition(accountBalance, kelly.safeRisk || 2, atr, entryPrice, 1.5, symbolType);
    
    // Recommended is min of Kelly safe and ATR
    const recommendedLot = Math.min(atrPos.positionSize, 0.02); // Cap at 0.02 for $200 to be extra safe
    
    return {
      symbol,
      accountBalance,
      kelly,
      atr: atrPos,
      recommended: {
        lot: Number(recommendedLot.toFixed(2)),
        riskPercent: kelly.safeRisk,
        riskAmount: accountBalance * (kelly.safeRisk/100),
        reasoning: `Kelly says ${(kelly.safeRisk)}% risk (${kelly.recommendation}) + ATR says ${atrPos.units} for $${atrPos.riskAmount} risk → Recommended min: ${recommendedLot.toFixed(2)} lots safest for $200`,
        forMT5: `FixedLot=${recommendedLot.toFixed(2)} RiskPercent=${kelly.safeRisk} MaxLot=0.05`,
      },
      conservatism: 'For $200 account, always use 0.01 lot fixed until you have 20 trades proven edge, then use Kelly/ATR hybrid'
    };
  }
}

export const positionSizer = new PositionSizer();
