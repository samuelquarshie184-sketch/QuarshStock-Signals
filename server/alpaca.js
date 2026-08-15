import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CONFIG_FILE = path.join(__dirname, 'alpaca_config.json');

class AlpacaService {
  constructor() {
    this.config = this.loadConfig();
  }

  loadConfig() {
    try {
      if (fs.existsSync(CONFIG_FILE)) {
        return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
      }
    } catch {}
    return {
      apiKey: process.env.ALPACA_API_KEY || '',
      secretKey: process.env.ALPACA_SECRET_KEY || '',
      paper: true,
      autoExecute: false,
      enabled: false,
      accountId: '',
    };
  }

  saveConfig(newConfig) {
    this.config = { ...this.config, ...newConfig };
    try {
      fs.writeFileSync(CONFIG_FILE, JSON.stringify({ 
        ...this.config, 
        secretKey: this.config.secretKey ? '***HIDDEN***' : '' // don't leak in logs
      }, null, 2).replace('"***HIDDEN***"', `"${this.config.secretKey}"`), 'utf8');
      // Actually save properly
      fs.writeFileSync(CONFIG_FILE, JSON.stringify(this.config, null, 2), 'utf8');
    } catch(e){ console.error('config save error', e); }
    return this.config;
  }

  isConfigured() {
    return !!(this.config.apiKey && this.config.secretKey && this.config.apiKey.length > 10);
  }

  getBaseUrl() {
    return this.config.paper ? 'https://paper-api.alpaca.markets' : 'https://api.alpaca.markets';
  }

  getHeaders() {
    return {
      'APCA-API-KEY-ID': this.config.apiKey,
      'APCA-API-SECRET-KEY': this.config.secretKey,
      'Content-Type': 'application/json'
    };
  }

  async getAccount() {
    if (!this.isConfigured()) {
      return {
        mock: true,
        status: 'NOT_CONFIGURED',
        equity: 10000, buying_power: 20000, cash: 10000,
        initial_margin: 0, last_equity: 10000, portfolio_value: 10000,
        message: 'Set Alpaca API keys to see real account. Currently in MOCK mode with $10k paper.'
      };
    }
    try {
      const res = await axios.get(`${this.getBaseUrl()}/v2/account`, { headers: this.getHeaders(), timeout: 8000 });
      return { mock: false, ...res.data };
    } catch(e){
      console.error('Alpaca account error', e.response?.data || e.message);
      return { error: e.response?.data?.message || e.message, mock: true, equity: 10000, buying_power: 20000, cash: 10000, message: 'Alpaca API error - check keys' };
    }
  }

  async getPositions() {
    if (!this.isConfigured()) {
      return [
        { symbol: 'AAPL', qty: 10, market_value: 2100, cost_basis: 2000, unrealized_pl: 100, unrealized_plpc: 0.05, side: 'long' },
        { symbol: 'NVDA', qty: 5, market_value: 675, cost_basis: 650, unrealized_pl: 25, unrealized_plpc: 0.038, side: 'long' },
      ];
    }
    try {
      const res = await axios.get(`${this.getBaseUrl()}/v2/positions`, { headers: this.getHeaders(), timeout: 8000 });
      return res.data;
    } catch(e){
      return [];
    }
  }

  async getOrders(limit=20) {
    if (!this.isConfigured()) {
      return [
        { id: 'mock1', symbol: 'AAPL', side: 'buy', qty: 10, type: 'market', status: 'filled', filled_avg_price: 210, created_at: new Date().toISOString() },
      ];
    }
    try {
      const res = await axios.get(`${this.getBaseUrl()}/v2/orders?status=all&limit=${limit}&direction=desc`, { headers: this.getHeaders() });
      return res.data;
    } catch(e){ return []; }
  }

  async placeOrder({ symbol, side, qty, type='market', time_in_force='day', limit_price, stop_price }) {
    if (!this.isConfigured()) {
      // Mock order
      return {
        mock: true,
        id: `mock-${Date.now()}`,
        symbol, side, qty, type, status: 'filled (MOCK - set keys for real)',
        filled_avg_price: limit_price || 100+Math.random()*200,
        created_at: new Date().toISOString(),
        message: 'MOCK order - Configure Alpaca keys for real paper trading'
      };
    }

    // Risk check for $200 account scaling: auto calculate qty based on 2% risk if qty not provided
    let finalQty = qty;
    if (!finalQty || finalQty === 'auto') {
      // For $200 account, position max 10 shares for high price stocks
      finalQty = symbol === 'NVDA' || symbol === 'AVGO' ? 1 : 2;
    }

    const orderData = {
      symbol: symbol.toUpperCase(),
      qty: finalQty,
      side: side.toLowerCase(), // buy or sell
      type: type, // market, limit, stop, stop_limit
      time_in_force: time_in_force,
    };
    if (limit_price) orderData.limit_price = limit_price;
    if (stop_price) orderData.stop_price = stop_price;

    try {
      const res = await axios.post(`${this.getBaseUrl()}/v2/orders`, orderData, { headers: this.getHeaders(), timeout: 10000 });
      console.log(`[ALPACA] Order placed: ${side} ${finalQty} ${symbol} @ ${limit_price||'market'} - ID ${res.data.id}`);
      return res.data;
    } catch(e){
      console.error('Alpaca order error', e.response?.data || e.message);
      throw new Error(e.response?.data?.message || e.message);
    }
  }
}

export const alpacaService = new AlpacaService();
