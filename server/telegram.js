import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CONFIG_FILE = path.join(__dirname, 'telegram_config.json');

class TelegramService {
  constructor() {
    this.config = this.loadConfig();
    this.lastAlerts = new Map(); // Prevent spam: same symbol within 5 minutes
  }

  loadConfig() {
    try {
      if (fs.existsSync(CONFIG_FILE)) {
        return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
      }
    } catch {}
    return {
      botToken: process.env.TELEGRAM_BOT_TOKEN || '',
      chatId: process.env.TELEGRAM_CHAT_ID || '',
      enabled: false,
      minConfidence: 90, // Only alert STRONG signals
      autoAlert: false,
      includeForex: true,
      includeCrypto: true,
      includeStocks: true,
    };
  }

  saveConfig(newConfig) {
    this.config = { ...this.config, ...newConfig };
    try {
      fs.writeFileSync(CONFIG_FILE, JSON.stringify(this.config, null, 2), 'utf8');
    } catch(e){ console.error('telegram config save error', e); }
    return this.config;
  }

  isConfigured() {
    return !!(this.config.botToken && this.config.chatId && this.config.botToken.length > 20);
  }

  getMaskedToken() {
    if (!this.config.botToken) return '';
    const t = this.config.botToken;
    return t.slice(0,6) + '****' + t.slice(-4);
  }

  async sendMessage(text, options = {}) {
    if (!this.isConfigured()) {
      console.log('[TELEGRAM] Not configured, would send:', text.slice(0,100));
      return { mock: true, message: 'Not configured - set bot token and chat ID', wouldSend: text.slice(0,200) };
    }

    if (!this.config.enabled && !options.force) {
      console.log('[TELEGRAM] Disabled, would send:', text.slice(0,100));
      return { mock: true, message: 'Disabled' };
    }

    try {
      const url = `https://api.telegram.org/bot${this.config.botToken}/sendMessage`;
      const payload = {
        chat_id: this.config.chatId,
        text: text,
        parse_mode: 'Markdown',
        disable_web_page_preview: true,
        ...options
      };
      const res = await axios.post(url, payload, { timeout: 8000 });
      console.log(`[TELEGRAM] Sent to ${this.config.chatId}: ${text.slice(0,80)}...`);
      return res.data;
    } catch(e) {
      console.error('[TELEGRAM] Send failed:', e.response?.data || e.message);
      throw new Error(e.response?.data?.description || e.message);
    }
  }

