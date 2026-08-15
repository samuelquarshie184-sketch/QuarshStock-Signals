# Deploy FREE on Vercel - Novice Guide

YES! Vercel FREE works for your QuarshStock PRO. Your app is React + Node, Vercel loves that. 100GB bandwidth free forever.

## Why Vercel FREE is Good vs Render

| Feature | Vercel FREE | Render FREE |
|---------|-------------|-------------|
| Always HTTPS | Yes | Yes |
| Speed | Very Fast (CDN global) | Medium |
| Sleep? | No sleep - always on! | Sleeps after 15min |
| Webhook works 24/7 | YES | Needs $7 or UptimeRobot |
| Journal file persists? | No (serverless resets) - use env / external DB later | No on free too |
| Best for | Your case - TradingView needs always-on webhook | Good alternative |

**For you, Vercel FREE is BETTER than Render FREE because TradingView webhooks need always-on.**

## Deploy in 5 Minutes - Novice Steps

### Step 1: Push to GitHub (same as before)
1. github.com → New Repo → `signalcraft-pro` → Create public
2. In your sandbox terminal I will push (tell me username), or run:
```
git init
git add .
git commit -m "v5 live vercel ready"
git branch -M main
git remote add origin https://github.com/YOURNAME/signalcraft-pro.git
git push -u origin main
```

### Step 2: Deploy on Vercel.com (FREE)
1. Go to **vercel.com** → Sign Up with GitHub → Authorize
2. Click **Add New Project** → Import your `signalcraft-pro` repo
3. Vercel auto detects:
   - Framework: Vite
   - Build Command: `npm run build` (leave default)
   - Output Directory: `dist`
   - Install Command: `npm install`
4. Click **Environment Variables** → Add:
   - `ALPACA_API_KEY` = your PK... (optional)
   - `ALPACA_SECRET_KEY` = secret (optional)
   - `NODE_ENV` = production
5. Click **Deploy**
6. Wait 2-3 minutes. You see "Congratulations!"
7. Your LIVE URL: `https://signalcraft-pro-xyz.vercel.app` - PERMANENT + HTTPS!

### Step 3: Test Live
- Open your vercel URL → Dashboard live!
- Webhook URL = `https://your-vercel-url.vercel.app/api/webhook/tradingview`
- Paste that in TradingView Alerts → Webhook URL
- Trades fire 24/7 even when laptop off - Vercel free does NOT sleep!

### Important: Vercel Free Notes
- Journal file resets sometimes (serverless). For now it's okay for testing.
- Later we can add free database (Vercel KV or Supabase free) to persist journal forever.
- For now, CSV export before closing - download your trades.

## What About Streamlit?

**Streamlit is Python only** - it's for Python apps like `streamlit run app.py`. Your app is JavaScript/React + Node, so Streamlit CANNOT host it.

If you want Python Streamlit version, I can build a second version:
- Streamlit Community Cloud FREE
- Python code with yfinance + pandas + plotly
- Same signals but in Python

But your current app is 10x more cinematic than Streamlit. Stick with Vercel for this one.

## Which Should You Choose?

- **Want always-on webhook FREE?** → **VERCEL** (best for you)
- **Want simple full-stack with file storage?** → **RENDER** (but sleeps on free)
- **Want Python simple?** → Streamlit (I can build new Python app)

Recommendation for you: **Deploy on VERCEL FREE now** - it's perfect for TradingView webhooks 24/7.

Give me your GitHub username and I will push + give you exact Vercel import link!
