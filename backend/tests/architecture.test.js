const { app, request, registerUser, createIndexedRepository } = require('./helpers');
const { inferRoutePrefix } = require('../architecture/analyzer');
const { extractRoutes } = require('../codebase/parser');

describe('Route inference regressions', () => {
  test('does not double-pluralize plural resource names', () => {
    expect(inferRoutePrefix('routes/users.js')).toBe('/api/users');
    expect(inferRoutePrefix('routes/companies.js')).toBe('/api/companies');
    expect(inferRoutePrefix('routes/address.js')).toBe('/api/addresses');
    expect(inferRoutePrefix('backend/routes/authRoutes.js')).toBe('/api/auth');
  });

  test('client api.get calls are not reported as server routes', () => {
    const routes = extractRoutes(
      "import api from './api';\napi.get('/auth/me');\napp.get('/api/health', handler);",
      'javascript'
    );
    expect(routes).toHaveLength(1);
    expect(routes[0]).toMatchObject({ method: 'GET', path: '/api/health' });
  });
});

describe('Architecture analysis', () => {
  test('generates structural sections and Mermaid diagrams without an AI key', async () => {
    const user = await registerUser();
    const { repository } = await createIndexedRepository(user);

    const generated = await request(app)
      .post(`/api/architecture/${repository._id}/generate`)
      .set(user.auth);

    expect(generated.status).toBe(201);
    const report = generated.body.data.report;
    expect(report.sections.overview.files).toBeGreaterThan(0);
    expect(report.sections.overview.frameworks).toContain('React');
    expect(report.sections.overview.frameworks).toContain('Express');
    expect(report.sections.database.models.length).toBeGreaterThanOrEqual(2);
    expect(report.sections.database.relationships.some((relation) => relation.to === 'User')).toBe(true);
    expect(report.sections.auth.detected).toBe(true);
    expect(report.sections.security.helmet).toBe(true);
    expect(report.sections.backend.routes.length).toBeGreaterThan(0);
    expect(report.sections.recommendations.length).toBeGreaterThan(0);

    expect(report.diagrams.system).toContain('flowchart');
    expect(report.diagrams.frontend).toContain('flowchart');
    expect(report.diagrams.backend).toContain('flowchart');
    expect(report.diagrams.database).toContain('erDiagram');
    expect(report.diagrams.api).toContain('flowchart');
    expect(report.diagrams.auth).toContain('sequenceDiagram');
    expect(report.metadata.generatedBy).toBe('static-analysis');
    expect(report.warnings.length).toBeGreaterThan(0);

    const fetched = await request(app)
      .get(`/api/architecture/${repository._id}`)
      .set(user.auth);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.report._id).toBe(report._id);
  });

  test('returns 404 before a report exists and enforces ownership', async () => {
    const user = await registerUser();
    const intruder = await registerUser();
    const { repository } = await createIndexedRepository(user);

    const missing = await request(app)
      .get(`/api/architecture/${repository._id}`)
      .set(user.auth);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('REPORT_NOT_FOUND');

    const foreign = await request(app)
      .get(`/api/architecture/${repository._id}`)
      .set(intruder.auth);
    expect(foreign.status).toBe(404);
  });
});
