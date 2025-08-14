#!/usr/bin/env node
const SupabaseClient = require('../database/supabase-client');

async function getAugustPLZCount() {
  const db = new SupabaseClient();
  
  console.log('📊 Getting August PLZ count...\n');
  
  try {
    // Use PostgreSQL to count distinct PLZ codes directly
    const { data: result } = await db.supabase
      .rpc('count_distinct_plz_for_month', { target_month: '2025-08-01' });
    
    if (result) {
      console.log(`Unique PLZ codes (via RPC): ${result}`);
    } else {
      // Fallback: use a simpler query
      const { data: plzData } = await db.supabase
        .from('monthly_electricity_prices')
        .select('plz')
        .eq('data_month', '2025-08-01');
      
      if (plzData) {
        const uniquePLZs = [...new Set(plzData.map(row => row.plz))];
        console.log(`Total August entries: ${plzData.length}`);
        console.log(`Unique PLZ codes: ${uniquePLZs.length}`);
        
        const totalPLZs = 8934;
        const coverage = (uniquePLZs.length / totalPLZs * 100).toFixed(2);
        const missing = totalPLZs - uniquePLZs.length;
        
        console.log(`\nCoverage analysis:`);
        console.log(`  Coverage: ${coverage}% (${uniquePLZs.length}/${totalPLZs})`);
        console.log(`  Missing: ${missing} PLZ codes`);
        
        // If coverage is reasonable (>60%), we can proceed with neighbor fill
        if (uniquePLZs.length > 5000) {
          console.log(`\n✅ Good coverage! Ready for neighbor filling.`);
        } else {
          console.log(`\n⚠️  Low coverage. Need to investigate further.`);
        }
      }
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}

getAugustPLZCount().catch(console.error);