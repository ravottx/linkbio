const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'change-me-in-production';
const COOKIE_NAME = 'lib_token';

app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// ── Auth middleware ──────────────────────────────────────────────────────────
function requireAuth(req, res, next) {
  const token = req.cookies[COOKIE_NAME];
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

// ── Register ─────────────────────────────────────────────────────────────────
app.post('/api/register', async (req, res) => {
  const { email, password, slug } = req.body;
  if (!email || !password || !slug)
    return res.status(400).json({ error: 'email, password, and slug are required' });
  if (!/^[a-z0-9_-]{2,30}$/.test(slug))
    return res.status(400).json({ error: 'Slug must be 2–30 chars: lowercase letters, numbers, - or _' });
  if (await db.slugExists(slug))
    return res.status(409).json({ error: 'That slug is already taken' });

  const hash = await bcrypt.hash(password, 10);
  try {
    const user = await db.createUser(email, hash, slug);
    const token = jwt.sign({ id: user.id, slug }, JWT_SECRET, { expiresIn: '30d' });
    res.cookie(COOKIE_NAME, token, { httpOnly: true, sameSite: 'lax', maxAge: 30 * 86400 * 1000 });
    res.json({ slug });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Email already registered' });
    res.status(500).json({ error: 'Server error' });
  }
});

// ── Login ────────────────────────────────────────────────────────────────────
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await db.getUserByEmail(email);
  if (!user || !(await bcrypt.compare(password, user.password_hash)))
    return res.status(401).json({ error: 'Invalid email or password' });

  const token = jwt.sign({ id: user.id, slug: user.slug }, JWT_SECRET, { expiresIn: '30d' });
  res.cookie(COOKIE_NAME, token, { httpOnly: true, sameSite: 'lax', maxAge: 30 * 86400 * 1000 });
  res.json({ slug: user.slug });
});

// ── Logout ───────────────────────────────────────────────────────────────────
app.post('/api/logout', (req, res) => {
  res.clearCookie(COOKIE_NAME);
  res.json({ ok: true });
});

// ── Get my profile ───────────────────────────────────────────────────────────
app.get('/api/me', requireAuth, async (req, res) => {
  const user = await db.getUserById(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const links = await db.getLinks(user.id);
  res.json({ name: user.name, bio: user.bio, photo: user.photo, slug: user.slug, email: user.email, links });
});

// ── Update my profile ────────────────────────────────────────────────────────
app.put('/api/me', requireAuth, async (req, res) => {
  const { name, bio, photo, links } = req.body;
  await db.updateProfile(name || '', bio || '', photo || '', req.user.id);
  if (Array.isArray(links)) await db.setLinks(req.user.id, links);
  res.json({ ok: true });
});

// ── App (authenticated editor) ────────────────────────────────────────────────
app.get('/app', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'app.html'));
});

// ── Public profile ────────────────────────────────────────────────────────────
app.get('/:slug', async (req, res) => {
  const { slug } = req.params;
  if (['api', 'app', 'favicon.ico'].includes(slug)) return res.status(404).send('Not found');

  const user = await db.getUserBySlug(slug);
  if (!user) return res.status(404).send(`
    <html><body style="font-family:sans-serif;text-align:center;padding:80px;background:#0f0f0f;color:#888">
      <h2>Profile not found</h2><p>/${slug} doesn't exist.</p>
    </body></html>
  `);

  const links = await db.getLinks(user.id);

  const linkHTML = links.map(l => `
    <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" class="link-btn">${esc(l.label)}</a>
  `).join('');

  const avatar = user.photo
    ? `<img class="avatar" src="${esc(user.photo)}" alt="${esc(user.name)}" />`
    : `<div class="avatar-placeholder">☕</div>`;

  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(user.name || slug)}</title>
  <style>
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
    body{background:#0f0f0f;color:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
      min-height:100vh;display:flex;flex-direction:column;align-items:center;padding:60px 16px 80px}
    .profile{display:flex;flex-direction:column;align-items:center;gap:12px;margin-bottom:32px;text-align:center}
    .avatar{width:96px;height:96px;border-radius:50%;object-fit:cover;border:3px solid #7c3aed;background:#1a1a1a}
    .avatar-placeholder{width:96px;height:96px;border-radius:50%;border:3px solid #7c3aed;background:#1a1a1a;
      display:flex;align-items:center;justify-content:center;font-size:36px;color:#888}
    .name{font-size:1.5rem;font-weight:700;letter-spacing:-.02em}
    .bio{font-size:.9rem;color:#888;max-width:280px;line-height:1.5}
    .links{width:100%;max-width:480px;display:flex;flex-direction:column;gap:10px}
    .link-btn{display:flex;align-items:center;justify-content:center;padding:16px 20px;
      background:#1a1a1a;border:1px solid #2a2a2a;border-radius:14px;color:#f5f5f5;
      text-decoration:none;font-size:.95rem;font-weight:500;transition:background .15s,border-color .15s,transform .1s}
    .link-btn:hover{background:#222;border-color:#7c3aed;transform:translateY(-1px)}
  </style>
</head>
<body>
  <div class="profile">
    ${avatar}
    <div class="name">${esc(user.name || slug)}</div>
    ${user.bio ? `<div class="bio">${esc(user.bio)}</div>` : ''}
  </div>
  <div class="links">${linkHTML || '<p style="color:#888;font-size:.9rem">No links yet.</p>'}</div>
</body>
</html>`);
});

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/"/g, '&quot;')
    .replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

db.init()
  .then(() => app.listen(PORT, () => console.log(`☕ Java running → http://localhost:${PORT}`)))
  .catch(err => { console.error('DB init failed:', err); process.exit(1); });
