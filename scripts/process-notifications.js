#!/usr/bin/env node
// =====================================================
// POTATO PROPAGANDA - Process Notifications Cron Job
// Run every 5 minutes to send pending Twitter notifications
// =====================================================

require('dotenv').config();
const { Pool } = require('pg');
const { TwitterApi } = require('twitter-api-v2');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

// Initialize Twitter client
let twitterClient = null;
if (process.env.TWITTER_API_KEY && process.env.TWITTER_API_SECRET) {
    twitterClient = new TwitterApi({
        appKey: process.env.TWITTER_API_KEY,
        appSecret: process.env.TWITTER_API_SECRET,
        accessToken: process.env.TWITTER_ACCESS_TOKEN,
        accessSecret: process.env.TWITTER_ACCESS_SECRET,
    });
}

const APP_URL = process.env.APP_URL || 'https://potatopropaganda.xyz';

function formatTokenAmount(amount) {
    const num = Number(amount) / 1e6;
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(0) + 'K';
    return num.toFixed(0);
}

async function sendNotification(notification, bag) {
    if (!twitterClient) {
        return { success: false, error: 'Twitter client not configured' };
    }
    
    try {
        const formattedAmount = formatTokenAmount(bag.amount);
        
        // Compose tweet
        const tweetText = `🥔 Hey ${notification.recipient_x_handle}! Someone just sent you ${formattedAmount} $POTATO!\n\nClaim your potatoes: ${APP_URL}/claim?id=${bag.id}\n\n#PotatoPropaganda #Solana`;
        
        // Send tweet
        const tweet = await twitterClient.v2.tweet(tweetText);
        
        return { success: true, tweetId: tweet.data.id };
    } catch (error) {
        console.error(`Failed to send notification to ${notification.recipient_x_handle}:`, error.message);
        return { success: false, error: error.message };
    }
}

async function processNotifications() {
    const client = await pool.connect();
    
    console.log(`🐦 [${new Date().toISOString()}] Processing notification queue...`);
    
    if (!twitterClient) {
        console.log('⚠️ Twitter client not configured. Skipping notifications.');
        await pool.end();
        return { processed: 0, sent: 0, failed: 0 };
    }
    
    try {
        // Get pending notifications (max 10 per run, max 3 attempts)
        const pendingResult = await client.query(`
            SELECT n.*, b.amount, b.sender_wallet, b.id as bag_id
            FROM notifications n
            JOIN bags b ON n.bag_id = b.id
            WHERE n.status = 'pending' 
            AND n.attempts < 3
            AND (n.last_attempt IS NULL OR n.last_attempt < NOW() - INTERVAL '5 minutes')
            ORDER BY n.created_at ASC
            LIMIT 10
        `);
        
        const pending = pendingResult.rows;
        
        if (pending.length === 0) {
            console.log('✨ No pending notifications.\n');
            return { processed: 0, sent: 0, failed: 0 };
        }
        
        console.log(`\n📬 Processing ${pending.length} notifications...\n`);
        
        let sent = 0;
        let failed = 0;
        
        for (const notification of pending) {
            console.log(`   Sending to ${notification.recipient_x_handle}...`);
            
            const result = await sendNotification(notification, {
                id: notification.bag_id,
                amount: notification.amount
            });
            
            if (result.success) {
                // Mark as sent
                await client.query(`
                    UPDATE notifications 
                    SET status = 'sent', sent_at = NOW(), attempts = attempts + 1
                    WHERE id = $1
                `, [notification.id]);
                
                // Update bag notified_at
                await client.query(`
                    UPDATE bags SET notified_at = NOW() WHERE id = $1
                `, [notification.bag_id]);
                
                console.log(`   ✅ Sent! Tweet ID: ${result.tweetId}`);
                sent++;
            } else {
                // Update attempt count and error
                await client.query(`
                    UPDATE notifications 
                    SET attempts = attempts + 1, 
                        last_attempt = NOW(),
                        error = $1,
                        status = CASE WHEN attempts >= 2 THEN 'failed' ELSE 'pending' END
                    WHERE id = $2
                `, [result.error, notification.id]);
                
                console.log(`   ❌ Failed: ${result.error}`);
                failed++;
            }
            
            // Rate limit: wait 2 seconds between tweets
            await new Promise(resolve => setTimeout(resolve, 2000));
        }
        
        console.log(`\n📊 Results:`);
        console.log(`   Processed: ${pending.length}`);
        console.log(`   Sent: ${sent}`);
        console.log(`   Failed: ${failed}`);
        
        return { processed: pending.length, sent, failed };
        
    } catch (error) {
        console.error('❌ Notification processing failed:', error);
        throw error;
    } finally {
        client.release();
        await pool.end();
    }
}

// Run if called directly
if (require.main === module) {
    processNotifications()
        .then(result => {
            console.log(`\n✅ Processing complete.`);
            process.exit(0);
        })
        .catch(error => {
            console.error('Job failed:', error);
            process.exit(1);
        });
}

module.exports = { processNotifications };
