#!/usr/bin/env node
/**
 * Fix remaining problematic cities for August based on DOM analysis
 */
const SupabaseClient = require('../database/supabase-client');

async function fixRemainingCities() {
  const db = new SupabaseClient();
  
  console.log('🔧 Fixing remaining problematic cities based on DOM analysis...\n');
  
  // Fixes extracted from DOM analysis
  const cityFixes = {
    'Nürnberg': { lokaler: 0.3748, oeko: 0.2668 },
    'Hannover': { lokaler: 0.4499, oeko: 0.2838 },
    'Köln': { lokaler: 0.4385, oeko: 0.2817 },
    'Frankfurt am Main': { lokaler: 0.4307, oeko: 0.2985 },
    'Leipzig': { lokaler: 0.4055, oeko: 0.2584 },
    'Bremen': { lokaler: 0.3499, oeko: 0.2598 },
    'Dortmund': { lokaler: 0.4631, oeko: 0.2844 },
    'Stuttgart': { lokaler: 0.4684, oeko: 0.3149 },
    'Düsseldorf': { lokaler: 0.3941, oeko: 0.2737 },
    'Bonn': { lokaler: 0.4068, oeko: 0.2604 }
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
      console.log(`   📊 Sample: PLZ ${sample.plz}: L=${sample.lokaler_versorger_price}, Ö=${sample.oekostrom_price}`);
    }
    console.log('');
  }
  
  console.log(`🎉 Total entries updated: ${totalUpdated}`);
  
  // Final verification of all cities
  console.log('\n📊 Final verification:');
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
      const different = Math.abs(v.lokaler_versorger_price - v.oekostrom_price) > 0.001;
      
      console.log(`  ${cityName}: ${lokalerOk ? '✅' : '❌'} L, ${oekoOk ? '✅' : '❌'} Ö, ${different ? '✅' : '❌'} Diff`);
    }
  }
}

fixRemainingCities().catch(console.error);