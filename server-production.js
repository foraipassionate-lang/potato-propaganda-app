// =====================================================
// POTATO PROPAGANDA - PRODUCTION BACKEND
// The Root Cellar v2.0 - Enterprise-Grade Potato Infrastructure
// =====================================================

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const csrf = require('csurf');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');
const { Connection, PublicKey } = require('@solana/web3.js');
const { TwitterApi } = require('twitter-api-v2');
const crypto = require('crypto');

// ===================
// INPUT SANITIZATION
// ===================

function sanitizeInput(input, maxLength = 500) {
    if (!input || typeof input !== 'string') return '';

    // Remove any HTML tags and script content
    let sanitized = input
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/<[^>]+>/g, '')
        .replace(/javascript:/gi, '')
        .replace(/on\w+\s*=/gi, '');

    // Remove null bytes and other control characters
    sanitized = sanitized.replace(/[\x00-\x1F\x7F]/g, '');

    // Trim whitespace
    sanitized = sanitized.trim();

    // Limit length
    if (sanitized.length > maxLength) {
        sanitized = sanitized.slice(0, maxLength);
    }

    return sanitized;
}

function validateWalletAddress(address) {
    if (!address || typeof address !== 'string') return false;

    // Solana addresses are base58 encoded and 32-44 characters
    const base58Regex = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
    return base58Regex.test(address);
}

function validateXHandle(handle) {
    if (!handle || typeof handle !== 'string') return false;

    // X handles are alphanumeric + underscore, 1-15 chars (excluding @)
    const cleanHandle = handle.replace('@', '');
    const xHandleRegex = /^[A-Za-z0-9_]{1,15}$/;
    return xHandleRegex.test(cleanHandle);
}

function validateSignature(signature) {
    if (!signature || typeof signature !== 'string') return false;

    // Solana transaction signatures are base58, ~88 characters
    const signatureRegex = /^[1-9A-HJ-NP-Za-km-z]{87,88}$/;
    return signatureRegex.test(signature);
}

const app = express();
const PORT = process.env.PORT || 3001;

// ===================
// CONFIGURATION
// ===================

const CONFIG = {
    // $POTATO Token
    POTATO_TOKEN_MINT: '6ksVq6fcgaiAXCWYiE9zRS1NLTxeKMPcVSAzzByTpump',
    ROOT_CELLAR_WALLET: 'Dojv6xtdwLEYGqSVcJBNNNFnZ9R7oEoFk55PXSYA8F19',

    // Helius RPC (much faster & more reliable than public RPC)
    SOLANA_RPC: process.env.HELIUS_RPC_URL || process.env.SOLANA_RPC || 'https://api.mainnet-beta.solana.com',

    // Claim expiry (90 days)
    CLAIM_EXPIRY_DAYS: 90,

    // Rate limits
    RATE_LIMIT_WINDOW_MS: 15 * 60 * 1000, // 15 minutes
    RATE_LIMIT_MAX_REQUESTS: 100,

    // App URL for links
    APP_URL: process.env.APP_URL || 'https://potatopropaganda.xyz',

    // JWT Secret (must be set in production!)
    JWT_SECRET: process.env.JWT_SECRET || 'CHANGE_THIS_IN_PRODUCTION_OR_POTATOES_WILL_CRY',
    JWT_EXPIRY: '24h',
};

// ===================
// JWT AUTHENTICATION MIDDLEWARE
// ===================

function generateAdminToken(adminId) {
    return jwt.sign(
        { adminId, role: 'admin' },
        CONFIG.JWT_SECRET,
        { expiresIn: CONFIG.JWT_EXPIRY }
    );
}

function verifyAdminToken(req, res, next) {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
        return res.status(401).json({ error: 'Authentication required' });
    }

    try {
        const decoded = jwt.verify(token, CONFIG.JWT_SECRET);

        if (decoded.role !== 'admin') {
            return res.status(403).json({ error: 'Admin access required' });
        }

        req.admin = decoded;
        next();
    } catch (error) {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }
}

// ===================
// PER-WALLET RATE LIMITING
// ===================

const walletRateLimits = new Map();

// Clean up old entries every 10 minutes
setInterval(() => {
    const now = Date.now();
    for (const [wallet, data] of walletRateLimits.entries()) {
        if (now - data.windowStart > 15 * 60 * 1000) {
            walletRateLimits.delete(wallet);
        }
    }
}, 10 * 60 * 1000);

function walletRateLimiter(maxRequests = 10, windowMs = 15 * 60 * 1000) {
    return (req, res, next) => {
        // Extract wallet from request body or params
        const wallet = req.body?.wallet || req.body?.sender || req.params?.wallet;

        if (!wallet) {
            // No wallet in request, skip wallet-based rate limiting
            return next();
        }

        // Validate wallet address format
        if (!validateWalletAddress(wallet)) {
            return res.status(400).json({ error: 'Invalid wallet address format' });
        }

        const now = Date.now();
        const walletData = walletRateLimits.get(wallet);

        if (!walletData) {
            // First request from this wallet
            walletRateLimits.set(wallet, {
                count: 1,
                windowStart: now
            });
            return next();
        }

        // Check if window has expired
        if (now - walletData.windowStart > windowMs) {
            // Reset window
            walletRateLimits.set(wallet, {
                count: 1,
                windowStart: now
            });
            return next();
        }

        // Increment count
        walletData.count++;

        if (walletData.count > maxRequests) {
            const resetTime = new Date(walletData.windowStart + windowMs);
            return res.status(429).json({
                error: 'Too many requests from this wallet',
                message: `Rate limit exceeded. Try again after ${resetTime.toLocaleTimeString()}`,
                retryAfter: Math.ceil((walletData.windowStart + windowMs - now) / 1000)
            });
        }

        next();
    };
}

