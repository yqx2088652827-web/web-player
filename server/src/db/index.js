const path = require('path');
const fs = require('fs');
const initSqlJs = require('sql.js');
const config = require('../config');

let db = null;
let SQL = null;

/**
 * Initialize the database using sql.js (pure JS SQLite, no native deps)
 */
async function initDatabase() {
  SQL = await initSqlJs();

  const dbDir = path.dirname(config.dbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  // Load existing database or create new one
  if (fs.existsSync(config.dbPath)) {
    const buffer = fs.readFileSync(config.dbPath);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  // Enable WAL mode and foreign keys
  db.run('PRAGMA journal_mode = WAL;');
  db.run('PRAGMA foreign_keys = ON;');

  createTables();
  saveDatabase();
  return db;
}

/**
 * Save the in-memory database to disk
 */
function saveDatabase() {
  if (!db) return;
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(config.dbPath, buffer);
}

/**
 * Create tables if they don't exist
 */
function createTables() {
  db.run(`
    CREATE TABLE IF NOT EXISTS sources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      path TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'local' CHECK(type IN ('local', 'smb')),
      smb_host TEXT,
      smb_share TEXT,
      smb_username TEXT,
      smb_password TEXT,
      enabled INTEGER NOT NULL DEFAULT 1,
      last_scan_at TEXT,
      status TEXT DEFAULT 'idle' CHECK(status IN ('idle', 'scanning', 'error', 'disconnected')),
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS videos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_id INTEGER NOT NULL,
      file_path TEXT NOT NULL UNIQUE,
      file_name TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      duration INTEGER,
      width INTEGER,
      height INTEGER,
      codec TEXT,
      format TEXT,
      folder_path TEXT,
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (source_id) REFERENCES sources(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS metadata (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      video_id INTEGER NOT NULL UNIQUE,
      title_cn TEXT,
      title_origin TEXT,
      year INTEGER,
      genre TEXT,
      director TEXT,
      cast TEXT,
      plot TEXT,
      country TEXT,
      rating REAL,
      poster_url TEXT,
      backdrop_url TEXT,
      tmdb_id INTEGER,
      media_type TEXT CHECK(media_type IN ('movie', 'tv', 'unknown')),
      season INTEGER,
      episode INTEGER,
      scraped_at TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (video_id) REFERENCES videos(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS playback_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      video_id INTEGER NOT NULL,
      position INTEGER NOT NULL DEFAULT 0,
      completed INTEGER NOT NULL DEFAULT 0,
      last_played TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (video_id) REFERENCES videos(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    )
  `);

  // Chapters table
  db.run(`
    CREATE TABLE IF NOT EXISTS chapters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      video_id INTEGER NOT NULL,
      title TEXT,
      start_time REAL NOT NULL,
      end_time REAL,
      chapter_index INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (video_id) REFERENCES videos(id) ON DELETE CASCADE
    )
  `);

  // Playlist table
  db.run(`
    CREATE TABLE IF NOT EXISTS playlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      video_id INTEGER NOT NULL UNIQUE,
      position INTEGER NOT NULL DEFAULT 0,
      added_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (video_id) REFERENCES videos(id) ON DELETE CASCADE
    )
  `);

  // Favorites table (must be before index)
  db.run(`
    CREATE TABLE IF NOT EXISTS favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      video_id INTEGER NOT NULL UNIQUE,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (video_id) REFERENCES videos(id) ON DELETE CASCADE
    )
  `);

  // Create indexes
  const indexes = [
    'CREATE INDEX IF NOT EXISTS idx_videos_source ON videos(source_id)',
    'CREATE INDEX IF NOT EXISTS idx_videos_path ON videos(file_path)',
    'CREATE INDEX IF NOT EXISTS idx_videos_name ON videos(file_name)',
    'CREATE INDEX IF NOT EXISTS idx_metadata_video ON metadata(video_id)',
    'CREATE INDEX IF NOT EXISTS idx_metadata_tmdb ON metadata(tmdb_id)',
    'CREATE INDEX IF NOT EXISTS idx_playback_video ON playback_history(video_id)',
    'CREATE INDEX IF NOT EXISTS idx_playback_played ON playback_history(last_played)',
    'CREATE INDEX IF NOT EXISTS idx_favorites_video ON favorites(video_id)',
    'CREATE INDEX IF NOT EXISTS idx_favorites_created ON favorites(created_at)',
    'CREATE INDEX IF NOT EXISTS idx_playlist_video ON playlist(video_id)',
    'CREATE INDEX IF NOT EXISTS idx_playlist_position ON playlist(position)',
    'CREATE INDEX IF NOT EXISTS idx_chapters_video ON chapters(video_id)',
    'CREATE INDEX IF NOT EXISTS idx_chapters_index ON chapters(video_id, chapter_index)',
  ];
  for (const sql of indexes) {
    db.run(sql);
  }

  // Schema migrations for existing databases
  try { db.run(`ALTER TABLE videos ADD COLUMN thumbnail_path TEXT`); } catch {}
  try { db.run(`ALTER TABLE videos ADD COLUMN file_created_at TEXT`); } catch {}
  try { db.run(`ALTER TABLE videos ADD COLUMN fps REAL`); } catch {}
  try { db.run(`ALTER TABLE videos ADD COLUMN audio_codec TEXT`); } catch {}
  try { db.run(`ALTER TABLE videos ADD COLUMN audio_channels INTEGER`); } catch {}
  try { db.run(`ALTER TABLE videos ADD COLUMN audio_sample_rate INTEGER`); } catch {}
  try { db.run(`ALTER TABLE videos ADD COLUMN has_subtitle INTEGER DEFAULT 0`); } catch {}

  saveDatabase();
}

/**
 * Query helper: run a SELECT and return all rows as objects
 */
function queryAll(sql, params = []) {
  if (!db) throw new Error('Database not initialized');
  const stmt = db.prepare(sql);
  if (params.length > 0) stmt.bind(params);
  const results = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject());
  }
  stmt.free();
  return results;
}

/**
 * Query helper: run a SELECT and return first row as object
 */
function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

/**
 * Execute SQL that doesn't return rows (INSERT, UPDATE, DELETE)
 */
let inTransaction = false;

function execute(sql, params = []) {
  if (!db) throw new Error('Database not initialized');
  db.run(sql, params);
  if (!inTransaction) saveDatabase();
  return {
    changes: db.getRowsModified(),
  };
}

/**
 * Execute a function within a transaction
 */
function transaction(fn) {
  if (!db) throw new Error('Database not initialized');
  inTransaction = true;
  db.run('BEGIN TRANSACTION');
  try {
    fn();
    db.run('COMMIT');
    saveDatabase();
  } catch (err) {
    try { db.run('ROLLBACK'); } catch {}
    throw err;
  } finally {
    inTransaction = false;
  }
}

/**
 * Get the last inserted row ID
 */
function lastInsertId() {
  const result = queryOne('SELECT last_insert_rowid() as id');
  return result ? result.id : null;
}

/**
 * Run a prepared INSERT and return the last insert ID
 */
function insert(sql, params = []) {
  execute(sql, params);
  return lastInsertId();
}

/**
 * Get the underlying SQL.js database object (for direct use)
 */
function getDb() {
  if (!db) throw new Error('Database not initialized. Call initDatabase() first.');
  return db;
}

function closeDb() {
  if (db) {
    saveDatabase();
    db.close();
    db = null;
  }
}

module.exports = {
  initDatabase, getDb, closeDb, saveDatabase,
  queryAll, queryOne, execute, transaction, insert,
};
