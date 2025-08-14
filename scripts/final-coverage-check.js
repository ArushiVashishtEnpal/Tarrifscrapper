#!/usr/bin/env node
const SupabaseClient = require('../database/supabase-client');

async function finalCoverageCheck() {
  const db = new SupabaseClient();
  
  console.log('🎯 Final August coverage check...\n');
  
  try {
    // Use a simple but reliable approach to count unique PLZs
    const { data: allData } = await db.supabase
      .from('monthly_electricity_prices')
      .select('plz')
      .eq('data_month', '2025-08-01')
      .order('plz');
    
    console.log(`Total August entries: ${allData.length}`);
    
    // Count unique PLZ codes manually
    const uniquePLZs = [...new Set(allData.map(entry => entry.plz))];
    console.log(`Unique PLZ codes: ${uniquePLZs.length}`);
    
    // Calculate coverage
    const totalPLZs = 8934;
    const coverage = (uniquePLZs.length / totalPLZs * 100).toFixed(2);
    const missing = totalPLZs - uniquePLZs.length;
    
    console.log(`\n📊 FINAL RESULTS:`);
    console.log(`  📈 Coverage: ${coverage}% (${uniquePLZs.length}/${totalPLZs})`);
    console.log(`  📭 Missing: ${missing} PLZ codes`);
    
    // Show some sample PLZ codes to verify they look correct
    console.log(`\nSample PLZ codes (first 10):`);
    uniquePLZs.slice(0, 10).forEach(plz => {
      console.log(`  ${plz}`);
    });
    
    console.log(`\nSample PLZ codes (last 10):`);
    uniquePLZs.slice(-10).forEach(plz => {
      console.log(`  ${plz}`);
    });
    
    // Check if we have a good range
    const minPLZ = Math.min(...uniquePLZs.map(p => parseInt(p)));
    const maxPLZ = Math.max(...uniquePLZs.map(p => parseInt(p)));
    
    console.log(`\nPLZ range:`);
    console.log(`  Minimum: ${minPLZ}`);
    console.log(`  Maximum: ${maxPLZ}`);
    
    // Compare to July
    const { data: julyData } = await db.supabase
      .from('monthly_electricity_prices')
      .select('plz')
      .eq('data_month', '2025-07-01');
    
    if (julyData && julyData.length > 0) {
      const julyUnique = [...new Set(julyData.map(entry => entry.plz))];
      const julyCoverage = (julyUnique.length / totalPLZs * 100).toFixed(2);
      
      console.log(`\nComparison with July:`);
      console.log(`  July coverage: ${julyCoverage}% (${julyUnique.length} PLZs)`);
      console.log(`  August coverage: ${coverage}% (${uniquePLZs.length} PLZs)`);
      console.log(`  Difference: ${uniquePLZs.length - julyUnique.length} PLZ codes`);
    }
    
    if (coverage >= 90) {
      console.log(`\n🎉 EXCELLENT! August dataset has ${coverage}% coverage.`);
    } else if (coverage >= 80) {
      console.log(`\n✅ GOOD! August dataset has ${coverage}% coverage.`);
    } else if (coverage >= 60) {
      console.log(`\n👍 DECENT! August dataset has ${coverage}% coverage.`);
    } else {
      console.log(`\n⚠️ August dataset has ${coverage}% coverage - could be improved.`);
    }
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

finalCoverageCheck().catch(console.error);