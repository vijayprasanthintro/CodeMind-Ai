const { app, request, registerUser } = require('./helpers');
const User = require('../models/User');
const ActivityEvent = require('../models/ActivityEvent');

async function makeAdmin(user) {
  await User.updateOne({ _id: user.user.id }, { $set: { role: 'admin' } });
  return user;
}

describe('Admin APIs', () => {
  test('blocks non-admins and anonymous callers on every admin route', async () => {
    const regular = await registerUser();
    const target = await registerUser();

    const cases = [
      ['get', '/api/admin/summary'],
      ['get', '/api/admin/analytics'],
      ['get', '/api/admin/settings'],
      ['get', '/api/admin/projects'],
      ['get', '/api/admin/analysis'],
      ['get', '/api/admin/users'],
      ['get', `/api/admin/users/${target.user.id}`],
      ['patch', `/api/admin/users/${target.user.id}`, { role: 'admin' }],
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
});
