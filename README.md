# 🥔 Potato Propaganda

**Send Kindness. Send Potatoes.**

A next-generation decentralized kindness platform built on Solana. Send bags of $POTATO tokens to friends, strangers, or anyone who needs a smile. Now with PWA support, batch sending, admin dashboard, and enterprise-grade security.

![Version](https://img.shields.io/badge/version-2.1.0-blue?style=for-the-badge)
![Solana](https://img.shields.io/badge/Solana-Mainnet-purple?style=for-the-badge)
![PWA](https://img.shields.io/badge/PWA-Ready-green?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)

---

## 🌟 What is Potato Propaganda?

Potato Propaganda is a **full-featured Web3 application** that revolutionizes how we spread kindness through cryptocurrency. Built with security, usability, and scalability in mind.

### 🎯 Core Capabilities

✨ **Send $POTATO tokens** to anyone via X (Twitter) handle or wallet address
🎁 **Claim potatoes** sent to your X handle with automatic verification
📦 **Batch sending** to up to 50 recipients at once
📜 **Transaction history** with full sent/received tracking
💰 **Refund system** to reclaim expired unclaimed bags
🏆 **Live leaderboard** tracking top potato spreaders
🌍 **Global network view** with real-time transaction feed
📱 **PWA support** - install as a native app on mobile/desktop
👨‍💼 **Admin dashboard** with analytics and system management
🔒 **Enterprise security** with CSRF protection, JWT auth, and rate limiting

---

## ✨ Features

### 🎒 For Users

#### **Send & Receive**
- **Three Bag Sizes**: Single Spud ($1), Classic Bag ($5), Potato Sack ($25)
- **Dynamic Pricing**: USD-based pricing with live $POTATO token calculation
- **Auto-Swap**: Automatically converts SOL to $POTATO via Jupiter DEX
- **Batch Sending**: Send to up to 50 recipients in one transaction
- **X Integration**: Send to Twitter handles with automatic notifications
- **Wallet Linking**: Connect your wallet to your X handle to receive notifications

#### **Track & Claim**
- **Transaction History**: View all sent and received potatoes
- **Claim System**: Link your X handle and auto-claim pending bags
- **Refund System**: Reclaim expired bags that weren't claimed
- **Status Tracking**: See if bags are pending, claimed, expired, or refunded
- **Direct Links**: View all transactions on Solscan

#### **Social & Analytics**
- **Live Leaderboard**: See top potato spreaders globally
- **Network View**: Real-time feed of all potato transactions
- **Global Stats**: Total bags sent, countries reached, kindness spread
- **Personal Messages**: Add custom messages to your potato sends

### 📱 Progressive Web App (PWA)

- **Installable**: Add to home screen on mobile/desktop
- **Offline Support**: Works without internet (service worker)
- **Auto Updates**: Get notified when new features are available
- **Native Experience**: Feels like a native app
- **Background Sync**: Queue actions when offline

### 👨‍💼 For Admins

- **Analytics Dashboard**: Real-time stats and metrics at `/admin.html`
- **System Health**: Monitor server status and Solana connection
- **User Management**: View active users and transaction logs
- **Bulk Actions**: Expire old bags, process notifications
- **Secure Access**: JWT authentication with role-based access

### 🔒 Security Features

- **CSRF Protection**: Cookie-based tokens for all state-changing operations
- **JWT Authentication**: Secure admin access with token expiry
- **Input Sanitization**: Protection against XSS and injection attacks
- **Rate Limiting**: Both per-IP and per-wallet rate limits
- **API Key Protection**: All RPC calls proxied through secure backend
- **Validation**: Comprehensive input validation for all endpoints

---

## 🚀 Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) v18+
- [Phantom Wallet](https://phantom.app/) browser extension
- A Helius API key (free at [helius.dev](https://helius.dev))
- PostgreSQL database (free at [neon.tech](https://neon.tech) or [Railway](https://railway.app))

### 1. Clone & Install

```bash
git clone https://github.com/YOUR_USERNAME/potato-propaganda.git
cd potato-propaganda
npm install
```

### 2. Configure Environment

Create a `.env` file:

```env
# Database (get free PostgreSQL at neon.tech)
DATABASE_URL=postgresql://user:password@host/database

# Helius RPC (get free API key at helius.dev)
HELIUS_RPC_URL=https://mainnet.helius-rpc.com/?api-key=YOUR_KEY_HERE

# Security (REQUIRED for v2.1.0+)
JWT_SECRET=generate_a_64_character_random_string_here
ADMIN_USERNAME=admin
ADMIN_PASSWORD=create_a_secure_password

# Environment
NODE_ENV=development
PORT=3001

# Twitter API (optional - for X notifications)
TWITTER_API_KEY=your_key
TWITTER_API_SECRET=your_secret
TWITTER_ACCESS_TOKEN=your_token
TWITTER_ACCESS_SECRET=your_token_secret
```

### 3. Initialize Database

```bash
node scripts/init-db.js
```

### 4. Start the Server

```bash
npm start
```

Visit:
- **Main App**: [http://localhost:3001](http://localhost:3001)
- **Admin Dashboard**: [http://localhost:3001/admin.html](http://localhost:3001/admin.html)

---

## 📖 How to Use

### 🥔 Sending Potatoes

1. **Connect Wallet**: Click "Connect Phantom" and approve connection
2. **Choose Method**:
   - **Single Send**: Enter one X handle or wallet address
   - **Batch Send**: Enter up to 50 recipients (one per line)
3. **Select Amount**: Choose $1, $5, or $25 worth of $POTATO
4. **Add Message** (optional): Include a kind message
5. **Send**: Approve transaction in Phantom wallet

### 🎁 Claiming Potatoes

1. **Connect Wallet**: Connect your Phantom wallet
2. **Link X Account**: Click "Link X Account" in the Claim tab
3. **Verify**: Tweet the verification code
4. **Auto-Claim**: Pending bags are automatically claimed to your wallet

### 📜 Viewing History

1. **Connect Wallet**: Connect your Phantom wallet
2. **Go to History**: Click the "History" tab
3. **Toggle Views**: Switch between "Sent" and "Received"
4. **View Details**: Click Solscan links to see on-chain transactions

### 💰 Claiming Refunds

1. **Connect Wallet**: Connect your Phantom wallet
2. **Check Refunds**: Click the "Refunds" tab
3. **View Expired Bags**: See bags that expired unclaimed (90+ days)
4. **Request Refund**: Contact support to process refund

### 👨‍💼 Admin Access

1. **Login**: Visit `/admin.html` and use your admin credentials
2. **View Dashboard**: See real-time stats and metrics
3. **Take Actions**: Expire bags, process notifications, refresh data
4. **Monitor Health**: Check system status and Solana connection

---

## 📁 Project Structure

```
potato-propaganda/
├── public/
│   ├── index.html             # Main frontend app (updated)
│   ├── admin.html             # Admin dashboard (NEW)
│   ├── manifest.json          # PWA manifest (NEW)
│   └── service-worker.js      # Service worker for offline (NEW)
├── scripts/
│   ├── init-db.js             # Database initialization
│   ├── expire-bags.js         # Cron: expire unclaimed bags
│   └── process-notifications.js  # Cron: send Twitter notifications
├── server-production.js       # Backend API server (updated)
├── package.json               # Dependencies (updated)
├── .env.example               # Environment template
├── Dockerfile                 # Docker configuration
├── docker-compose.yml         # Docker Compose setup
├── README.md                  # This file
├── FEATURES-CHANGELOG.md      # Complete feature list (NEW)
├── DEPLOYMENT.md              # Deployment guide
├── SETUP-GUIDE.md             # Detailed setup instructions
└── CONTRIBUTING.md            # Contribution guidelines
```

---

## 🔧 API Endpoints

### Public Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/health` | GET | Health check and system status |
| `/api/stats` | GET | Global statistics |
| `/api/leaderboard` | GET | Top potato senders |
| `/api/transactions/recent` | GET | Recent transactions |
| `/api/bags/pending/:xHandle` | GET | Get pending bags for X handle |
| `/api/bags/wallet/:wallet` | GET | Get sent/received bags for wallet |
| `/api/refunds/:wallet` | GET | Get refundable expired bags |
| `/api/csrf-token` | GET | Get CSRF token for secure requests |
| `/api/token/price` | GET | Get current $POTATO price |

### Protected Endpoints (Require CSRF Token)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/bags` | POST | Log a new bag transfer |
| `/api/link` | POST | Request wallet-X handle link |
| `/api/link/verify` | POST | Verify wallet-X handle link |
| `/api/refunds/claim` | POST | Claim expired bag refund |

### Admin Endpoints (Require JWT)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/admin/login` | POST | Admin authentication |
| `/api/admin/expire-bags` | POST | Expire old unclaimed bags |
| `/api/admin/process-notifications` | POST | Process notification queue |

### Solana RPC Proxy (Security)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/solana/balance/:wallet` | GET | Get SOL + $POTATO balance |
| `/api/solana/latest-blockhash` | GET | Get latest blockhash |
| `/api/solana/verify-transaction` | POST | Verify transaction |
| `/api/solana/confirm-transaction` | POST | Confirm transaction |
| `/api/solana/account-info/:address` | GET | Get account info |

---

## 🛠️ Technology Stack

### Backend
- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Database**: PostgreSQL (via `pg`)
- **Blockchain**: Solana Web3.js
- **Security**: Helmet, CORS, CSRF (csurf), JWT (jsonwebtoken)
- **Rate Limiting**: Express Rate Limit + custom per-wallet limiting
- **Social**: Twitter API v2 (optional)

### Frontend
- **Framework**: Vanilla JavaScript (no dependencies!)
- **Styling**: Custom CSS with CSS Grid and Flexbox
- **Wallet**: Phantom Wallet integration
- **Blockchain**: Solana Web3.js (browser)
- **PWA**: Service Worker, Web App Manifest

### Infrastructure
- **Containerization**: Docker + Docker Compose
- **Deployment**: Railway, Render, DigitalOcean, Vercel, Netlify
- **Monitoring**: Built-in health checks
- **Cron Jobs**: Node.js scripts

---

## 🌐 Deployment

### Recommended Platforms

**Full Stack (Backend + Frontend):**
- [Railway](https://railway.app) - Easiest, auto-deployment from Git
- [Render](https://render.com) - Free tier available
- [DigitalOcean App Platform](https://www.digitalocean.com/products/app-platform)

**Split Deployment:**
- **Frontend**: Vercel or Netlify (static hosting)
- **Backend**: Railway or Render (Node.js hosting)

### Quick Deploy to Railway

1. Push to GitHub
2. Connect repository to Railway
3. Add environment variables
4. Deploy automatically on push

See [DEPLOYMENT.md](DEPLOYMENT.md) for detailed instructions for each platform.

### Environment Variables Checklist

Required:
- ✅ `DATABASE_URL` - PostgreSQL connection string
- ✅ `HELIUS_RPC_URL` - Helius API endpoint
- ✅ `JWT_SECRET` - 64+ character random string
- ✅ `ADMIN_USERNAME` - Admin username
- ✅ `ADMIN_PASSWORD` - Admin password
- ✅ `NODE_ENV` - Set to `production`

Optional:
- `TWITTER_API_KEY` - For X notifications
- `TWITTER_API_SECRET` - For X notifications
- `PORT` - Server port (default: 3001)
- `APP_URL` - Your app URL for CORS

---

## 🪙 Token Information

- **Token**: $POTATO
- **Network**: Solana Mainnet
- **Contract**: `6ksVq6fcgaiAXCWYiE9zRS1NLTxeKMPcVSAzzByTpump`
- **Root Cellar Wallet**: `Dojv6xtdwLEYGqSVcJBNNNFnZ9R7oEoFk55PXSYA8F19`
- **Decimals**: 6
- **Supply**: Community-driven

---

## 📊 Stats & Features

### Current Capabilities

✅ **13 Major Features**
- Send potatoes (single or batch)
- Claim system with X verification
- Refund expired bags
- Transaction history
- PWA installable app
- Admin dashboard
- CSRF protection
- JWT authentication
- Per-wallet rate limiting
- Input sanitization
- API key protection
- Offline support
- Auto-updates

✅ **25+ API Endpoints**
✅ **Enterprise Security**
✅ **PWA Certified**
✅ **Mobile Optimized**
✅ **Production Ready**

---

## 🎨 Screenshots

### Main Interface
Send potatoes with a beautiful, intuitive interface.

### Batch Sending
Send to multiple recipients at once with progress tracking.

### Transaction History
Track all your potato activity in one place.

### Admin Dashboard
Comprehensive analytics and system management.

### PWA Install
Install as a native app on any device.

---

## 🤝 Contributing

We welcome fellow potabros! Here's how to contribute:

1. **Fork** the repository
2. **Create** a feature branch: `git checkout -b feature/amazing-potato-feature`
3. **Commit** your changes: `git commit -m 'Add amazing potato feature'`
4. **Push** to the branch: `git push origin feature/amazing-potato-feature`
5. **Open** a Pull Request

See [CONTRIBUTING.md](CONTRIBUTING.md) for detailed guidelines.

### Areas for Contribution

- 🎨 UI/UX improvements
- 🧪 Test coverage
- 📱 Mobile app (React Native)
- 🌍 Internationalization (i18n)
- 📊 Analytics and charts
- 🔔 Push notifications
- 📧 Email integration
- 🎁 Gift card feature

---

## 🐛 Known Issues & Limitations

1. **PWA Icons**: Placeholder icons in manifest (need actual icon assets)
2. **Refunds**: Requires manual Root Cellar multisig for full automation
3. **HTTPS**: Service worker requires HTTPS in production
4. **Browser Support**: Modern browsers only (Chrome, Firefox, Safari, Edge)
5. **Batch Limit**: Maximum 50 recipients per batch send

See [FEATURES-CHANGELOG.md](FEATURES-CHANGELOG.md) for complete details.

---

## 📚 Documentation

- [README.md](README.md) - This file (overview)
- [FEATURES-CHANGELOG.md](FEATURES-CHANGELOG.md) - Complete feature list and changelog
- [SETUP-GUIDE.md](SETUP-GUIDE.md) - Detailed setup instructions
- [DEPLOYMENT.md](DEPLOYMENT.md) - Deployment guide for various platforms
- [CONTRIBUTING.md](CONTRIBUTING.md) - Contribution guidelines

---

## 🔐 Security

### Security Features

- **CSRF Protection**: All state-changing requests require CSRF tokens
- **JWT Authentication**: Secure admin access with 24-hour token expiry
- **Input Validation**: All user inputs sanitized and validated
- **Rate Limiting**: Per-IP (100/15min) and per-wallet (5-20/15min)
- **API Key Protection**: All RPC calls proxied through backend
- **SQL Injection Prevention**: Parameterized queries
- **XSS Protection**: Input sanitization and Content Security Policy

### Reporting Security Issues

Please report security vulnerabilities to: security@potatopropaganda.xyz

---

## 📜 License

MIT License - spread the potatoes freely! 🥔

See [LICENSE](LICENSE) for details.

---

## 🔗 Links

- **Website**: [potatopropaganda.xyz](https://potatopropaganda.xyz)
- **Twitter/X**: [@PotatoPropagand](https://x.com/PotatoPropagand)
- **Telegram**: [t.me/potaprop](https://t.me/potaprop)
- **Solscan**: [View Token](https://solscan.io/token/6ksVq6fcgaiAXCWYiE9zRS1NLTxeKMPcVSAzzByTpump)
- **GitHub**: [potato-propaganda](https://github.com/YOUR_USERNAME/potato-propaganda)

---

## 🙏 Acknowledgments

- Built with ❤️ by the Potato Propaganda community
- Powered by Solana, Jupiter DEX, and Helius
- Special thanks to all the potabros spreading kindness worldwide
- Security review by Claude Code AI Assistant

---

## 📈 Version History

### v2.1.0 (Current) - Major Update
- ✨ PWA support with offline capabilities
- 👨‍💼 Admin analytics dashboard
- 📦 Batch sending (up to 50 recipients)
- 📜 Transaction history tracking
- 💰 Refund system for expired bags
- 🔒 CSRF protection
- 🔑 JWT authentication
- 🚦 Per-wallet rate limiting
- 🛡️ Input sanitization
- 🔐 API key protection

### v2.0.0 - Production Release
- 🎒 Send/receive $POTATO tokens
- 📱 X (Twitter) integration
- 🏆 Leaderboard and network view
- 👻 Phantom wallet integration
- 🔄 Auto-swap via Jupiter
- 🔗 Wallet-X handle linking

---

## 💡 Pro Tips

1. **Install as App**: Use the install prompt to add Potato Propaganda to your home screen
2. **Batch Send**: Save time by sending to multiple people at once
3. **Link X Account**: Get notified when people send you potatoes
4. **Check History**: Track all your kindness in the History tab
5. **Use Admin Dashboard**: Monitor your platform's health and stats
6. **Enable Notifications**: Get push notifications for new bags (coming soon)

---

## 🎯 Roadmap

### Coming Soon
- 🔔 Push notifications for new bags
- 📧 Email notifications (alternative to X)
- 🎁 Gift card / shareable claim links
- 📊 Advanced analytics charts
- 🌍 Multi-language support (i18n)
- 📱 Native mobile apps (iOS/Android)
- 🔄 Recurring/scheduled sends
- 🎨 Custom themes

### Under Consideration
- NFT integration
- DAO governance
- Staking rewards
- Referral program
- Gamification features

---

## ❓ FAQ

**Q: What is $POTATO?**
A: $POTATO is a Solana token designed for spreading kindness and positive vibes.

**Q: How much does it cost to send?**
A: Choose from $1, $5, or $25 worth of $POTATO. Plus minimal Solana transaction fees (~$0.01).

**Q: Can I send without having $POTATO?**
A: Yes! The app automatically swaps your SOL to $POTATO using Jupiter DEX.

**Q: How long do I have to claim?**
A: 90 days. After that, the sender can request a refund.

**Q: Is this a custodial wallet?**
A: No! You always control your wallet. We never hold your funds.

**Q: Can I install this as an app?**
A: Yes! Click the install prompt to add it to your device.

**Q: Is my data secure?**
A: Yes! We use enterprise-grade security with CSRF protection, JWT auth, and input sanitization.

---

*"Every bag matters. Every gesture counts."* 🥔

**Start spreading kindness today!**

[Get Started →](https://potatopropaganda.xyz)
