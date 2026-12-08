const express = require('express');
const db = require('../db');

const router = express.Router();

// GET /api/search?q=
router.get('/', (req, res) => {
  const { q, page = 1, limit = 50 } = req.query;
  if (!q || !q.trim()) return res.json({ videos: [], pagination: { total: 0 }, query: '' });

  const keyword = `%${q.trim()}%`;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  const { total } = db.queryOne(`
    SELECT COUNT(*) as total FROM videos v
    LEFT JOIN metadata m ON m.video_id = v.id
    WHERE v.file_name LIKE ? OR m.title_cn LIKE ? OR m.title_origin LIKE ? OR m.plot LIKE ?
  `, [keyword, keyword, keyword, keyword]);

  const videos = db.queryAll(`
    SELECT v.*, m.title_cn, m.title_origin, m.year, m.rating,
           m.poster_url, m.backdrop_url, m.media_type, m.plot,
           ph.position as progress
    FROM videos v
    LEFT JOIN metadata m ON m.video_id = v.id
    LEFT JOIN playback_history ph ON ph.video_id = v.id
    WHERE v.file_name LIKE ? OR m.title_cn LIKE ? OR m.title_origin LIKE ? OR m.plot LIKE ?
    ORDER BY
      CASE WHEN v.file_name LIKE ? THEN 3 ELSE 0 END +
      CASE WHEN m.title_cn LIKE ? THEN 2 ELSE 0 END +
      CASE WHEN m.title_origin LIKE ? THEN 2 ELSE 0 END +
      CASE WHEN m.plot LIKE ? THEN 1 ELSE 0 END
    DESC LIMIT ? OFFSET ?
  `, [keyword, keyword, keyword, keyword, keyword, keyword, keyword, keyword, parseInt(limit), offset]);

  res.json({ videos, pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / parseInt(limit)) }, query: q.trim() });
});

module.exports = router;
