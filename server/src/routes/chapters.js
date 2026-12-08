const express = require('express');
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const db = require('../db');
const thumbnail = require('../services/thumbnail');

const router = express.Router();

/**
 * GET /api/videos/:id/chapters - Get chapters for a video
 * Uses ffprobe to extract chapter info, caches in DB
 */
router.get('/:id', (req, res) => {
  const videoId = parseInt(req.params.id);
  const video = db.queryOne(`SELECT id, file_path FROM videos WHERE id = ?`, [videoId]);
  if (!video) return res.status(404).json({ error: 'Video not found' });

  // Check cache first
  let chapters = db.queryAll(
    `SELECT * FROM chapters WHERE video_id = ? ORDER BY chapter_index ASC`,
    [videoId]
  );

  if (chapters.length > 0) {
    return res.json({ chapters });
  }

  // Extract from file using ffprobe
  if (!fs.existsSync(video.file_path)) {
    return res.json({ chapters: [] });
  }

  try {
    const ffmpegPath = thumbnail.ffmpegCmd;
    let ffprobeCmd = 'ffprobe';
    if (ffmpegPath) {
      const dir = path.dirname(ffmpegPath);
      const base = path.basename(ffmpegPath);
      ffprobeCmd = path.join(dir, base.replace('ffmpeg', 'ffprobe'));
    }

    const result = execSync(
      `"${ffprobeCmd}" -v quiet -print_format json -show_chapters "${video.file_path}"`,
      { timeout: 15000, stdio: ['pipe', 'pipe', 'pipe'] }
    ).toString();

    const data = JSON.parse(result);
    const rawChapters = data.chapters || [];

    if (rawChapters.length === 0) {
      return res.json({ chapters: [] });
    }

    // Save to database
    const insertStmt = `INSERT INTO chapters (video_id, title, start_time, end_time, chapter_index) VALUES (?, ?, ?, ?, ?)`;

    db.transaction(() => {
      for (const ch of rawChapters) {
        const start = parseFloat(ch.start_time) || 0;
        const end = parseFloat(ch.end_time) || 0;
        const title = ch.tags?.title || `第 ${ch.id + 1} 章`;
        db.execute(insertStmt, [videoId, title, start, end, ch.id]);
      }
    });

    chapters = db.queryAll(
      `SELECT * FROM chapters WHERE video_id = ? ORDER BY chapter_index ASC`,
      [videoId]
    );

    res.json({ chapters });
  } catch (err) {
    console.error(`[Chapters] ffprobe error for video ${videoId}:`, err.message);
    res.json({ chapters: [] });
  }
});

module.exports = router;
