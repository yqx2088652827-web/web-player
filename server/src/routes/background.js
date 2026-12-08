const express = require('express');
const fs = require('fs');
const path = require('path');

const router = express.Router();

const bgDir = path.resolve(__dirname, '..', '..', 'background');

// Image extensions to serve
const imageExts = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp']);

/**
 * GET /api/background/random - return a random background image
 */
router.get('/random', (req, res) => {
  try {
    const files = fs.readdirSync(bgDir).filter(f => {
      const ext = path.extname(f).toLowerCase();
      return imageExts.has(ext);
    });

    if (files.length === 0) {
      return res.status(404).json({ error: 'No background images found' });
    }

    const pick = files[Math.floor(Math.random() * files.length)];
    const filePath = path.join(bgDir, pick);

    // Determine content type
    const ext = path.extname(pick).toLowerCase();
    const mime = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
    }[ext] || 'image/jpeg';

    res.set({
      'Content-Type': mime,
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
    });

    res.sendFile(filePath);
  } catch (err) {
    console.error('[Background] Error:', err.message);
    res.status(500).json({ error: 'Failed to serve background image' });
  }
});

module.exports = router;
