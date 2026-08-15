# Deploy QuarshStock PRO v5 LIVE - Step by Step for Novice

Your app now has frontend + backend combined. One command deploys it live with permanent https link for TradingView webhooks.

## Option 1: Deploy FREE on Render (Recommended for you - Easiest, permanent https)

### Step 1: Push code to GitHub
1. Go to github.com → New Repository → Name `signalcraft-pro` → Create (public)
2. On your computer sandbox terminal run:
```
cd /home/user/stock-signal-pro
git init
git add .
git commit -m "QuarshStock PRO v5 live ready"
git branch -M main
git remote add origin https://github.com/YOURUSERNAME/signalcraft-pro.git
git push -u origin main
```
Replace YOURUSERNAME with your GitHub username.

### Step 2: Deploy on Render.com
1. Go to render.com → Sign Up with GitHub
2. Click **New +** → **Web Service**
3. Connect your `signalcraft-pro` repo → Select it
4. Render asks:
   - **Name**: signalcraft-pro
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
   - **Plan**: Free (or Starter $7/mo for always-on, free sleeps after 15min)
5. Click **Advanced** → Add Environment Variables:
   - `ALPACA_API_KEY` = your PK... key (optional, can add later in app UI too)
   - `ALPACA_SECRET_KEY` = your secret
   - `NODE_ENV` = production
6. Click **Create Web Service**
7. Wait 3-5 minutes - Render builds. You will see logs: "PRO v5 LIVE READY"
8. Your LIVE URL appears at top: `https://signalcraft-pro.onrender.com` - This is your permanent link!

### Step 3: Use LIVE URL
- Open `https://your-app.onrender.com` → Your cinematic dashboard live!
- Webhook URL becomes: `https://your-app.onrender.com/api/webhook/tradingview` - Paste this in TradingView Alerts (TradingView requires https - Render gives https free)
- Share link with anyone, works on phone.

## Option 2: Deploy on Vercel (Frontend fast, but need separate backend)

If you want Vercel:
1. vercel.com → Import GitHub repo
2. Build Command: `npm run build`
3. Output Directory: `dist`
4. Add env vars same as above
5. For backend, still need Render for API, or use Vercel serverless.

**Recommendation: Use Render single service - it hosts both frontend + backend together, simplest for novice.**

## After Live Deployment

1. Test: open your live URL → should see LIVE signals
2. Go to ALPACA tab → paste keys again (Render free tier wipes files on sleep, so paste again or set env vars in Render dashboard to persist)
3. Go to WEBHOOK tab → Your webhook URL is now permanent https → Paste in TradingView
4. TradingView alerts will now hit your LIVE site 24/7 even when your laptop is off (if you use Starter $7 plan - free plan sleeps)

## How to Keep Free Tier Always On (optional $7/mo)

Render Free sleeps after 15min no traffic. For true 24/7:
- Upgrade to Starter $7/mo OR
- Use UptimeRobot.com free to ping your site every 5 min to keep awake

## For Your $200 Strategy - Live

Once live:
- Daily at 9pm Ghana time: Open your live link on phone
- DAILY tab → Copy signal → Auto logs to Journal (file will be on Render server)
- Export CSV for taxes anytime from live site

You now own a Bloomberg-style terminal live on internet!

Need help pushing to GitHub? Tell me your GitHub username and I will give exact commands.
