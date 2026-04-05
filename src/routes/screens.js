const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../database');
const auth = require('../middleware/auth');

// GET /api/screens
router.get('/', auth, (req, res) => {
  const screens = db.prepare(`
    SELECT s.*, p.name as playlist_name
    FROM screens s LEFT JOIN playlists p ON s.playlist_id = p.id
    ORDER BY s.id DESC
  `).all();
  res.json(screens);
});

// GET /api/screens/:id
router.get('/:id', auth, (req, res) => {
  const s = db.prepare(`SELECT s.*, p.name as playlist_name FROM screens s LEFT JOIN playlists p ON s.playlist_id=p.id WHERE s.id=?`).get(req.params.id);
  if (!s) return res.status(404).json({ error: 'Não encontrado' });
  res.json(s);
});

// POST /api/screens
router.post('/', auth, (req, res) => {
  const { name, description, location, orientation, resolution, playlist_id } = req.body;
  if (!name) return res.status(400).json({ error: 'Nome obrigatório' });
  const token = uuidv4();
  const r = db.prepare(`INSERT INTO screens (name, description, token, location, orientation, resolution, playlist_id)
    VALUES (?,?,?,?,?,?,?)`)
    .run(name, description || '', token, location || '', orientation || 'landscape', resolution || '1920x1080', playlist_id || null);
  res.status(201).json({ id: r.lastInsertRowid, token });
});

// PUT /api/screens/:id
router.put('/:id', auth, (req, res) => {
  const { name, description, location, orientation, resolution, playlist_id } = req.body;
  const s = db.prepare('SELECT * FROM screens WHERE id=?').get(req.params.id);
  if (!s) return res.status(404).json({ error: 'Não encontrado' });
  db.prepare(`UPDATE screens SET name=?, description=?, location=?, orientation=?, resolution=?, playlist_id=?, updated_at=datetime("now") WHERE id=?`)
    .run(name || s.name, description ?? s.description, location ?? s.location,
      orientation || s.orientation, resolution || s.resolution, playlist_id ?? s.playlist_id, req.params.id);
  res.json({ ok: true });
});

// POST /api/screens/:id/regenerate-token
router.post('/:id/regenerate-token', auth, (req, res) => {
  const token = uuidv4();
  db.prepare('UPDATE screens SET token=?, updated_at=datetime("now") WHERE id=?').run(token, req.params.id);
  res.json({ token });
});

// DELETE /api/screens/:id
router.delete('/:id', auth, (req, res) => {
  db.prepare('DELETE FROM screens WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

// --- Player API (no auth, uses screen token) ---

// GET /api/screens/player/:token/playlist
// Called by the TV player to fetch its current playlist
router.get('/player/:token/playlist', (req, res) => {
  const screen = db.prepare('SELECT * FROM screens WHERE token=?').get(req.params.token);
  if (!screen) return res.status(404).json({ error: 'Tela não encontrada' });

  // Update last_seen and status
  db.prepare('UPDATE screens SET last_seen=datetime("now"), status="online", updated_at=datetime("now") WHERE id=?').run(screen.id);

  // Check for active schedule first
  const now = new Date();
  const dayMap = ['sun','mon','tue','wed','thu','fri','sat'];
  const today = dayMap[now.getDay()];
  const timeStr = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;

  const schedules = db.prepare(`
    SELECT * FROM schedules WHERE screen_id=? AND active=1
    ORDER BY priority DESC
  `).all(screen.id);

  let playlistId = screen.playlist_id;

  for (const sch of schedules) {
    const days = JSON.parse(sch.days || '[]');
    if (days.includes(today) && timeStr >= sch.start_time && timeStr <= sch.end_time) {
      playlistId = sch.playlist_id;
      break;
    }
  }

  if (!playlistId) return res.json({ screen, playlist: null, items: [] });

  const playlist = db.prepare('SELECT * FROM playlists WHERE id=?').get(playlistId);
  if (!playlist) return res.json({ screen, playlist: null, items: [] });

  const items = db.prepare(`
    SELECT pi.*, m.name as media_name, m.type as media_type, m.url as media_url,
           m.filename as media_filename, m.mime_type
    FROM playlist_items pi
    LEFT JOIN media m ON pi.media_id = m.id
    WHERE pi.playlist_id = ?
    ORDER BY pi.position ASC
  `).all(playlistId);

  res.json({ screen, playlist, items });
});

// GET /api/screens/player/:token/content/:itemId
router.get('/player/:token/content/:itemId', (req, res) => {
  const screen = db.prepare('SELECT * FROM screens WHERE token=?').get(req.params.token);
  if (!screen) return res.status(404).json({ error: 'Tela não encontrada' });
  const item = db.prepare(`
    SELECT pi.*, m.name as media_name, m.type as media_type, m.url as media_url,
           m.filename as media_filename, m.mime_type, m.content
    FROM playlist_items pi
    LEFT JOIN media m ON pi.media_id = m.id
    WHERE pi.id = ?
  `).get(req.params.itemId);
  if (!item) return res.status(404).json({ error: 'Item não encontrado' });
  res.json(item);
});

// POST /api/screens/player/:token/heartbeat
router.post('/player/:token/heartbeat', (req, res) => {
  const screen = db.prepare('SELECT * FROM screens WHERE token=?').get(req.params.token);
  if (!screen) return res.status(404).json({ error: 'Tela não encontrada' });
  db.prepare('UPDATE screens SET last_seen=datetime("now"), status="online" WHERE id=?').run(screen.id);
  res.json({ ok: true });
});

// GET /api/screens - logs
router.get('/:id/logs', auth, (req, res) => {
  const logs = db.prepare('SELECT * FROM screen_logs WHERE screen_id=? ORDER BY id DESC LIMIT 100').all(req.params.id);
  res.json(logs);
});

module.exports = router;
