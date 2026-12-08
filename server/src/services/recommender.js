const db = require('../db');
const path = require('path');

class Recommender {
  stopWords = new Set([
    '1080p', '720p', '2160p', '4k', '8k', 'hdr', 'sdr', 'bluray', 'webrip',
    'webdl', 'web-dl', 'hdrip', 'bdrip', 'brrip', 'dvdrip', 'dvd',
    'x264', 'x265', 'h264', 'h265', 'hevc', 'avc', 'mpeg', 'divx', 'xvid',
    'aac', 'ac3', 'dts', 'dtshd', 'truehd', 'flac', 'mp3', 'pcm', 'lpcm',
    'multi', 'sub', 'eng', 'chs', 'cht', 'jap', 'kor',
    'complete', 'proper', 'repack', 'internal', 'readnfo',
    'season', 'episode',
    'part', 'pt', 'vol', 'disc', 'disk',
  ]);

  extractKeywords(fileName) {
    const nameWithoutExt = path.basename(fileName, path.extname(fileName));
    const tokens = nameWithoutExt
      .replace(/[._\-\[\](){}]+/g, ' ')
      .split(/\s+/)
      .map(t => t.trim().toLowerCase())
      .filter(t => t.length > 1 && !this.stopWords.has(t) && isNaN(Number(t)));
    return [...new Set(tokens)];
  }

  getRecommendations(videoId, limit = 20) {
    const video = db.queryOne(`SELECT * FROM videos WHERE id = ?`, [videoId]);
    if (!video) return [];

    const keywords = this.extractKeywords(video.file_name);
    if (keywords.length === 0) {
      return db.queryAll(`
        SELECT v.*, m.poster_url, m.title_cn, m.rating, m.year,
               m.media_type, m.season, m.episode
        FROM videos v
        LEFT JOIN metadata m ON m.video_id = v.id
        WHERE v.id != ?
        ORDER BY v.created_at DESC
        LIMIT ?
      `, [videoId, limit]);
    }

    const allVideos = db.queryAll(`
      SELECT v.id, v.file_name, v.duration, v.folder_path, v.created_at,
             m.poster_url, m.title_cn, m.rating, m.year, m.media_type
      FROM videos v
      LEFT JOIN metadata m ON m.video_id = v.id
      WHERE v.id != ?
    `, [videoId]);

    const scored = allVideos.map(v => {
      const vKeywords = this.extractKeywords(v.file_name);
      let score = 0;

      for (const kw of keywords) {
        if (vKeywords.includes(kw)) {
          score += 1;
        }
        for (const vk of vKeywords) {
          if (vk.includes(kw) || kw.includes(vk)) {
            score += 0.5;
          }
        }
      }

      if (v.folder_path === video.folder_path) {
        score *= 1.5;
      }

      const daysSinceAdded = (Date.now() - new Date(v.created_at).getTime()) / (1000 * 60 * 60 * 24);
      if (daysSinceAdded <= 7) {
        score *= 1.2;
      }

      return { ...v, score };
    });

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return new Date(b.created_at) - new Date(a.created_at);
    });

    const nonZero = scored.filter(s => s.score > 0);
    const results = nonZero.length >= limit ? nonZero : scored;
    return results.slice(0, limit);
  }
}

module.exports = new Recommender();
