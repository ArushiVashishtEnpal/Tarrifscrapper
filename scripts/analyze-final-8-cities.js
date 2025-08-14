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

async function analyzeCity(cityName) {
  const cityUrl = cityName.toLowerCase()
    .replace(/ü/g, 'ue')
    .replace(/ö/g, 'oe') 
    .replace(/ä/g, 'ae')
    .replace(/ß/g, 'ss')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
  
  const url = `https://www.stromauskunft.de/de/stadt/stromanbieter-in-${cityUrl}.html`;
  
  try {
    console.log(`\n=== ${cityName.toUpperCase()} ===`);
    console.log(`URL: ${url}`);
    
    const resp = await axios.get(url, { timeout: 20000, headers });
    const $ = cheerio.load(resp.data);
    const text = $.text();
    
    let lokalerPrice = null;
    let oekoPrice = null;
    
    // Look for narrative patterns first
    const patterns = [
      { name: 'Grundversorgung Cent', regex: /grundversorgung[^]*?(\d+[,.]?\d*)\s*(?:Cent|ct)\s*pro\s*kWh/i },
      { name: 'Grundversorger Cent', regex: /grundversorger[^]*?(\d+[,.]?\d*)\s*(?:Cent|ct)\s*pro\s*kWh/i },
      { name: 'Günstigster Ökostrom Cent', regex: /günstigster\s+ökostrom[^]*?(\d+[,.]?\d*)\s*(?:Cent|ct)\s*pro\s*kWh/i },
      { name: 'Günstigster Ökostromanbieter Cent', regex: /günstigster\s+ökostromanbieter[^]*?(\d+[,.]?\d*)\s*(?:Cent|ct)\s*pro\s*kWh/i }
    ];
    
    patterns.forEach(pattern => {
      const match = text.match(pattern.regex);
      if (match) {
        let value = parseFloat(match[1].replace(',', '.')) / 100;
        console.log(`  ${pattern.name}: ${value} EUR/kWh`);
        
        if ((pattern.name.includes('Grundversorgung') || pattern.name.includes('Grundversorger')) && !lokalerPrice) {
          lokalerPrice = value;
        }
        if ((pattern.name.includes('Ökostrom') || pattern.name.includes('Ökostromanbieter')) && !oekoPrice) {
          oekoPrice = value;
        }
      }
    });
    
    // Look in tables for structured data
    console.log('\n  📋 Detailed Table Analysis:');
    $('table').each((i, table) => {
      const tableText = $(table).text();
      if (tableText.toLowerCase().includes('ökostrom') || 
          tableText.toLowerCase().includes('grundversorgung') ||
          tableText.toLowerCase().includes('stromanbieter')) {
        console.log(`    Table ${i + 1}:`);
        $(table).find('tr').each((j, row) => {
          const cells = $(row).find('td, th');
          if (cells.length >= 2) {
            const cell1 = $(cells[0]).text().trim();
            const cell2 = $(cells[1]).text().trim();
            
            if (cell2.includes('pro kWh') || cell2.includes('Cent') || cell2.includes('EUR')) {
              const price = parsePrice(cell2);
              console.log(`      Row ${j}: "${cell1}" | "${cell2}" → ${price} EUR/kWh`);
              
              const cell1Lower = cell1.toLowerCase();
              
              // Look for grundversorger/grundversorgung
              if ((cell1Lower.includes('grundversorger') || 
                   cell1Lower.includes('grundversorgung')) && 
                  price && price >= 0.05 && price <= 0.80 && !lokalerPrice) {
                lokalerPrice = price;
                console.log(`        ✅ LOKALER: ${price}`);
              }
              
              // Look for explicit ökostromanbieter
              if (cell1Lower.includes('ökostromanbieter') && 
                  price && price >= 0.05 && price <= 0.80) {
                oekoPrice = price;
                console.log(`        ✅ ÖKO: ${price}`);
              }
              
              // Look for günstigster stromanbieter with öko indicators
              if (!oekoPrice && cell1Lower.includes('günstigster stromanbieter') && 
                  price && price >= 0.05 && price <= 0.80) {
                const rowText = $(row).text().toLowerCase();
                if (rowText.includes('ökostrom') || rowText.includes('lichtblick') || 
                    rowText.includes('naturstrom') || rowText.includes('greenpeace') ||
                    rowText.includes('green planet')) {
                  oekoPrice = price;
                  console.log(`        ✅ ÖKO (via generic): ${price}`);
                }
              }
            }
          }
        });
      }
    });
    
    console.log(`\n  🎯 FINAL EXTRACTED: Lokaler=${lokalerPrice}, Öko=${oekoPrice}`);
    
    await new Promise(resolve => setTimeout(resolve, 2000));
    return { lokaler: lokalerPrice, oeko: oekoPrice };
    
  } catch (error) {
    console.error(`❌ ${cityName}: ${error.message}`);
    return null;
  }
}

async function main() {
  const remainingCities = [
    'Münster', 'Augsburg', 'Karlsruhe', 'Gelsenkirchen', 
    'Wuppertal', 'Stockstadt am Main', 'Berlin'
  ];
  
  console.log('🔍 Analyzing final 8 problematic cities...');
  
  const fixes = {};
  
  for (const city of remainingCities) {
    const result = await analyzeCity(city);
    if (result && result.lokaler && result.oeko) {
      fixes[city] = result;
    }
  }
  
  console.log('\n🎯 Extracted fixes for final cities:');
  console.log('const finalCityFixes = {');
  for (const [city, prices] of Object.entries(fixes)) {
    console.log(`  '${city}': { lokaler: ${prices.lokaler}, oeko: ${prices.oeko} },`);
  }
  console.log('};');
}

main().catch(console.error);