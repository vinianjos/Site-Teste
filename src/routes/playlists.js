const express = require('express');
const router = express.Router();
const db = require('../database');
const auth = require('../middleware/auth');

// GET /api/playlists
router.get('/', auth, (req, res) => {
  const playlists = db.prepare(`
    SELECT p.*, u.name as creator,
      (SELECT COUNT(*) FROM playlist_items pi WHERE pi.playlist_id = p.id) as item_count
    FROM playlists p LEFT JOIN users u ON p.user_id = u.id
    ORDER BY p.id DESC
  `).all();
  res.json(playlists);
});

// GET /api/playlists/:id
router.get('/:id', auth, (req, res) => {
  const pl = db.prepare('SELECT * FROM playlists WHERE id=?').get(req.params.id);
  if (!pl) return res.status(404).json({ error: 'Não encontrada' });
  const items = db.prepare(`
    SELECT pi.*, m.name as media_name, m.type as media_type, m.url as media_url,
           m.filename as media_filename, m.mime_type
    FROM playlist_items pi
    LEFT JOIN media m ON pi.media_id = m.id
    WHERE pi.playlist_id = ?
    ORDER BY pi.position ASC
  `).all(req.params.id);
  res.json({ ...pl, items });
});

// POST /api/playlists
router.post('/', auth, (req, res) => {
  const { name, description, loop_mode, shuffle } = req.body;
  if (!name) return res.status(400).json({ error: 'Nome obrigatório' });
  const r = db.prepare('INSERT INTO playlists (name, description, loop_mode, shuffle, user_id) VALUES (?,?,?,?,?)')
    .run(name, description || '', loop_mode !== false ? 1 : 0, shuffle ? 1 : 0, req.user.id);
  res.status(201).json({ id: r.lastInsertRowid });
});

// PUT /api/playlists/:id
router.put('/:id', auth, (req, res) => {
  const { name, description, loop_mode, shuffle } = req.body;
  const pl = db.prepare('SELECT * FROM playlists WHERE id=?').get(req.params.id);
  if (!pl) return res.status(404).json({ error: 'Não encontrada' });
  db.prepare('UPDATE playlists SET name=?, description=?, loop_mode=?, shuffle=?, updated_at=datetime("now") WHERE id=?')
    .run(name || pl.name, description ?? pl.description, loop_mode !== undefined ? (loop_mode ? 1 : 0) : pl.loop_mode,
      shuffle !== undefined ? (shuffle ? 1 : 0) : pl.shuffle, req.params.id);
  res.json({ ok: true });
});

// PUT /api/playlists/:id/items  (replace all items)
router.put('/:id/items', auth, (req, res) => {
  const { items } = req.body;
  if (!Array.isArray(items)) return res.status(400).json({ error: 'items deve ser um array' });
  const pl = db.prepare('SELECT * FROM playlists WHERE id=?').get(req.params.id);
  if (!pl) return res.status(404).json({ error: 'Não encontrada' });

  const replaceItems = db.transaction((plId, itemList) => {
    db.prepare('DELETE FROM playlist_items WHERE playlist_id=?').run(plId);
    const ins = db.prepare(`INSERT INTO playlist_items (playlist_id, media_id, type, content, duration, position, transition)
      VALUES (?,?,?,?,?,?,?)`);
    itemList.forEach((item, idx) => {
      ins.run(plId, item.media_id || null, item.type || 'media',
        item.content ? JSON.stringify(item.content) : null,
        parseInt(item.duration) || 10, idx, item.transition || 'fade');
    });
  });
  replaceItems(req.params.id, items);
  res.json({ ok: true });
});

// POST /api/playlists/:id/items
router.post('/:id/items', auth, (req, res) => {
  const { media_id, type, content, duration, transition } = req.body;
  const pl = db.prepare('SELECT * FROM playlists WHERE id=?').get(req.params.id);
  if (!pl) return res.status(404).json({ error: 'Não encontrada' });
  const maxPos = db.prepare('SELECT MAX(position) as mp FROM playlist_items WHERE playlist_id=?').get(req.params.id);
  const pos = (maxPos?.mp ?? -1) + 1;
  const r = db.prepare(`INSERT INTO playlist_items (playlist_id, media_id, type, content, duration, position, transition)
    VALUES (?,?,?,?,?,?,?)`)
    .run(req.params.id, media_id || null, type || 'media',
      content ? JSON.stringify(content) : null, parseInt(duration) || 10, pos, transition || 'fade');
  res.status(201).json({ id: r.lastInsertRowid });
});

// DELETE /api/playlists/:id/items/:itemId
router.delete('/:id/items/:itemId', auth, (req, res) => {
  db.prepare('DELETE FROM playlist_items WHERE id=? AND playlist_id=?').run(req.params.itemId, req.params.id);
  res.json({ ok: true });
});

// DELETE /api/playlists/:id
router.delete('/:id', auth, (req, res) => {
  db.prepare('DELETE FROM playlists WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