  async sendSignalAlert(signal) {
    if (!signal) return;

    // Check confidence threshold
    if (signal.confidence < (this.config.minConfidence || 90)) {
      return { skipped: true, reason: `Confidence ${signal.confidence}% < min ${this.config.minConfidence}%` };
    }

    // Check market filters
    if (signal.market === 'CRYPTO' && !this.config.includeCrypto) return { skipped: true, reason: 'Crypto disabled' };
    if (signal.market === 'STOCK' && !this.config.includeStocks) return { skipped: true, reason: 'Stocks disabled' };
    if (signal.market === 'FOREX' && !this.config.includeForex) return { skipped: true, reason: 'Forex disabled' };

    // Anti-spam: same symbol within 5 minutes
    const key = `${signal.symbol}_${signal.type}`;
    const lastTime = this.lastAlerts.get(key);
    const now = Date.now();
    if (lastTime && now - lastTime < 5*60*1000) {
      return { skipped: true, reason: `Anti-spam: ${signal.symbol} alerted ${(now-lastTime)/1000}s ago, wait 5 min` };
    }
    this.lastAlerts.set(key, now);

    // Build professional alert message
    const emoji = signal.type === 'BUY' ? '🚀' : '🔻';
    const marketEmoji = signal.market === 'CRYPTO' ? '₿' : signal.market === 'FOREX' ? '💱' : '📈';
    const strongBadge = signal.confidence > 90 ? '🔥 STRONG' : signal.confidence > 80 ? '⚡ HIGH' : '✓ MODERATE';
    
    const layers = signal.layers;
    let layerText = '';
    if (layers) {
      layerText = `\n*6 Layers:*\n` +
        `L1: ${layers.L1_Technical?.emaStack || 'N/A'} RSI ${layers.L1_Technical?.rsi || signal.rsi} ADX ${layers.L2_MarketStructure?.adx || signal.adx}\n` +
        `L2: ${layers.L2_MarketStructure?.regime || signal.regime} ${layers.L2_MarketStructure?.bos || ''}\n` +
        `L3: ${layers.L3_SMC?.orderBlock?.type !== 'NONE' ? layers.L3_SMC.orderBlock.type : ''} ${layers.L3_SMC?.fvg?.type !== 'NONE' ? layers.L3_SMC.fvg.type : ''} ${layers.L3_SMC?.premiumDiscount?.zone || ''}\n` +
        `L4: F&G ${layers.L4_Fundamentals?.fearGreed || signal.fearGreed || '50'} ${layers.L4_Fundamentals?.rateDiff?.bias || ''}\n` +
        `L5: ML ${layers.L5_ML?.probability || signal.mlProb || signal.confidence}% ${layers.L5_ML?.direction || signal.type} (${layers.L5_ML?.model || 'XGBoost'})\n` +
        `L6: ${layers.L6_Advanced?.rsiDivergence?.div !== 'NONE' ? layers.L6_Advanced.rsiDivergence.div : ''} ${layers.L6_Advanced?.fibZone?.zone || ''}`;
    }

    const text = 
      `${emoji} *QuarshStock ${strongBadge} ${signal.type} Alert!* ${marketEmoji}\n\n` +
      `*${signal.displaySymbol || signal.symbol}* ${signal.name} - ${signal.sector}\n` +
      `*${signal.type}* @ *$${signal.entry}* | Conf: *${signal.confidence}%*\n` +
      `*SL:* $${signal.stopLoss} | *TP1:* $${signal.takeProfit} | *TP2:* $${signal.takeProfit2}\n` +
      `*RR:* 1:${signal.riskReward} | *TF:* ${signal.timeframe} | *Hold:* ${signal.holdTime}\n` +
      `*Strategy:* ${signal.primaryStrategy}\n` +
      `*Change:* ${signal.change>0?'+':''}${signal.change}% | *Vol:* x${signal.volumeRatio} | *RSI:* ${signal.rsi} | *Regime:* ${signal.regime}\n` +
      `${layerText}\n\n` +
      `*Copy:* \`${signal.type} ${signal.symbol} @ ${signal.entry} SL ${signal.stopLoss} TP ${signal.takeProfit}\`\n\n` +
      `📊 Dashboard: https://quarshstock-signals.vercel.app/\n` +
      `⏰ ${new Date().toLocaleString()} GMT`;

    return this.sendMessage(text);
  }

  async testConnection() {
    if (!this.isConfigured()) {
      return { success: false, error: 'Bot token and Chat ID not configured. Get token from @BotFather on Telegram.' };
    }
    try {
      // Test bot info
      const botInfoRes = await axios.get(`https://api.telegram.org/bot${this.config.botToken}/getMe`, { timeout: 5000 });
      const botInfo = botInfoRes.data?.result;
      
      // Test send message
      const testText = `✅ *QuarshStock Signals Test*\n\nYour Telegram alerts are working!\n\nYou will receive STRONG 90%+ signals here with 6 layers breakdown.\n\n*Markets:* Stocks, Crypto, Forex & Metals\n*Strategies:* Brahmastra Triple, EMA Stack, RSI ADX, SMC OB/FVG, ML XGBoost 6600\n\nTime: ${new Date().toISOString()}`;
      await this.sendMessage(testText, { force: true });
      
      return { 
        success: true, 
        botName: botInfo?.first_name || botInfo?.username,
        botUsername: botInfo?.username,
        message: `Test message sent to chat ${this.config.chatId}! Check Telegram.`,
        maskedToken: this.getMaskedToken()
      };
    } catch(e) {
      return { success: false, error: e.message, details: e.response?.data };
    }
  }

  async getBotInfo() {
    if (!this.isConfigured()) return { configured: false };
    try {
      const res = await axios.get(`https://api.telegram.org/bot${this.config.botToken}/getMe`, { timeout: 5000 });
      return { configured: true, bot: res.data.result, maskedToken: this.getMaskedToken() };
    } catch(e) {
      return { configured: false, error: e.message };
    }
  }
}

export const telegramService = new TelegramService();
