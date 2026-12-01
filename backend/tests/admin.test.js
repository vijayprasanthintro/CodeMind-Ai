const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { app, request, registerUser } = require('./helpers');
const env = require('../config/env');
const { cookieOptions } = require('../utils/token');
const { rateLimits } = require('../middleware/rateLimiters');
const User = require('../models/User');
const Repository = require('../models/Repository');
const RepositoryFile = require('../models/RepositoryFile');
const CodeChunk = require('../models/CodeChunk');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const TestPlan = require('../models/TestPlan');
const ArchitectureReport = require('../models/ArchitectureReport');
const UserSettings = require('../models/UserSettings');
const ActivityEvent = require('../models/ActivityEvent');
const AdminAuditLog = require('../models/AdminAuditLog');

async function makeAdmin(user) {
  await User.updateOne({ _id: user.user.id }, { $set: { role: 'admin' } });
  return user;
}

async function createRepository(owner, overrides = {}) {
  const name = overrides.name || `Fixture ${new mongoose.Types.ObjectId()}`;
  return Repository.create({
    owner: owner.user ? owner.user.id : owner,
    name,
    nameKey: name.toLowerCase(),
    description: overrides.description || '',
    source: overrides.source || 'zip',
    status: overrides.status || 'pending',
    github: overrides.github,
    indexProgress: overrides.indexProgress || { phase: 'pending', percent: 0 },
    errorMessage: overrides.errorMessage || '',
    archived: overrides.archived === true
  });
}

function expectNoSecrets(payload) {
  const serialized = JSON.stringify(payload);
  for (const secret of [env.jwtSecret, env.mongoUri, env.encryptionKey, process.env.GITHUB_CLIENT_SECRET]) {
    expect(serialized).not.toContain(secret);
  }
}

