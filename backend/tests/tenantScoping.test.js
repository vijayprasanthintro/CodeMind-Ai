const { app, request, registerUser, createIndexedRepository } = require('./helpers');

function metricMap(metrics) {
  return metrics.reduce((result, metric) => ({ ...result, [metric.key]: metric.value }), {});
}

describe('Tenant scoping regressions', () => {
  test('GET /api/activity returns only the authenticated user events', async () => {
    const first = await registerUser();
    const second = await registerUser();

    // Real API calls that create activity events for each account.
    await request(app).post('/api/repositories').set(first.auth).send({ name: 'First Repo', source: 'zip' });
    await request(app).post('/api/repositories').set(second.auth).send({ name: 'Second Repo', source: 'zip' });
    await request(app).post('/api/auth/login').send({ email: second.email, password: second.password });

    const firstResponse = await request(app).get('/api/activity').query({ limit: 100 }).set(first.auth);
    expect(firstResponse.status).toBe(200);
    const firstOwners = [...new Set(firstResponse.body.data.events.map((event) => event.user?.id))].sort();
    expect(firstOwners).toEqual([first.user.id]);

    const secondResponse = await request(app).get('/api/activity').query({ limit: 100 }).set(second.auth);
    expect(secondResponse.status).toBe(200);
    const secondOwners = [...new Set(secondResponse.body.data.events.map((event) => event.user?.id))].sort();
    expect(secondOwners).toEqual([second.user.id]);
  });

  test('GET /api/analytics/workspace only reflects the authenticated user workspace', async () => {
    const owner = await registerUser();
    const outsider = await registerUser();

    const { repository, status } = await createIndexedRepository(owner);
    const generated = await request(app)
      .post(`/api/architecture/${repository._id}/generate`)
      .set(owner.auth);
    expect(generated.status).toBe(201);

    const ownerResponse = await request(app).get('/api/analytics/workspace').set(owner.auth);
    expect(ownerResponse.status).toBe(200);
    const ownerMetrics = metricMap(ownerResponse.body.data.metrics);
    expect(ownerMetrics.repositories).toBe(1);
    expect(ownerMetrics.indexed).toBe(1);
    expect(ownerMetrics.files).toBe(status.stats.fileCount);
    expect(ownerMetrics.architecture).toBe(1);

    const outsiderResponse = await request(app).get('/api/analytics/workspace').set(outsider.auth);
    expect(outsiderResponse.status).toBe(200);
    const outsiderMetrics = metricMap(outsiderResponse.body.data.metrics);
    expect(outsiderMetrics.repositories).toBe(0);
    expect(outsiderMetrics.indexed).toBe(0);
    expect(outsiderMetrics.files).toBe(0);
    expect(outsiderMetrics.architecture).toBe(0);
    expect(outsiderMetrics.activity).toBe(1);
    expect(outsiderResponse.body.data.charts.repositorySizes).toEqual([]);
    expect(outsiderResponse.body.data.charts.languageDistribution).toEqual([]);
  });
});
