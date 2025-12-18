# 🥔 Potato Propaganda - Complete Setup Guide

This guide will walk you through setting up Potato Propaganda from scratch, even if you've never done development before!

---

## 📋 Table of Contents

1. [Install Node.js](#1-install-nodejs)
2. [Get API Keys](#2-get-api-keys)
3. [Set Up Database](#3-set-up-database)
4. [Download the Code](#4-download-the-code)
5. [Configure Environment](#5-configure-environment)
6. [Run Locally](#6-run-locally)
7. [Troubleshooting](#7-troubleshooting)

---

## 1. Install Node.js

### Windows
1. Go to [nodejs.org](https://nodejs.org/)
2. Download the **LTS** version (recommended)
3. Run the installer, accept all defaults
4. Open **PowerShell** and verify:
   ```powershell
   node --version
   npm --version
   ```

### Mac
```bash
# Using Homebrew
brew install node

# Verify
node --version
npm --version
```

### Linux
```bash
# Ubuntu/Debian
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verify
node --version
npm --version
```

---

## 2. Get API Keys

### Helius RPC (Required)
1. Go to [helius.dev](https://helius.dev)
2. Sign up for free
3. Create a new project
4. Copy your API key
5. Your RPC URL will be: `https://mainnet.helius-rpc.com/?api-key=YOUR_KEY`

### Neon Database (Required)
1. Go to [neon.tech](https://neon.tech)
2. Sign up for free
3. Create a new project
4. Copy the connection string (looks like `postgresql://user:pass@host/db`)

### Twitter API (Optional - for notifications)
1. Go to [developer.twitter.com](https://developer.twitter.com)
2. Apply for developer access
3. Create an app
4. Generate API keys and tokens

---

## 3. Set Up Database

Once you have your Neon database URL, you'll initialize it in step 6.

---

## 4. Download the Code

### Option A: Git Clone (Recommended)
```bash
git clone https://github.com/YOUR_USERNAME/potato-propaganda.git
cd potato-propaganda
```

### Option B: Download ZIP
1. Download the ZIP file
2. Extract to a folder (e.g., `C:\Users\YourName\Documents\potato-propaganda`)
3. Open PowerShell/Terminal in that folder

---

## 5. Configure Environment

### Install Dependencies
```bash
npm install
```

### Create Environment File
```bash
# Copy the example file
cp .env.example .env
```

### Edit .env File
Open `.env` in a text editor (Notepad, VS Code, etc.) and fill in:

```env
DATABASE_URL=postgresql://your_neon_connection_string_here
HELIUS_RPC_URL=https://mainnet.helius-rpc.com/?api-key=your_helius_key_here
PORT=3001
NODE_ENV=development
APP_URL=http://localhost:3000
```

### Update Frontend API Key
1. Open `public/index.html` in a text editor
2. Press Ctrl+F and search for `YOUR_HELIUS_API_KEY_HERE`
3. Replace it with your actual Helius API key
4. Save the file

---

## 6. Run Locally

### Initialize Database
```bash
node scripts/init-db.js
```

You should see:
```
✅ Database initialized successfully!
Tables created: bags, leaderboard, notifications, stats, wallet_links
```

### Start Backend Server
Open a terminal and run:
```bash
node server-production.js
```

You should see:
```
🥔 Potato Propaganda Backend running on port 3001
```

### Start Frontend Server
Open a **second** terminal and run:
```bash
npx serve public -l 3000
```

You should see:
```
Serving!
- Local: http://localhost:3000
```

### Open in Browser
1. Go to [http://localhost:3000](http://localhost:3000)
2. Install [Phantom Wallet](https://phantom.app) if you haven't
3. Connect your wallet
4. Start sending potatoes! 🥔

---

## 7. Troubleshooting

### "Cannot find module" error
```bash
# Delete node_modules and reinstall
rm -rf node_modules
npm install
```

### Database connection error
- Check your DATABASE_URL is correct
- Make sure you copied the full connection string from Neon
- Try adding `?sslmode=require` at the end

### 401 Invalid API Key error
- Check your Helius API key is correct
- Make sure you updated BOTH:
  - `.env` file (for backend)
  - `public/index.html` (for frontend)

### "Access Forbidden" from Solana RPC
- You're using the public RPC which has rate limits
- Make sure you're using your Helius RPC URL everywhere

### Wallet won't connect
- Make sure Phantom is installed
- Try refreshing the page
- Check browser console (F12) for errors

### Balance shows 0
- Make sure your wallet is connected
- Check the Helius API key is set in `public/index.html`
- Open browser console (F12) and check for errors

---

## 🎉 Success!

If everything is working, you should be able to:
- ✅ Connect your Phantom wallet
- ✅ See your SOL and $POTATO balances
- ✅ Send test transactions
- ✅ View the leaderboard
- ✅ See network activity

---

## 📞 Need Help?

- **Telegram**: [t.me/potaprop](https://t.me/potaprop)
- **Twitter/X**: [@PotatoPropagand](https://x.com/PotatoPropagand)

---

*"Every bag matters. Every gesture counts."* 🥔
