import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { OAuth2Client } from 'google-auth-library';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT || 80);
const databasePath = process.env.DB_PATH || path.join(__dirname, 'data', 'tayphuongtu.db');
const adminEmail = 'nguyenvinhvan90@gmail.com';
const googleClientId = process.env.VITE_GOOGLE_CLIENT_ID;

fs.mkdirSync(path.dirname(databasePath), { recursive: true });
const db = new Database(databasePath);
db.pragma('journal_mode = WAL');
db.exec(`
  CREATE TABLE IF NOT EXISTS lessons (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    youtube_id TEXT NOT NULL,
    source_type TEXT NOT NULL DEFAULT 'youtube',
    created_at TEXT NOT NULL
  )
`);

app.use(express.json({ limit: '1mb' }));

function toLesson(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    youtubeId: row.youtube_id,
    sourceType: row.source_type,
    video: { name: `YouTube · ${row.youtube_id}` },
    createdAt: row.created_at,
  };
}

async function requireAdmin(req, res, next) {
  const token = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7)
    : '';
  if (!token || !googleClientId) return res.status(401).json({ error: 'Chưa xác thực tài khoản.' });
  try {
    const ticket = await new OAuth2Client(googleClientId).verifyIdToken({ idToken: token, audience: googleClientId });
    const payload = ticket.getPayload();
    if (payload?.email?.toLowerCase() !== adminEmail || payload.email_verified !== true) {
      return res.status(403).json({ error: 'Tài khoản không có quyền quản lý bài viết.' });
    }
    next();
  } catch {
    res.status(401).json({ error: 'Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn.' });
  }
}

app.get('/api/healthz', (_req, res) => res.json({ ok: true }));
app.get('/api/lessons', (_req, res) => {
  const rows = db.prepare('SELECT * FROM lessons ORDER BY created_at DESC').all();
  res.json(rows.map(toLesson));
});

app.post('/api/lessons', requireAdmin, (req, res) => {
  const { id, title, description = '', youtubeId } = req.body || {};
  if (!id || !title?.trim() || !youtubeId) return res.status(400).json({ error: 'Thiếu thông tin bài học.' });
  const createdAt = new Date().toISOString();
  db.prepare('INSERT INTO lessons (id, title, description, youtube_id, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(id, title.trim(), description.trim(), youtubeId, createdAt);
  res.status(201).json(toLesson(db.prepare('SELECT * FROM lessons WHERE id = ?').get(id)));
});

app.put('/api/lessons/:id', requireAdmin, (req, res) => {
  const { title, description = '', youtubeId } = req.body || {};
  if (!title?.trim() || !youtubeId) return res.status(400).json({ error: 'Thiếu thông tin bài học.' });
  const result = db.prepare('UPDATE lessons SET title = ?, description = ?, youtube_id = ? WHERE id = ?')
    .run(title.trim(), description.trim(), youtubeId, req.params.id);
  if (!result.changes) return res.status(404).json({ error: 'Không tìm thấy bài học.' });
  res.json(toLesson(db.prepare('SELECT * FROM lessons WHERE id = ?').get(req.params.id)));
});

app.get('/healthz', (_req, res) => res.type('text').send('ok\n'));
app.use(express.static(path.join(__dirname, 'dist')));
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api/')) return res.sendFile(path.join(__dirname, 'dist', 'index.html'));
  next();
});

app.listen(port, '0.0.0.0', () => console.log(`Tây Phương Tự server listening on ${port}`));