// Different rate limits for different actions
const strictWalletLimiter = walletRateLimiter(5, 15 * 60 * 1000); // 5 requests per 15 min
const moderateWalletLimiter = walletRateLimiter(20, 15 * 60 * 1000); // 20 requests per 15 min

// ===================
// DATABASE (PostgreSQL)
// ===================

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});

// Initialize database tables
async function initDatabase() {
    const client = await pool.connect();
    try {
        await client.query(`
            -- Bags table: stores all potato transfers
            CREATE TABLE IF NOT EXISTS bags (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                signature VARCHAR(128) UNIQUE NOT NULL,
                sender_wallet VARCHAR(64) NOT NULL,
                recipient_x_handle VARCHAR(64),
                recipient_wallet VARCHAR(64),
                amount BIGINT NOT NULL,
                message TEXT,
                status VARCHAR(20) DEFAULT 'pending',
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                claimed_at TIMESTAMP WITH TIME ZONE,
                expires_at TIMESTAMP WITH TIME ZONE,
                notified_at TIMESTAMP WITH TIME ZONE,
                claim_tx_signature VARCHAR(128)
            );
            
            -- Wallet links: connects wallets to X handles
            CREATE TABLE IF NOT EXISTS wallet_links (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                wallet VARCHAR(64) UNIQUE NOT NULL,
                x_handle VARCHAR(64) NOT NULL,
                x_user_id VARCHAR(64),
                verified BOOLEAN DEFAULT FALSE,
                verification_code VARCHAR(32),
                linked_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
            
            -- Stats: network statistics
            CREATE TABLE IF NOT EXISTS stats (
                id SERIAL PRIMARY KEY,
                date DATE UNIQUE NOT NULL DEFAULT CURRENT_DATE,
                bags_sent INTEGER DEFAULT 0,
                bags_claimed INTEGER DEFAULT 0,
                unique_senders INTEGER DEFAULT 0,
                unique_recipients INTEGER DEFAULT 0,
                total_amount BIGINT DEFAULT 0
            );
            
            -- Leaderboard cache (updated periodically)
            CREATE TABLE IF NOT EXISTS leaderboard (
                id SERIAL PRIMARY KEY,
                x_handle VARCHAR(64),
                wallet VARCHAR(64),
                bags_sent INTEGER DEFAULT 0,
                bags_received INTEGER DEFAULT 0,
                total_sent BIGINT DEFAULT 0,
                total_received BIGINT DEFAULT 0,
                updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
            
            -- Notifications queue
            CREATE TABLE IF NOT EXISTS notifications (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                bag_id UUID REFERENCES bags(id),
                type VARCHAR(32) NOT NULL,
                recipient_x_handle VARCHAR(64),
                status VARCHAR(20) DEFAULT 'pending',
                attempts INTEGER DEFAULT 0,
                last_attempt TIMESTAMP WITH TIME ZONE,
                sent_at TIMESTAMP WITH TIME ZONE,
                error TEXT,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
            
            -- Create indexes for performance
            CREATE INDEX IF NOT EXISTS idx_bags_recipient_x ON bags(recipient_x_handle);
            CREATE INDEX IF NOT EXISTS idx_bags_recipient_wallet ON bags(recipient_wallet);
            CREATE INDEX IF NOT EXISTS idx_bags_status ON bags(status);
            CREATE INDEX IF NOT EXISTS idx_bags_created ON bags(created_at);
            CREATE INDEX IF NOT EXISTS idx_wallet_links_handle ON wallet_links(x_handle);
            CREATE INDEX IF NOT EXISTS idx_notifications_status ON notifications(status);
        `);
        
        console.log('🥔 Database initialized successfully');
    } catch (error) {
        console.error('Database initialization error:', error);
        throw error;
    } finally {
        client.release();
    }
}

// ===================
// SOLANA CONNECTION (Helius)
// ===================

const connection = new Connection(CONFIG.SOLANA_RPC, {
    commitment: 'confirmed',
    confirmTransactionInitialTimeout: 60000,
});

// Verify transaction on Solana
async function verifyTransaction(signature) {
    try {
        const tx = await connection.getTransaction(signature, {
            maxSupportedTransactionVersion: 0,
        });
        
        if (!tx) return { valid: false, error: 'Transaction not found' };
        
        // Verify it's a token transfer to our token
        const isPotatoTransfer = tx.transaction.message.accountKeys.some(
            key => key.toString() === CONFIG.POTATO_TOKEN_MINT
        );
        
        return { 
            valid: true, 
            isPotatoTransfer,
            slot: tx.slot,
            blockTime: tx.blockTime
        };
    } catch (error) {
        console.error('Transaction verification error:', error);
        return { valid: false, error: error.message };
    }
}

