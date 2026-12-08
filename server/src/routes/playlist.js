const express = require('express');
const db = require('../db');

const router = express.Router();

// GET /api/playlist - Get playlist items
router.get('/', (req, res) => {
  const items = db.queryAll(`
    SELECT p.id as playlist_id, p.position, p.added_at,
           v.*, m.title_cn, m.title_origin, m.year, m.rating,
           m.poster_url, m.backdrop_url, m.media_type
    FROM playlist p
    JOIN videos v ON v.id = p.video_id
    LEFT JOIN metadata m ON m.video_id = v.id
    ORDER BY p.position ASC
  `);
  res.json({ items });
});

// POST /api/playlist/add/:videoId - Add video to playlist
router.post('/add/:videoId', (req, res) => {
  const videoId = parseInt(req.params.videoId);
  const existing = db.queryOne(`SELECT id FROM playlist WHERE video_id = ?`, [videoId]);
  if (existing) {
    return res.json({ success: true, message: 'already in playlist' });
  }

  const maxPos = db.queryOne(`SELECT MAX(position) as m FROM playlist`);
  const nextPos = (maxPos?.m ?? -1) + 1;
  db.execute(`INSERT INTO playlist (video_id, position) VALUES (?, ?)`, [videoId, nextPos]);
  res.json({ success: true });
});

// DELETE /api/playlist/remove/:videoId - Remove from playlist
router.delete('/remove/:videoId', (req, res) => {
  db.execute(`DELETE FROM playlist WHERE video_id = ?`, [parseInt(req.params.videoId)]);
  res.json({ success: true });
});

// POST /api/playlist/reorder - Reorder playlist
router.post('/reorder', (req, res) => {
  const { ids } = req.body; // ordered array of video_ids
  if (!Array.isArray(ids)) return res.status(400).json({ error: 'ids array required' });

  db.transaction(() => {
    for (let i = 0; i < ids.length; i++) {
      db.execute(`UPDATE playlist SET position = ? WHERE video_id = ?`, [i, ids[i]]);
    }
  });
  res.json({ success: true });
});

// DELETE /api/playlist/clear - Clear playlist
router.delete('/clear', (req, res) => {
  db.execute(`DELETE FROM playlist`);
  res.json({ success: true });
});

module.exports = router;
