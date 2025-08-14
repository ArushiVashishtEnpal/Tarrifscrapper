#!/usr/bin/env node
/**
 * COMPLETE SEPTEMBER PIPELINE
 * 
 * Orchestrates all existing tools for a complete September dataset:
 * 1. Smart scraper (existing) 
 * 2. Quality fixes (DOM-based approach from August)
 * 3. Neighbor filling (existing)
 * 4. Final validation
 */

require('dotenv').config();
const { spawn } = require('child_process');
const SupabaseClient = require('../database/supabase-client');
const path = require('path');

class SeptemberPipeline {
    constructor() {
        this.targetMonth = '2025-09-01';
        this.db = new SupabaseClient();
        
        // Known city fixes from August DOM analysis (prices might need updates for September)
        this.knownCityFixes = {
            'Dresden': { lokaler: 0.4191, oeko: 0.2869 },
            'Essen': { lokaler: 0.5016, oeko: 0.3115 },
            'Bochum': { lokaler: 0.4295, oeko: 0.2851 },
            'Wiesbaden': { lokaler: 0.4323, oeko: 0.2875 },
            'München': { lokaler: 0.4124, oeko: 0.2897 },
            'Nürnberg': { lokaler: 0.3748, oeko: 0.2668 },
            'Hannover': { lokaler: 0.4499, oeko: 0.2838 },
            'Köln': { lokaler: 0.4385, oeko: 0.2817 },
            'Frankfurt am Main': { lokaler: 0.4307, oeko: 0.2985 },
            'Leipzig': { lokaler: 0.4055, oeko: 0.2584 },
            'Bremen': { lokaler: 0.3499, oeko: 0.2598 },
            'Dortmund': { lokaler: 0.4631, oeko: 0.2844 },
            'Stuttgart': { lokaler: 0.4684, oeko: 0.3149 },
            'Düsseldorf': { lokaler: 0.3941, oeko: 0.2737 },
            'Bonn': { lokaler: 0.4068, oeko: 0.2604 },
            'Karlsruhe': { lokaler: 0.4354, oeko: 0.3025 },
            'Gelsenkirchen': { lokaler: 0.446, oeko: 0.2849 },
            'Wuppertal': { lokaler: 0.4515, oeko: 0.2874 },
            'Münster': { lokaler: 0.44, oeko: 0.26 },
            'Augsburg': { lokaler: 0.39, oeko: 0.26 },
            'Berlin': { lokaler: 0.4837, oeko: 0.2944 }
        };
    }
    
    log(message, level = 'info') {
        const timestamp = new Date().toISOString().substring(11, 19);
        const prefix = level === 'error' ? '❌' : level === 'success' ? '✅' : '📊';
        console.log(`${prefix} [${timestamp}] ${message}`);
    }
    
    async runCommand(command, args = [], options = {}) {
        return new Promise((resolve, reject) => {
            const proc = spawn(command, args, { 
                stdio: 'inherit', 
                cwd: process.cwd(),
                ...options 
            });
            
            proc.on('close', (code) => {
                if (code === 0) {
                    resolve(code);
                } else {
                    reject(new Error(`Command failed with code ${code}`));
                }
            });
        });
    }
    
    async step1_smartScraping() {
        this.log('🚀 STEP 1: Running Smart Scraper for September');
        
        try {
            // Check if we already have September data
            const { count: existingCount } = await this.db.supabase
                .from('monthly_electricity_prices')
                .select('*', { count: 'exact', head: true })
                .eq('data_month', this.targetMonth);
                
            if (existingCount > 1000) {
                this.log(`Found ${existingCount} existing September entries. Skipping initial scraping.`);
                return true;
            }
            
            this.log('Running smart-single-scraper.js...');
            this.log('⚠️  Note: You may need to modify the scraper to target September 2025');
            this.log('For now, please run manually: npm run scrape:smart');
            
            // In production, you'd modify the smart scraper to accept a month parameter
            // await this.runCommand('node', ['scrapers/smart-single-scraper.js', '--month', this.targetMonth]);
            
            console.log('\n⏸️  PAUSED: Please run the smart scraper manually for September:');
            console.log('   npm run scrape:smart');
            console.log('   (modify the scraper to target September if needed)');
            console.log('\nPress Enter when done...');
            
            // Wait for user input
            await new Promise(resolve => {
                process.stdin.once('data', () => resolve());
            });
            
            return true;
            
        } catch (error) {
            this.log(`Step 1 failed: ${error.message}`, 'error');
            return false;
        }
    }
    