// Get token balance
async function getTokenBalance(wallet) {
    try {
        const pubkey = new PublicKey(wallet);
        const tokenAccounts = await connection.getParsedTokenAccountsByOwner(pubkey, {
            mint: new PublicKey(CONFIG.POTATO_TOKEN_MINT)
        });
        
        if (tokenAccounts.value.length === 0) return 0;
        
        return tokenAccounts.value[0].account.data.parsed.info.tokenAmount.uiAmount;
    } catch (error) {
        console.error('Balance fetch error:', error);
        return 0;
    }
}

// ===================
// TWITTER API
// ===================

let twitterClient = null;

if (process.env.TWITTER_API_KEY && process.env.TWITTER_API_SECRET) {
    twitterClient = new TwitterApi({
        appKey: process.env.TWITTER_API_KEY,
        appSecret: process.env.TWITTER_API_SECRET,
        accessToken: process.env.TWITTER_ACCESS_TOKEN,
        accessSecret: process.env.TWITTER_ACCESS_SECRET,
    });
    console.log('🐦 Twitter API initialized');
} else {
    console.log('⚠️ Twitter API credentials not found - notifications disabled');
}

// Send notification tweet/DM
async function sendTwitterNotification(recipientHandle, senderHandle, amount, bagId) {
    if (!twitterClient) {
        console.log('Twitter client not configured, skipping notification');
        return { success: false, error: 'Twitter not configured' };
    }
    
    try {
        const formattedAmount = formatTokenAmount(amount);
        const claimUrl = `${CONFIG.APP_URL}/claim?id=${bagId}`;
        
        // Try to send a mention tweet (public notification)
        const tweetText = `🥔 Hey ${recipientHandle}! Someone just sent you ${formattedAmount} $POTATO!\n\nClaim your potatoes: ${claimUrl}\n\n#PotatoPropaganda #Solana`;
        
        const tweet = await twitterClient.v2.tweet(tweetText);
        
        return { success: true, tweetId: tweet.data.id };
    } catch (error) {
        console.error('Twitter notification error:', error);
        return { success: false, error: error.message };
    }
}

// Verify X account ownership
async function verifyXAccount(handle, verificationCode) {
    if (!twitterClient) {
        return { verified: false, error: 'Twitter not configured' };
    }
    
    try {
        // Search for recent tweet with verification code
        const searchResult = await twitterClient.v2.search(
            `from:${handle.replace('@', '')} "${verificationCode}"`,
            { max_results: 10 }
        );
        
        if (searchResult.data && searchResult.data.length > 0) {
            return { verified: true };
        }
        
        return { verified: false, error: 'Verification tweet not found' };
    } catch (error) {
        console.error('X verification error:', error);
        return { verified: false, error: error.message };
    }
}

// ===================
// MIDDLEWARE
// ===================

// Security headers
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'", "https://unpkg.com", "https://bundle.run"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
            fontSrc: ["'self'", "https://fonts.gstatic.com"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'", "https://api.mainnet-beta.solana.com", "https://*.helius-rpc.com", "https://api.twitter.com"],
        },
    },
    crossOriginEmbedderPolicy: false,
}));

// Cookie parser (required for CSRF)
app.use(cookieParser());

// CORS
app.use(cors({
    origin: process.env.NODE_ENV === 'production'
        ? [CONFIG.APP_URL, /\.potatopropaganda\.xyz$/]
        : ['http://localhost:3000', 'http://localhost:3001'],
    credentials: true,
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: CONFIG.RATE_LIMIT_WINDOW_MS,
    max: CONFIG.RATE_LIMIT_MAX_REQUESTS,
    message: { error: 'Too many requests, please try again later. The potatoes need rest. 🥔' },
    standardHeaders: true,
    legacyHeaders: false,
});
app.use('/api/', limiter);

// Stricter rate limit for sensitive endpoints
const strictLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 10,
    message: { error: 'Rate limit exceeded for this action' },
});

app.use(express.json({ limit: '10kb' }));
app.use(express.static('public'));

// CSRF Protection (cookie-based)
const csrfProtection = csrf({ cookie: true });

// Request logging
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
    next();
});

// ===================
// HELPER FUNCTIONS
// ===================

function formatTokenAmount(amount) {
    const num = Number(amount) / 1e6; // Assuming 6 decimals
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(0) + 'K';
    return num.toFixed(0);
}

function normalizeXHandle(handle) {
    if (!handle) return null;
    return handle.startsWith('@') ? handle.toLowerCase() : '@' + handle.toLowerCase();
}

function generateVerificationCode() {
    return 'POTATO_' + crypto.randomBytes(8).toString('hex').toUpperCase();
}

// ===================
// API ROUTES
// ===================

// CSRF Token endpoint
app.get('/api/csrf-token', csrfProtection, (req, res) => {
    res.json({ csrfToken: req.csrfToken() });
});

// Admin login endpoint
app.post('/api/admin/login', strictLimiter, async (req, res) => {
    try {
        const { username, password } = req.body;

        // Simple credential check (in production, use bcrypt and database)
        const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
        const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'CHANGE_THIS_PASSWORD';

        if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
            const token = generateAdminToken(username);

            res.json({
                success: true,
                token,
                expiresIn: CONFIG.JWT_EXPIRY,
                message: 'Admin authenticated successfully'
            });
        } else {
            res.status(401).json({ error: 'Invalid credentials' });
        }
    } catch (error) {
        console.error('Admin login error:', error);
        res.status(500).json({ error: 'Login failed' });
    }
});

