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

async function debugDresden() {
  const url = 'https://www.stromauskunft.de/de/stadt/stromanbieter-in-dresden.html';
  console.log('Fetching Dresden page...');
  const resp = await axios.get(url, { timeout: 20000, headers });
  const $ = cheerio.load(resp.data);
  const text = $.text();
  
  console.log('=== DRESDEN PAGE ANALYSIS ===\n');
  
  // Look for all price mentions
  const centMatches = [...text.matchAll(/(\d+[,.]?\d*)\s*(?:Cent|ct)\s*(?:pro\s*)?kWh/gi)];
  const euroMatches = [...text.matchAll(/(\d+[,.]?\d*)\s*(?:Euro|EUR|€)\s*(?:pro\s*)?kWh/gi)];
  
  console.log('Cent/kWh mentions:');
  centMatches.forEach((m, i) => {
    const val = parseFloat(m[1].replace(',', '.'));
    const context = m.input.substring(Math.max(0, m.index-50), m.index+m[0].length+50);
    console.log(`  ${i+1}. ${val} Cent/kWh`);
    console.log(`     Context: ...${context}...`);
  });
  
  console.log('\nEuro/kWh mentions:');
  euroMatches.forEach((m, i) => {
    const val = parseFloat(m[1].replace(',', '.'));
    const context = m.input.substring(Math.max(0, m.index-50), m.index+m[0].length+50);
    console.log(`  ${i+1}. ${val} EUR/kWh`);
    console.log(`     Context: ...${context}...`);
  });
  
  // Look for öko-specific patterns
  console.log('\n=== ÖKO-SPECIFIC SEARCHES ===');
  
  // Pattern 1: günstigster ökostrom
  const pattern1 = /günstigster\s+ökostrom[^\d]*?(\d+[,.]?\d*)\s*(Cent|ct|Euro|EUR|€)\s*(?:pro\s*)?kWh/gi;
  const matches1 = [...text.matchAll(pattern1)];
  console.log('Pattern "günstigster ökostrom":');
  matches1.forEach(m => {
    let val = parseFloat(m[1].replace(',', '.'));
    const unit = (m[2] || '').toLowerCase();
    if (unit.includes('cent') || unit.includes('ct')) val /= 100;
    const context = m.input.substring(Math.max(0, m.index-80), m.index+m[0].length+80);
    console.log(`  Found: ${val} EUR/kWh`);
    console.log(`  Context: ...${context}...`);
  });
  
  // Look specifically for 28,69 or 28.69
  console.log('\n=== SEARCHING FOR 28.69 SPECIFICALLY ===');
  const specific = [...text.matchAll(/28[,.]69[^\d]*?(?:Cent|ct|Euro|EUR|€)[^\d]*?(?:pro\s*)?kWh/gi)];
  specific.forEach(m => {
    const context = m.input.substring(Math.max(0, m.index-100), m.index+m[0].length+100);
    console.log(`Found 28.69: ...${context}...`);
  });
  
  // Look for table structure
  console.log('\n=== TABLE ANALYSIS ===');
  $('table').each((i, table) => {
    const tableText = $(table).text();
    if (tableText.toLowerCase().includes('ökostrom') || tableText.toLowerCase().includes('öko')) {
      console.log(`\nTable ${i+1} with öko content:`);
      $(table).find('tr').each((j, row) => {
        const cells = $(row).find('td, th');
        if (cells.length >= 2) {
          const cell1 = $(cells[0]).text().trim();
          const cell2 = $(cells[1]).text().trim();
          if (cell1.toLowerCase().includes('ökostrom') || cell1.toLowerCase().includes('öko')) {
            console.log(`  ${cell1} | ${cell2}`);
          }
        }
      });
    }
  });
  
  // Alternative: look for any line mentioning both öko and 28.69
  console.log('\n=== LINES WITH BOTH ÖKO AND 28.69 ===');
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    if (line.toLowerCase().includes('ökostrom') || line.toLowerCase().includes('öko')) {
      if (line.includes('28,69') || line.includes('28.69')) {
        console.log(`Line ${i}: ${line.trim()}`);
      }
    }
  });
}

debugDresden().catch(console.error);