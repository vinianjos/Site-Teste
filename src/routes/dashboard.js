const express = require('express');
const router = express.Router();
const db = require('../database');
const auth = require('../middleware/auth');

// GET /api/dashboard/stats
router.get('/stats', auth, (req, res) => {
  const screens = db.prepare('SELECT COUNT(*) as total FROM screens').get().total;
  const online = db.prepare("SELECT COUNT(*) as total FROM screens WHERE status='online'").get().total;
  const playlists = db.prepare('SELECT COUNT(*) as total FROM playlists').get().total;
  const media = db.prepare('SELECT COUNT(*) as total FROM media').get().total;
  const schedules = db.prepare('SELECT COUNT(*) as total FROM schedules WHERE active=1').get().total;

  // Storage used
  const storage = db.prepare('SELECT COALESCE(SUM(size),0) as total FROM media').get().total;

  // Recent screens
  const recentScreens = db.prepare(`
    SELECT s.id, s.name, s.status, s.location, s.last_seen, p.name as playlist_name
    FROM screens s LEFT JOIN playlists p ON s.playlist_id=p.id
    ORDER BY s.last_seen DESC LIMIT 5
  `).all();

  res.json({ screens, online, playlists, media, schedules, storage, recentScreens });
});

module.exports = router;
