const express = require('express');
const db = require('../db');

const router = express.Router();

/**
 * GET /api/browse - Browse files and folders (supports any depth)
 *
 * Without params:    return all scan sources as top-level folders
 * ?source_id=X:     return contents of that source root
 * ?source_id=X&folder=sub/folder:  return contents of that subfolder
 */
router.get('/', (req, res) => {
  const { source_id, folder } = req.query;

  // ─── Top level: show all scan sources ─────────────────
  if (!source_id) {
    const sources = db.queryAll(`
      SELECT s.id, s.name, s.path, s.type,
             (SELECT COUNT(*) FROM videos v WHERE v.source_id = s.id) as count
      FROM sources s
      WHERE s.enabled = 1
      ORDER BY s.name
    `);
    return res.json({
      type: 'sources',
      items: sources.map(s => ({
        id: s.id, name: s.name, path: s.path, type: s.type,
        count: s.count, isSource: true,
        icon: s.type === 'smb' ? '🌐' : '💻',
      })),
      breadcrumb: [{ name: '所有文件夹', path: null }],
    });
  }

  // ─── Browse inside a source ───────────────────────────
  const sid = parseInt(source_id);
  const source = db.queryOne(`SELECT * FROM sources WHERE id = ?`, [sid]);
  if (!source) return res.status(404).json({ error: 'Source not found' });

  const sourcePath = source.path.replace(/\\/g, '/').replace(/\/+$/, '');
  const currentFolder = folder ? folder.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '') : '';
  const currentFullPath = currentFolder
    ? `${sourcePath}/${currentFolder}`
    : sourcePath;

  // Get all unique folder_paths under this source
  const allPaths = db.queryAll(`
    SELECT DISTINCT v.folder_path
    FROM videos v
    WHERE v.source_id = ? AND v.folder_path IS NOT NULL AND v.folder_path != ''
    ORDER BY v.folder_path
  `, [sid]);

  // Compute immediate sub-folders at the current level
  const subFolders = new Map();

  for (const row of allPaths) {
    const fp = row.folder_path.replace(/\\/g, '/');
    if (!fp.startsWith(sourcePath)) continue;

    const relPath = fp.substring(sourcePath.length).replace(/^\/+/, '');

    // Must be under currentFolder (or be currentFolder itself)
    if (currentFolder) {
      if (relPath === currentFolder) continue; // skip the current folder itself
      if (!relPath.startsWith(currentFolder + '/')) continue;
    }

    // Get the remaining path beyond currentFolder
    const remaining = currentFolder
      ? relPath.substring(currentFolder.length).replace(/^\/+/, '')
      : relPath;

    if (!remaining) continue;

    // The immediate next folder name (first segment)
    const nextFolder = remaining.split('/')[0];
    if (!nextFolder || subFolders.has(nextFolder)) continue;

    // Build full path for this subfolder
    const subPath = currentFolder ? `${currentFolder}/${nextFolder}` : nextFolder;
    const subFullPath = `${sourcePath}/${subPath}`;

    // Count videos in this subfolder (including nested)
    const countResult = db.queryOne(
      `SELECT COUNT(*) as count FROM videos v WHERE v.source_id = ? AND v.folder_path LIKE ?`,
      [sid, `${subFullPath}%`]
    );

    // Check if this subfolder has deeper sub-folders
    const hasDeeper = allPaths.some(r => {
      const rp = r.folder_path.replace(/\\/g, '/');
      return rp.startsWith(subFullPath + '/') && rp !== subFullPath;
    });

    subFolders.set(nextFolder, {
      name: nextFolder,
      path: subPath,
      count: countResult?.count || 0,
      hasSubFolders: hasDeeper,
    });
  }

  // Convert to sorted array
  const folders = Array.from(subFolders.values()).sort((a, b) => a.name.localeCompare(b.name));

  // Get videos directly at the current folder level
  const videos = db.queryAll(`
    SELECT v.*, m.title_cn, m.title_origin, m.year, m.rating,
           m.poster_url, m.backdrop_url, m.media_type, m.season, m.episode,
           ph.position as progress
    FROM videos v
    LEFT JOIN metadata m ON m.video_id = v.id
    LEFT JOIN playback_history ph ON ph.video_id = v.id
    WHERE v.source_id = ?
      AND (v.folder_path = ? OR v.folder_path = ?)
    ORDER BY v.file_name
  `, [sid, currentFullPath, currentFullPath.replace(/\//g, '\\')]);

  // Build breadcrumb
  const breadcrumb = [{ name: source.name, path: null }];
  if (currentFolder) {
    const parts = currentFolder.split('/');
    let accumulated = '';
    for (const part of parts) {
      accumulated = accumulated ? `${accumulated}/${part}` : part;
      breadcrumb.push({ name: part, path: accumulated });
    }
  }

  res.json({
    type: 'contents',
    sourceId: sid,
    folders,
    videos,
    breadcrumb,
  });
});

module.exports = router;
