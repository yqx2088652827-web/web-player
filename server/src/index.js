const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');
const db = require('./db');
const { errorHandler, notFoundHandler } = require('./middleware/error');
const config = require('./config');

// Import routes
const videosRouter = require('./routes/videos');
const sourcesRouter = require('./routes/sources');
const scanRouter = require('./routes/scan');
const scrapeRouter = require('./routes/scrape');
const searchRouter = require('./routes/search');
const settingsRouter = require('./routes/settings');
const browseRouter = require('./routes/browse');
const favoritesRouter = require('./routes/favorites');
const metadataRouter = require('./routes/metadata');
const playlistRouter = require('./routes/playlist');
const chaptersRouter = require('./routes/chapters');
const backgroundRouter = require('./routes/background');

const app = express();

// ─── Middleware ──────────────────────────────────────────
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());

// ─── API Routes ─────────────────────────────────────────
app.use('/api/videos', videosRouter);
app.use('/api/sources', sourcesRouter);
app.use('/api/scan', scanRouter);
app.use('/api/scrape', scrapeRouter);
app.use('/api/search', searchRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/browse', browseRouter);
app.use('/api/favorites', favoritesRouter);
app.use('/api/metadata', metadataRouter);
app.use('/api/playlist', playlistRouter);
app.use('/api/chapters', chaptersRouter);
app.use('/api/background', backgroundRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    tmdb: config.tmdbApiKey ? 'configured' : 'not configured',
    scanDirs: config.scanDirs,
  });
});

// ─── Static frontend ────────────────────────────────────
const clientDistPath = path.join(__dirname, '..', '..', 'client', 'dist');
app.use(express.static(clientDistPath));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(clientDistPath, 'index.html'), err => { if (err) next(); });
});

// ─── Error handling ─────────────────────────────────────
app.use(notFoundHandler);
app.use(errorHandler);

// ─── Start Server ───────────────────────────────────────
async function start() {
  await db.initDatabase();
  console.log(`[Server] Database initialized at ${config.dbPath}`);

  const server = app.listen(config.port, () => {
    console.log(`[Server] Media center running on http://localhost:${config.port}`);

    // Auto-scan configured directories
    if (config.scanDirs.length > 0) {
      console.log(`[Server] Auto-scanning: ${config.scanDirs.join(', ')}`);
      const scanner = require('./services/scanner');
      for (const dir of config.scanDirs) {
        const existing = db.queryOne(`SELECT id FROM sources WHERE path = ?`, [dir]);
        if (!existing) {
          const id = db.insert(`INSERT INTO sources (name, path, type) VALUES (?, ?, 'local')`, [path.basename(dir), dir]);
          scanner.scanSource(id, dir).catch(err => console.error(`[Server] Auto-scan error for ${dir}:`, err.message));
        }
      }
    }
  });

  const shutdown = () => {
    console.log('\n[Server] Shutting down...');
    db.closeDb();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  return server;
}

if (require.main === module) {
  start().catch(err => {
    console.error('[Server] Failed to start:', err);
    process.exit(1);
  });
}

module.exports = { app, start };
