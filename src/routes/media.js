const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const mime = require('mime-types');
const db = require('../database');
const auth = require('../middleware/auth');
const { UPLOAD_MAX_MB } = require('../config');

const UPLOAD_DIR = path.join(__dirname, '../../public/uploads');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: UPLOAD_MAX_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg','image/png','image/gif','image/webp','image/svg+xml',
      'video/mp4','video/webm','video/ogg','application/pdf'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Tipo de arquivo não permitido'));
  }
});

// GET /api/media
router.get('/', auth, (req, res) => {
  const { type, search } = req.query;
  let sql = 'SELECT m.*, u.name as uploader FROM media m LEFT JOIN users u ON m.user_id=u.id WHERE 1=1';
  const params = [];
  if (type && type !== 'all') { sql += ' AND m.type = ?'; params.push(type); }
  if (search) { sql += ' AND m.name LIKE ?'; params.push(`%${search}%`); }
  sql += ' ORDER BY m.id DESC';
  const items = db.prepare(sql).all(...params);
  res.json(items);
});

// GET /api/media/:id
router.get('/:id', auth, (req, res) => {
  const item = db.prepare('SELECT m.*, u.name as uploader FROM media m LEFT JOIN users u ON m.user_id=u.id WHERE m.id=?').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Não encontrado' });
  res.json(item);
});

// POST /api/media/upload
router.post('/upload', auth, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Nenhum arquivo enviado' });
  const { name, duration, tags } = req.body;
  const mimeType = req.file.mimetype;
  const type = mimeType.startsWith('video/') ? 'video' : mimeType.startsWith('image/') ? 'image' : 'document';
  const r = db.prepare(`INSERT INTO media (name, type, mime_type, filename, url, duration, size, tags, user_id)
    VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(name || req.file.originalname, type, mimeType, req.file.filename,
      `/uploads/${req.file.filename}`, parseInt(duration) || 10, req.file.size,
      tags || '[]', req.user.id);
  res.status(201).json({ id: r.lastInsertRowid, url: `/uploads/${req.file.filename}` });
});

// POST /api/media/url
router.post('/url', auth, (req, res) => {
  const { name, url, type, duration } = req.body;
  if (!name || !url) return res.status(400).json({ error: 'name e url obrigatórios' });
  const r = db.prepare(`INSERT INTO media (name, type, url, duration, user_id) VALUES (?,?,?,?,?)`)
    .run(name, type || 'webpage', url, parseInt(duration) || 15, req.user.id);
  res.status(201).json({ id: r.lastInsertRowid });
});

// POST /api/media/html
router.post('/html', auth, (req, res) => {
  const { name, html, duration } = req.body;
  if (!name || !html) return res.status(400).json({ error: 'name e html obrigatórios' });
  const r = db.prepare(`INSERT INTO media (name, type, url, duration, user_id) VALUES (?,?,?,?,?)`)
    .run(name, 'html', null, parseInt(duration) || 10, req.user.id);
  // store html content separately in a file
  const filename = `html_${r.lastInsertRowid}.html`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), html);
  db.prepare('UPDATE media SET filename=?, updated_at=datetime("now") WHERE id=?').run(filename, r.lastInsertRowid);
  res.status(201).json({ id: r.lastInsertRowid });
});

// PUT /api/media/:id
router.put('/:id', auth, (req, res) => {
  const { name, duration, tags } = req.body;
  const item = db.prepare('SELECT * FROM media WHERE id=?').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Não encontrado' });
  db.prepare('UPDATE media SET name=?, duration=?, tags=?, updated_at=datetime("now") WHERE id=?')
    .run(name || item.name, parseInt(duration) || item.duration, tags || item.tags, req.params.id);
  res.json({ ok: true });
});

// DELETE /api/media/:id
router.delete('/:id', auth, (req, res) => {
  const item = db.prepare('SELECT * FROM media WHERE id=?').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Não encontrado' });
  if (item.filename && !item.filename.startsWith('html_') === false) {
    const fp = path.join(UPLOAD_DIR, item.filename);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
  } else if (item.filename) {
    const fp = path.join(UPLOAD_DIR, item.filename);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
  }
  db.prepare('DELETE FROM media WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
