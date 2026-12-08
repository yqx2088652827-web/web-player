const express = require('express');
const db = require('../db');
const scanner = require('../services/scanner');

const router = express.Router();

// POST /api/scan - Scan all enabled sources
router.post('/', async (req, res) => {
  try {
    const results = await scanner.scanAll();
    const totalFiles = results.reduce((sum, r) => sum + (r.count || 0), 0);
    res.json({
      success: true,
      sourcesScanned: results.length,
      totalFiles,
      details: results.map(r => ({ sourceId: r.sourceId, path: r.path, count: r.count })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/scan/status - Scan status
router.get('/status', (req, res) => {
  const sources = db.queryAll(`SELECT id, status, last_scan_at FROM sources`);
  res.json({ scanning: sources.some(s => s.status === 'scanning'), sources });
});

module.exports = router;
