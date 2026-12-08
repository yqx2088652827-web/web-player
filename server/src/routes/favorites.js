const express = require('express');
const db = require('../db');

const router = express.Router();

// GET /api/favorites - List all favorites
router.get('/', (req, res) => {
  const { page = 1, limit = 50 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  const { total } = db.queryOne(`SELECT COUNT(*) as total FROM favorites`);

  const videos = db.queryAll(`
    SELECT v.*, m.title_cn, m.title_origin, m.year, m.rating,
           m.poster_url, m.backdrop_url, m.media_type, m.season, m.episode,
           ph.position as progress,
           f.created_at as favorited_at
    FROM favorites f
    JOIN videos v ON v.id = f.video_id
    LEFT JOIN metadata m ON m.video_id = v.id
    LEFT JOIN playback_history ph ON ph.video_id = v.id
    ORDER BY f.created_at DESC
    LIMIT ? OFFSET ?
  `, [parseInt(limit), offset]);

  res.json({
    videos,
    pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / parseInt(limit)) },
  });
});

// POST /api/favorites/:videoId - Toggle favorite
router.post('/:videoId', (req, res) => {
  const videoId = parseInt(req.params.videoId);
  const existing = db.queryOne(`SELECT id FROM favorites WHERE video_id = ?`, [videoId]);

  if (existing) {
    db.execute(`DELETE FROM favorites WHERE video_id = ?`, [videoId]);
    res.json({ favorited: false });
  } else {
    db.execute(`INSERT INTO favorites (video_id) VALUES (?)`, [videoId]);
    res.json({ favorited: true });
  }
});

// GET /api/favorites/:videoId/status - Check if favorited
router.get('/:videoId/status', (req, res) => {
  const existing = db.queryOne(`SELECT id FROM favorites WHERE video_id = ?`, [parseInt(req.params.videoId)]);
  res.json({ favorited: !!existing });
});

module.exports = router;
