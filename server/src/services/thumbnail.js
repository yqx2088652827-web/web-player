const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const config = require('../config');

/**
 * Thumbnail generation service using ffmpeg
 * Extracts a frame at 10% position of the video as JPG thumbnail
 */
class ThumbnailService {
  constructor() {
    this.thumbDir = path.resolve(__dirname, '..', '..', 'data', 'thumbnails');
    if (!fs.existsSync(this.thumbDir)) {
      fs.mkdirSync(this.thumbDir, { recursive: true });
    }
    // Common ffmpeg installation paths to search
    this.ffmpegPaths = [
      'ffmpeg', // system PATH
      'D:\\Program Files\\ffmpeg-8.0.1-essentials_build\\bin\\ffmpeg.exe',
      'C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe',
      'C:\\ffmpeg\\bin\\ffmpeg.exe',
      path.join(process.env.USERPROFILE || '', 'ffmpeg', 'bin', 'ffmpeg.exe'),
    ];
    this.ffmpegCmd = this._findFfmpeg();
  }

  /**
   * Find ffmpeg executable from common paths
   */
  _findFfmpeg() {
    for (const cmd of this.ffmpegPaths) {
      try {
        execSync(`"${cmd}" -version`, { stdio: 'ignore', timeout: 3000 });
        console.log(`[Thumbnail] Found ffmpeg: ${cmd}`);
        return cmd;
      } catch {
        continue;
      }
    }
    console.log('[Thumbnail] ffmpeg not found, thumbnails disabled');
    return null;
  }

  /**
   * Check if ffmpeg is available on the system
   */
  isFfmpegAvailable() {
    return this.ffmpegCmd !== null;
  }

  /**
   * Generate a thumbnail for a video file
   * @param {string} filePath - Absolute path to the video file
   * @param {number} videoId - Database video ID (for naming)
   * @returns {string|null} - Relative path of the generated thumbnail, or null
   */
  generateThumbnail(filePath, videoId) {
    if (!this.isFfmpegAvailable()) {
      console.log('[Thumbnail] ffmpeg not available, skipping thumbnail generation');
      return null;
    }

    if (!fs.existsSync(filePath)) {
      console.error(`[Thumbnail] File not found: ${filePath}`);
      return null;
    }

    const thumbFileName = `thumb_${videoId}.jpg`;
    const thumbPath = path.join(this.thumbDir, thumbFileName);

    // Skip if already generated
    if (fs.existsSync(thumbPath)) {
      return path.join('data', 'thumbnails', thumbFileName);
    }

    try {
      // Get video duration using ffprobe
      let duration = 0;
      try {
        const ffprobeCmd = this.ffmpegCmd.replace('ffmpeg.exe', 'ffprobe.exe').replace('ffmpeg', 'ffprobe');
        const durationOutput = execSync(
          `"${ffprobeCmd}" -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${filePath}"`,
          { timeout: 10000, stdio: ['pipe', 'pipe', 'pipe'] }
        ).toString().trim();
        duration = parseFloat(durationOutput) || 0;
      } catch {
        duration = 60;
      }

      // Seek to 10% of duration (min 5s)
      let seekTime = 5;
      if (duration > 0) {
        seekTime = Math.max(5, Math.floor(duration * 0.1));
      }

      // Use ffmpeg to extract a single frame as JPG
      execSync(
        `"${this.ffmpegCmd}" -ss ${seekTime} -i "${filePath}" -vframes 1 -q:v 3 -y "${thumbPath}"`,
        { timeout: 30000, stdio: ['pipe', 'pipe', 'pipe'] }
      );

      if (fs.existsSync(thumbPath) && fs.statSync(thumbPath).size > 0) {
        return path.join('data', 'thumbnails', thumbFileName);
      }
    } catch (err) {
      console.error(`[Thumbnail] Failed to generate thumbnail for ${filePath}:`, err.message);
    }

    return null;
  }

  /**
   * Get the full path for a thumbnail
   */
  getThumbnailPath(relativePath) {
    if (!relativePath) return null;
    const fullPath = path.resolve(config.dbPath, '..', '..', relativePath);
    if (fs.existsSync(fullPath)) return fullPath;
    return null;
  }
}

module.exports = new ThumbnailService();
