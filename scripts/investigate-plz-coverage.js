#!/usr/bin/env node
const SupabaseClient = require('../database/supabase-client');

async function investigatePLZCoverage() {
  const db = new SupabaseClient();
  
  console.log('🔍 Investigating August PLZ coverage...\n');
  
  try {
    // Get all August data
    const { data: augustData } = await db.supabase
      .from('monthly_electricity_prices')
      .select('plz, city_name')
      .eq('data_month', '2025-08-01');
    
    console.log(`Total August entries: ${augustData.length}`);
    
    // Count unique PLZ codes
    const uniquePLZs = [...new Set(augustData.map(entry => entry.plz))];
    console.log(`Unique PLZ codes: ${uniquePLZs.length}`);
    
    // Count unique cities
    const uniqueCities = [...new Set(augustData.map(entry => entry.city_name))];
    console.log(`Unique cities: ${uniqueCities.length}`);
    
    // Show PLZ distribution
    const plzCounts = {};
    augustData.forEach(entry => {
      plzCounts[entry.plz] = (plzCounts[entry.plz] || 0) + 1;
    });
    
    const entriesPerPLZ = Object.values(plzCounts);
    entriesPerPLZ.sort((a, b) => b - a);
    
    console.log(`\nPLZ entry distribution:`);
    console.log(`  Max entries per PLZ: ${entriesPerPLZ[0]}`);
    console.log(`  Min entries per PLZ: ${entriesPerPLZ[entriesPerPLZ.length - 1]}`);
    console.log(`  Average entries per PLZ: ${(augustData.length / uniquePLZs.length).toFixed(1)}`);
    
    // Show some sample data
    console.log(`\nSample PLZ codes:`);
    uniquePLZs.slice(0, 10).forEach(plz => {
      const cityForPLZ = augustData.find(entry => entry.plz === plz)?.city_name;
      console.log(`  ${plz}: ${plzCounts[plz]} entries (${cityForPLZ})`);
    });
    
    // Compare with July if available
    const { data: julyData } = await db.supabase
      .from('monthly_electricity_prices')
      .select('plz')
      .eq('data_month', '2025-07-01');
    
    if (julyData && julyData.length > 0) {
      const julyUniquePLZs = [...new Set(julyData.map(entry => entry.plz))];
      console.log(`\nComparison with July:`);
      console.log(`  July unique PLZs: ${julyUniquePLZs.length}`);
      console.log(`  August unique PLZs: ${uniquePLZs.length}`);
      console.log(`  Difference: ${uniquePLZs.length - julyUniquePLZs.length}`);
      
      // Calculate actual coverage based on July baseline
      const julyTotal = 8934; // This was the total from README
      const julyCoverage = (julyUniquePLZs.length / julyTotal * 100).toFixed(1);
      const augustCoverage = (uniquePLZs.length / julyTotal * 100).toFixed(1);
      
      console.log(`\nActual coverage rates:`);
      console.log(`  July coverage: ${julyCoverage}% (${julyUniquePLZs.length}/${julyTotal})`);
      console.log(`  August coverage: ${augustCoverage}% (${uniquePLZs.length}/${julyTotal})`);
    }
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

investigatePLZCoverage().catch(console.error);