#!/usr/bin/env node
// =====================================================
// POTATO PROPAGANDA - Database Initialization Script
// Run: node scripts/init-db.js
// =====================================================

require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

async function initDatabase() {
    const client = await pool.connect();
    
    console.log('🥔 Initializing Potato Propaganda database...\n');
    
    try {
        // Create tables
        console.log('Creating tables...');
        
        await client.query(`
            -- Enable UUID extension
            CREATE EXTENSION IF NOT EXISTS "pgcrypto";
            
            -- Bags table
            CREATE TABLE IF NOT EXISTS bags (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                signature VARCHAR(128) UNIQUE NOT NULL,
                sender_wallet VARCHAR(64) NOT NULL,
                recipient_x_handle VARCHAR(64),
                recipient_wallet VARCHAR(64),
                amount BIGINT NOT NULL,
                message TEXT,
                status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'claimed', 'expired')),
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                claimed_at TIMESTAMP WITH TIME ZONE,
                expires_at TIMESTAMP WITH TIME ZONE,
                notified_at TIMESTAMP WITH TIME ZONE,
                claim_tx_signature VARCHAR(128)
            );
            
            -- Wallet links table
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
            
            -- Daily stats table
            CREATE TABLE IF NOT EXISTS stats (
                id SERIAL PRIMARY KEY,
                date DATE UNIQUE NOT NULL DEFAULT CURRENT_DATE,
                bags_sent INTEGER DEFAULT 0,
                bags_claimed INTEGER DEFAULT 0,
                unique_senders INTEGER DEFAULT 0,
                unique_recipients INTEGER DEFAULT 0,
                total_amount BIGINT DEFAULT 0
            );
            
            -- Leaderboard cache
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
                bag_id UUID REFERENCES bags(id) ON DELETE CASCADE,
                type VARCHAR(32) NOT NULL,
                recipient_x_handle VARCHAR(64),
                status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
                attempts INTEGER DEFAULT 0,
                last_attempt TIMESTAMP WITH TIME ZONE,
                sent_at TIMESTAMP WITH TIME ZONE,
                error TEXT,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
        `);
        
        console.log('✅ Tables created\n');
        
        // Create indexes
        console.log('Creating indexes...');
        
        await client.query(`
            CREATE INDEX IF NOT EXISTS idx_bags_recipient_x ON bags(recipient_x_handle);
            CREATE INDEX IF NOT EXISTS idx_bags_recipient_wallet ON bags(recipient_wallet);
            CREATE INDEX IF NOT EXISTS idx_bags_sender ON bags(sender_wallet);
            CREATE INDEX IF NOT EXISTS idx_bags_status ON bags(status);
            CREATE INDEX IF NOT EXISTS idx_bags_created ON bags(created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_bags_expires ON bags(expires_at);
            CREATE INDEX IF NOT EXISTS idx_wallet_links_handle ON wallet_links(x_handle);
            CREATE INDEX IF NOT EXISTS idx_wallet_links_wallet ON wallet_links(wallet);
            CREATE INDEX IF NOT EXISTS idx_notifications_status ON notifications(status);
            CREATE INDEX IF NOT EXISTS idx_notifications_bag ON notifications(bag_id);
        `);
        
        console.log('✅ Indexes created\n');
        
        // Create helper functions
        console.log('Creating helper functions...');
        
        await client.query(`
            -- Function to update stats
            CREATE OR REPLACE FUNCTION update_daily_stats()
            RETURNS void AS $$
            BEGIN
                INSERT INTO stats (date, bags_sent, bags_claimed, unique_senders, unique_recipients, total_amount)
                SELECT 
                    CURRENT_DATE,
                    COUNT(*) FILTER (WHERE created_at::date = CURRENT_DATE),
                    COUNT(*) FILTER (WHERE claimed_at::date = CURRENT_DATE),
                    COUNT(DISTINCT sender_wallet) FILTER (WHERE created_at::date = CURRENT_DATE),
                    COUNT(DISTINCT COALESCE(recipient_wallet, recipient_x_handle)) FILTER (WHERE created_at::date = CURRENT_DATE),
                    COALESCE(SUM(amount) FILTER (WHERE created_at::date = CURRENT_DATE), 0)
                FROM bags
                ON CONFLICT (date) DO UPDATE SET
                    bags_sent = EXCLUDED.bags_sent,
                    bags_claimed = EXCLUDED.bags_claimed,
                    unique_senders = EXCLUDED.unique_senders,
                    unique_recipients = EXCLUDED.unique_recipients,
                    total_amount = EXCLUDED.total_amount;
            END;
            $$ LANGUAGE plpgsql;
            
            -- Function to refresh leaderboard
            CREATE OR REPLACE FUNCTION refresh_leaderboard()
            RETURNS void AS $$
            BEGIN
                TRUNCATE leaderboard;
                INSERT INTO leaderboard (wallet, x_handle, bags_sent, total_sent)
                SELECT 
                    b.sender_wallet,
                    wl.x_handle,
                    COUNT(*),
                    SUM(b.amount)
                FROM bags b
                LEFT JOIN wallet_links wl ON b.sender_wallet = wl.wallet
                GROUP BY b.sender_wallet, wl.x_handle
                ORDER BY COUNT(*) DESC
                LIMIT 100;
            END;
            $$ LANGUAGE plpgsql;
        `);
        
        console.log('✅ Helper functions created\n');
        
        // Verify tables
        const tables = await client.query(`
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public'
            ORDER BY table_name
        `);
        
        console.log('📋 Created tables:');
        tables.rows.forEach(row => {
            console.log(`   - ${row.table_name}`);
        });
        
        console.log('\n🥔 Database initialization complete!');
        console.log('   The Root Cellar is ready to store potatoes.\n');
        
    } catch (error) {
        console.error('❌ Database initialization failed:', error);
        throw error;
    } finally {
        client.release();
        await pool.end();
    }
}

// Run if called directly
if (require.main === module) {
    initDatabase()
        .then(() => process.exit(0))
        .catch(() => process.exit(1));
}

module.exports = { initDatabase };
