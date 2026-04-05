const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, '..', 'data', 'signage.db');

const fs = require('fs');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
fs.mkdirSync(path.join(__dirname, '..', 'public', 'uploads'), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function init() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'editor',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS screens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      token TEXT UNIQUE NOT NULL,
      location TEXT,
      orientation TEXT DEFAULT 'landscape',
      resolution TEXT DEFAULT '1920x1080',
      status TEXT DEFAULT 'offline',
      last_seen TEXT,
      playlist_id INTEGER REFERENCES playlists(id) ON DELETE SET NULL,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS media (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      mime_type TEXT,
      filename TEXT,
      url TEXT,
      thumbnail TEXT,
      duration INTEGER DEFAULT 10,
      size INTEGER DEFAULT 0,
      tags TEXT DEFAULT '[]',
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS playlists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      loop_mode INTEGER DEFAULT 1,
      shuffle INTEGER DEFAULT 0,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS playlist_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
      media_id INTEGER REFERENCES media(id) ON DELETE CASCADE,
      type TEXT NOT NULL DEFAULT 'media',
      content TEXT,
      duration INTEGER DEFAULT 10,
      position INTEGER NOT NULL DEFAULT 0,
      transition TEXT DEFAULT 'fade',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      screen_id INTEGER NOT NULL REFERENCES screens(id) ON DELETE CASCADE,
      playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      days TEXT DEFAULT '["mon","tue","wed","thu","fri"]',
      priority INTEGER DEFAULT 0,
      active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS screen_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      screen_id INTEGER REFERENCES screens(id) ON DELETE CASCADE,
      event TEXT NOT NULL,
      details TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Seed default admin user
  const admin = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@signage.local');
  if (!admin) {
    const hash = bcrypt.hashSync('admin123', 10);
    db.prepare(`INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)`)
      .run('Administrador', 'admin@signage.local', hash, 'admin');

    // Demo playlist
    const pl = db.prepare(`INSERT INTO playlists (name, description, user_id) VALUES (?, ?, ?)`)
      .run('Playlist Padrão', 'Playlist de boas-vindas', 1);

    // Demo media (URL-based)
    const m1 = db.prepare(`INSERT INTO media (name, type, url, duration, user_id) VALUES (?,?,?,?,?)`)
      .run('Bem-vindo', 'html', null, 10, 1);
    const m2 = db.prepare(`INSERT INTO media (name, type, url, duration, user_id) VALUES (?,?,?,?,?)`)
      .run('Aviso Importante', 'html', null, 8, 1);

    db.prepare(`INSERT INTO playlist_items (playlist_id, media_id, type, content, duration, position) VALUES (?,?,?,?,?,?)`)
      .run(pl.lastInsertRowid, m1.lastInsertRowid, 'html', JSON.stringify({
        html: `<div style="display:flex;align-items:center;justify-content:center;height:100vh;background:linear-gradient(135deg,#1a1a2e,#16213e,#0f3460);color:#fff;font-family:sans-serif;text-align:center;flex-direction:column"><h1 style="font-size:4vw;margin-bottom:1rem">Bem-vindo ao Digital Signage</h1><p style="font-size:2vw;opacity:.7">Sistema de comunicação visual corporativa</p></div>`
      }), 10, 0);
    db.prepare(`INSERT INTO playlist_items (playlist_id, media_id, type, content, duration, position) VALUES (?,?,?,?,?,?)`)
      .run(pl.lastInsertRowid, m2.lastInsertRowid, 'html', JSON.stringify({
        html: `<div style="display:flex;align-items:center;justify-content:center;height:100vh;background:linear-gradient(135deg,#f093fb,#f5576c);color:#fff;font-family:sans-serif;text-align:center;flex-direction:column"><h1 style="font-size:4vw;margin-bottom:1rem">📢 Aviso</h1><p style="font-size:2vw;max-width:80%">Configure seus conteúdos no painel administrativo.</p></div>`
      }), 8, 1);
  }
}

init();

module.exports = db;
