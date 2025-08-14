#!/usr/bin/env node
/**
 * Targeted fix for Dresden August data based on DOM analysis
 */
const SupabaseClient = require('../database/supabase-client');

async function fixDresdenAugust() {
  const db = new SupabaseClient();
  
  console.log('🔧 Fixing Dresden August data...');
  
  // Update all Dresden entries with correct values based on DOM analysis
  // Lokaler: 41.91 Cent = 0.4191 EUR/kWh
  // Öko: 28.69 Cent = 0.2869 EUR/kWh
  
  const { data: updated, error } = await db.supabase
    .from('monthly_electricity_prices')
    .update({
      lokaler_versorger_price: 0.4191,
      oekostrom_price: 0.2869
    })
    .eq('city_name', 'Dresden')
    .eq('data_month', '2025-08-01')
    .select();
    
  if (error) {
    console.error('❌ Update failed:', error);
    return;
  }
  
  console.log(`✅ Updated ${updated.length} Dresden entries`);
  console.log('   Lokaler: 0.4191 EUR/kWh (41.91 Cent)');
  console.log('   Öko: 0.2869 EUR/kWh (28.69 Cent)');
  
  // Show sample results
  console.log('\n📊 Sample updated entries:');
  updated.slice(0, 3).forEach(entry => {
    console.log(`  PLZ ${entry.plz}: Lokaler=${entry.lokaler_versorger_price}, Öko=${entry.oekostrom_price}`);
  });
}

fixDresdenAugust().catch(console.error);