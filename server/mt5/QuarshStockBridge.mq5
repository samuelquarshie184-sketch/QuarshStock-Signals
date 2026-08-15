//+------------------------------------------------------------------+
//|                                   QuarshStockBridge.mq5          |
//|              QuarshStock Signals -> MT5 Auto Trading Bridge       |
//|              Connects to https://quarshstock-signals.vercel.app  |
//|              For $200 account - Auto 0.01 lot, $4 risk            |
//+------------------------------------------------------------------+
#property copyright "QuarshStock Signals PRO v7 REAL"
#property link      "https://quarshstock-signals.vercel.app"
#property version   "1.08 ADJUSTABLE LOT"
#property description "QuarshStock Signals -> MT5 Bridge: Auto trades LIVE signals from QuarshStock API with 0.01 lot for $200 account. Supports Stocks, Crypto, Forex, Metals with 6 layers."
#property strict

//--- Input parameters
enum ENUM_LOT_MODE
{
   LOT_MODE_FIXED = 0,      // Fixed Lot (0.01 for $200)
   LOT_MODE_RISK_PERCENT = 1, // Auto from Risk % + SL distance
   LOT_MODE_BALANCE_PERCENT = 2 // % of balance (e.g. 1% balance per trade)
};

input string   ApiUrl = "https://quarshstock-signals.vercel.app/api/mt5/latest?market=FOREX&minConf=90&format=csv"; // QuarshStock API URL
input int      MinConfidence = 90;                    // Minimum confidence % to trade (90 = STRONG only)
input ENUM_LOT_MODE LotMode = LOT_MODE_FIXED;         // Lot Size Mode - Adjustable!

//--- LOT SIZE ADJUSTABLE FOR $200 ACCOUNT ---
input double   FixedLot = 0.01;                       // 🔧 ADJUSTABLE: Fixed Lot Size (0.01 = safest for $200, 0.02 = $8 risk, 0.03 = $12 risk)
input double   RiskPercent = 2.0;                     // Risk % per trade (2% of balance = $4 for $200 account, 1% = $2 safer)
input double   MaxLot = 0.05;                         // Max Lot Safety Cap for $200 account (0.05 max = prevents blow up)
input double   LotStepIncrement = 0.01;               // Lot increment step (0.01 = standard)

//--- Presets for $200 (info only, set FixedLot above) ---
// 0.01 lot = ~$4 risk with 50 pip SL = 2% of $200 (SAFEST, recommended for novice)
// 0.02 lot = ~$8 risk = 4% of $200 (Medium)
// 0.03 lot = ~$12 risk = 6% of $200 (Risky)
// 0.05 lot = ~$20 risk = 10% of $200 (Very risky, max cap)

input bool     EnableStocks = true;                   // Trade stock signals (AAPL, NVDA if broker has US stocks)
input bool     EnableCrypto = false;                  // Trade crypto signals (BTC, ETH if broker has crypto)
input bool     EnableForex = true;                    // Trade forex signals (EUR/USD, GBP/USD, Gold XAU/USD)
input bool     EnableMetals = true;                   // Trade metals (XAU/USD Gold, XAG/USD Silver)
input int      MagicNumber = 777777;                  // Magic number for QuarshStock trades
input int      CheckIntervalSeconds = 10;             // Check API every X seconds
input bool     AutoTrade = true;                      // Auto place trades when new signal arrives
input bool     ShowAlerts = true;                     // Show popup alerts on new signal

//--- Global variables
string lastSignalId = "";
datetime lastCheckTime = 0;
int failedAttempts = 0;

