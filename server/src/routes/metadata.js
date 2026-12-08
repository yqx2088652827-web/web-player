const express = require('express');
const metadataScanner = require('../services/metadataScanner');

const router = express.Router();

// POST /api/metadata/prioritize - Add videos to priority scan queue
router.post('/prioritize', (req, res) => {
  const { ids } = req.body;
  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'ids array is required' });
  }

  const count = metadataScanner.prioritize(ids);
  res.json({ success: true, queued: count, queueSize: metadataScanner.queue.size });
});

// GET /api/metadata/status - Check scanner status
router.get('/status', (req, res) => {
  res.json({
    running: metadataScanner.processing,
    queueSize: metadataScanner.queue.size,
    processed: metadataScanner.processed,
    errors: metadataScanner.errors,
  });
});

module.exports = router;
