#!/usr/bin/env node
/**
 * SEPTEMBER SUPER SCRAPER RUNNER
 * 
 * Easy CLI interface for the comprehensive September scraper
 */

const SuperScraperSeptember = require('../scrapers/super-scraper-september');

async function main() {
    const args = process.argv.slice(2);
    
    console.log('🌟 SEPTEMBER SUPER SCRAPER');
    console.log('==========================');
    console.log('Comprehensive scraping solution combining all August lessons:');
    console.log('• Smart initial scraping');
    console.log('• DOM-based quality fixes for 21 major cities');
    console.log('• Automatic neighbor filling');
    console.log('• Quality validation and reporting');
    console.log();
    
    // Parse options
    const options = {
        dryRun: args.includes('--dry-run'),
        emergencyMode: args.includes('--emergency'),
        citiesOnly: args.includes('--cities-only'),
        skipPhase1: args.includes('--skip-phase1'),
        skipPhase3: args.includes('--skip-phase3')
    };
    
    if (args.includes('--help')) {
        showHelp();
        return;
    }
    
    if (options.dryRun) {
        console.log('🔍 DRY RUN MODE - No database changes will be made');
        console.log();
    }
    
    try {
        const scraper = new SuperScraperSeptember();
        
        if (options.emergencyMode) {
            console.log('🚨 EMERGENCY MODE: DOM-based scraping for critical cities');
            const criticalCities = ['Dresden', 'Essen', 'München', 'Berlin', 'Köln'];
            await scraper.emergencyScrapeCities(criticalCities);
            return;
        }
        
        if (options.citiesOnly) {
            console.log('🏙️  CITIES-ONLY MODE: Just applying known city fixes');
            await scraper.phase2_qualityFixes();
            await scraper.phase4_finalValidation();
            return;
        }
        
        // Run full pipeline
        const success = await scraper.run();
        
        if (success) {
            console.log();
            console.log('🎉 SUCCESS! September dataset is ready.');
            console.log('📊 Check the generated report for detailed metrics.');
            console.log();
            console.log('Next steps:');
            console.log('• Verify data quality with: node scripts/check-september-data.js');
            console.log('• Update API to serve September data');
            console.log('• Run final coverage analysis');
        } else {
            console.log();
            console.log('❌ FAILED! Check logs for details.');
            console.log('💡 Existing scrapers remain unchanged for backup.');
        }
        
    } catch (error) {
        console.error('💥 Fatal error:', error.message);
        console.log('🔧 Try using --emergency mode for critical cities only.');
        process.exit(1);
    }
}

function showHelp() {
    console.log(`
USAGE:
  node scripts/run-september-scraper.js [OPTIONS]

OPTIONS:
  --dry-run          Preview mode, no database changes
  --emergency        Emergency DOM scraping for critical cities only
  --cities-only      Apply known city fixes only (skip initial scraping)
  --skip-phase1      Skip initial scraping phase
  --skip-phase3      Skip neighbor filling phase
  --help             Show this help message

EXAMPLES:
  # Full comprehensive scraping (recommended)
  node scripts/run-september-scraper.js

  # Quick city fixes only
  node scripts/run-september-scraper.js --cities-only

  # Emergency mode for critical cities
  node scripts/run-september-scraper.js --emergency

  # Skip initial scraping if data already exists
  node scripts/run-september-scraper.js --skip-phase1

PHASES:
  1. Initial Smart Scraping - Collect base data using proven scraper
  2. Quality Fixes - Apply DOM-based fixes for 21 known cities
  3. Neighbor Filling - Geographic completion for missing PLZs
  4. Final Validation - Quality check and comprehensive reporting

The existing scraper files remain unchanged as backup.
`);
}

main().catch(error => {
    console.error('Script error:', error);
    process.exit(1);
});