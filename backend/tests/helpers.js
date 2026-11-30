const request = require('supertest');
const JSZip = require('jszip');
const app = require('../app');

let userCounter = 0;

async function registerUser(overrides = {}) {
  userCounter += 1;
  const email = overrides.email || `tester${Date.now()}-${userCounter}@example.com`;
  const password = overrides.password || 'Password123';
  const response = await request(app)
    .post('/api/auth/register')
    .send({ name: overrides.name || 'Test Engineer', email, password });

  if (response.status !== 201) {
    throw new Error(`Registration failed: ${response.status} ${JSON.stringify(response.body)}`);
  }

  return {
    user: response.body.data.user,
    token: response.body.data.token,
    email,
    password,
    auth: { Authorization: `Bearer ${response.body.data.token}` }
  };
}

const fixtureFiles = {
  'package.json': JSON.stringify(
    {
      name: 'fixture-mern-app',
      version: '1.0.0',
      dependencies: {
        express: '^4.19.0',
        mongoose: '^8.0.0',
        react: '^18.2.0',
        'react-router-dom': '^6.20.0',
        jsonwebtoken: '^9.0.0',
        bcryptjs: '^2.4.3',
        helmet: '^7.1.0',
        cors: '^2.8.5',
        'express-rate-limit': '^7.1.0'
      },
      devDependencies: { jest: '^29.7.0' }
    },
    null,
    2
  ),
  'server.js': `const app = require('./backend/app');\n\nconst port = process.env.PORT || 4000;\napp.listen(port, () => console.log('listening'));\n`,
  'backend/app.js': `const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const authRoutes = require('./routes/authRoutes');
const { protect } = require('./middleware/auth');

const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(rateLimit({ windowMs: 60000, limit: 60 }));

app.use('/api/auth', authRoutes);
app.get('/api/profile', protect, (req, res) => res.json({ user: req.user }));

module.exports = app;
`,
  'backend/routes/authRoutes.js': `const express = require('express');
const { login, register } = require('../controllers/authController');

const router = express.Router();
router.post('/register', register);
router.post('/login', login);

module.exports = router;
`,
  'backend/controllers/authController.js': `const jwt = require('jsonwebtoken');
const User = require('../models/User');

async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user) return res.status(401).json({ message: 'Invalid credentials' });
  const valid = await user.comparePassword(password);
  if (!valid) return res.status(401).json({ message: 'Invalid credentials' });
  const token = jwt.sign({ sub: user._id }, process.env.JWT_SECRET);
  return res.json({ token, user: { id: user._id, email: user.email } });
}

async function register(req, res) {
  const { email, password } = req.body;
  const user = await User.create({ email, passwordHash: password });
  return res.status(201).json({ id: user._id });
}

module.exports = { login, register };
`,
  'backend/middleware/auth.js': `const jwt = require('jsonwebtoken');

function protect(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return res.status(401).json({ message: 'Missing token' });
  try {
    req.user = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    return next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid token' });
  }
}

module.exports = { protect };
`,
  'backend/models/User.js': `const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  createdAt: { type: Date, default: Date.now }
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.passwordHash);
};

module.exports = mongoose.model('User', userSchema);
`,
  'backend/models/Repository.js': `const mongoose = require('mongoose');

const repositorySchema = new mongoose.Schema({
  name: { type: String, required: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  isPrivate: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Repository', repositorySchema);
`,
  'frontend/src/App.jsx': `import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Login from './pages/Login';
import Navbar from './components/Navbar';

export default function App() {
  return (
    <div>
      <Navbar />
      <Routes>
        <Route path="/login" element={<Login />} />
      </Routes>
    </div>
  );
}
`,
  'frontend/src/pages/Login.jsx': `import React, { useState } from 'react';
import api from '../services/api';

export default function Login() {
  const [email, setEmail] = useState('');
  const submit = async (event) => {
    event.preventDefault();
    const response = await api.post('/auth/login', { email });
    console.log(response.data);
  };
  return <form onSubmit={submit}><input value={email} onChange={(e) => setEmail(e.target.value)} /></form>;
}
`,
  'frontend/src/services/api.js': `import axios from 'axios';

const api = axios.create({ baseURL: '/api' });
export default api;
`,
  'frontend/src/components/Navbar.jsx': `import React from 'react';

export default function Navbar() {
  return <nav>Fixture App</nav>;
}
`,
  'README.md': '# Fixture MERN App\n\nA small repository used to validate CodeMind AI indexing.\n',
  '.env.example': 'PORT=4000\nJWT_SECRET=replace-me\n',
  'node_modules/ignored-package/index.js': 'module.exports = "this file must be ignored";',
  'frontend/src/App.test.jsx': `import App from './App';\ntest('renders', () => expect(App).toBeDefined());\n`
};

async function createProjectZip(extraFiles = {}) {
  const zip = new JSZip();
  for (const [path, content] of Object.entries({ ...fixtureFiles, ...extraFiles })) {
    zip.file(path, content);
  }
  return zip.generateAsync({ type: 'nodebuffer' });
}

async function createZipRepository(user, overrides = {}) {
  const name = overrides.name || `Fixture ${Date.now()}-${Math.random().toString(16).slice(2, 7)}`;
  const created = await request(app)
    .post('/api/repositories')
    .set(user.auth)
    .send({ name, description: 'Test fixture repository', source: 'zip' });

  if (created.status !== 201) {
    throw new Error(`Repository creation failed: ${created.status} ${JSON.stringify(created.body)}`);
  }

  const repository = created.body.data.repository;
  const buffer = await createProjectZip(overrides.files);
  const upload = await request(app)
    .post(`/api/repositories/${repository._id}/upload`)
    .set(user.auth)
    .attach('file', buffer, 'fixture.zip');

  if (upload.status !== 202) {
    throw new Error(`Upload failed: ${upload.status} ${JSON.stringify(upload.body)}`);
  }

  return { repository: upload.body.data.repository, upload };
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForIndex(repositoryId, auth, timeoutMs = 90000) {
  const startedAt = Date.now();
  let last = null;
  while (Date.now() - startedAt < timeoutMs) {
    const response = await request(app)
      .get(`/api/repositories/${repositoryId}/index-status`)
      .set(auth);
    last = response.body?.data;
    if (last?.status === 'ready') return last;
    if (last?.status === 'failed') {
      throw new Error(`Indexing failed: ${last.errorMessage}`);
    }
    await delay(200);
  }
  throw new Error(`Indexing timed out. Last status: ${JSON.stringify(last)}`);
}

async function createIndexedRepository(user, overrides = {}) {
  const { repository } = await createZipRepository(user, overrides);
  const status = await waitForIndex(repository._id, user.auth);
  return { repository: { ...repository, ...status }, status };
}

module.exports = {
  app,
  request,
  registerUser,
  createProjectZip,
  createZipRepository,
  createIndexedRepository,
  waitForIndex,
  fixtureFiles,
  delay
};
