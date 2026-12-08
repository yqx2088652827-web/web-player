const express = require('express');
const db = require('../db');

const router = express.Router();

// GET /api/settings
router.get('/', (req, res) => {
  const rows = db.queryAll(`SELECT key, value FROM settings`);
  const settings = {};
  for (const row of rows) {
    try { settings[row.key] = JSON.parse(row.value); }
    catch { settings[row.key] = row.value; }
  }
  res.json({ settings });
});

// GET /api/settings/:key
router.get('/:key', (req, res) => {
  const row = db.queryOne(`SELECT key, value FROM settings WHERE key = ?`, [req.params.key]);
  if (!row) return res.status(404).json({ error: 'Setting not found' });
  try { res.json({ key: row.key, value: JSON.parse(row.value) }); }
  catch { res.json({ key: row.key, value: row.value }); }
});

// PUT /api/settings/:key
router.put('/:key', (req, res) => {
  const { value } = req.body;
  if (value === undefined) return res.status(400).json({ error: 'value is required' });

  const strValue = typeof value === 'object' ? JSON.stringify(value) : String(value);
  db.execute(`
    INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = datetime('now')
  `, [req.params.key, strValue, strValue]);

  res.json({ success: true, key: req.params.key, value });
});

module.exports = router;