//+------------------------------------------------------------------+
//| Custom function to check if symbol is tradeable                  |
//+------------------------------------------------------------------+
bool IsSymbolTradeable(string sym)
{
   // Convert QuarshStock symbol to MT5 symbol format
   // QuarshStock: EURUSD -> MT5: EURUSD or EURUSD.a or EURUSD. or EURUSDm
   // Try to find symbol in Market Watch
   
   // Exact match
   if(SymbolSelect(sym, true)) return true;
   
   // Try common suffixes for forex brokers
   string suffixes[] = {".a", ".", "m", ".pro", ".ecn", ".raw", "r", "_", "-"};
   for(int i=0; i<ArraySize(suffixes); i++)
   {
      string testSym = sym + suffixes[i];
      if(SymbolSelect(testSym, true)) return true;
      // Try prefix
      testSym = sym + suffixes[i];
      if(SymbolSelect(testSym, true)) return true;
   }
   
   // Try with / : EUR/USD -> EURUSD
   string cleanSym = sym;
   StringReplace(cleanSym, "/", "");
   if(SymbolSelect(cleanSym, true)) return true;
   
   // For crypto: BTC -> BTCUSD
   if(StringFind(sym, "USD") < 0 && !StringFind(sym, "/") >= 0)
   {
      // Check if it's crypto without USD
      string cryptoSym = sym + "USD";
      if(SymbolSelect(cryptoSym, true)) return true;
      cryptoSym = sym + "/USD";
      if(SymbolSelect(cryptoSym, true)) return true;
   }
   
   return false;
}

string NormalizeSymbol(string quarshSymbol)
{
   // Convert QuarshStock symbol to MT5 broker symbol
   string sym = quarshSymbol;
   StringReplace(sym, "/", "");
   
   // Check exact
   if(SymbolSelect(sym, true)) return sym;
   
   // Try with suffixes
   string suffixes[] = {".a", ".", "m", ".pro", ".ecn", ".raw"};
   for(int i=0; i<ArraySize(suffixes); i++)
   {
      string test = sym + suffixes[i];
      if(SymbolSelect(test, true)) return test;
   }
   
   // Try crypto
   string cryptoTry = sym + "USD";
   if(SymbolSelect(cryptoTry, true)) return cryptoTry;
   
   return sym; // Return original, will try anyway
}

//+------------------------------------------------------------------+
//| Calculate lot size - ADJUSTABLE FOR $200 ACCOUNT                  |
//+------------------------------------------------------------------+
double CalculateLotSize(string symbol, double entry, double sl)
{
   double accountBalance = AccountInfoDouble(ACCOUNT_BALANCE);
   if(accountBalance <= 0) accountBalance = 200.0; // Fallback for $200 account
   
   // LOT MODE 0: Fixed Lot - Fully adjustable via input FixedLot
   if(LotMode == LOT_MODE_FIXED)
   {
      Print("QuarshStock: Using FIXED LOT ", DoubleToString(FixedLot, 2), " for account $", DoubleToString(accountBalance,2), " (Risk ~$", DoubleToString(accountBalance * RiskPercent / 100.0, 2), ")");
      return FixedLot;
   }
   
   double slPoints = MathAbs(entry - sl);
   if(slPoints == 0) return FixedLot;
   
   double tickValue = SymbolInfoDouble(symbol, SYMBOL_TRADE_TICK_VALUE);
   double tickSize = SymbolInfoDouble(symbol, SYMBOL_TRADE_TICK_SIZE);
   if(tickValue == 0 || tickSize == 0) return FixedLot;
   
   // LOT MODE 1: Risk Percent (e.g. 2% of balance = $4 for $200)
   if(LotMode == LOT_MODE_RISK_PERCENT)
   {
      double riskMoney = accountBalance * RiskPercent / 100.0;
      double riskPerLot = (slPoints / tickSize) * tickValue;
      if(riskPerLot == 0) return FixedLot;
      double lots = riskMoney / riskPerLot;
      double minLot = SymbolInfoDouble(symbol, SYMBOL_VOLUME_MIN);
      double maxLot = SymbolInfoDouble(symbol, SYMBOL_VOLUME_MAX);
      double lotStep = SymbolInfoDouble(symbol, SYMBOL_VOLUME_STEP);
      lots = MathMax(minLot, MathMin(maxLot, lots));
      lots = MathFloor(lots / lotStep) * lotStep;
      lots = MathMin(lots, MaxLot);
      lots = MathMax(lots, minLot);
      Print("QuarshStock: Auto Risk ", RiskPercent, "% of $", DoubleToString(accountBalance,2), " = $", DoubleToString(riskMoney,2), " risk, SL ", DoubleToString(slPoints,5), " => Lot ", DoubleToString(lots,2));
      return NormalizeDouble(lots, 2);
   }
   
   // LOT MODE 2: Balance Percent
   if(LotMode == LOT_MODE_BALANCE_PERCENT)
   {
      double percent = RiskPercent / 100.0;
      double lots = (accountBalance * percent) / 1000.0;
      lots = MathMax(SymbolInfoDouble(symbol, SYMBOL_VOLUME_MIN), lots);
      lots = MathMin(lots, MaxLot);
      return NormalizeDouble(lots, 2);
   }
   
   return FixedLot;
}

