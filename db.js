const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);

const db = new Database(path.join(DATA_DIR, 'db.sqlite'));

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    name TEXT DEFAULT '',
    bio TEXT DEFAULT '',
    photo TEXT DEFAULT '',
    created_at INTEGER DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    url TEXT NOT NULL,
    position INTEGER DEFAULT 0
  );
`);

module.exports = {
  createUser:     db.prepare(`INSERT INTO users (email, password_hash, slug) VALUES (?, ?, ?)`),
  getUserByEmail: db.prepare(`SELECT * FROM users WHERE email = ?`),
  getUserBySlug:  db.prepare(`SELECT * FROM users WHERE slug = ?`),
  getUserById:    db.prepare(`SELECT * FROM users WHERE id = ?`),
  updateProfile:  db.prepare(`UPDATE users SET name=?, bio=?, photo=? WHERE id=?`),
  slugExists:     db.prepare(`SELECT 1 FROM users WHERE slug = ?`),
  getLinks:       db.prepare(`SELECT label, url FROM links WHERE user_id = ? ORDER BY position`),
  deleteLinks:    db.prepare(`DELETE FROM links WHERE user_id = ?`),
  insertLink:     db.prepare(`INSERT INTO links (user_id, label, url, position) VALUES (?, ?, ?, ?)`),

  setLinks(userId, links) {
    const del = db.prepare(`DELETE FROM links WHERE user_id = ?`);
    const ins = db.prepare(`INSERT INTO links (user_id, label, url, position) VALUES (?, ?, ?, ?)`);
    const tx = db.transaction((uid, rows) => {
      del.run(uid);
      rows.forEach((l, i) => ins.run(uid, l.label, l.url, i));
    });
    tx(userId, links);
  }
};
