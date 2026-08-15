# GitHub Upload - Novice Guide (No Commands Needed!)

You have a ZIP file: `quarshstock-signals-for-github.zip` (88KB) - This is your complete QuarshStock app ready for Vercel.

## What Files Are Inside? (30 files you will upload)

```
quarshstock-signals/
├── index.html                  <- Main page (renamed to QuarshStock)
├── package.json                <- Tells Vercel how to build
├── vercel.json                 <- Vercel config (makes backend+frontend work)
├── render.yaml                 <- Render config (optional)
├── vite.config.js
├── .env.example                <- Example keys
├── .gitignore
├── public/                     <- Icons
│   ├── favicon.svg
│   └── icons.svg
├── server/                     <- Backend - LIVE engine
│   ├── index.js                <- Main server - Stocks+Crypto+Finnhub+Regime+PDF
│   ├── scanner.js              <- 13 strategies + Crypto + Regime Filter
│   ├── alpaca.js               <- Alpaca auto-trade
│   └── finnhub.js              <- Real data Finnhub
└── src/                        <- Frontend - Cinematic dashboard
    ├── App.jsx                 <- Main app - 8 tabs: LIVE, CRYPTO, DAILY, BOARDS, BACKTEST, JOURNAL, WEBHOOK, ALPACA
    ├── main.jsx
    ├── index.css
    ├── App.css
    └── assets/
```

**DO NOT upload:** `node_modules/` (huge), `dist/`, `journal.json` (private)

---

## STEP BY STEP - Upload via GitHub Website (Drag & Drop, No Code!)

### Part 1: Create GitHub Account & Empty Repo

1. Go to **github.com** on your phone or laptop
2. Click **Sign Up** (top right) → Enter email, password, username like `quarshboy123` → Verify email (check inbox)
3. After login, click **+** icon top right → **New repository**
4. Fill:
   - Repository name: `quarshstock-signals` (exactly this, small letters)
   - Description: `QuarshStock Signals - Live Stock & Crypto Terminal`
   - Choose **Public** (important for free Vercel)
   - **UNCHECK** "Add a README file" (leave empty!)
   - Click **Create repository** button (green)

5. You will see a page that says "...or push an existing repository" with a link. KEEP THIS PAGE OPEN. Your repo link will be like `https://github.com/YOURUSERNAME/quarshstock-signals`

### Part 2: Download & Extract ZIP

6. **On this page** where you are chatting with me, you see a file at top: `quarshstock-signals-for-github.zip` → Click it → Click **Download** button → Save on your computer/phone Downloads folder

7. **On Computer (Windows):**
   - Go to Downloads → Right click `quarshstock-signals-for-github.zip` → **Extract All...** → Extract
   - You will get folder `quarshstock-signals-for-github` with all files inside

   **On Phone (Android):**
   - Download → Open Files app → Downloads → Tap ZIP → Extract

### Part 3: Upload Files via Drag & Drop (Easiest!)

8. Go back to your empty GitHub repo page (the one from Step 5)

9. You will see a blue link **"uploading an existing file"** → Click it

10. You will see a box that says **"Drag files here to add them to your repository"**

11. **Open the extracted folder** from Step 7 on your computer. Select ALL files inside:
    - On Windows: Press `Ctrl + A` to select all → Drag them into the GitHub upload box
    - You should see files like `index.html`, `package.json`, `vercel.json`, `src`, `server` uploading

12. Wait for upload to finish (progress bar). You should see 30 files.

13. Scroll down → In **Commit changes** box, type `Initial upload QuarshStock v6` → Click green **Commit changes** button

14. DONE! Your GitHub repo now has all your code! You will see file list with `src`, `server`, etc.

### Part 4: Deploy FREE on Vercel (2 mins)

15. Go to **vercel.com** → Click **Sign Up** → **Continue with GitHub** → Authorize Vercel to see your repos

16. After login, click **Add New...** → **Project**

17. You will see list → Find `quarshstock-signals` → Click **Import**

18. Leave everything default:
    - Framework: Vite
    - Build Command: `npm run build`
    - Output: `dist`
    - Don't change

19. Click **Environment Variables** → Add if you want (optional, you can add later in app UI):
    - `ALPACA_API_KEY` = your Alpaca key
    - `ALPACA_SECRET_KEY` = secret
    - Or skip

20. Click **Deploy** → Wait 2-3 minutes → Confetti! 🎉

21. Your LIVE LINK appears: `https://quarshstock-signals-xyz.vercel.app` → Click it → Your cinematic QuarshStock Signals loads LIVE!

### Part 5: Test Live

22. Open live link on phone → Click CRYPTO tab → See BTC $67k signals live scanning
23. Click ALPACA tab → Paste Alpaca paper keys → SAVE → Toggle AUTO-EXECUTE ON
24. Click WEBHOOK tab → Copy webhook URL `https://your-live-link.vercel.app/api/webhook/tradingview` → Paste in TradingView Alert → Works 24/7!

### Troubleshooting for Novice

- **Upload fails?** Make sure you extracted ZIP first, not uploading the ZIP itself. Upload the FILES INSIDE, not the ZIP file.
- **Vercel build fails?** Make sure you uploaded `package.json` and `vercel.json`. If missing, re-upload.
- **Live site shows API only?** Means `dist` not built - Vercel should build automatically. Check Vercel logs: Click Deployment → Logs.
- **Need help?** Tell me your GitHub repo link like `https://github.com/YourName/quarshstock-signals` and I will check if files are correct.

### What Next After Live?

- Daily: Open live link 9pm Ghana → DAILY tab → Copy signal → Auto logs to JOURNAL
- Weekly: JOURNAL tab → EXPORT CSV for taxes
- Monthly: BACKTEST tab → Enter Finnhub free key → RUN REAL data backtest → EXPORT PDF REPORT

You now own a Bloomberg-style terminal live on internet for FREE!
