#!/usr/bin/env node
const axios = require('axios');
const cheerio = require('cheerio');

const headers = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
  'Accept-Language': 'de-DE,de;q=0.9,en;q=0.8',
  'Accept-Encoding': 'gzip, deflate, br',
  'Connection': 'keep-alive',
  'Cache-Control': 'no-cache'
};

function parsePrice(text) {
  if (!text) return null;
  const lower = text.toLowerCase();
  
  // Reject annual costs
  if (lower.includes('/ jahr') || (lower.includes('jahr') && !lower.includes('pro kwh'))) {
    return null;
  }
  
  // Extract Euro per kWh
  let match = text.match(/(\d+[,.]?\d*)\s*(?:Euro|EUR|€)\s*(?:pro\s*)?kWh/i);
  if (match) {
    let value = parseFloat(match[1].replace(',', '.'));
    if (!isNaN(value)) return value;
  }
  
  // Extract Cent per kWh
  match = text.match(/(\d+[,.]?\d*)\s*(?:Cent|ct)\s*(?:pro\s*)?kWh/i);
  if (match) {
    let value = parseFloat(match[1].replace(',', '.'));
    if (!isNaN(value)) return value / 100;
  }
  
  return null;
}

async function quickAnalyzeCity(cityName) {
  const cityUrl = cityName.toLowerCase()
    .replace(/ü/g, 'ue')
    .replace(/ö/g, 'oe') 
    .replace(/ä/g, 'ae')
    .replace(/ß/g, 'ss')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
  
  const url = `https://www.stromauskunft.de/de/stadt/stromanbieter-in-${cityUrl}.html`;
  
  try {
    console.log(`${cityName}:`);
    
    const resp = await axios.get(url, { timeout: 15000, headers });
    const $ = cheerio.load(resp.data);
    
    let lokalerPrice = null;
    let oekoPrice = null;
    
    // Look in tables for the structured data we know works
    $('table').each((i, table) => {
      $(table).find('tr').each((j, row) => {
        const cells = $(row).find('td, th');
        if (cells.length >= 2) {
          const cell1 = $(cells[0]).text().trim().toLowerCase();
          const cell2 = $(cells[1]).text().trim();
          
          // Look for grundversorger/grundversorgung
          if ((cell1.includes('grundversorger') || cell1.includes('grundversorgung')) && 
              cell2.includes('pro kWh')) {
            const price = parsePrice(cell2);
            if (price && price >= 0.05 && price <= 0.80 && !lokalerPrice) {
              lokalerPrice = price;
            }
          }
          
          // Look for ökostromanbieter (prioritize explicit)
          if (cell1.includes('ökostromanbieter') && cell2.includes('pro kWh')) {
            const price = parsePrice(cell2);
            if (price && price >= 0.05 && price <= 0.80) {
              oekoPrice = price;
            }
          }
          
          // Fallback: günstigster stromanbieter (if contains öko indicators)
          if (!oekoPrice && cell1.includes('günstigster stromanbieter') && cell2.includes('pro kWh')) {
            const price = parsePrice(cell2);
            if (price && price >= 0.05 && price <= 0.80) {
              // Check if this is actually an öko tariff by looking at the row content
              const rowText = $(row).text().toLowerCase();
              if (rowText.includes('ökostrom') || rowText.includes('lichtblick') || 
                  rowText.includes('naturstrom') || rowText.includes('greenpeace')) {
                oekoPrice = price;
              }
            }
          }
        }
      });
    });
    
    console.log(`  L=${lokalerPrice}, Ö=${oekoPrice}`);
    
    await new Promise(resolve => setTimeout(resolve, 1500)); // Rate limiting
    return { lokaler: lokalerPrice, oeko: oekoPrice };
    
  } catch (error) {
    console.log(`  ❌ Error: ${error.message}`);
    return null;
  }
}

async function main() {
  // Focus on the most critical cities first
  const criticalCities = [
    'Nürnberg', 'Hannover', 'Köln', 'Frankfurt am Main', 'Leipzig', 
    'Bremen', 'Dortmund', 'Stuttgart', 'Düsseldorf', 'Münster', 'Bonn'
  ];
  
  console.log('🔍 Quick analysis of remaining problematic cities...\n');
  
  const fixes = {};
  
  for (const city of criticalCities) {
    const result = await quickAnalyzeCity(city);
    if (result && result.lokaler && result.oeko) {
      fixes[city] = result;
    }
  }
  
  console.log('\n🎯 Extracted fixes:');
  console.log('const cityFixes = {');
  for (const [city, prices] of Object.entries(fixes)) {
    console.log(`  '${city}': { lokaler: ${prices.lokaler}, oeko: ${prices.oeko} },`);
  }
  console.log('};');
}

main().catch(console.error);