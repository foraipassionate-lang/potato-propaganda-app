# 🥔 POTATO PROPAGANDA - DEPLOYMENT GUIDE

Complete guide to deploy your production-grade potato kindness infrastructure.

---

## 📋 Prerequisites

- Node.js 18+ installed locally
- A Solana wallet with $POTATO tokens for testing
- GitHub account (for deployment)

---

## 🗄️ Step 1: Set Up PostgreSQL Database

### Option A: Railway (Recommended - Easiest)

1. Go to [railway.app](https://railway.app)
2. Sign up with GitHub
3. Click "New Project" → "Provision PostgreSQL"
4. Click on the PostgreSQL service
5. Go to "Variables" tab
6. Copy the `DATABASE_URL` value

### Option B: Supabase (Free Tier)

1. Go to [supabase.com](https://supabase.com)
2. Create a new project
3. Go to Settings → Database
4. Copy the connection string (URI)
5. Replace `[YOUR-PASSWORD]` with your database password

### Option C: Neon (Serverless PostgreSQL)

1. Go to [neon.tech](https://neon.tech)
2. Create account and project
3. Copy the connection string from the dashboard

---

## ⚡ Step 2: Get Helius RPC (Better than Public RPC)

1. Go to [helius.dev](https://helius.dev)
2. Sign up (free tier = 100k requests/day)
3. Create a new project
4. Copy your API key
5. Your RPC URL will be: `https://mainnet.helius-rpc.com/?api-key=YOUR_KEY`

### Why Helius?
- 🚀 Much faster than public RPC
- 📊 Better rate limits
- 🔍 Enhanced APIs (webhooks, parsed transactions)
- 💰 Free tier is generous

---

## 🐦 Step 3: Set Up Twitter/X API

### Getting API Access

1. Go to [developer.twitter.com](https://developer.twitter.com)
2. Sign up for a developer account
3. Create a new Project and App
4. Apply for "Elevated" access (required for posting)

### Configuration

1. In your app settings, enable OAuth 1.0a
2. Set permissions to "Read and Write"
3. Generate Access Token and Secret
4. Save all four values:
   - API Key
   - API Secret
   - Access Token
   - Access Token Secret

### Test Your Credentials

```javascript
const { TwitterApi } = require('twitter-api-v2');

const client = new TwitterApi({
  appKey: 'YOUR_API_KEY',
  appSecret: 'YOUR_API_SECRET',
  accessToken: 'YOUR_ACCESS_TOKEN',
  accessSecret: 'YOUR_ACCESS_SECRET',
});

// Test tweet
client.v2.tweet('🥔 Testing Potato Propaganda notifications!')
  .then(console.log)
  .catch(console.error);
```

---

## 🚀 Step 4: Deploy Backend

### Option A: Railway (Recommended)

1. Push your code to GitHub:
```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/YOUR_USERNAME/potato-propaganda.git
git push -u origin main
```

2. Go to [railway.app](https://railway.app)
3. New Project → Deploy from GitHub repo
4. Select your repository
5. Railway auto-detects Node.js

6. Add environment variables:
   - Click on your service
   - Go to "Variables" tab
   - Add all variables from `.env.example`

7. Railway automatically:
   - Provides HTTPS ✅
   - Runs `npm install` ✅
   - Runs `npm start` ✅
   - Gives you a `.railway.app` domain ✅

8. Your backend is live at: `https://your-app.railway.app`

### Option B: Render

1. Go to [render.com](https://render.com)
2. New → Web Service
3. Connect your GitHub repo
4. Configure:
   - Environment: Node
   - Build Command: `npm install`
   - Start Command: `npm start`
5. Add environment variables
6. Deploy!

Render provides:
- Free HTTPS ✅
- Auto-deploy on push ✅
- Free tier available ✅

### Option C: DigitalOcean App Platform

1. Go to [cloud.digitalocean.com](https://cloud.digitalocean.com)
2. Apps → Create App
3. Connect GitHub
4. Configure environment variables
5. Deploy

---

## 🌐 Step 5: Deploy Frontend

### Option A: Vercel (Recommended for Static)

1. Go to [vercel.com](https://vercel.com)
2. Import your repository
3. Configure:
   - Framework: Other
   - Output Directory: `./` (or where your HTML is)
4. Add environment variable:
   - `VITE_API_URL`: Your backend URL
5. Deploy!

### Option B: Netlify

1. Go to [netlify.com](https://netlify.com)
2. Add new site from Git
3. Configure build settings
4. Deploy

### Option C: Same Server as Backend

Update your backend to serve static files:

```javascript
// In server-production.js
app.use(express.static('public'));

// Serve frontend for all non-API routes
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  }
});
```

Put your HTML in a `public` folder.

---

## 🔒 Step 6: Configure HTTPS & Custom Domain

### Railway Custom Domain

1. In Railway, go to your service
2. Settings → Domains
3. Add custom domain: `api.potatopropaganda.xyz`
4. Add DNS records as shown
5. Railway handles SSL automatically!

### Vercel Custom Domain

1. In Vercel, go to your project
2. Settings → Domains
3. Add domain: `potatopropaganda.xyz`
4. Update DNS as instructed
5. HTTPS is automatic!

### DNS Configuration Example

```
Type    Name    Value
A       @       76.76.21.21 (Vercel IP)
CNAME   www     cname.vercel-dns.com
CNAME   api     your-app.railway.app
```

---

## ⏰ Step 7: Set Up Cron Jobs

You need periodic tasks for:
1. Expiring old bags (daily)
2. Processing notification queue (every 5 min)

### Using Railway Cron (Built-in)

Add a `railway.json`:
```json
{
  "build": {
    "builder": "nixpacks"
  },
  "deploy": {
    "startCommand": "npm start",
    "healthcheckPath": "/api/health"
  }
}
```

Create a separate cron service that calls your API endpoints.

### Using cron-job.org (Free)

1. Go to [cron-job.org](https://cron-job.org)
2. Create account
3. Add cron jobs:

**Expire Bags (Daily at midnight)**
- URL: `https://api.potatopropaganda.xyz/api/admin/expire-bags`
- Method: POST
- Headers: `x-admin-key: YOUR_ADMIN_KEY`
- Schedule: `0 0 * * *`

**Process Notifications (Every 5 minutes)**
- URL: `https://api.potatopropaganda.xyz/api/admin/process-notifications`
- Method: POST
- Headers: `x-admin-key: YOUR_ADMIN_KEY`
- Schedule: `*/5 * * * *`

---

## ✅ Step 8: Verify Everything Works

### Test Checklist

1. **Health Check**
```bash
curl https://api.potatopropaganda.xyz/api/health
```

2. **Database Connection**
- Should return `"status": "healthy"`

3. **Wallet Connection**
- Open frontend
- Connect Phantom
- Should show balances

4. **Send Test Bag**
- Send small amount to test wallet
- Check transaction on Solscan
- Verify bag logged in database

5. **Twitter Notification**
- Send to X handle
- Check if notification posted

---

## 🔧 Troubleshooting

### Database Connection Failed
- Check `DATABASE_URL` format
- Ensure SSL is enabled for production
- Check if IP is whitelisted (some hosts require this)

### Twitter API Errors
- Verify all 4 credentials are correct
- Check you have "Elevated" access
- Ensure app has "Read and Write" permissions

### Transaction Verification Failed
- Check Helius API key is valid
- Verify token mint address is correct
- Check transaction was confirmed

### CORS Errors
- Update CORS origin in server config
- Ensure frontend URL is in allowed list

---

## 📊 Monitoring

### Recommended Tools

1. **Sentry** - Error tracking
   - Add `SENTRY_DSN` to env
   - Install `@sentry/node`

2. **Axiom/Logtail** - Log management
   - Better than console.log in production

3. **UptimeRobot** - Uptime monitoring
   - Free tier: 50 monitors
   - Alert on downtime

---

## 🥔 You Did It!

Your Potato Propaganda platform is now:
- ✅ Running on production infrastructure
- ✅ Using PostgreSQL for data persistence
- ✅ Connected to Helius for fast RPC
- ✅ Sending Twitter notifications
- ✅ Protected by HTTPS
- ✅ Rate-limited and secure

**The potatoes are ready to flow.**

---

## 🆘 Need Help?

- Check the README.md
- Open an issue on GitHub
- The potatoes are always listening 🥔

*Every bag matters. Every gesture counts.*