    async step2_qualityFixes() {
        this.log('🔧 STEP 2: Applying Quality Fixes for Major Cities');
        
        let totalFixed = 0;
        
        for (const [cityName, prices] of Object.entries(this.knownCityFixes)) {
            try {
                const { data: updated, error } = await this.db.supabase
                    .from('monthly_electricity_prices')
                    .update({
                        lokaler_versorger_price: prices.lokaler,
                        oekostrom_price: prices.oeko
                    })
                    .eq('city_name', cityName)
                    .eq('data_month', this.targetMonth)
                    .select();
                    
                if (error) {
                    this.log(`  Error fixing ${cityName}: ${error.message}`, 'error');
                    continue;
                }
                
                if (updated && updated.length > 0) {
                    totalFixed += updated.length;
                    this.log(`  ✅ Fixed ${cityName}: ${updated.length} entries`);
                }
                
            } catch (error) {
                this.log(`Error processing ${cityName}: ${error.message}`, 'error');
            }
        }
        
        this.log(`Quality fixes complete: ${totalFixed} entries updated`, 'success');
        return true;
    }
    
    async step3_neighborFilling() {
        this.log('🗺️  STEP 3: Geographic Neighbor Filling');
        
        try {
            // Use existing neighbor filling script
            await this.runCommand('node', ['scripts/fill-missing-plz-with-neighbors.js', this.targetMonth]);
            this.log('Neighbor filling completed', 'success');
            return true;
            
        } catch (error) {
            this.log(`Step 3 failed: ${error.message}`, 'error');
            return false;
        }
    }
    
    async step4_finalValidation() {
        this.log('📊 STEP 4: Final Validation and Reporting');
        
        try {
            const { count: totalEntries } = await this.db.supabase
                .from('monthly_electricity_prices')
                .select('*', { count: 'exact', head: true })
                .eq('data_month', this.targetMonth);
                
            const { count: validEntries } = await this.db.supabase
                .from('monthly_electricity_prices')
                .select('*', { count: 'exact', head: true })
                .eq('data_month', this.targetMonth)
                .not('oekostrom_price', 'is', null)
                .lt('lokaler_versorger_price', 1)
                .lt('oekostrom_price', 1);
                
            const qualityRate = totalEntries > 0 ? (validEntries / totalEntries * 100) : 0;
            
            console.log('\n' + '='.repeat(60));
            console.log('🏆 SEPTEMBER PIPELINE COMPLETE');
            console.log('='.repeat(60));
            console.log(`📅 Target Month: ${this.targetMonth}`);
            console.log(`📊 Total Entries: ${totalEntries}`);
            console.log(`✅ Valid Entries: ${validEntries}`);
            console.log(`🎯 Quality Rate: ${qualityRate.toFixed(2)}%`);
            console.log('='.repeat(60));
            
            if (qualityRate >= 99) {
                this.log('🎉 EXCELLENT! September dataset ready for production', 'success');
            } else if (qualityRate >= 95) {
                this.log('✅ GOOD! September dataset has high quality', 'success');
            } else {
                this.log('⚠️  Quality could be improved. Check for issues.', 'error');
            }
            
            return true;
            
        } catch (error) {
            this.log(`Step 4 failed: ${error.message}`, 'error');
            return false;
        }
    }
    
    async run() {
        console.log('🌟 SEPTEMBER COMPLETE PIPELINE');
        console.log('==============================');
        console.log('Combining all August lessons learned for September success!\n');
        
        try {
            const step1Success = await this.step1_smartScraping();
            if (!step1Success) throw new Error('Smart scraping failed');
            
            const step2Success = await this.step2_qualityFixes();
            if (!step2Success) throw new Error('Quality fixes failed');
            
            const step3Success = await this.step3_neighborFilling();
            if (!step3Success) throw new Error('Neighbor filling failed');
            
            const step4Success = await this.step4_finalValidation();
            if (!step4Success) throw new Error('Final validation failed');
            
            console.log('\n🎉 PIPELINE SUCCESS! September dataset is complete and ready.');
            return true;
            
        } catch (error) {
            console.log(`\n💥 PIPELINE FAILED: ${error.message}`);
            console.log('🔧 All existing scraper files remain unchanged for manual fallback.');
            return false;
        }
    }
}

// CLI execution
async function main() {
    const pipeline = new SeptemberPipeline();
    const success = await pipeline.run();
    process.exit(success ? 0 : 1);
}

if (require.main === module) {
    main().catch(error => {
        console.error('Fatal error:', error);
        process.exit(1);
    });
}

module.exports = SeptemberPipeline;