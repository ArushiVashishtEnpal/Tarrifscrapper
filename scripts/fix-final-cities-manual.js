#!/usr/bin/env node
/**
 * Manual fixes for the final problematic cities based on DOM analysis
 */
const SupabaseClient = require('../database/supabase-client');

async function fixFinalCities() {
  const db = new SupabaseClient();
  
  console.log('🔧 Fixing final problematic cities with manual analysis...\n');
  
  // Fixes based on DOM analysis - manual extraction where parsing failed
  const finalCityFixes = {
    // Successfully extracted from DOM
    'Karlsruhe': { lokaler: 0.4354, oeko: 0.3025 },
    'Gelsenkirchen': { lokaler: 0.446, oeko: 0.2849 },
    'Wuppertal': { lokaler: 0.4515, oeko: 0.2874 },
    
    // Manual fixes from DOM where parsing failed
    'Münster': { lokaler: 0.44, oeko: 0.26 },  // From "0,44 EUR/kWh" and "0,26 EUR/kWh" 
    'Augsburg': { lokaler: 0.39, oeko: 0.26 }, // From "0,39 EUR/kWh" and "0,26 EUR/kWh"
    'Stockstadt am Main': { lokaler: 0.30, oeko: 0.29 }, // From "0,30 Euro pro kWh" and "0,29 Euro pro kWh"
    
    // Berlin correction - was showing identical prices
    'Berlin': { lokaler: 0.4837, oeko: 0.2944 }  // 48.37 Cent vs 29.44 Cent
  };
  
  let totalUpdated = 0;
  
  for (const [cityName, prices] of Object.entries(finalCityFixes)) {
    console.log(`🔧 Fixing ${cityName}...`);
    console.log(`   Lokaler: ${prices.lokaler} EUR/kWh`);
    console.log(`   Öko: ${prices.oeko} EUR/kWh`);
    console.log(`   Difference: ${(prices.lokaler - prices.oeko).toFixed(4)} EUR/kWh`);
    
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
  
  // Final verification
  console.log('\n📊 Final verification:');
  for (const cityName of Object.keys(finalCityFixes)) {
    const { data: verification } = await db.supabase
      .from('monthly_electricity_prices')
      .select('lokaler_versorger_price, oekostrom_price')
      .eq('city_name', cityName)
      .eq('data_month', '2025-08-01')
      .limit(1);
      
    if (verification && verification.length > 0) {
      const v = verification[0];
      const expectedLokaler = finalCityFixes[cityName].lokaler;
      const expectedOeko = finalCityFixes[cityName].oeko;
      
      const lokalerOk = Math.abs(v.lokaler_versorger_price - expectedLokaler) < 0.001;
      const oekoOk = Math.abs(v.oekostrom_price - expectedOeko) < 0.001;
      const different = Math.abs(v.lokaler_versorger_price - v.oekostrom_price) > 0.001;
      const bothValid = v.lokaler_versorger_price < 1 && v.oekostrom_price < 1 && v.oekostrom_price !== null;
      
      console.log(`  ${cityName}: ${lokalerOk ? '✅' : '❌'} L, ${oekoOk ? '✅' : '❌'} Ö, ${different ? '✅' : '❌'} Diff, ${bothValid ? '✅' : '❌'} Valid`);
    }
  }
}

fixFinalCities().catch(console.error);