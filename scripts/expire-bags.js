#!/usr/bin/env node
// =====================================================
// POTATO PROPAGANDA - Expire Bags Cron Job
// Run daily to expire unclaimed bags after 90 days
// =====================================================

require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

async function expireBags() {
    const client = await pool.connect();
    
    console.log(`🥔 [${new Date().toISOString()}] Running bag expiry job...`);
    
    try {
        // Expire bags past their expiry date
        const result = await client.query(`
            UPDATE bags 
            SET status = 'expired'
            WHERE status = 'pending' 
            AND expires_at < NOW()
            RETURNING id, recipient_x_handle, amount
        `);
        
        const expiredCount = result.rows.length;
        
        if (expiredCount > 0) {
            console.log(`\n🍂 Expired ${expiredCount} bags:`);
            
            // Calculate total expired amount
            let totalExpired = 0n;
            result.rows.forEach(bag => {
                totalExpired += BigInt(bag.amount);
                console.log(`   - ${bag.recipient_x_handle}: ${bag.amount} tokens`);
            });
            
            console.log(`\n💫 Total composted: ${totalExpired.toString()} tokens`);
            console.log('   (These potatoes return to the soil...)\n');
        } else {
            console.log('✨ No bags to expire today.\n');
        }
        
        // Also log some stats
        const stats = await client.query(`
            SELECT 
                COUNT(*) FILTER (WHERE status = 'pending') as pending,
                COUNT(*) FILTER (WHERE status = 'claimed') as claimed,
                COUNT(*) FILTER (WHERE status = 'expired') as expired
            FROM bags
        `);
        
        const s = stats.rows[0];
        console.log('📊 Current bag status:');
        console.log(`   Pending: ${s.pending}`);
        console.log(`   Claimed: ${s.claimed}`);
        console.log(`   Expired: ${s.expired}`);
        
        return { expiredCount, totalExpired: totalExpired?.toString() || '0' };
        
    } catch (error) {
        console.error('❌ Expiry job failed:', error);
        throw error;
    } finally {
        client.release();
        await pool.end();
    }
}

// Run if called directly
if (require.main === module) {
    expireBags()
        .then(result => {
            console.log(`\n✅ Expiry job complete. Expired: ${result.expiredCount}`);
            process.exit(0);
        })
        .catch(error => {
            console.error('Job failed:', error);
            process.exit(1);
        });
}

module.exports = { expireBags };
