/**
 * CLI script to trigger a scan
 * Usage: node src/scripts/scan-cli.js [source_id]
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const db = require('../db');
const scanner = require('../services/scanner');

async function main() {
  await db.initDatabase();

  const sourceId = process.argv[2];
  if (sourceId) {
    const source = db.queryOne(`SELECT * FROM sources WHERE id = ?`, [parseInt(sourceId)]);
    if (!source) { console.error(`Source ${sourceId} not found`); process.exit(1); }
    console.log(`Scanning source ${sourceId}: ${source.path}`);
    const result = await scanner.scanSource(source.id, source.path);
    console.log(`Found ${result.count} videos`);
  } else {
    console.log('Scanning all enabled sources...');
    const results = await scanner.scanAll();
    for (const r of results) console.log(`  Source ${r.sourceId}: ${r.count} videos found`);
  }

  db.closeDb();
}

main().catch(err => { console.error('Scan failed:', err); process.exit(1); });
