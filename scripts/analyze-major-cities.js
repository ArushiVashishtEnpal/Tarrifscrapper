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
  const url = `https://www.stromauskunft.de/de/stadt/stromanbieter-in-${cityName.toLowerCase()}.html`;
  
  try {
    console.log(`\n=== ${cityName.toUpperCase()} ===`);
    console.log(`URL: ${url}`);
    
    const resp = await axios.get(url, { timeout: 20000, headers });
    const $ = cheerio.load(resp.data);
    const text = $.text();
    
    // Look for specific price patterns
    const patterns = [
      { name: 'Grundversorgung Cent', regex: /grundversorgung[^]*?(\d+[,.]?\d*)\s*(?:Cent|ct)\s*pro\s*kWh/i },
      { name: 'Grundversorgung Euro', regex: /grundversorgung[^]*?(\d+[,.]?\d*)\s*(?:Euro|EUR|€)\s*pro\s*kWh/i },
      { name: 'Günstigster Ökostrom Cent', regex: /günstigster\s+ökostrom[^]*?(\d+[,.]?\d*)\s*(?:Cent|ct)\s*pro\s*kWh/i },
      { name: 'Günstigster Ökostrom Euro', regex: /günstigster\s+ökostrom[^]*?(\d+[,.]?\d*)\s*(?:Euro|EUR|€)\s*pro\s*kWh/i },
      { name: 'Günstigster Ökostromanbieter Cent', regex: /günstigster\s+ökostromanbieter[^]*?(\d+[,.]?\d*)\s*(?:Cent|ct)\s*pro\s*kWh/i },
      { name: 'Günstigster Ökostromanbieter Euro', regex: /günstigster\s+ökostromanbieter[^]*?(\d+[,.]?\d*)\s*(?:Euro|EUR|€)\s*pro\s*kWh/i }
    ];
    
    let lokalerPrice = null;
    let oekoPrice = null;
    
    patterns.forEach(pattern => {
      const match = text.match(pattern.regex);
      if (match) {
        let value = parseFloat(match[1].replace(',', '.'));
        if (pattern.name.includes('Cent')) value /= 100;
        
        console.log(`  ${pattern.name}: ${value} EUR/kWh`);
        
        if (pattern.name.includes('Grundversorgung') && !lokalerPrice) {
          lokalerPrice = value;
        }
        if ((pattern.name.includes('Ökostrom') || pattern.name.includes('Ökostromanbieter')) && !oekoPrice) {
          oekoPrice = value;
        }
      }
    });
    
    // Look in tables for structured data
    console.log('\n  📋 Table Analysis:');
    $('table').each((i, table) => {
      const tableText = $(table).text();
      if (tableText.toLowerCase().includes('ökostrom') || tableText.toLowerCase().includes('grundversorgung')) {
        console.log(`    Table ${i + 1}:`);
        $(table).find('tr').each((j, row) => {
          const cells = $(row).find('td, th');
          if (cells.length >= 2) {
            const cell1 = $(cells[0]).text().trim();
            const cell2 = $(cells[1]).text().trim();
            if ((cell1.toLowerCase().includes('grundversorgung') || 
                 cell1.toLowerCase().includes('ökostrom') ||
                 cell1.toLowerCase().includes('ökostromanbieter')) &&
                cell2.includes('pro kWh')) {
              const price = parsePrice(cell2);
              console.log(`      ${cell1} | ${cell2} → ${price} EUR/kWh`);
            }
          }
        });
      }
    });
    
    console.log(`\n  🎯 EXTRACTED: Lokaler=${lokalerPrice}, Öko=${oekoPrice}`);
    
    await new Promise(resolve => setTimeout(resolve, 2500)); // Rate limiting
    
  } catch (error) {
    console.error(`❌ ${cityName}: ${error.message}`);
  }
}

async function main() {
  const cities = ['essen', 'bochum', 'wiesbaden', 'muenchen'];
  
  console.log('🔍 Analyzing DOM structure for major problematic cities...');
  
  for (const city of cities) {
    await analyzeCity(city);
  }
}

main().catch(console.error);