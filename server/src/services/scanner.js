const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const db = require('../db');
const config = require('../config');
const thumbnail = require('./thumbnail');

/**
 * Robust video scanner service
 * Handles permission errors, broken symlinks, disconnected drives, and timeouts
 */
class Scanner {
  constructor() {
    this.MAX_DEPTH = 20; // Prevent infinite recursion
    this.MAX_FILES_PER_SOURCE = 50000; // Safety limit
    this.SCAN_TIMEOUT_MS = 300000; // 5 min per source
  }

  shouldSkip(fileName, fileSize) {
    if (!fileName || fileSize < config.minFileSize) return true;
    const lower = fileName.toLowerCase();
    for (const kw of config.skipKeywords) {
      if (lower.includes(kw)) return true;
    }
    return false;
  }

  isVideoFile(fileName) {
    const ext = path.extname(fileName).toLowerCase();
    return config.videoExtensions.includes(ext);
  }

  /**
   * Safe stat - returns null on error instead of throwing
   */
  _safeStat(filePath) {
    try {
      return fs.statSync(filePath);
    } catch {
      return null;
    }
  }

  /**
   * Resolve ffprobe path robustly
   */
  _getFfprobeCmd() {
    try {
      const ffmpegPath = thumbnail.ffmpegCmd;
      if (!ffmpegPath) return 'ffprobe';
      const dir = path.dirname(ffmpegPath);
      const base = path.basename(ffmpegPath);
      return path.join(dir, base.replace('ffmpeg', 'ffprobe'));
    } catch {
      return 'ffprobe';
    }
  }

  getFileMetadata(filePath) {
    const stats = this._safeStat(filePath);
    if (!stats) return null;

    const meta = {
      fileSize: stats.size,
      fileCreatedAt: stats.birthtime?.toISOString?.() || stats.ctime?.toISOString?.() || new Date().toISOString(),
      duration: null, width: null, height: null, codec: null, fps: null,
      audioCodec: null, audioChannels: null,
    };

    // Extract metadata with ffprobe (non-critical, errors are silently handled)
    try {
      const ffprobeCmd = this._getFfprobeCmd();
      const result = execSync(
        `"${ffprobeCmd}" -v quiet -print_format json -show_format -show_streams "${filePath}"`,
        { timeout: 15000, stdio: ['pipe', 'pipe', 'pipe'] }
      ).toString();
      const data = JSON.parse(result);
      const streams = data.streams || [];

      if (data.format?.duration) {
        meta.duration = Math.round(parseFloat(data.format.duration));
      }

      const videoStream = streams.find(s => s.codec_type === 'video');
      if (videoStream) {
        meta.codec = videoStream.codec_name || null;
        meta.width = videoStream.width || null;
        meta.height = videoStream.height || null;
        if (videoStream.r_frame_rate) {
          const parts = videoStream.r_frame_rate.split('/');
          if (parts.length === 2 && parseFloat(parts[1]) > 0)
            meta.fps = Math.round(parseFloat(parts[0]) / parseFloat(parts[1]) * 100) / 100;
        }
        if (!meta.fps && videoStream.avg_frame_rate) {
          const parts = videoStream.avg_frame_rate.split('/');
          if (parts.length === 2 && parseFloat(parts[1]) > 0)
            meta.fps = Math.round(parseFloat(parts[0]) / parseFloat(parts[1]) * 100) / 100;
        }
      }

      const audioStream = streams.find(s => s.codec_type === 'audio');
      if (audioStream) {
        meta.audioCodec = audioStream.codec_name || null;
        meta.audioChannels = audioStream.channels || null;
      }
    } catch {
      // ffprobe unavailable or failed — metadata fields stay null
    }

    return meta;
  }

  scanDirectory(dirPath, sourceId) {
    const absolutePath = path.resolve(dirPath);
    const stat = this._safeStat(absolutePath);
    if (!stat || !stat.isDirectory()) {
      console.error(`[Scanner] Directory invalid or inaccessible: ${absolutePath}`);
      return [];
    }

    const results = [];
    this._walkDir(absolutePath, absolutePath, sourceId, results, 0);
    return results;
  }

  _walkDir(basePath, currentPath, sourceId, results, depth) {
    // Safety: prevent infinite recursion
    if (depth > this.MAX_DEPTH) {
      console.warn(`[Scanner] Max depth reached at ${currentPath}`);
      return;
    }
    if (results.length > this.MAX_FILES_PER_SOURCE) {
      console.warn(`[Scanner] Max files limit reached for source ${sourceId}`);
      return;
    }

    let entries;
    try {
      entries = fs.readdirSync(currentPath, { withFileTypes: true });
    } catch (err) {
      // Permission denied, network drive disconnected, etc.
      console.error(`[Scanner] Cannot read directory ${currentPath}: ${err.code || err.message}`);
      return;
    }

    for (const entry of entries) {
      const fullPath = path.join(currentPath, entry.name);

      try {
        // Skip hidden/system files
        if (entry.name.startsWith('.') || entry.name.startsWith('$')) continue;
        // Skip non-regular files (sockets, pipes, etc.)
        if (!entry.isFile() && !entry.isDirectory()) continue;

        if (entry.isDirectory()) {
          // Skip common system directories
          if (entry.name.toLowerCase() === 'system volume information' ||
              entry.name.toLowerCase() === '$recycle.bin' ||
              entry.name === 'node_modules') continue;
          this._walkDir(basePath, fullPath, sourceId, results, depth + 1);
        } else if (entry.isFile()) {
          if (!this.isVideoFile(entry.name)) continue;

          // Stat the file - skip if inaccessible
          const stat = this._safeStat(fullPath);
          if (!stat) continue;
          if (this.shouldSkip(entry.name, stat.size)) continue;

          const meta = this.getFileMetadata(fullPath);
          if (!meta) continue;

          results.push({
            sourceId,
            filePath: fullPath,
            fileName: entry.name,
            folderPath: path.dirname(fullPath),
            ...meta,
          });
        }
      } catch (err) {
        // Isolated error - don't abort the entire scan
        console.error(`[Scanner] Error processing ${fullPath}: ${err.message}`);
      }
    }
  }

