const express = require('express');
const router = express.Router();
const db = require('../database');
const auth = require('../middleware/auth');

// GET /api/schedules
router.get('/', auth, (req, res) => {
  const { screen_id } = req.query;
  let sql = `
    SELECT sc.*, s.name as screen_name, p.name as playlist_name
    FROM schedules sc
    LEFT JOIN screens s ON sc.screen_id = s.id
    LEFT JOIN playlists p ON sc.playlist_id = p.id
    WHERE 1=1
  `;
  const params = [];
  if (screen_id) { sql += ' AND sc.screen_id = ?'; params.push(screen_id); }
  sql += ' ORDER BY sc.id DESC';
  res.json(db.prepare(sql).all(...params));
});

// GET /api/schedules/:id
router.get('/:id', auth, (req, res) => {
  const s = db.prepare(`
    SELECT sc.*, s.name as screen_name, p.name as playlist_name
    FROM schedules sc
    LEFT JOIN screens s ON sc.screen_id = s.id
    LEFT JOIN playlists p ON sc.playlist_id = p.id
    WHERE sc.id=?`).get(req.params.id);
  if (!s) return res.status(404).json({ error: 'Não encontrado' });
  res.json(s);
});

// POST /api/schedules
router.post('/', auth, (req, res) => {
  const { name, screen_id, playlist_id, start_time, end_time, days, priority } = req.body;
  if (!name || !screen_id || !playlist_id || !start_time || !end_time)
    return res.status(400).json({ error: 'Campos obrigatórios: name, screen_id, playlist_id, start_time, end_time' });
  const r = db.prepare(`INSERT INTO schedules (name, screen_id, playlist_id, start_time, end_time, days, priority)
    VALUES (?,?,?,?,?,?,?)`)
    .run(name, screen_id, playlist_id, start_time, end_time,
      JSON.stringify(days || ['mon','tue','wed','thu','fri']), priority || 0);
  res.status(201).json({ id: r.lastInsertRowid });
});

// PUT /api/schedules/:id
router.put('/:id', auth, (req, res) => {
  const s = db.prepare('SELECT * FROM schedules WHERE id=?').get(req.params.id);
  if (!s) return res.status(404).json({ error: 'Não encontrado' });
  const { name, screen_id, playlist_id, start_time, end_time, days, priority, active } = req.body;
  db.prepare(`UPDATE schedules SET name=?, screen_id=?, playlist_id=?, start_time=?, end_time=?,
    days=?, priority=?, active=?, updated_at=datetime("now") WHERE id=?`)
    .run(name || s.name, screen_id || s.screen_id, playlist_id || s.playlist_id,
      start_time || s.start_time, end_time || s.end_time,
      days ? JSON.stringify(days) : s.days, priority ?? s.priority,
      active !== undefined ? (active ? 1 : 0) : s.active, req.params.id);
  res.json({ ok: true });
});

// DELETE /api/schedules/:id
router.delete('/:id', auth, (req, res) => {
  db.prepare('DELETE FROM schedules WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
