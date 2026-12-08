const express = require('express');
const fs = require('fs');
const db = require('../db');
const scanner = require('../services/scanner');

const router = express.Router();

// GET /api/sources - List all sources
router.get('/', (req, res) => {
  const sources = db.queryAll(`
    SELECT s.*, (SELECT COUNT(*) FROM videos v WHERE v.source_id = s.id) as video_count
    FROM sources s ORDER BY s.created_at DESC
  `);
  res.json({ sources });
});

// GET /api/sources/:id - Get single source
router.get('/:id', (req, res) => {
  const source = db.queryOne(`SELECT * FROM sources WHERE id = ?`, [parseInt(req.params.id)]);
  if (!source) return res.status(404).json({ error: 'Source not found' });
  res.json({ source });
});

// POST /api/sources - Add source
router.post('/', (req, res) => {
  const { name, path: dirPath, type = 'local', smb_host, smb_share, smb_username, smb_password } = req.body;
  if (!name || !dirPath) return res.status(400).json({ error: 'Name and path are required' });

  if (type === 'local' && !fs.existsSync(dirPath)) {
    return res.status(400).json({ error: `Directory does not exist: ${dirPath}` });
  }

  const id = db.insert(`
    INSERT INTO sources (name, path, type, smb_host, smb_share, smb_username, smb_password)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `, [name, dirPath, type, smb_host || null, smb_share || null, smb_username || null, smb_password || null]);

  res.status(201).json({ source: { id, name, path: dirPath, type } });
});

// PUT /api/sources/:id - Update source
router.put('/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const source = db.queryOne(`SELECT * FROM sources WHERE id = ?`, [id]);
  if (!source) return res.status(404).json({ error: 'Source not found' });

  const { name, path: dirPath, type, enabled } = req.body;
  const sql = `UPDATE sources SET
    name = COALESCE(?, name), path = COALESCE(?, path),
    type = COALESCE(?, type), enabled = COALESCE(?, enabled),
    updated_at = datetime('now')
    WHERE id = ?`;

  db.execute(sql, [
    name || null, dirPath || null, type || null,
    enabled !== undefined ? (enabled ? 1 : 0) : null, id,
  ]);

  const updated = db.queryOne(`SELECT * FROM sources WHERE id = ?`, [id]);
  res.json({ source: updated });
});

// DELETE /api/sources/:id - Delete source
router.delete('/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const source = db.queryOne(`SELECT * FROM sources WHERE id = ?`, [id]);
  if (!source) return res.status(404).json({ error: 'Source not found' });

  db.execute(`DELETE FROM sources WHERE id = ?`, [id]);
  res.json({ success: true });
});

// POST /api/sources/:id/scan - Scan specific source
router.post('/:id/scan', async (req, res) => {
  const id = parseInt(req.params.id);
  const source = db.queryOne(`SELECT * FROM sources WHERE id = ?`, [id]);
  if (!source) return res.status(404).json({ error: 'Source not found' });

  try {
    const result = await scanner.scanSource(id, source.path);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