//+------------------------------------------------------------------+
//| Place trade from QuarshStock signal                              |
//+------------------------------------------------------------------+
bool PlaceQuarshStockTrade(string symbol, string type, double entry, double sl, double tp, double tp2, int confidence, string strategy, string displaySymbol)
{
   string mt5Symbol = NormalizeSymbol(symbol);
   
   if(!IsSymbolTradeable(mt5Symbol))
   {
      Print("QuarshStock: Symbol not tradeable in MT5 Market Watch: ", symbol, " tried as ", mt5Symbol, " - Add it to Market Watch manually");
      return false;
   }
   
   if(!SymbolSelect(mt5Symbol, true))
   {
      Print("QuarshStock: Failed to select symbol: ", mt5Symbol);
      return false;
   }
   
   // Calculate lot size for $200 account
   double lotSize = CalculateLotSize(mt5Symbol, entry, sl);
   
   // Determine order type
   ENUM_ORDER_TYPE orderType;
   if(type == "BUY") orderType = ORDER_TYPE_BUY;
   else if(type == "SELL") orderType = ORDER_TYPE_SELL;
   else
   {
      Print("QuarshStock: Unknown type: ", type);
      return false;
   }
   
   // Check if we already have position for this symbol with same magic
   for(int i=0; i<PositionsTotal(); i++)
   {
      ulong posTicket = PositionGetTicket(i);
      if(posTicket > 0)
      {
         string posSymbol = PositionGetString(POSITION_SYMBOL);
         long posMagic = PositionGetInteger(POSITION_MAGIC);
         if(posSymbol == mt5Symbol && posMagic == MagicNumber)
         {
            Print("QuarshStock: Already have position for ", mt5Symbol, " with magic ", MagicNumber, " - Skip");
            return false;
         }
      }
   }
   
   MqlTradeRequest request;
   MqlTradeResult result;
   ZeroMemory(request);
   ZeroMemory(result);
   
   request.action = TRADE_ACTION_DEAL;
   request.symbol = mt5Symbol;
   request.volume = lotSize;
   request.type = orderType;
   request.price = SymbolInfoDouble(mt5Symbol, orderType == ORDER_TYPE_BUY ? SYMBOL_ASK : SYMBOL_BID);
   request.sl = sl;
   request.tp = tp;
   request.magic = MagicNumber;
   request.comment = "QuarshStock " + displaySymbol + " " + strategy + " Conf " + IntegerToString(confidence) + "%";
   request.type_filling = ORDER_FILLING_IOC;
   request.deviation = 20;
   
   if(!OrderSend(request, result))
   {
      Print("QuarshStock: OrderSend failed for ", mt5Symbol, " Error: ", GetLastError(), " Result: ", result.retcode, " Comment: ", result.comment);
      return false;
   }
   
   if(result.retcode == TRADE_RETCODE_DONE || result.retcode == TRADE_RETCODE_PLACED)
   {
      Print("QuarshStock: SUCCESS - Placed ", type, " ", mt5Symbol, " Lot ", DoubleToString(lotSize, 2), " Entry ", DoubleToString(entry, 5), " SL ", DoubleToString(sl, 5), " TP ", DoubleToString(tp, 5), " Conf ", confidence, "% Strategy ", strategy);
      
      if(ShowAlerts)
      {
         Alert("QuarshStock AUTO TRADE: " + type + " " + displaySymbol + " Lot " + DoubleToString(lotSize,2) + " Conf " + IntegerToString(confidence) + "%");
      }
      
      // Place second TP as pending? For simplicity, we place only TP1. TP2 can be managed manually or via trailing
      // If you want TP2 as separate order with 50% lot, uncomment:
      /*
      if(tp2 > 0 && tp2 != tp)
      {
         request.volume = lotSize * 0.5;
         request.tp = tp2;
         request.comment = "QuarshStock TP2 " + displaySymbol;
         OrderSend(request, result);
      }
      */
      
      return true;
   }
   else
   {
      Print("QuarshStock: Order failed retcode: ", result.retcode, " Comment: ", result.comment);
      return false;
   }
}

