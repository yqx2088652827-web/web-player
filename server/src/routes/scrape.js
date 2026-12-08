const express = require('express');
const db = require('../db');
const scraper = require('../services/scraper');

const router = express.Router();

// GET /api/scrape/status
router.get('/status', (req, res) => {
  res.json({ configured: scraper.isConfigured(), provider: 'TMDB' });
});

// POST /api/scrape/:videoId
router.post('/:videoId', async (req, res) => {
  if (!scraper.isConfigured()) {
    return res.status(400).json({ error: 'TMDB API key not configured' });
  }
  try {
    const metadata = await scraper.scrapeVideo(parseInt(req.params.videoId));
    if (metadata) res.json({ success: true, metadata });
    else res.json({ success: false, message: 'No metadata found' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/scrape/batch
router.post('/batch', async (req, res) => {
  if (!scraper.isConfigured()) return res.status(400).json({ error: 'TMDB API key not configured' });

  const unscraped = db.queryAll(`
    SELECT v.id, v.file_name FROM videos v
    LEFT JOIN metadata m ON m.video_id = v.id
    WHERE m.id IS NULL ORDER BY v.created_at DESC
  `);

  if (unscraped.length === 0) return res.json({ success: true, scraped: 0, total: 0 });

  const results = { success: 0, failed: 0, total: unscraped.length };
  const batchSize = 40;

  for (let i = 0; i < unscraped.length; i += batchSize) {
    const batch = unscraped.slice(i, i + batchSize);
    const promises = batch.map(v =>
      scraper.scrapeVideo(v.id).then(r => { if (r) results.success++; else results.failed++; }).catch(() => results.failed++)
    );
    await Promise.all(promises);
    if (i + batchSize < unscraped.length) await new Promise(r => setTimeout(r, 1000));
  }

  res.json({ success: true, ...results });
});

module.exports = router;
