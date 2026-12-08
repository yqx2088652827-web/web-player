const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

module.exports = {
  port: parseInt(process.env.PORT || '3456', 10),
  dbPath: path.resolve(__dirname, '..', process.env.DB_PATH || './data/media.db'),
  tmdbApiKey: process.env.TMDB_API_KEY || '',
  scanDirs: (process.env.SCAN_DIRS || '').split(',').filter(Boolean).map(s => s.trim()),
  smb: {
    host: process.env.SMB_HOST || '',
    share: process.env.SMB_SHARE || '',
    username: process.env.SMB_USERNAME || '',
    password: process.env.SMB_PASSWORD || '',
  },
  // Video file extensions to scan
  videoExtensions: [
    '.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv',
    '.webm', '.ts', '.m2ts', '.iso', '.m4v', '.rmvb',
  ],
  // Min file size in bytes to consider (30MB)
  minFileSize: 30 * 1024 * 1024,
  // Keywords that mark a file as sample/trailer (case-insensitive)
  skipKeywords: ['sample', 'trailer', 'extra', 'featurette', 'clip'],
};