//+------------------------------------------------------------------+
//| Parse simple CSV signal from API: SYMBOL,TYPE,ENTRY,SL,TP,CONF,STRAT,DISPLAY,ID |
//+------------------------------------------------------------------+
bool ParseAndTradeSignal(string response)
{
   // Expected format from /api/mt5/latest: "EURUSD,BUY,1.08450,1.07900,1.09450,99,Brahmastra Triple,EUR/USD,usdcad-123-abc"
   // Or JSON: {"symbol":"EURUSD","type":"BUY",...}
   
   // Try JSON first
   if(StringFind(response, "{") >= 0)
   {
      // Simple JSON parsing without library - extract fields manually
      string symbol = "";
      string type = "";
      double entry = 0, sl = 0, tp = 0, tp2 = 0;
      int conf = 0;
      string strategy = "";
      string display = "";
      string id = "";
      
      // Extract symbol
      int pos1 = StringFind(response, "\"symbol\":\"");
      if(pos1 >= 0)
      {
         pos1 += 10;
         int pos2 = StringFind(response, "\"", pos1);
         if(pos2 > pos1) symbol = StringSubstr(response, pos1, pos2-pos1);
      }
      // Type
      pos1 = StringFind(response, "\"type\":\"");
      if(pos1 >= 0)
      {
         pos1 += 8;
         int pos2 = StringFind(response, "\"", pos1);
         if(pos2 > pos1) type = StringSubstr(response, pos1, pos2-pos1);
      }
      // Entry
      pos1 = StringFind(response, "\"entry\":");
      if(pos1 >= 0)
      {
         pos1 += 8;
         int pos2 = StringFind(response, ",", pos1);
         if(pos2 < 0) pos2 = StringFind(response, "}", pos1);
         if(pos2 > pos1) entry = StringToDouble(StringSubstr(response, pos1, pos2-pos1));
      }
      // SL
      pos1 = StringFind(response, "\"stopLoss\":");
      if(pos1 >= 0)
      {
         pos1 += 11;
         int pos2 = StringFind(response, ",", pos1);
         if(pos2 < 0) pos2 = StringFind(response, "}", pos1);
         if(pos2 > pos1) sl = StringToDouble(StringSubstr(response, pos1, pos2-pos1));
      }
      // TP
      pos1 = StringFind(response, "\"takeProfit\":");
      if(pos1 >= 0)
      {
         pos1 += 13;
         int pos2 = StringFind(response, ",", pos1);
         if(pos2 < 0) pos2 = StringFind(response, "}", pos1);
         if(pos2 > pos1) tp = StringToDouble(StringSubstr(response, pos1, pos2-pos1));
      }
      // ID
      pos1 = StringFind(response, "\"id\":\"");
      if(pos1 >= 0)
      {
         pos1 += 6;
         int pos2 = StringFind(response, "\"", pos1);
         if(pos2 > pos1) id = StringSubstr(response, pos1, pos2-pos1);
      }
      // Confidence
      pos1 = StringFind(response, "\"confidence\":");
      if(pos1 >= 0)
      {
         pos1 += 13;
         int pos2 = StringFind(response, ",", pos1);
         if(pos2 < 0) pos2 = StringFind(response, "}", pos1);
         if(pos2 > pos1) conf = (int)StringToInteger(StringSubstr(response, pos1, pos2-pos1));
      }
      
      if(symbol == "" || type == "" || entry == 0) return false;
      
      // Check if already traded this signal ID
      if(id != "" && id == lastSignalId)
      {
         // Already traded this signal
         return false;
      }
      
      if(conf < MinConfidence)
      {
         Print("QuarshStock: Signal confidence ", conf, "% < MinConfidence ", MinConfidence, "% - Skip ", symbol);
         return false;
      }
      
      // Check market filters
      if(StringFind(symbol, "USD") >= 0 && !EnableForex && !EnableMetals) return false;
      if((symbol == "BTC" || symbol == "ETH" || symbol == "SOL") && !EnableCrypto) return false;
      if(!EnableMetals && (symbol == "XAUUSD" || symbol == "XAGUSD")) return false;
      
      // Place trade
      if(AutoTrade)
      {
         if(PlaceQuarshStockTrade(symbol, type, entry, sl, tp, 0, conf, strategy, symbol))
         {
            lastSignalId = id;
            return true;
         }
      }
      else
      {
         Print("QuarshStock: AutoTrade disabled - Would trade: ", type, " ", symbol, " Entry ", entry, " SL ", sl, " TP ", tp, " Conf ", conf, "%");
         if(ShowAlerts) Alert("QuarshStock Signal (No Auto): " + type + " " + symbol + " Conf " + IntegerToString(conf) + "%");
         lastSignalId = id;
         return true;
      }
   }
   else
   {
      // CSV format: SYMBOL,TYPE,ENTRY,SL,TP,CONF,STRATEGY,DISPLAY,ID
      string parts[];
      int num = StringSplit(response, ',', parts);
      if(num < 5) return false;
      
      string sym = parts[0];
      string typ = parts[1];
      double ent = StringToDouble(parts[2]);
      double stopLoss = StringToDouble(parts[3]);
      double takeProfit = StringToDouble(parts[4]);
      int conf = num > 5 ? (int)StringToInteger(parts[5]) : 80;
      string strat = num > 6 ? parts[6] : "QuarshStock";
      string disp = num > 7 ? parts[7] : sym;
      string sigId = num > 8 ? parts[8] : sym + "_" + TimeToString(TimeLocal());
      
      if(sigId == lastSignalId) return false;
      if(conf < MinConfidence) return false;
      
      if(AutoTrade)
      {
         if(PlaceQuarshStockTrade(sym, typ, ent, stopLoss, takeProfit, 0, conf, strat, disp))
         {
            lastSignalId = sigId;
            return true;
         }
      }
   }
   
   return false;
}