// Health check
app.get('/api/health', async (req, res) => {
    try {
        // Check database
        await pool.query('SELECT 1');

        // Check Solana connection
        const slot = await connection.getSlot();

        res.json({
            status: 'healthy',
            message: 'The potatoes are listening 🥔',
            solanaSlot: slot,
            timestamp: new Date().toISOString(),
            version: '2.1.0'
        });
    } catch (error) {
        res.status(503).json({
            status: 'unhealthy',
            error: error.message
        });
    }
});

// Get network stats
app.get('/api/stats', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT 
                (SELECT COUNT(*) FROM bags) as total_bags,
                (SELECT COUNT(*) FROM bags WHERE status = 'claimed') as claimed_bags,
                (SELECT COUNT(*) FROM bags WHERE created_at > NOW() - INTERVAL '24 hours') as today_bags,
                (SELECT COUNT(DISTINCT sender_wallet) FROM bags) as unique_senders,
                (SELECT COUNT(DISTINCT COALESCE(recipient_wallet, recipient_x_handle)) FROM bags) as unique_recipients,
                (SELECT COALESCE(SUM(amount), 0) FROM bags) as total_amount
        `);
        
        const stats = result.rows[0];
        
        res.json({
            bagsFlowing: parseInt(stats.total_bags) || 0,
            bagsClaimed: parseInt(stats.claimed_bags) || 0,
            todayKindness: parseInt(stats.today_bags) || 0,
            uniqueSenders: parseInt(stats.unique_senders) || 0,
            uniqueRecipients: parseInt(stats.unique_recipients) || 0,
            totalPotatoesSent: formatTokenAmount(stats.total_amount),
            countries: 72, // TODO: Implement geo tracking
        });
    } catch (error) {
        console.error('Stats error:', error);
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
});

// Log a new bag
app.post('/api/bags', csrfProtection, strictLimiter, strictWalletLimiter, async (req, res) => {
    const client = await pool.connect();

    try {
        const { signature, sender, recipient, amount, message, type } = req.body;

        // Validation
        if (!signature || !sender || !recipient || !amount) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        // Validate signature format
        if (!validateSignature(signature)) {
            return res.status(400).json({ error: 'Invalid transaction signature format' });
        }

        // Validate sender wallet
        if (!validateWalletAddress(sender)) {
            return res.status(400).json({ error: 'Invalid sender wallet address' });
        }

        // Validate recipient based on type
        if (type === 'x_handle') {
            if (!validateXHandle(recipient)) {
                return res.status(400).json({ error: 'Invalid X handle format' });
            }
        } else if (type === 'wallet') {
            if (!validateWalletAddress(recipient)) {
                return res.status(400).json({ error: 'Invalid recipient wallet address' });
            }
        } else {
            return res.status(400).json({ error: 'Invalid type. Must be "x_handle" or "wallet"' });
        }

        // Validate and sanitize amount
        const parsedAmount = parseInt(amount);
        if (isNaN(parsedAmount) || parsedAmount <= 0 || parsedAmount > 1e15) {
            return res.status(400).json({ error: 'Invalid amount' });
        }

        // Sanitize message
        const sanitizedMessage = message ? sanitizeInput(message, 500) : null;
        
        // Verify transaction on-chain
        const verification = await verifyTransaction(signature);
        if (!verification.valid) {
            return res.status(400).json({ error: 'Transaction verification failed', details: verification.error });
        }
        
        // Check for duplicate
        const existing = await client.query(
            'SELECT id FROM bags WHERE signature = $1',
            [signature]
        );
        if (existing.rows.length > 0) {
            return res.status(400).json({ error: 'Bag already logged' });
        }
        
        const recipientXHandle = type === 'x_handle' ? normalizeXHandle(recipient) : null;
        const recipientWallet = type === 'wallet' ? recipient : null;
        const expiresAt = new Date(Date.now() + CONFIG.CLAIM_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

        // Insert bag (using sanitized message)
        const result = await client.query(`
            INSERT INTO bags (signature, sender_wallet, recipient_x_handle, recipient_wallet, amount, message, status, expires_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING *
        `, [
            signature,
            sender,
            recipientXHandle,
            recipientWallet,
            parsedAmount,
            sanitizedMessage,
            recipientXHandle ? 'pending' : 'claimed',
            expiresAt
        ]);
        
        const bag = result.rows[0];
        
        // Queue notification for X handle sends
        if (recipientXHandle) {
            await client.query(`
                INSERT INTO notifications (bag_id, type, recipient_x_handle, status)
                VALUES ($1, 'new_bag', $2, 'pending')
            `, [bag.id, recipientXHandle]);
            
            // Try to send notification immediately
            const senderLink = await client.query(
                'SELECT x_handle FROM wallet_links WHERE wallet = $1',
                [sender]
            );
            const senderHandle = senderLink.rows[0]?.x_handle || 'Someone';
            
            sendTwitterNotification(recipientXHandle, senderHandle, amount, bag.id)
                .then(async (result) => {
                    if (result.success) {
                        await pool.query(
                            'UPDATE bags SET notified_at = NOW() WHERE id = $1',
                            [bag.id]
                        );
                        await pool.query(
                            'UPDATE notifications SET status = $1, sent_at = NOW() WHERE bag_id = $2',
                            ['sent', bag.id]
                        );
                    }
                })
                .catch(console.error);
        }
        
        res.json({ 
            success: true, 
            bag: {
                id: bag.id,
                signature: bag.signature,
                amount: bag.amount,
                status: bag.status,
                expiresAt: bag.expires_at
            },
            message: '🥔 Bag logged successfully!'
        });
        
    } catch (error) {
        console.error('Bag creation error:', error);
        res.status(500).json({ error: 'Failed to log bag' });
    } finally {
        client.release();
    }
});

// Get pending bags for X handle
app.get('/api/bags/pending/:xHandle', async (req, res) => {
    try {
        const xHandle = normalizeXHandle(req.params.xHandle);
        
        const result = await pool.query(`
            SELECT id, signature, sender_wallet, amount, message, created_at, expires_at
            FROM bags 
            WHERE recipient_x_handle = $1 AND status = 'pending' AND expires_at > NOW()
            ORDER BY created_at DESC
        `, [xHandle]);
        
        // Get sender info
        const bags = await Promise.all(result.rows.map(async (bag) => {
            const senderLink = await pool.query(
                'SELECT x_handle FROM wallet_links WHERE wallet = $1',
                [bag.sender_wallet]
            );
            return {
                ...bag,
                senderHandle: senderLink.rows[0]?.x_handle || null,
                senderWalletShort: bag.sender_wallet.slice(0, 4) + '...' + bag.sender_wallet.slice(-4)
            };
        }));
        
        res.json({ bags });
    } catch (error) {
        console.error('Pending bags error:', error);
        res.status(500).json({ error: 'Failed to fetch pending bags' });
    }
});

// Get bags for wallet
app.get('/api/bags/wallet/:wallet', async (req, res) => {
    try {
        const { wallet } = req.params;
        
        // Get linked X handle
        const linkResult = await pool.query(
            'SELECT x_handle, verified FROM wallet_links WHERE wallet = $1',
            [wallet]
        );
        const link = linkResult.rows[0];
        
        // Get direct bags
        const directBags = await pool.query(`
            SELECT * FROM bags WHERE recipient_wallet = $1
            ORDER BY created_at DESC LIMIT 50
        `, [wallet]);
        
        // Get bags sent to linked X handle
        let linkedBags = [];
        if (link) {
            const linkedResult = await pool.query(`
                SELECT * FROM bags WHERE recipient_x_handle = $1
                ORDER BY created_at DESC LIMIT 50
            `, [link.x_handle]);
            linkedBags = linkedResult.rows;
        }
        
        // Get sent bags
        const sentBags = await pool.query(`
            SELECT * FROM bags WHERE sender_wallet = $1
            ORDER BY created_at DESC LIMIT 50
        `, [wallet]);
        
        res.json({
            linkedXHandle: link?.x_handle || null,
            verified: link?.verified || false,
            receivedBags: [...directBags.rows, ...linkedBags],
            sentBags: sentBags.rows,
        });
    } catch (error) {
        console.error('Wallet bags error:', error);
        res.status(500).json({ error: 'Failed to fetch bags' });
    }
});

// Link wallet to X handle
app.post('/api/link', csrfProtection, strictLimiter, moderateWalletLimiter, async (req, res) => {
    const client = await pool.connect();

    try {
        const { wallet, xHandle } = req.body;

        if (!wallet || !xHandle) {
            return res.status(400).json({ error: 'Missing wallet or xHandle' });
        }

        // Validate wallet address
        if (!validateWalletAddress(wallet)) {
            return res.status(400).json({ error: 'Invalid wallet address format' });
        }

        // Validate X handle
        if (!validateXHandle(xHandle)) {
            return res.status(400).json({ error: 'Invalid X handle format. Must be 1-15 alphanumeric characters or underscores.' });
        }

        const normalizedHandle = normalizeXHandle(xHandle);
        const verificationCode = generateVerificationCode();
        
        // Upsert wallet link
        await client.query(`
            INSERT INTO wallet_links (wallet, x_handle, verification_code, verified)
            VALUES ($1, $2, $3, FALSE)
            ON CONFLICT (wallet) 
            DO UPDATE SET x_handle = $2, verification_code = $3, verified = FALSE, updated_at = NOW()
        `, [wallet, normalizedHandle, verificationCode]);
        
        res.json({
            success: true,
            message: 'Link initiated',
            verificationCode,
            instructions: `To verify ownership, tweet: "Verifying my wallet for @PotatoPropaganda ${verificationCode}"`
        });
        
    } catch (error) {
        console.error('Link error:', error);
        res.status(500).json({ error: 'Failed to link wallet' });
    } finally {
        client.release();
    }
});

// Verify X account ownership
app.post('/api/link/verify', csrfProtection, strictLimiter, async (req, res) => {
    const client = await pool.connect();
    
    try {
        const { wallet } = req.body;
        
        // Get link info
        const linkResult = await client.query(
            'SELECT x_handle, verification_code FROM wallet_links WHERE wallet = $1',
            [wallet]
        );
        
        if (linkResult.rows.length === 0) {
            return res.status(404).json({ error: 'No pending link found' });
        }
        
        const { x_handle, verification_code } = linkResult.rows[0];
        
        // Verify on Twitter
        const verification = await verifyXAccount(x_handle, verification_code);
        
        if (verification.verified) {
            // Update as verified
            await client.query(
                'UPDATE wallet_links SET verified = TRUE, updated_at = NOW() WHERE wallet = $1',
                [wallet]
            );
            
            // Auto-claim pending bags
            const claimedResult = await client.query(`
                UPDATE bags 
                SET status = 'claimed', recipient_wallet = $1, claimed_at = NOW()
                WHERE recipient_x_handle = $2 AND status = 'pending'
                RETURNING id
            `, [wallet, x_handle]);
            
            res.json({
                success: true,
                verified: true,
                claimedBags: claimedResult.rows.length,
                message: `🥔 Verified! ${claimedResult.rows.length} bags auto-claimed!`
            });
        } else {
            res.json({
                success: false,
                verified: false,
                error: verification.error,
                hint: `Tweet: "Verifying my wallet for @PotatoPropaganda ${verification_code}"`
            });
        }
        
    } catch (error) {
        console.error('Verification error:', error);
        res.status(500).json({ error: 'Verification failed' });
    } finally {
        client.release();
    }
});

// Claim a specific bag (manual claim for verified users)
app.post('/api/bags/:bagId/claim', csrfProtection, strictLimiter, async (req, res) => {
    const client = await pool.connect();
    
    try {
        const { bagId } = req.params;
        const { wallet } = req.body;
        
        if (!wallet) {
            return res.status(400).json({ error: 'Wallet address required' });
        }
        
        // Get bag
        const bagResult = await client.query(
            'SELECT * FROM bags WHERE id = $1',
            [bagId]
        );
        
        if (bagResult.rows.length === 0) {
            return res.status(404).json({ error: 'Bag not found' });
        }
        
        const bag = bagResult.rows[0];
        
        if (bag.status !== 'pending') {
            return res.status(400).json({ error: `Bag already ${bag.status}` });
        }
        
        if (new Date() > new Date(bag.expires_at)) {
            await client.query(
                'UPDATE bags SET status = $1 WHERE id = $2',
                ['expired', bagId]
            );
            return res.status(400).json({ error: 'Bag has expired' });
        }
        
        // Verify wallet is linked to recipient
        const linkResult = await client.query(
            'SELECT verified FROM wallet_links WHERE wallet = $1 AND x_handle = $2',
            [wallet, bag.recipient_x_handle]
        );
        
        if (linkResult.rows.length === 0) {
            return res.status(403).json({ 
                error: 'Wallet not linked to recipient X handle',
                hint: 'Link and verify your wallet first'
            });
        }
        
        if (!linkResult.rows[0].verified) {
            return res.status(403).json({ 
                error: 'X account not verified',
                hint: 'Complete verification first'
            });
        }
        
        // Claim the bag
        await client.query(`
            UPDATE bags 
            SET status = 'claimed', recipient_wallet = $1, claimed_at = NOW()
            WHERE id = $2
        `, [wallet, bagId]);
        
        res.json({
            success: true,
            message: '🥔 Potatoes claimed!',
            bag: { ...bag, status: 'claimed', recipient_wallet: wallet }
        });
        
    } catch (error) {
        console.error('Claim error:', error);
        res.status(500).json({ error: 'Claim failed' });
    } finally {
        client.release();
    }
});

// Get leaderboard
app.get('/api/leaderboard', async (req, res) => {
    try {
        const limit = Math.min(parseInt(req.query.limit) || 10, 100);
        
        // Calculate leaderboard from bags
        const result = await pool.query(`
            SELECT 
                COALESCE(wl.x_handle, 'Anonymous') as x_handle,
                b.sender_wallet,
                COUNT(*) as bags_sent,
                SUM(b.amount) as total_sent
            FROM bags b
            LEFT JOIN wallet_links wl ON b.sender_wallet = wl.wallet
            GROUP BY wl.x_handle, b.sender_wallet
            ORDER BY bags_sent DESC
            LIMIT $1
        `, [limit]);
        
        res.json({
            leaderboard: result.rows.map((row, index) => ({
                rank: index + 1,
                xHandle: row.x_handle,
                walletShort: row.sender_wallet.slice(0, 4) + '...' + row.sender_wallet.slice(-4),
                bagsSent: parseInt(row.bags_sent),
                totalSent: formatTokenAmount(row.total_sent)
            }))
        });
    } catch (error) {
        console.error('Leaderboard error:', error);
        res.status(500).json({ error: 'Failed to fetch leaderboard' });
    }
});

// Get recent transactions
app.get('/api/transactions/recent', async (req, res) => {
    try {
        const limit = Math.min(parseInt(req.query.limit) || 20, 100);
        
        const result = await pool.query(`
            SELECT 
                b.signature,
                b.amount,
                b.created_at,
                b.recipient_x_handle,
                b.recipient_wallet,
                wl.x_handle as sender_handle
            FROM bags b
            LEFT JOIN wallet_links wl ON b.sender_wallet = wl.wallet
            ORDER BY b.created_at DESC
            LIMIT $1
        `, [limit]);
        
        res.json({
            transactions: result.rows.map(tx => ({
                signature: tx.signature,
                amount: formatTokenAmount(tx.amount),
                timestamp: tx.created_at,
                recipient: tx.recipient_x_handle || (tx.recipient_wallet?.slice(0, 4) + '...' + tx.recipient_wallet?.slice(-4)),
                sender: tx.sender_handle || 'Anonymous'
            }))
        });
    } catch (error) {
        console.error('Transactions error:', error);
        res.status(500).json({ error: 'Failed to fetch transactions' });
    }
});

// Admin: Expire old bags (should be called by cron job or admin)
app.post('/api/admin/expire-bags', verifyAdminToken, async (req, res) => {
    try {
        // Mark bags as expired and eligible for refund
        const result = await pool.query(`
            UPDATE bags
            SET status = 'expired_refundable'
            WHERE status = 'pending' AND expires_at < NOW()
            RETURNING id, sender_wallet, amount
        `);

        res.json({
            success: true,
            expiredCount: result.rows.length,
            message: `${result.rows.length} bags expired - senders can now claim refunds 🥔`,
            executedBy: req.admin.adminId
        });
    } catch (error) {
        console.error('Expire error:', error);
        res.status(500).json({ error: 'Failed to expire bags' });
    }
});

// Get refundable bags for a sender
app.get('/api/refunds/:wallet', async (req, res) => {
    try {
        const { wallet } = req.params;

        // Validate wallet
        if (!validateWalletAddress(wallet)) {
            return res.status(400).json({ error: 'Invalid wallet address' });
        }

        const result = await pool.query(`
            SELECT id, signature, recipient_x_handle, recipient_wallet, amount, created_at, expires_at
            FROM bags
            WHERE sender_wallet = $1 AND status = 'expired_refundable'
            ORDER BY expires_at DESC
        `, [wallet]);

        const totalRefundable = result.rows.reduce((sum, bag) => sum + BigInt(bag.amount), BigInt(0));

        res.json({
            refundableBags: result.rows,
            totalRefundable: totalRefundable.toString(),
            count: result.rows.length
        });

    } catch (error) {
        console.error('Refunds fetch error:', error);
        res.status(500).json({ error: 'Failed to fetch refundable bags' });
    }
});

// Mark bag as refunded (after user claims refund on-chain)
app.post('/api/refunds/claim', csrfProtection, strictLimiter, async (req, res) => {
    const client = await pool.connect();

    try {
        const { bagIds, refundSignature, wallet } = req.body;

        if (!bagIds || !Array.isArray(bagIds) || bagIds.length === 0) {
            return res.status(400).json({ error: 'Bag IDs required' });
        }

        if (!refundSignature) {
            return res.status(400).json({ error: 'Refund transaction signature required' });
        }

        if (!validateWalletAddress(wallet)) {
            return res.status(400).json({ error: 'Invalid wallet address' });
        }

        if (!validateSignature(refundSignature)) {
            return res.status(400).json({ error: 'Invalid signature format' });
        }

        // Verify the refund transaction on-chain
        const verification = await verifyTransaction(refundSignature);
        if (!verification.valid) {
            return res.status(400).json({ error: 'Refund transaction verification failed' });
        }

        // Mark bags as refunded
        const result = await client.query(`
            UPDATE bags
            SET status = 'refunded', claim_tx_signature = $1, claimed_at = NOW()
            WHERE id = ANY($2) AND sender_wallet = $3 AND status = 'expired_refundable'
            RETURNING id
        `, [refundSignature, bagIds, wallet]);

        res.json({
            success: true,
            refundedCount: result.rows.length,
            message: `Successfully refunded ${result.rows.length} bag(s) 🥔`
        });

    } catch (error) {
        console.error('Refund claim error:', error);
        res.status(500).json({ error: 'Failed to process refund' });
    } finally {
        client.release();
    }
});

// Admin: Process notification queue
app.post('/api/admin/process-notifications', verifyAdminToken, async (req, res) => {
    try {
        const pending = await pool.query(`
            SELECT n.*, b.amount, b.sender_wallet
            FROM notifications n
            JOIN bags b ON n.bag_id = b.id
            WHERE n.status = 'pending' AND n.attempts < 3
            LIMIT 10
        `);
        
        let sent = 0;
        for (const notification of pending.rows) {
            const result = await sendTwitterNotification(
                notification.recipient_x_handle,
                'Someone',
                notification.amount,
                notification.bag_id
            );
            
            if (result.success) {
                await pool.query(
                    'UPDATE notifications SET status = $1, sent_at = NOW() WHERE id = $2',
                    ['sent', notification.id]
                );
                sent++;
            } else {
                await pool.query(
                    'UPDATE notifications SET attempts = attempts + 1, last_attempt = NOW(), error = $1 WHERE id = $2',
                    [result.error, notification.id]
                );
            }
        }
        
        res.json({ processed: pending.rows.length, sent });
    } catch (error) {
        console.error('Notification processing error:', error);
        res.status(500).json({ error: 'Failed to process notifications' });
    }
});

// ===================
// SOLANA RPC PROXY ENDPOINTS (Security: Hide API keys)
// ===================

// Get token balance for a wallet
app.get('/api/solana/balance/:wallet', async (req, res) => {
    try {
        const { wallet } = req.params;

        // Validate wallet address
        if (!wallet || wallet.length < 32 || wallet.length > 44) {
            return res.status(400).json({ error: 'Invalid wallet address' });
        }

        const pubkey = new PublicKey(wallet);

        // Get SOL balance
        const solBalance = await connection.getBalance(pubkey);

        // Get $POTATO balance
        let potatoBalance = 0;
        try {
            const tokenAccounts = await connection.getParsedTokenAccountsByOwner(pubkey, {
                mint: new PublicKey(CONFIG.POTATO_TOKEN_MINT)
            });

            if (tokenAccounts.value.length > 0) {
                potatoBalance = tokenAccounts.value[0].account.data.parsed.info.tokenAmount.uiAmount;
            }
        } catch (e) {
            console.log('No token account found for wallet');
        }

        res.json({
            solBalance: solBalance / 1e9,
            potatoBalance: potatoBalance || 0
        });

    } catch (error) {
        console.error('Balance fetch error:', error);
        res.status(500).json({ error: 'Failed to fetch balance' });
    }
});

// Verify transaction on Solana
app.post('/api/solana/verify-transaction', csrfProtection, strictLimiter, async (req, res) => {
    try {
        const { signature } = req.body;

        if (!signature) {
            return res.status(400).json({ error: 'Signature required' });
        }

        const verification = await verifyTransaction(signature);
        res.json(verification);

    } catch (error) {
        console.error('Verification error:', error);
        res.status(500).json({ error: 'Verification failed' });
    }
});

// Get latest blockhash (for transaction building)
app.get('/api/solana/latest-blockhash', async (req, res) => {
    try {
        const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
        res.json({ blockhash, lastValidBlockHeight });
    } catch (error) {
        console.error('Blockhash error:', error);
        res.status(500).json({ error: 'Failed to get blockhash' });
    }
});

// Send transaction (proxy to Solana RPC)
app.post('/api/solana/send-transaction', csrfProtection, strictLimiter, async (req, res) => {
    try {
        const { transaction } = req.body;

        if (!transaction) {
            return res.status(400).json({ error: 'Transaction required' });
        }

        // Deserialize and send transaction
        const txBuffer = Buffer.from(transaction, 'base64');
        const signature = await connection.sendRawTransaction(txBuffer, {
            skipPreflight: false,
            maxRetries: 3
        });

        res.json({ signature });

    } catch (error) {
        console.error('Send transaction error:', error);
        res.status(500).json({ error: error.message || 'Failed to send transaction' });
    }
});

// Confirm transaction
app.post('/api/solana/confirm-transaction', csrfProtection, async (req, res) => {
    try {
        const { signature, blockhash, lastValidBlockHeight } = req.body;

        if (!signature) {
            return res.status(400).json({ error: 'Signature required' });
        }

        const confirmation = await connection.confirmTransaction({
            signature,
            blockhash,
            lastValidBlockHeight
        }, 'confirmed');

        res.json({
            confirmed: !confirmation.value.err,
            error: confirmation.value.err
        });

    } catch (error) {
        console.error('Confirmation error:', error);
        res.status(500).json({ error: 'Failed to confirm transaction' });
    }
});

// Get account info (for checking if token account exists)
app.get('/api/solana/account-info/:address', async (req, res) => {
    try {
        const { address } = req.params;
        const pubkey = new PublicKey(address);
        const accountInfo = await connection.getAccountInfo(pubkey);

        res.json({
            exists: accountInfo !== null,
            data: accountInfo
        });

    } catch (error) {
        console.error('Account info error:', error);
        res.status(500).json({ error: 'Failed to get account info' });
    }
});

// Get $POTATO token price from Jupiter
app.get('/api/token/price', async (req, res) => {
    try {
        const response = await fetch(`https://price.jup.ag/v6/price?ids=${CONFIG.POTATO_TOKEN_MINT}`);
        const data = await response.json();

        if (data.data && data.data[CONFIG.POTATO_TOKEN_MINT]) {
            res.json({
                price: data.data[CONFIG.POTATO_TOKEN_MINT].price,
                mint: CONFIG.POTATO_TOKEN_MINT
            });
        } else {
            // Fallback price
            res.json({
                price: 0.000005,
                mint: CONFIG.POTATO_TOKEN_MINT,
                fallback: true
            });
        }

    } catch (error) {
        console.error('Price fetch error:', error);
        res.json({
            price: 0.000005,
            mint: CONFIG.POTATO_TOKEN_MINT,
            fallback: true,
            error: error.message
        });
    }
});

