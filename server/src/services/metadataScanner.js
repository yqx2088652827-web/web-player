const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const db = require('../db');
const thumbnail = require('./thumbnail');

/**
 * Async priority-based metadata scanner.
 * Processes queued video IDs one at a time using async ffprobe,
 * so the server stays responsive during scanning.
 */
class MetadataScanner {
  constructor() {
    this.queue = new Set();
    this.processing = false;
    this.processed = 0;
    this.errors = 0;

    const ffmpegPath = thumbnail.ffmpegCmd;
    if (ffmpegPath) {
      const dir = path.dirname(ffmpegPath);
      const base = path.basename(ffmpegPath);
      this.ffprobeCmd = path.join(dir, base.replace('ffmpeg', 'ffprobe'));
    } else {
      this.ffprobeCmd = 'ffprobe';
    }
  }

  prioritize(videoIds) {
    if (!Array.isArray(videoIds)) videoIds = [videoIds];
    let added = 0;
    for (const id of videoIds) {
      if (!this.queue.has(id)) {
        this.queue.add(parseInt(id));
        added++;
      }
    }
    if (added > 0) {
      console.log(`[MetadataScanner] Queued ${added} videos (total: ${this.queue.size})`);
      this._startProcessing();
    }
    return added;
  }

  _startProcessing() {
    if (this.processing) return;
    this.processing = true;
    console.log('[MetadataScanner] Background processing started (async mode)');
    this._processNext();
  }

  _processNext() {
    if (this.queue.size === 0) {
      this.processing = false;
      console.log(`[MetadataScanner] Done. Processed: ${this.processed}, Errors: ${this.errors}`);
      return;
    }

    const videoId = this.queue.values().next().value;
    this.queue.delete(videoId);

    const video = db.queryOne(`SELECT id, file_path FROM videos WHERE id = ?`, [videoId]);
    if (!video || !fs.existsSync(video.file_path)) {
      this.errors++;
      setImmediate(() => this._processNext());
      return;
    }

    // Async ffprobe - doesn't block the server
    const cmd = `"${this.ffprobeCmd}" -v quiet -print_format json -show_format -show_streams "${video.file_path}"`;
    exec(cmd, { timeout: 20000 }, (err, stdout) => {
      if (err) {
        this.errors++;
      } else {
        try {
          const data = JSON.parse(stdout);
          const streams = data.streams || [];
          let duration = null, width = null, height = null, codec = null, fps = null;
          let audioCodec = null, audioChannels = null;

          if (data.format?.duration) duration = Math.round(parseFloat(data.format.duration));

          const vs = streams.find(s => s.codec_type === 'video');
          if (vs) {
            codec = vs.codec_name; width = vs.width; height = vs.height;
            if (vs.r_frame_rate) {
              const p = vs.r_frame_rate.split('/');
              if (p.length === 2 && parseFloat(p[1]) > 0)
                fps = Math.round(parseFloat(p[0]) / parseFloat(p[1]) * 100) / 100;
            }
          }

          const as = streams.find(s => s.codec_type === 'audio');
          if (as) { audioCodec = as.codec_name; audioChannels = as.channels; }

          db.execute(
            `UPDATE videos SET duration=?, width=?, height=?, codec=?, fps=?, audio_codec=?, audio_channels=? WHERE id=?`,
            [duration, width, height, codec, fps, audioCodec, audioChannels, video.id]
          );
          this.processed++;

          // Queue thumbnail generation (async, doesn't block)
          const hasThumb = db.queryOne(
            `SELECT thumbnail_path FROM videos WHERE id = ?`, [video.id]
          );
          if (!hasThumb?.thumbnail_path) {
            thumbnail.generateThumbnail(video.file_path, video.id);
          }
        } catch {
          this.errors++;
        }
      }

      // Small delay before next, then continue
      setTimeout(() => this._processNext(), 50);
    });
  }
}

module.exports = new MetadataScanner();
