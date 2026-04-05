const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../database');
const auth = require('../middleware/auth');

// GET /api/users
router.get('/', auth, auth.adminOnly, (req, res) => {
  const users = db.prepare('SELECT id, name, email, role, created_at FROM users ORDER BY id DESC').all();
  res.json(users);
});

// POST /api/users
router.post('/', auth, auth.adminOnly, (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Campos obrigatórios: name, email, password' });
  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (exists) return res.status(409).json({ error: 'Email já cadastrado' });
  const hash = bcrypt.hashSync(password, 10);
  const r = db.prepare('INSERT INTO users (name, email, password, role) VALUES (?,?,?,?)').run(name, email, hash, role || 'editor');
  res.status(201).json({ id: r.lastInsertRowid });
});

// PUT /api/users/:id
router.put('/:id', auth, (req, res) => {
  const id = parseInt(req.params.id);
  if (req.user.role !== 'admin' && req.user.id !== id) return res.status(403).json({ error: 'Sem permissão' });
  const { name, email, password, role } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
  const newPassword = password ? bcrypt.hashSync(password, 10) : user.password;
  const newRole = req.user.role === 'admin' ? (role || user.role) : user.role;
  db.prepare('UPDATE users SET name=?, email=?, password=?, role=?, updated_at=datetime("now") WHERE id=?')
    .run(name || user.name, email || user.email, newPassword, newRole, id);
  res.json({ ok: true });
});

// DELETE /api/users/:id
router.delete('/:id', auth, auth.adminOnly, (req, res) => {
  const id = parseInt(req.params.id);
  if (id === req.user.id) return res.status(400).json({ error: 'Não pode remover a si mesmo' });
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  res.json({ ok: true });
});

module.exports = router;
