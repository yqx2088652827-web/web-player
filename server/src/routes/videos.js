const express = require('express');
const fs = require('fs');
const path = require('path');
const db = require('../db');
const recommender = require('../services/recommender');
const thumbnail = require('../services/thumbnail');

const router = express.Router();

// GET /api/videos - List all videos
router.get('/', (req, res) => {
  const { page = 1, limit = 50, sort = 'created_at', order = 'desc', type, source_id, search, folder } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  const allowedSorts = ['created_at', 'file_name', 'file_size', 'updated_at', 'file_created_at'];
  const sortField = allowedSorts.includes(sort) ? sort : 'created_at';
  const sortOrder = order === 'asc' ? 'ASC' : 'DESC';

  let where = 'WHERE 1=1';
  const params = [];

  if (type === 'movie') {
    where += ` AND (m.media_type = 'movie' OR (m.id IS NULL AND v.id NOT IN (SELECT video_id FROM metadata WHERE media_type = 'tv')))`;
  } else if (type === 'tv') {
    where += ` AND m.media_type = 'tv'`;
  } else if (type === 'unscraped') {
    where += ` AND m.id IS NULL`;
  }

  if (source_id) {
    where += ` AND v.source_id = ?`;
    params.push(source_id);
  }

  if (search) {
    where += ` AND (v.file_name LIKE ? OR m.title_cn LIKE ? OR m.title_origin LIKE ?)`;
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern);
  }

  // Folder filter: match the first-level folder under the source
  if (folder && folder !== 'all') {
    if (folder === '__root__') {
      // Files directly in source root, no subfolder
      where += ` AND (v.folder_path = v.file_path OR v.folder_path NOT LIKE '%${path.sep}%')`;
    } else {
      where += ` AND v.folder_path LIKE ?`;
      params.push(`%${folder}%`);
    }
  }

  const { total } = db.queryOne(`SELECT COUNT(*) as total FROM videos v LEFT JOIN metadata m ON m.video_id = v.id ${where}`, params);

  const videos = db.queryAll(`
    SELECT v.*, m.title_cn, m.title_origin, m.year, m.genre, m.rating,
           m.poster_url, m.backdrop_url, m.plot, m.media_type, m.season, m.episode,
           m.director, m."cast",
           ph.position as progress, ph.completed as watched
    FROM videos v
    LEFT JOIN metadata m ON m.video_id = v.id
    LEFT JOIN playback_history ph ON ph.video_id = v.id
    ${where}
    ORDER BY v.${sortField} ${sortOrder}
    LIMIT ? OFFSET ?
  `, [...params, parseInt(limit), offset]);

  res.json({
    videos,
    pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / parseInt(limit)) },
  });
});

// GET /api/videos/recent - Recently added
router.get('/:id', (req, res) => {
  const video = db.queryOne(`
    SELECT v.*, m.title_cn, m.title_origin, m.year, m.genre, m.director, m."cast",
           m.plot, m.country, m.rating, m.poster_url, m.backdrop_url,
           m.tmdb_id, m.media_type, m.season, m.episode, m.scraped_at,
           ph.position as progress, ph.completed as watched,
           CASE WHEN f.id IS NOT NULL THEN 1 ELSE 0 END as favorited
    FROM videos v
    LEFT JOIN metadata m ON m.video_id = v.id
    LEFT JOIN playback_history ph ON ph.video_id = v.id
    LEFT JOIN favorites f ON f.video_id = v.id
    WHERE v.id = ?
  `, [parseInt(req.params.id)]);

  if (!video) return res.status(404).json({ error: 'Video not found' });

  try { video.genre = JSON.parse(video.genre); } catch { video.genre = []; }
  try { video.director = JSON.parse(video.director); } catch { video.director = []; }
  try { video.cast = JSON.parse(video.cast); } catch { video.cast = []; }

  res.json({ video });
});

// GET /api/videos/:id/thumbnail - Get video thumbnail
router.get('/:id/thumbnail', (req, res) => {
  const video = db.queryOne(`SELECT id, thumbnail_path FROM videos WHERE id = ?`, [parseInt(req.params.id)]);
  if (!video) return res.status(404).json({ error: 'Video not found' });

  // Serve cached thumbnail if available
  if (video.thumbnail_path) {
    const thumbPath = thumbnail.getThumbnailPath(video.thumbnail_path);
    if (thumbPath && fs.existsSync(thumbPath)) {
      return res.sendFile(thumbPath);
    }
  }

  // No cached thumbnail - return 404 immediately (background scanner will generate)
  // This avoids blocking the server with synchronous ffmpeg
  res.status(404).json({ error: 'No thumbnail available' });
});

// GET /api/videos/:id/stream - Stream video
router.get('/:id/stream', (req, res) => {
  const video = db.queryOne(`SELECT * FROM videos WHERE id = ?`, [parseInt(req.params.id)]);
  if (!video) return res.status(404).json({ error: 'Video not found' });

  const filePath = video.file_path;
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File not found on disk' });

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunkSize = end - start + 1;

    if (start >= fileSize) {
      res.status(416).set({ 'Content-Range': `bytes */${fileSize}` }).end();
      return;
    }

    const stream = fs.createReadStream(filePath, { start, end });
    res.status(206).set({
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': 'video/mp4',
    });
    stream.pipe(res);
  } else {
    res.status(200).set({
      'Content-Length': fileSize,
      'Content-Type': 'video/mp4',
      'Accept-Ranges': 'bytes',
    });
    fs.createReadStream(filePath).pipe(res);
  }
});

// POST /api/videos/:id/progress - Update playback progress
router.post('/:id/progress', (req, res) => {
  const { position, completed = false } = req.body;
  if (position === undefined) return res.status(400).json({ error: 'position is required' });

  const video = db.queryOne(`SELECT * FROM videos WHERE id = ?`, [parseInt(req.params.id)]);
  if (!video) return res.status(404).json({ error: 'Video not found' });

  db.execute(`
    INSERT INTO playback_history (video_id, position, completed, last_played)
    VALUES (?, ?, ?, datetime('now'))
    ON CONFLICT(video_id) DO UPDATE SET
      position = ?, completed = ?, last_played = datetime('now')
  `, [parseInt(req.params.id), position, completed ? 1 : 0, position, completed ? 1 : 0]);

  res.json({ success: true });
});

// GET /api/videos/:id/recommend - Recommendations
router.get('/:id/recommend', (req, res) => {
  const limit = parseInt(req.query.limit || '20');
  const recommendations = recommender.getRecommendations(parseInt(req.params.id), limit);
  res.json({ recommendations });
});

module.exports = router;
