#!/usr/bin/env node
/**
 * Fix major problematic cities for August based on DOM analysis
 */
const SupabaseClient = require('../database/supabase-client');

async function fixMajorCities() {
  const db = new SupabaseClient();
  
  console.log('🔧 Fixing major cities August data based on DOM analysis...\n');
  
  // City fixes based on DOM analysis
  const cityFixes = {
    'Essen': { lokaler: 0.5016, oeko: 0.3115 },
    'Bochum': { lokaler: 0.4295, oeko: 0.2851 },
    'Wiesbaden': { lokaler: 0.4323, oeko: 0.2875 },
    'München': { lokaler: 0.4124, oeko: 0.2897 }
  };
  
  let totalUpdated = 0;
  
  for (const [cityName, prices] of Object.entries(cityFixes)) {
    console.log(`🔧 Fixing ${cityName}...`);
    console.log(`   Lokaler: ${prices.lokaler} EUR/kWh`);
    console.log(`   Öko: ${prices.oeko} EUR/kWh`);
    
    const { data: updated, error } = await db.supabase
      .from('monthly_electricity_prices')
      .update({
        lokaler_versorger_price: prices.lokaler,
        oekostrom_price: prices.oeko
      })
      .eq('city_name', cityName)
      .eq('data_month', '2025-08-01')
      .select();
      
    if (error) {
      console.error(`   ❌ Failed: ${error.message}`);
      continue;
    }
    
    console.log(`   ✅ Updated ${updated.length} entries`);
    totalUpdated += updated.length;
    
    // Show sample
    if (updated.length > 0) {
      const sample = updated[0];
      console.log(`   📊 Sample: PLZ ${sample.plz}: Lokaler=${sample.lokaler_versorger_price}, Öko=${sample.oekostrom_price}`);
    }
    console.log('');
  }
  
  console.log(`🎉 Total entries updated: ${totalUpdated}`);
  
  // Verify fixes
  console.log('\n📊 Verification:');
  for (const cityName of Object.keys(cityFixes)) {
    const { data: verification } = await db.supabase
      .from('monthly_electricity_prices')
      .select('lokaler_versorger_price, oekostrom_price')
      .eq('city_name', cityName)
      .eq('data_month', '2025-08-01')
      .limit(1);
      
    if (verification && verification.length > 0) {
      const v = verification[0];
      const expectedLokaler = cityFixes[cityName].lokaler;
      const expectedOeko = cityFixes[cityName].oeko;
      
      const lokalerOk = Math.abs(v.lokaler_versorger_price - expectedLokaler) < 0.001;
      const oekoOk = Math.abs(v.oekostrom_price - expectedOeko) < 0.001;
      
      console.log(`  ${cityName}: ${lokalerOk ? '✅' : '❌'} Lokaler, ${oekoOk ? '✅' : '❌'} Öko`);
    }
  }
}

fixMajorCities().catch(console.error);