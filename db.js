const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false,
});

async function init() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      name TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      photo TEXT DEFAULT '',
      created_at BIGINT DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
    );
    CREATE TABLE IF NOT EXISTS links (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      url TEXT NOT NULL,
      position INTEGER DEFAULT 0
    );
  `);
}

async function createUser(email, hash, slug) {
  const r = await pool.query(
    `INSERT INTO users (email, password_hash, slug) VALUES ($1, $2, $3) RETURNING id`,
    [email, hash, slug]
  );
  return r.rows[0];
}

async function getUserByEmail(email) {
  const r = await pool.query(`SELECT * FROM users WHERE email = $1`, [email]);
  return r.rows[0];
}

async function getUserBySlug(slug) {
  const r = await pool.query(`SELECT * FROM users WHERE slug = $1`, [slug]);
  return r.rows[0];
}

async function getUserById(id) {
  const r = await pool.query(`SELECT * FROM users WHERE id = $1`, [id]);
  return r.rows[0];
}

async function updateProfile(name, bio, photo, id) {
  await pool.query(
    `UPDATE users SET name=$1, bio=$2, photo=$3 WHERE id=$4`,
    [name, bio, photo, id]
  );
}

async function slugExists(slug) {
  const r = await pool.query(`SELECT 1 FROM users WHERE slug = $1`, [slug]);
  return r.rows.length > 0;
}

async function getLinks(userId) {
  const r = await pool.query(
    `SELECT label, url FROM links WHERE user_id = $1 ORDER BY position`,
    [userId]
  );
  return r.rows;
}

async function setLinks(userId, links) {
  await pool.query(`DELETE FROM links WHERE user_id = $1`, [userId]);
  for (let i = 0; i < links.length; i++) {
    await pool.query(
      `INSERT INTO links (user_id, label, url, position) VALUES ($1, $2, $3, $4)`,
      [userId, links[i].label, links[i].url, i]
    );
  }
}

module.exports = { init, createUser, getUserByEmail, getUserBySlug, getUserById, updateProfile, slugExists, getLinks, setLinks };