//+------------------------------------------------------------------+
//| Fetch latest signal from QuarshStock API                         |
//+------------------------------------------------------------------+
bool FetchQuarshStockSignal()
{
   string url = ApiUrl;
   // Add query params for filtering: market, minConf, etc.
   // For forex only: ?market=FOREX&minConf=90
   // For all: ?minConf=90
   
   string headers = "";
   char postData[];
   char result[];
   string resultHeaders;
   
   // WebRequest requires URL to be added in MT5 Options -> Expert Advisors -> Allow WebRequest for listed URL
   // Add: https://quarshstock-signals.vercel.app
   
   ResetLastError();
   int res = WebRequest("GET", url, headers, 5000, postData, result, resultHeaders);
   
   if(res == -1)
   {
      int err = GetLastError();
      if(err == 4060) Print("QuarshStock: WebRequest 4060 error - Add URL to MT5 Options -> Expert Advisors -> Allow WebRequest: ", url);
      else Print("QuarshStock: WebRequest failed, error: ", err);
      failedAttempts++;
      if(failedAttempts > 10)
      {
         Print("QuarshStock: Too many failed attempts, check internet and URL in MT5 Options");
         failedAttempts = 0;
      }
      return false;
   }
   
   if(res != 200)
   {
      Print("QuarshStock: HTTP error: ", res, " - Response: ", CharArrayToString(result));
      return false;
   }
   
   string response = CharArrayToString(result);
   // Print("QuarshStock: Response: ", StringSubstr(response, 0, 200));
   
   failedAttempts = 0;
   return ParseAndTradeSignal(response);
}

