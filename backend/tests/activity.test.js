const { app, request, registerUser } = require('./helpers');
const ActivityEvent = require('../models/ActivityEvent');

describe('Personal activity API', () => {
  test('requires authentication', async () => {
    const response = await request(app).get('/api/activity');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  test('filters events by category, status, search and pagination, and returns a matching summary', async () => {
    const owner = await registerUser();
    await registerUser();

    const created = await request(app)
      .post('/api/repositories')
      .set(owner.auth)
      .send({ name: 'Filter Repo', source: 'zip' });
    expect(created.status).toBe(201);
    const repositoryId = created.body.data.repository._id;

    await ActivityEvent.create([
      {
        user: owner.user.id,
        category: 'indexing',
        type: 'indexing.completed',
        status: 'success',
        repository: repositoryId,
        repositoryName: 'Filter Repo',
        message: 'Indexed Filter Repo',
        createdAt: new Date(Date.now() - 2 * 86400000)
      },
      {
        user: owner.user.id,
        category: 'ai',
        type: 'ai.chat.failed',
        status: 'failed',
        message: 'Request failed for Filter Repo'
      }
    ]);

    const filtered = await request(app)
      .get('/api/activity')
      .query({
        userId: owner.user.id,
        category: 'ai',
        status: 'failed',
        search: 'Filter Repo',
        limit: 1,
        page: 1
      })
      .set(owner.auth);

    expect(filtered.status).toBe(200);
    expect(filtered.body.data.events).toHaveLength(1);
    expect(filtered.body.data.events[0]).toMatchObject({
      type: 'ai.chat.failed',
      status: 'failed',
      category: 'ai'
    });
    expect(filtered.body.data.pagination).toMatchObject({ page: 1, limit: 1, total: 1, pages: 1 });
    expect(filtered.body.data.summary).toMatchObject({ total: 1, failures: 1 });
    expect(filtered.body.data.summary.range).toEqual(filtered.body.data.range);

    const secondPage = await request(app)
      .get('/api/activity')
      .query({ userId: owner.user.id, category: 'ai', status: 'failed', limit: 1, page: 2 })
      .set(owner.auth);
    expect(secondPage.status).toBe(200);
    expect(secondPage.body.data.events).toEqual([]);
    expect(secondPage.body.data.pagination).toMatchObject({ page: 2, limit: 1, total: 1, pages: 1 });
  });

  test('filters by repository and date range, and scopes userId results to that user', async () => {
    const owner = await registerUser();
    const other = await registerUser();

    const created = await request(app)
      .post('/api/repositories')
      .set(owner.auth)
      .send({ name: 'Repository Filter', source: 'zip' });
    expect(created.status).toBe(201);
    const repositoryId = created.body.data.repository._id;

    await ActivityEvent.create({
      user: owner.user.id,
      category: 'indexing',
      type: 'indexing.completed',
      status: 'success',
      repository: repositoryId,
      repositoryName: 'Repository Filter',
      message: 'Indexed Repository Filter',
      createdAt: new Date(Date.now() - 2 * 86400000)
    });
    await ActivityEvent.create({
      user: other.user.id,
      category: 'ai',
      type: 'other.user.event',
      status: 'success',
      message: 'A different user event'
    });

    const byRepository = await request(app)
      .get('/api/activity')
      .query({ userId: owner.user.id, category: 'indexing', repositoryId })
      .set(owner.auth);
    expect(byRepository.status).toBe(200);
    expect(byRepository.body.data.events).toHaveLength(1);
    expect(byRepository.body.data.events[0].repository).toMatchObject({ id: repositoryId });

    const recent = await request(app)
      .get('/api/activity')
      .query({ userId: owner.user.id, days: 1 })
      .set(owner.auth);
    expect(recent.status).toBe(200);
    expect(recent.body.data.events.length).toBeGreaterThan(0);
    expect(recent.body.data.events.some((event) => event.type === 'indexing.completed')).toBe(false);

    const scoped = await request(app).get('/api/activity').query({ userId: owner.user.id }).set(owner.auth);
    expect(scoped.status).toBe(200);
    expect(scoped.body.data.events.length).toBeGreaterThan(0);
    expect(scoped.body.data.events.every((event) => event.user.id === owner.user.id)).toBe(true);
    expect(scoped.body.data.events.some((event) => event.type === 'other.user.event')).toBe(false);
  });
});