  saveToDatabase(files, sourceId) {
    if (files.length === 0) return 0;

    const upsertSql = `
      INSERT INTO videos (source_id, file_path, file_name, file_size, file_created_at,
        duration, width, height, codec, fps, audio_codec, audio_channels, format, folder_path)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(file_path) DO UPDATE SET
        source_id = excluded.source_id,
        file_size = excluded.file_size,
        file_name = excluded.file_name,
        file_created_at = COALESCE(excluded.file_created_at, file_created_at),
        duration = COALESCE(excluded.duration, duration),
        width = COALESCE(excluded.width, width),
        height = COALESCE(excluded.height, height),
        codec = COALESCE(excluded.codec, codec),
        fps = COALESCE(excluded.fps, fps),
        audio_codec = COALESCE(excluded.audio_codec, audio_codec),
        audio_channels = COALESCE(excluded.audio_channels, audio_channels),
        updated_at = datetime('now')
    `;

    let savedCount = 0;
    for (const file of files) {
      try {
        const fmt = path.extname(file.fileName).toLowerCase().replace('.', '');
        db.execute(upsertSql, [
          file.sourceId, file.filePath, file.fileName, file.fileSize, file.fileCreatedAt,
          file.duration, file.width, file.height, file.codec, file.fps,
          file.audioCodec, file.audioChannels, fmt, file.folderPath,
        ]);
        savedCount++;
      } catch (dbErr) {
        console.error(`[Scanner] DB insert error for ${file.fileName}: ${dbErr.message}`);
      }
    }

    console.log(`[Scanner] Saved ${savedCount}/${files.length} videos to database`);
    return savedCount;
  }

  async scanSource(sourceId, dirPath) {
    console.log(`[Scanner] Starting scan of source ${sourceId}: ${dirPath}`);

    // Validate source directory exists before scanning
    const dirStat = this._safeStat(dirPath);
    if (!dirStat || !dirStat.isDirectory()) {
      console.error(`[Scanner] Source directory not accessible: ${dirPath}`);
      db.execute(
        `UPDATE sources SET status = 'error', last_scan_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`,
        [sourceId]
      );
      return { count: 0, files: [], error: 'Directory not accessible' };
    }

    db.execute(
      `UPDATE sources SET status = 'scanning', updated_at = datetime('now') WHERE id = ?`,
      [sourceId]
    );

    try {
      // Scan with timeout protection
      const files = await Promise.race([
        Promise.resolve().then(() => this.scanDirectory(dirPath, sourceId)),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Scan timed out')), this.SCAN_TIMEOUT_MS)
        ),
      ]);

      const count = this.saveToDatabase(files, sourceId);

      db.execute(
        `UPDATE sources SET status = 'idle', last_scan_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`,
        [sourceId]
      );

      console.log(`[Scanner] Scan complete for source ${sourceId}: ${count} files found`);

      // Async thumbnail generation (best-effort, errors don't fail the scan)
      this._generateThumbnailsAsync(sourceId);

      return { count, files };
    } catch (err) {
      db.execute(
        `UPDATE sources SET status = 'error', updated_at = datetime('now') WHERE id = ?`,
        [sourceId]
      );
      console.error(`[Scanner] Scan failed for source ${sourceId}:`, err.message);
      throw err;
    }
  }

  _generateThumbnailsAsync(sourceId) {
    if (!thumbnail.isFfmpegAvailable()) return;

    try {
      const newVideos = db.queryAll(
        `SELECT id, file_path FROM videos WHERE source_id = ? AND thumbnail_path IS NULL ORDER BY id DESC LIMIT 20`,
        [sourceId]
      );

      for (const v of newVideos) {
        try {
          if (!fs.existsSync(v.file_path)) continue;
          const relPath = thumbnail.generateThumbnail(v.file_path, v.id);
          if (relPath) {
            db.execute(`UPDATE videos SET thumbnail_path = ? WHERE id = ?`, [relPath, v.id]);
          }
        } catch {
          // Individual thumbnail failure - don't affect others
        }
      }
      console.log(`[Scanner] Generated thumbnails for ${newVideos.length} videos`);
    } catch {
      // Non-critical, don't fail the scan
    }
  }

  async scanAll() {
    const sources = db.queryAll(`SELECT * FROM sources WHERE enabled = 1`);
    const results = [];
    for (const source of sources) {
      try {
        const result = await this.scanSource(source.id, source.path);
        results.push({ sourceId: source.id, path: source.path, ...result });
      } catch (err) {
        results.push({ sourceId: source.id, path: source.path, count: 0, error: err.message });
      }
    }
    return results;
  }
}

module.exports = new Scanner();