//+------------------------------------------------------------------+
//| Expert initialization function                                   |
//+------------------------------------------------------------------+
int OnInit()
{
   double accBal = AccountInfoDouble(ACCOUNT_BALANCE);
   if(accBal <= 0) accBal = 200.0;
   Print("QuarshStock Bridge EA v1.08 ADJUSTABLE LOT Initialized");
   Print("QuarshStock API URL: ", ApiUrl);
   Print("Min Confidence: ", MinConfidence, "%");
   Print("Lot Mode: ", EnumToString(LotMode), " FixedLot: ", FixedLot, " Risk%: ", RiskPercent, "% ($", DoubleToString(accBal * RiskPercent / 100.0, 2), " risk for $", DoubleToString(accBal,2), " account) MaxLot: ", MaxLot);
   Print("Presets for $200: 0.01 lot = ~$4 risk (2%) SAFEST, 0.02 = $8 risk 4% Medium, 0.03 = $12 risk 6% Risky, 0.05 max = $20 risk 10% Very risky");
   Print("Markets: Stocks=", EnableStocks, " Crypto=", EnableCrypto, " Forex=", EnableForex, " Metals=", EnableMetals);
   Print("Magic Number: ", MagicNumber);
   Print("IMPORTANT: Add URL to MT5 Options -> Expert Advisors -> Allow WebRequest: https://quarshstock-signals.vercel.app");
   
   EventSetTimer(CheckIntervalSeconds);
   
   // Test API on init
   FetchQuarshStockSignal();
   
   return(INIT_SUCCEEDED);
}

//+------------------------------------------------------------------+
//| Expert deinitialization function                                 |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
   EventKillTimer();
   Print("QuarshStock Bridge EA Deinitialized, reason: ", reason);
}

//+------------------------------------------------------------------+
//| Timer function - checks API every CheckIntervalSeconds           |
//+------------------------------------------------------------------+
void OnTimer()
{
   if(TimeLocal() - lastCheckTime < CheckIntervalSeconds) return;
   lastCheckTime = TimeLocal();
   
   FetchQuarshStockSignal();
}

//+------------------------------------------------------------------+
//| Expert tick function (also checks on new tick)                   |
//+------------------------------------------------------------------+
void OnTick()
{
   // Optional: Also check on every new tick for faster reaction
   // But timer is enough to avoid spam
}

//+------------------------------------------------------------------+
//| Chart event (for manual button)                                  |
//+------------------------------------------------------------------+
void OnChartEvent(const int id, const long &lparam, const double &dparam, const string &sparam)
{
   if(id == CHARTEVENT_OBJECT_CLICK)
   {
      if(sparam == "QuarshStockTestButton")
      {
         Print("QuarshStock: Test button clicked - Fetching signal");
         FetchQuarshStockSignal();
      }
   }
}
