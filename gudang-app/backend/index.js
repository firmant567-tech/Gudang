const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('./db');
const http = require('http');
const { Server } = require('socket.io');

const SECRET = process.env.JWT_SECRET || 'gudang_secret_change_me';
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json());

io.on('connection', (socket) => {
  console.log('socket connected', socket.id);
});

function authMiddleware(req, res, next) {
  const h = req.headers.authorization;
  if (!h) return res.status(401).json({ error: 'No token' });
  const token = h.split(' ')[1];
  try {
    const payload = jwt.verify(token, SECRET);
    req.user = payload;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

app.post('/api/register', async (req, res) => {
  const { username, password, full_name } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'username/password required' });
  const hash = await bcrypt.hash(password, 10);
  try {
    const stmt = db.prepare('INSERT INTO users (username, password_hash, full_name) VALUES (?, ?, ?)');
    const info = stmt.run(username, hash, full_name || null);
    res.json({ id: info.lastInsertRowid, username });
  } catch (e) {
    res.status(400).json({ error: 'username taken' });
  }
});

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  const row = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!row) return res.status(401).json({ error: 'Invalid' });
  const ok = await bcrypt.compare(password, row.password_hash);
  if (!ok) return res.status(401).json({ error: 'Invalid' });
  const token = jwt.sign({ id: row.id, username: row.username }, SECRET, { expiresIn: '8h' });
  res.json({ token, user: { id: row.id, username: row.username, full_name: row.full_name } });
});

app.get('/api/parts', authMiddleware, (req, res) => {
  const rows = db.prepare('SELECT * FROM parts ORDER BY name').all();
  res.json(rows);
});

app.post('/api/parts', authMiddleware, (req, res) => {
  const { code, name, stock = 0, min_stock = 0, unit = 'pcs' } = req.body;
  try {
    const stmt = db.prepare('INSERT INTO parts (code, name, stock, min_stock, unit, last_updated) VALUES (?, ?, ?, ?, ?, datetime("now"))');
    const info = stmt.run(code, name, stock, min_stock, unit);
    const part = db.prepare('SELECT * FROM parts WHERE id = ?').get(info.lastInsertRowid);
    io.emit('parts:update', part);
    res.json(part);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.put('/api/parts/:id', authMiddleware, (req, res) => {
  const id = req.params.id;
  const { name, min_stock, unit } = req.body;
  db.prepare('UPDATE parts SET name = ?, min_stock = ?, unit = ?, last_updated = datetime("now") WHERE id = ?').run(name, min_stock, unit, id);
  const part = db.prepare('SELECT * FROM parts WHERE id = ?').get(id);
  io.emit('parts:update', part);
  res.json(part);
});

app.post('/api/movements', authMiddleware, (req, res) => {
  const { part_id, qty, type, note } = req.body;
  if (!['in', 'out'].includes(type)) return res.status(400).json({ error: 'type must be in/out' });
  const part = db.prepare('SELECT * FROM parts WHERE id = ?').get(part_id);
  if (!part) return res.status(404).json({ error: 'part not found' });
  const newStock = type === 'in' ? part.stock + Math.abs(qty) : part.stock - Math.abs(qty);
  if (newStock < 0) return res.status(400).json({ error: 'Not enough stock' });
  const t = db.transaction(() => {
    db.prepare('INSERT INTO movements (part_id, qty, type, note) VALUES (?, ?, ?, ?)').run(part_id, qty, type, note || null);
    db.prepare('UPDATE parts SET stock = ?, last_updated = datetime("now") WHERE id = ?').run(newStock, part_id);
  });
  t();
  const updated = db.prepare('SELECT * FROM parts WHERE id = ?').get(part_id);
  io.emit('parts:update', updated);
  if (updated.stock <= (updated.min_stock || 0)) {
    io.emit('alert:low_stock', { part: updated });
  }
  res.json({ success: true, part: updated });
});

app.get('/api/parts/:id/movements', authMiddleware, (req, res) => {
  const id = req.params.id;
  const rows = db.prepare('SELECT * FROM movements WHERE part_id = ? ORDER BY created_at DESC').all(id);
  res.json(rows);
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => console.log('Server listening on', PORT));