describe('Admin APIs', () => {
  test('blocks non-admins and anonymous callers on every admin route', async () => {
    const regular = await registerUser();
    const target = await registerUser();

    const cases = [
      ['get', '/api/admin/session'],
      ['get', '/api/admin/summary'],
      ['get', '/api/admin/ai-usage'],
      ['get', '/api/admin/system/health'],
      ['get', '/api/admin/security'],
      ['get', '/api/admin/analytics'],
      ['get', '/api/admin/settings'],
      ['get', '/api/admin/projects'],
      ['get', `/api/admin/projects/${target.user.id}`],
      ['patch', `/api/admin/projects/${target.user.id}`, { archived: true }],
      ['get', '/api/admin/analysis'],
      ['get', '/api/admin/users'],
      ['get', `/api/admin/users/${target.user.id}`],
      ['patch', `/api/admin/users/${target.user.id}`, { role: 'admin' }],
      ['delete', `/api/admin/users/${target.user.id}`, { confirm: 'DELETE' }],
      ['get', '/api/admin/activity'],
      ['get', '/api/admin/audit-logs'],
      ['get', '/api/admin/design'],
      ['put', '/api/admin/design', { preset: 'obsidian-glass' }],
      ['post', '/api/admin/design/reset']
    ];

    for (const [method, path, body] of cases) {
      let call = request(app)[method](path).set(regular.auth);
      if (body) call = call.send(body);
      const result = await call;
      expect(result.status).toBe(403);
      expect(result.body.success).toBe(false);
      expect(result.body.error.code).toBe('FORBIDDEN');
    }

    const anonymous = await request(app).get('/api/admin/summary');
    expect(anonymous.status).toBe(401);
    expect(anonymous.body.error.code).toBe('UNAUTHORIZED');

    const unchanged = await User.findById(target.user.id);
    expect(unchanged.role).toBe('user');
  });

  test('session endpoint confirms the current admin from MongoDB', async () => {
    const admin = await makeAdmin(await registerUser());

    const session = await request(app).get('/api/admin/session').set(admin.auth);
    expect(session.status).toBe(200);
    expect(session.body.data.user.role).toBe('admin');
    expect(session.body.data.user.passwordHash).toBeUndefined();
  });

  test('lets an admin read a real platform summary, users, detail, activity and audit logs', async () => {
    const admin = await makeAdmin(await registerUser());
    const target = await registerUser();
    await registerUser();

    const created = await request(app)
      .post('/api/repositories')
      .set(target.auth)
      .send({ name: 'Admin Visible Repository', source: 'zip' });
    expect(created.status).toBe(201);

    const summary = await request(app).get('/api/admin/summary').set(admin.auth);
    expect(summary.status).toBe(200);
    expect(summary.body.data.users).toMatchObject({ total: 3, active: 3, new30d: 3 });
    expect(summary.body.data.repositories).toMatchObject({ total: 1 });
    expect(summary.body.data.activityEvents).toBeGreaterThanOrEqual(4);
    expect(summary.body.data.generatedAt).toBeTruthy();

    const users = await request(app).get('/api/admin/users').set(admin.auth);
    expect(users.status).toBe(200);
    expect(users.body.data.pagination).toMatchObject({ page: 1, limit: 20, total: 3, pages: 1 });
    const targetRow = users.body.data.users.find((user) => user.email === target.email);
    expect(targetRow).toMatchObject({ role: 'user', isActive: true, repositoryCount: 1 });
    expect(targetRow.activityCount).toBeGreaterThan(0);

    const filtered = await request(app)
      .get('/api/admin/users')
      .query({ role: 'user', status: 'active', search: target.email.split('@')[0], limit: 10 })
      .set(admin.auth);
    expect(filtered.status).toBe(200);
    expect(filtered.body.data.pagination.total).toBe(1);
    expect(filtered.body.data.users[0].email).toBe(target.email);

    const detail = await request(app).get(`/api/admin/users/${target.user.id}`).set(admin.auth);
    expect(detail.status).toBe(200);
    expect(detail.body.data.user).toMatchObject({
      email: target.email,
      counts: { repositoryCount: 1 }
    });
    expect(detail.body.data.user.recentActivity.some((event) => event.type === 'repository.created')).toBe(true);

    const activity = await request(app).get('/api/admin/activity').set(admin.auth);
    expect(activity.status).toBe(200);
    expect(activity.body.data.events.length).toBeGreaterThan(0);
    expect(activity.body.data.pagination.total).toBeGreaterThanOrEqual(4);
    expect(activity.body.data.range.from).toBeTruthy();

    const logs = await request(app).get('/api/admin/audit-logs').set(admin.auth);
    expect(logs.status).toBe(200);
    expect(logs.body.data.logs).toEqual([]);
    expect(logs.body.data.pagination).toMatchObject({ page: 1, limit: 20, total: 0, pages: 1 });
  });

  test('updates another user role and active state and records an audit log', async () => {
    const admin = await makeAdmin(await registerUser());
    const target = await registerUser();

    const patched = await request(app)
      .patch(`/api/admin/users/${target.user.id}`)
      .set(admin.auth)
      .send({ role: 'admin', isActive: false });
    expect(patched.status).toBe(200);
    expect(patched.body.data.user).toMatchObject({ role: 'admin', email: target.email });

    const stored = await User.findById(target.user.id);
    expect(stored).toMatchObject({ role: 'admin', isActive: false });

    const inactiveAdmins = await request(app)
      .get('/api/admin/users')
      .query({ role: 'admin', status: 'inactive' })
      .set(admin.auth);
    expect(inactiveAdmins.body.data.pagination.total).toBe(1);
    expect(inactiveAdmins.body.data.users[0].email).toBe(target.email);

    const logs = await request(app).get('/api/admin/audit-logs').set(admin.auth);
    expect(logs.status).toBe(200);
    expect(logs.body.data.logs).toHaveLength(1);
    expect(logs.body.data.logs[0]).toMatchObject({
      action: 'user.updated',
      summary: `Updated ${target.email}`,
      metadata: { role: 'admin', isActive: false }
    });
    expect(logs.body.data.logs[0].admin.email).toBe(admin.user.email);
    expect(logs.body.data.logs[0].targetUser.email).toBe(target.email);

    const event = await ActivityEvent.findOne({ type: 'admin.user.updated', user: admin.user.id });
    expect(event).toBeTruthy();
    expect(event.metadata).toMatchObject({ role: 'admin', status: 'false' });
  });

  test('rejects self-demotion and self-deactivation even when another admin exists', async () => {
    const admin = await makeAdmin(await registerUser());
    await makeAdmin(await registerUser());

    const demote = await request(app)
      .patch(`/api/admin/users/${admin.user.id}`)
      .set(admin.auth)
      .send({ role: 'user' });
    expect(demote.status).toBe(400);
    expect(demote.body.error.message).toMatch(/own admin role/i);

    const deactivate = await request(app)
      .patch(`/api/admin/users/${admin.user.id}`)
      .set(admin.auth)
      .send({ isActive: false });
    expect(deactivate.status).toBe(400);
    expect(deactivate.body.error.message).toMatch(/own admin account/i);

    const stored = await User.findById(admin.user.id);
    expect(stored).toMatchObject({ role: 'admin', isActive: true });
  });

  test('keeps the sole active admin in place and does not audit rejected changes', async () => {
    const admin = await makeAdmin(await registerUser());

    const demote = await request(app)
      .patch(`/api/admin/users/${admin.user.id}`)
      .set(admin.auth)
      .send({ role: 'user' });
    expect(demote.status).toBe(400);

    const deactivate = await request(app)
      .patch(`/api/admin/users/${admin.user.id}`)
      .set(admin.auth)
      .send({ isActive: false });
    expect(deactivate.status).toBe(400);

    const stored = await User.findById(admin.user.id);
    expect(stored).toMatchObject({ role: 'admin', isActive: true });

    const logs = await request(app).get('/api/admin/audit-logs').set(admin.auth);
    expect(logs.body.data.logs).toEqual([]);
  });

  test('aggregates only persisted AI usage records without exposing credentials', async () => {
    const admin = await makeAdmin(await registerUser());
    const user = await registerUser();
    const repository = await createRepository(user, { status: 'ready' });
    const conversation = await Conversation.create({
      user: user.user.id,
      repository: repository._id
    });
    const day1 = new Date('2026-01-01T10:00:00.000Z');
    const day2 = new Date('2026-01-02T10:00:00.000Z');
    const day3 = new Date('2026-01-03T10:00:00.000Z');

    await Message.create([
      {
        conversation: conversation._id,
        user: user.user.id,
        repository: repository._id,
        role: 'user',
        content: 'question'
      },
      {
        conversation: conversation._id,
        user: user.user.id,
        repository: repository._id,
        role: 'assistant',
        content: 'answer',
        provider: 'openai',
        model: 'gpt-4o-mini',
        latencyMs: 200,
        tokenUsage: { prompt: 100, completion: 50, total: 150 },
        createdAt: day1
      }
    ]);

    await TestPlan.create({
      repository: repository._id,
      user: user.user.id,
      filePath: 'server.js',
      generatedBy: 'ai',
      status: 'generated',
      provider: 'openai',
      model: 'gpt-4o-mini',
      latencyMs: 100,
      tokenUsage: { prompt: 40, completion: 20, total: 60 },
      createdAt: day2
    });
    await TestPlan.create({
      repository: repository._id,
      user: user.user.id,
      filePath: 'static.js',
      generatedBy: 'static-analysis',
      provider: 'static',
      createdAt: day2
    });
    await ArchitectureReport.create({
      repository: repository._id,
      user: user.user.id,
      status: 'ready',
      metadata: { provider: 'openai', model: 'gpt-4o', generatedBy: 'ai+static-analysis' },
      createdAt: day2
    });

    await ActivityEvent.create({
      user: user.user.id,
      repository: repository._id,
      category: 'ai',
      type: 'ai.explainFile',
      status: 'failed',
      metadata: { provider: 'anthropic', model: 'claude', durationMs: 75 },
      createdAt: day3
    });
    await ActivityEvent.create({
      user: user.user.id,
      repository: repository._id,
      category: 'ai',
      type: 'ai.conversation.message',
      status: 'success',
      metadata: { provider: 'openai', model: 'gpt-4o-mini' },
      createdAt: new Date(day1.getTime() + 1000)
    });
    await ActivityEvent.create({
      user: user.user.id,
      repository: repository._id,
      category: 'auth',
      type: 'auth.login',
      createdAt: day3
    });

    const response = await request(app).get('/api/admin/ai-usage').set(admin.auth);
    expect(response.status).toBe(200);
    expect(response.body.data.totals).toEqual({
      requests: 4,
      successful: 3,
      failed: 1,
      promptTokens: 140,
      completionTokens: 70,
      totalTokens: 210,
      avgLatencyMs: 125
    });
    expect(response.body.data.byDay).toEqual([
      { date: '2026-01-01', requests: 1, tokens: 150, failures: 0 },
      { date: '2026-01-02', requests: 2, tokens: 60, failures: 0 },
      { date: '2026-01-03', requests: 1, tokens: 0, failures: 1 }
    ]);
    expect(response.body.data.byProvider).toEqual([
      { provider: 'openai', requests: 3, tokens: 210 },
      { provider: 'anthropic', requests: 1, tokens: 0 }
    ]);
    expect(response.body.data.byModel).toEqual([
      { provider: 'openai', model: 'gpt-4o-mini', requests: 2, tokens: 210 },
      { provider: 'openai', model: 'gpt-4o', requests: 1, tokens: 0 },
      { provider: 'anthropic', model: 'claude', requests: 1, tokens: 0 }
    ]);
    expect(response.body.data.byUser).toEqual([
      { userId: user.user.id, name: user.user.name, email: user.email, requests: 4, tokens: 210 }
    ]);
    expect(response.body.data.recent).toHaveLength(4);
    expect(response.body.data.recent[0]).toMatchObject({
      id: expect.any(String),
      source: 'activity',
      user: { id: user.user.id, email: user.email },
      repository: { id: String(repository._id), name: repository.name },
      provider: 'anthropic',
      model: 'claude',
      status: 'failed',
      latencyMs: 75,
      tokens: { prompt: 0, completion: 0, total: 0 }
    });
    expect(response.body.data.recent[0].createdAt).toBeTruthy();
    expectNoSecrets(response.body);
  });

  test('reports real process, Mongoose and indexing health without invented metrics', async () => {
    const admin = await makeAdmin(await registerUser());
    const owner = await registerUser();
    const ready = await createRepository(owner, { status: 'ready' });
    const failed = await createRepository(owner, { status: 'failed', errorMessage: 'index failed' });
    await createRepository(owner, { status: 'indexing' });
    await createRepository(owner, { status: 'ready', archived: true });

    const response = await request(app).get('/api/admin/system/health').set(admin.auth);
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      status: 'degraded',
      database: { status: 'connected', state: 'connected' },
      indexing: { ready: 1, failed: 1, processing: 1, total: 3 },
      environment: 'test',
      version: '1.0.0'
    });
    expect(response.body.data.database.host).toBeTruthy();
    expect(response.body.data.database.host).not.toContain('@');
    expect(response.body.data.uptimeSeconds).toBeGreaterThanOrEqual(0);
    expect(Date.parse(response.body.data.timestamp)).not.toBeNaN();
    expect(response.body.data.memory.rssMb).toBeGreaterThan(0);
    expect(response.body.data.memory.heapUsedMb).toBeGreaterThan(0);
    expect(response.body.data.memory.heapTotalMb).toBeGreaterThanOrEqual(response.body.data.memory.heapUsedMb);
    expectNoSecrets(response.body);

    await Repository.updateOne({ _id: failed._id }, { $set: { status: 'ready', errorMessage: '' } });
    const recovered = await request(app).get('/api/admin/system/health').set(admin.auth);
    expect(recovered.body.data.status).toBe('operational');
    expect(recovered.body.data.indexing).toMatchObject({ ready: 2, failed: 0, processing: 1, total: 3 });
    expect(String(ready._id)).toBeTruthy();
  });

  test('reports security posture from real config and counts without secrets', async () => {
    const admin = await makeAdmin(await registerUser());
    const user = await registerUser();
    const suspended = await registerUser();
    const inactiveAdmin = await makeAdmin(await registerUser());
    await User.updateOne({ _id: suspended.user.id }, { $set: { isActive: false } });
    await User.updateOne({ _id: inactiveAdmin.user.id }, { $set: { isActive: false } });
    await AdminAuditLog.create({
      admin: admin.user.id,
      action: 'user.updated',
      targetUser: user.user.id,
      summary: `Updated ${user.email}`,
      metadata: { isActive: true, role: 'user', jwtSecret: 'must-not-leak' }
    });

    const response = await request(app).get('/api/admin/security').set(admin.auth);
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      passwordHashing: 'bcrypt',
      bcryptRounds: env.bcryptRounds,
      jwt: {
        expiresIn: env.jwtExpiresIn,
        cookieHttpOnly: true,
        cookieSameSite: cookieOptions().sameSite,
        secureCookies: false
      },
      rateLimits,
      corsOrigins: { count: env.corsOrigins.length, list: env.corsOrigins },
      adminAccounts: { total: 2, active: 1, suspended: 1 },
      userAccounts: { total: 2, active: 1, suspended: 1 },
      sessionPolicy: {
        remoteRevocation: false,
        note: 'JWT cookies are cleared on logout; copied tokens expire naturally.'
      }
    });
    expect(response.body.data.recentAdminActions).toHaveLength(1);
    expect(response.body.data.recentAdminActions[0]).toMatchObject({
      action: 'user.updated',
      admin: { email: admin.user.email },
      targetUser: { email: user.email },
      metadata: { isActive: true, role: 'user' }
    });
    expect(response.body.data.recentAdminActions[0].metadata.jwtSecret).toBeUndefined();
    expectNoSecrets(response.body);
  });

  test('serves one real repository detail and archives/restores without deleting data', async () => {
    const admin = await makeAdmin(await registerUser());
    const owner = await registerUser();
    const repository = await createRepository(owner, {
      status: 'indexing',
      errorMessage: '',
      indexProgress: { phase: 'scanning', percent: 40, processed: 2, total: 5, message: 'Scanning files' },
      github: {
        owner: 'acme',
        repo: 'demo',
        fullName: 'acme/demo',
        url: 'https://api.github.com/repos/acme/demo',
        htmlUrl: 'https://github.com/acme/demo',
        branch: 'main',
        defaultBranch: 'main',
        isPrivate: false,
        stars: 12,
        description: 'Demo project',
        lastCommitSha: 'abc123'
      }
    });
    const id = String(repository._id);

    const files = await Promise.all(
      [0, 1].map((index) =>
        RepositoryFile.create({
          repository: repository._id,
          path: `src/file-${index}.js`,
          name: `file-${index}.js`
        })
      )
    );
    await Promise.all(
      [0, 1, 2].map((index) =>
        CodeChunk.create({
          repository: repository._id,
          file: files[0]._id,
          path: `src/file-0.js`,
          chunkIndex: index,
          startLine: index * 10,
          endLine: index * 10 + 9,
          content: 'const value = 1;'
        })
      )
    );
    const conversations = await Promise.all(
      [0, 1, 2, 3].map((index) =>
        Conversation.create({
          user: owner.user.id,
          repository: repository._id,
          title: `Conversation ${index}`
        })
      )
    );
    await Promise.all(
      [0, 1, 2, 3, 4].map((index) =>
        Message.create({
          conversation: conversations[index % conversations.length]._id,
          user: owner.user.id,
          repository: repository._id,
          role: 'user',
          content: `Message ${index}`
        })
      )
    );
    await Promise.all(
      [0, 1, 2, 3, 4, 5].map((index) =>
        TestPlan.create({
          repository: repository._id,
          user: owner.user.id,
          filePath: `test-${index}.js`
        })
      )
    );
    await Promise.all(
      [0, 1, 2, 3, 4, 5, 6].map((index) =>
        ArchitectureReport.create({
          repository: repository._id,
          user: owner.user.id,
          summary: `Report ${index}`
        })
      )
    );

    const detail = await request(app).get(`/api/admin/projects/${id}`).set(admin.auth);
    expect(detail.status).toBe(200);
    expect(detail.body.data.project).toMatchObject({
      id,
      name: repository.name,
      source: 'zip',
      status: 'indexing',
      archived: false,
      owner: { id: owner.user.id, email: owner.email, role: 'user' },
      counts: { files: 2, chunks: 3, conversations: 4, messages: 5, testPlans: 6, architectureReports: 7 },
      indexing: {
        status: 'indexing',
        progress: { phase: 'scanning', percent: 40, processed: 2, total: 5, message: 'Scanning files' },
        error: '',
        lastIndexedAt: null
      },
      github: { fullName: 'acme/demo', htmlUrl: 'https://github.com/acme/demo', isPrivate: false, stars: 12 }
    });
    expect(detail.body.data.project.createdAt).toBeTruthy();
    expect(detail.body.data.project.updatedAt).toBeTruthy();
    expect(detail.body.data.project.localPath).toBeUndefined();
    expectNoSecrets(detail.body);

    const invalid = await request(app).get('/api/admin/projects/not-an-id').set(admin.auth);
    expect(invalid.status).toBe(400);
    const absent = await request(app).get(`/api/admin/projects/${new mongoose.Types.ObjectId()}`).set(admin.auth);
    expect(absent.status).toBe(404);

    const badArchive = await request(app).patch(`/api/admin/projects/${id}`).set(admin.auth).send({ archived: 'yes' });
    expect(badArchive.status).toBe(400);
    const invalidArchive = await request(app).patch('/api/admin/projects/nope').set(admin.auth).send({ archived: true });
    expect(invalidArchive.status).toBe(400);

    const archive = await request(app).patch(`/api/admin/projects/${id}`).set(admin.auth).send({ archived: true });
    expect(archive.status).toBe(200);
    expect(archive.body.data.project.archived).toBe(true);
    expect(archive.body.data.project.counts.files).toBe(2);
    expect((await Repository.findById(id)).archived).toBe(true);

    const archiveLog = await AdminAuditLog.findOne({ action: 'repository.archived' });
    expect(archiveLog).toMatchObject({ targetRepository: expect.any(mongoose.Types.ObjectId) });
    expect(String(archiveLog.targetRepository)).toBe(id);
    expect(archiveLog.admin.toString()).toBe(admin.user.id);
    const archiveEvent = await ActivityEvent.findOne({ type: 'admin.repository.archived', user: admin.user.id });
    expect(archiveEvent).toBeTruthy();
    expect(String(archiveEvent.repository)).toBe(id);

    const restore = await request(app).patch(`/api/admin/projects/${id}`).set(admin.auth).send({ archived: false });
    expect(restore.status).toBe(200);
    expect(restore.body.data.project.archived).toBe(false);
    expect(await AdminAuditLog.countDocuments({ action: 'repository.restored' })).toBe(1);
    expect(await RepositoryFile.countDocuments({ repository: id })).toBe(2);
  });

  test('deletes a user and owned data with confirmation while protecting admins and self', async () => {
    const admin = await makeAdmin(await registerUser());
    const target = await registerUser();
    const otherUser = await registerUser();
    const otherAdmin = await makeAdmin(await registerUser());
    const repository = await createRepository(target, { status: 'ready' });
    const id = String(repository._id);
    const storageDir = path.join(env.storageDir, 'repos', id);
    fs.mkdirSync(storageDir, { recursive: true });
    fs.writeFileSync(path.join(storageDir, 'kept.txt'), 'fixture');

    const file = await RepositoryFile.create({
      repository: repository._id,
      path: 'src/index.js',
      name: 'index.js'
    });
    await CodeChunk.create({
      repository: repository._id,
      file: file._id,
      path: 'src/index.js',
      chunkIndex: 0,
      startLine: 1,
      endLine: 10,
      content: 'const ok = true;'
    });
    const conversation = await Conversation.create({
      user: target.user.id,
      repository: repository._id
    });
    await Message.create({
      conversation: conversation._id,
      user: target.user.id,
      repository: repository._id,
      role: 'user',
      content: 'owned message'
    });
    await TestPlan.create({ repository: repository._id, user: target.user.id, filePath: 'owned.test.js' });
    await ArchitectureReport.create({ repository: repository._id, user: target.user.id });
    await UserSettings.updateOne({ user: target.user.id }, { $set: { 'ai.provider': 'none' } });
    await AdminAuditLog.create({
      admin: admin.user.id,
      action: 'user.updated',
      targetUser: target.user.id,
      targetRepository: repository._id,
      summary: 'seeded target audit'
    });

    const selfDelete = await request(app)
      .delete(`/api/admin/users/${admin.user.id}`)
      .set(admin.auth)
      .send({ confirm: 'DELETE' });
    expect(selfDelete.status).toBe(403);
    expect(selfDelete.body.error.message).toMatch(/own account/i);

    const adminDelete = await request(app)
      .delete(`/api/admin/users/${otherAdmin.user.id}`)
      .set(admin.auth)
      .send({ confirm: 'DELETE' });
    expect(adminDelete.status).toBe(403);

    const regularDelete = await request(app)
      .delete(`/api/admin/users/${target.user.id}`)
      .set(otherUser.auth)
      .send({ confirm: 'DELETE' });
    expect(regularDelete.status).toBe(403);
    expect(regularDelete.body.error.code).toBe('FORBIDDEN');

    const missingConfirm = await request(app).delete(`/api/admin/users/${target.user.id}`).set(admin.auth).send({});
    expect(missingConfirm.status).toBe(400);
    const invalidId = await request(app).delete('/api/admin/users/nope').set(admin.auth).send({ confirm: 'DELETE' });
    expect(invalidId.status).toBe(400);
    const absent = await request(app)
      .delete(`/api/admin/users/${new mongoose.Types.ObjectId()}`)
      .set(admin.auth)
      .send({ confirm: 'DELETE' });
    expect(absent.status).toBe(404);

    const deleted = await request(app)
      .delete(`/api/admin/users/${target.user.id}`)
      .set(admin.auth)
      .send({ confirm: 'DELETE' });
    expect(deleted.status).toBe(200);
    expect(deleted.body.data).toMatchObject({ deleted: true, id: target.user.id, email: target.email });

    expect(await User.findById(target.user.id)).toBeNull();
    expect(await User.findById(otherUser.user.id)).toBeTruthy();
    expect(await Repository.countDocuments({ owner: target.user.id })).toBe(0);
    expect(await RepositoryFile.countDocuments({ repository: id })).toBe(0);
    expect(await CodeChunk.countDocuments({ repository: id })).toBe(0);
    expect(await Conversation.countDocuments({ user: target.user.id })).toBe(0);
    expect(await Message.countDocuments({ user: target.user.id })).toBe(0);
    expect(await TestPlan.countDocuments({ user: target.user.id })).toBe(0);
    expect(await ArchitectureReport.countDocuments({ user: target.user.id })).toBe(0);
    expect(await UserSettings.countDocuments({ user: target.user.id })).toBe(0);
    expect(await ActivityEvent.countDocuments({ user: target.user.id })).toBe(0);
    expect(fs.existsSync(storageDir)).toBe(false);

    const seededAudit = await AdminAuditLog.findOne({ summary: 'seeded target audit' });
    expect(seededAudit.targetUser).toBeNull();
    expect(seededAudit.targetRepository).toBeNull();
    const deletionAudit = await AdminAuditLog.findOne({ action: 'user.deleted' });
    expect(deletionAudit.metadata).toMatchObject({ email: target.email, deletedUserId: target.user.id });
    expect(deletionAudit.targetUser).toBeNull();
  });

  test('filters audit logs by action, admin, target user, date range and pagination', async () => {
    const admin = await makeAdmin(await registerUser());
    const otherAdmin = await makeAdmin(await registerUser());
    const target = await registerUser();
    const otherTarget = await registerUser();

    await AdminAuditLog.create([
      {
        admin: admin.user.id,
        action: 'user.updated',
        targetUser: target.user.id,
        summary: 'first',
        createdAt: new Date('2026-02-01T10:00:00.000Z')
      },
      {
        admin: otherAdmin.user.id,
        action: 'user.deleted',
        targetUser: otherTarget.user.id,
        summary: 'second',
        createdAt: new Date('2026-02-02T10:00:00.000Z')
      },
      {
        admin: admin.user.id,
        action: 'design.updated',
        targetUser: target.user.id,
        summary: 'third',
        createdAt: new Date('2026-02-03T10:00:00.000Z')
      }
    ]);

    const all = await request(app).get('/api/admin/audit-logs').set(admin.auth);
    expect(all.status).toBe(200);
    expect(all.body.data.pagination).toMatchObject({ page: 1, limit: 20, total: 3 });

    const filtered = await request(app)
      .get('/api/admin/audit-logs')
      .query({
        action: 'user.updated',
        admin: admin.user.id,
        targetUser: target.user.id,
        from: '2026-01-31T00:00:00.000Z',
        to: '2026-02-02T00:00:00.000Z',
        page: 1,
        limit: 1
      })
      .set(admin.auth);
    expect(filtered.status).toBe(200);
    expect(filtered.body.data.pagination).toMatchObject({ page: 1, limit: 1, total: 1, pages: 1 });
    expect(filtered.body.data.logs).toHaveLength(1);
    expect(filtered.body.data.logs[0]).toMatchObject({
      action: 'user.updated',
      summary: 'first',
      admin: { email: admin.user.email },
      targetUser: { email: target.email }
    });

    const secondPage = await request(app)
      .get('/api/admin/audit-logs')
      .query({ action: 'user.updated', page: 2, limit: 1 })
      .set(admin.auth);
    expect(secondPage.body.data.logs).toEqual([]);

    const invalidPage = await request(app).get('/api/admin/audit-logs').query({ page: 0 }).set(admin.auth);
    expect(invalidPage.status).toBe(422);
    const invalidAdmin = await request(app).get('/api/admin/audit-logs').query({ admin: 'bad' }).set(admin.auth);
    expect(invalidAdmin.status).toBe(422);
    const invalidDate = await request(app).get('/api/admin/audit-logs').query({ from: 'yesterday' }).set(admin.auth);
    expect(invalidDate.status).toBe(422);
  });
});