// ===================
// ERROR HANDLING
// ===================

app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({
        error: 'Internal server error',
        message: 'The potatoes encountered a problem 🥔'
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ 
        error: 'Not found',
        message: 'These potatoes do not exist 🥔'
    });
});

// ===================
// STARTUP
// ===================

async function start() {
    try {
        // Initialize database
        await initDatabase();
        
        // Start server
        app.listen(PORT, () => {
            console.log(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║   🥔🥔🥔 POTATO PROPAGANDA BACKEND v2.0 🥔🥔🥔              ║
║                                                              ║
║   The Root Cellar is OPEN                                    ║
║   Server running on port ${PORT}                               ║
║                                                              ║
║   Token: ${CONFIG.POTATO_TOKEN_MINT.slice(0, 20)}...                  ║
║   Root Cellar: ${CONFIG.ROOT_CELLAR_WALLET.slice(0, 20)}...               ║
║   RPC: ${CONFIG.SOLANA_RPC.slice(0, 40)}...                        ║
║   Twitter: ${twitterClient ? 'Enabled ✓' : 'Disabled ✗'}                                    ║
║                                                              ║
║   Every bag matters. Every gesture counts.                   ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
            `);
        });
    } catch (error) {
        console.error('Startup error:', error);
        process.exit(1);
    }
}

start();

module.exports = app;
