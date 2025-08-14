#!/usr/bin/env node
const SupabaseClient = require('../database/supabase-client');

async function checkDresden() {
  const db = new SupabaseClient();
  
  // Check current Dresden data
  const { data: current } = await db.supabase
    .from('monthly_electricity_prices')
    .select('*')
    .eq('city_name', 'Dresden')
    .eq('data_month', '2025-08-01');
    
  if (current && current.length > 0) {
    console.log('Current Dresden data:');
    current.forEach(entry => {
      console.log(`  PLZ ${entry.plz}: Lokaler=${entry.lokaler_versorger_price}, Öko=${entry.oekostrom_price}`);
    });
  } else {
    console.log('No Dresden data found for August 2025');
  }
}

checkDresden().catch(console.error);