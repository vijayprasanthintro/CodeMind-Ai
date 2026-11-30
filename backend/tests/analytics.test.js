const { app, request, registerUser, createIndexedRepository } = require('./helpers');
const ActivityEvent = require('../models/ActivityEvent');

function metricMap(metrics) {
  return metrics.reduce((result, metric) => ({ ...result, [metric.key]: metric.value }), {});
}

describe('Workspace analytics API', () => {
  test('requires authentication', async () => {
    const response = await request(app).get('/api/analytics/workspace');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  test('returns zeroed metrics and empty chart arrays for an empty workspace', async () => {
    const user = await registerUser();
    await ActivityEvent.deleteMany({});

    const response = await request(app).get('/api/analytics/workspace').set(user.auth);
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.period).toMatchObject({ days: 30 });

    const metrics = metricMap(response.body.data.metrics);
    expect(metrics.repositories).toBe(0);
    expect(metrics.indexed).toBe(0);
    expect(metrics.files).toBe(0);
    expect(metrics.chunks).toBe(0);
    expect(metrics.languages).toBe(0);
    expect(metrics.conversations).toBe(0);
    expect(metrics.testPlans).toBe(0);
    expect(metrics.architecture).toBe(0);
    expect(metrics.activity).toBe(0);

    for (const key of [
      'indexingActivity',
      'filesOverTime',
      'languageDistribution',
      'repositorySizes',
      'conversationActivity',
      'testActivity',
      'architectureActivity',
      'usageTrends'
    ]) {
      expect(response.body.data.charts[key]).toEqual([]);
    }
    expect(response.body.data.recentActivity).toEqual([]);
  });

  test('counts only successful completed indexing runs in the activity chart', async () => {
    const user = await registerUser();
    await createIndexedRepository(user);

    const response = await request(app).get('/api/analytics/workspace').query({ days: 30 }).set(user.auth);
    expect(response.status).toBe(200);

    // One import emits repository.created, indexing.started and indexing.completed.
    // Only the completed run is an indexing run; started events and lastIndexedAt
    // must not inflate the chart.
    const totalRuns = response.body.data.charts.indexingActivity.reduce(
      (sum, point) => sum + Number(point.value || 0),
      0
    );
    expect(totalRuns).toBe(1);
  });

  test('builds real metrics and charts from indexed repository and generated report data', async () => {
    const user = await registerUser();
    const { repository, status } = await createIndexedRepository(user);

    const generated = await request(app)
      .post(`/api/architecture/${repository._id}/generate`)
      .set(user.auth);
    expect(generated.status).toBe(201);

    const response = await request(app).get('/api/analytics/workspace').query({ days: 30 }).set(user.auth);
    expect(response.status).toBe(200);

    const metrics = metricMap(response.body.data.metrics);
    expect(metrics.repositories).toBe(1);
    expect(metrics.indexed).toBe(1);
    expect(metrics.files).toBe(status.stats.fileCount);
    expect(metrics.chunks).toBe(status.stats.chunkCount);
    expect(metrics.languages).toBeGreaterThan(0);
    expect(metrics.architecture).toBe(1);
    expect(metrics.activity).toBeGreaterThan(0);

    expect(response.body.data.charts.indexingActivity.length).toBeGreaterThan(0);
    expect(response.body.data.charts.languageDistribution.length).toBeGreaterThan(0);
    expect(response.body.data.charts.repositorySizes[0]).toMatchObject({
      name: repository.name,
      files: status.stats.fileCount
    });
    expect(response.body.data.charts.usageTrends.length).toBeGreaterThan(0);
    expect(response.body.data.recentActivity.length).toBeGreaterThan(0);
  });
});
