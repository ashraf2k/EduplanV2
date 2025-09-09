// Simple Node.js flat-file backend for EduPlan
// Stores users and plans in JSON files located in the same folder.
// Run: npm install express cors bcryptjs jsonwebtoken
// Then: node server.js

const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret';

const DATA_DIR = __dirname; // same folder
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const PLANS_FILE = path.join(DATA_DIR, 'plans.json');
const LOGS_FILE = path.join(DATA_DIR, 'logs.json');

app.use(cors());
app.use(express.json({ limit:'1mb' }));
app.use(express.static(DATA_DIR)); // serve index.html, etc.

function readJson(file, fallback) {
  try {
    if (!fs.existsSync(file)) return fallback;
    const raw = fs.readFileSync(file, 'utf-8');
    return raw.trim() ? JSON.parse(raw) : fallback;
  } catch (e) {
    console.error('readJson error', file, e);
    return fallback;
  }
}

function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8');
}

function ensureFiles() {
  if (!fs.existsSync(USERS_FILE)) writeJson(USERS_FILE, []);
  if (!fs.existsSync(PLANS_FILE)) writeJson(PLANS_FILE, []);
  if (!fs.existsSync(LOGS_FILE)) writeJson(LOGS_FILE, []);

  // Seed admin if not present
  const users = readJson(USERS_FILE, []);
  if (!users.some(u => u.role === 'admin')) {
    const hash = bcrypt.hashSync('Admin@123', 10);
    users.push({ username:'admin', passwordHash:hash, role:'admin', createdAt:new Date().toISOString() });
    writeJson(USERS_FILE, users);
    console.log('Seeded default admin (admin / Admin@123). Please change the password!');
  }
}
ensureFiles();

function auth(requiredRole=null) {
  return (req,res,next)=>{
    const h = req.headers['authorization']||'';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token) return res.status(401).send('Missing token');
    try{
      const payload = jwt.verify(token, JWT_SECRET);
      req.user = payload;
      if (requiredRole && req.user.role !== requiredRole) return res.status(403).send('Forbidden');
      next();
    }catch(e){ return res.status(401).send('Invalid token'); }
  }
}

// Register (teachers self-register)
app.post('/api/register', (req,res)=>{
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).send('Username & password required');
  if (String(username).length < 3) return res.status(400).send('Username too short');
  if (String(password).length < 6) return res.status(400).send('Password too short');
  const users = readJson(USERS_FILE, []);
  if (users.find(u => u.username === username)) return res.status(400).send('Username already exists');
  const passwordHash = bcrypt.hashSync(password, 10);
  users.push({ username, passwordHash, role:'teacher', createdAt: new Date().toISOString() });
  writeJson(USERS_FILE, users);
  res.json({ ok:true });
});

// Login
app.post('/api/login', (req,res)=>{
  const { username, password } = req.body || {};
  const users = readJson(USERS_FILE, []);
  const user = users.find(u => u.username === username);
  if (!user) return res.status(400).send('Invalid credentials');
  if (!bcrypt.compareSync(password, user.passwordHash)) return res.status(400).send('Invalid credentials');
  const token = jwt.sign({ username:user.username, role:user.role }, JWT_SECRET, { expiresIn: '12h' });
  res.json({ token, user: { username:user.username, role:user.role } });
});

// Get current user
app.get('/api/me', auth(), (req,res)=>{
  res.json({ user: req.user });
});

// Create/Update Plan (teacher/admin)
app.post('/api/plan', auth(), (req,res)=>{
  const { class: cls, week, mon='', tue='', wed='', thu='', fri='', byAdmin=false } = req.body || {};
  if (!cls || !week) return res.status(400).send('Class and week are required');
  const plans = readJson(PLANS_FILE, []);
  const idx = plans.findIndex(p => p.class == cls && p.week == week);
  const now = new Date().toISOString();
  const plan = { class:String(cls), week:String(week), mon, tue, wed, thu, fri };
  const meta = { teacher: req.user.username, updatedAt: now };
  if (idx >= 0) {
    plans[idx] = { ...plans[idx], ...plan, __meta: meta };
  } else {
    plans.push({ ...plan, __meta: meta });
  }
  writeJson(PLANS_FILE, plans);

  const logs = readJson(LOGS_FILE, []);
  logs.push({ timestamp: now, teacher: req.user.username, class:String(cls), week:String(week), action: byAdmin ? 'admin-save' : 'teacher-save' });
  writeJson(LOGS_FILE, logs);

  res.json({ ok:true });
});

// Get plan (public: parents)
app.get('/api/plan', (req,res)=>{
  const cls = req.query.class;
  const week = req.query.week;
  if (!cls || !week) return res.status(400).send('class & week required');
  const plans = readJson(PLANS_FILE, []);
  const match = plans.find(p => p.class == cls && p.week == week);
  if (!match) return res.json({ plan: null });
  res.json({ plan: { class:match.class, week:match.week, mon:match.mon, tue:match.tue, wed:match.wed, thu:match.thu, fri:match.fri }, meta: match.__meta || {} });
});

// Admin: list users
app.get('/api/users', auth('admin'), (req,res)=>{
  const users = readJson(USERS_FILE, []);
  res.json({ users: users.map(u => ({ username:u.username, role:u.role, createdAt:u.createdAt })) });
});

// Admin: report
app.get('/api/report', auth('admin'), (req,res)=>{
  const logs = readJson(LOGS_FILE, []);
  // Newest first
  logs.sort((a,b)=> (new Date(b.timestamp)) - (new Date(a.timestamp)) );
  res.json({ logs });
});

app.listen(PORT, ()=>{
  console.log('EduPlan server running on http://localhost:' + PORT);
});
