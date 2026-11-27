const {
  app,
  request,
  registerUser,
  createIndexedRepository,
  createZipRepository,
  createProjectZip,
  waitForIndex
} = require('./helpers');

describe('Repository, file and indexing APIs', () => {
  test('indexes a ZIP repository and serves files, search and relationships', async () => {
    const user = await registerUser();
    const { repository, status } = await createIndexedRepository(user);

    expect(status.status).toBe('ready');
    expect(status.stats.fileCount).toBeGreaterThanOrEqual(12);
    expect(status.stats.chunkCount).toBeGreaterThan(5);
    expect(status.stats.languages.some((language) => language.name === 'javascript')).toBe(true);
    expect(status.progress.percent).toBe(100);

    const list = await request(app).get('/api/repositories').set(user.auth);
    expect(list.status).toBe(200);
    expect(list.body.data.summary.repositories).toBe(1);
    expect(list.body.data.summary.indexedFiles).toBe(status.stats.fileCount);
    expect(list.body.data.summary.codeChunks).toBe(status.stats.chunkCount);
    expect(list.body.data.activity.length).toBeGreaterThan(0);

    const files = await request(app)
      .get(`/api/repositories/${repository._id}/files`)
      .set(user.auth);
    expect(files.status).toBe(200);
    expect(files.body.data.tree.type).toBe('folder');
    expect(files.body.data.files.some((file) => file.path === 'backend/controllers/authController.js')).toBe(true);
    expect(files.body.data.files.some((file) => file.path.includes('node_modules'))).toBe(false);

    const content = await request(app)
      .get(`/api/repositories/${repository._id}/files/content`)
      .query({ path: 'backend/controllers/authController.js' })
      .set(user.auth);
    expect(content.status).toBe(200);
    expect(content.body.data.file.content).toContain('async function login');
    expect(content.body.data.related.importedBy.some((file) => file.path === 'backend/routes/authRoutes.js')).toBe(true);

    const search = await request(app)
      .get(`/api/repositories/${repository._id}/files/search`)
      .query({ q: 'comparePassword' })
      .set(user.auth);
    expect(search.status).toBe(200);
    expect(search.body.data.results.length).toBeGreaterThan(0);
    expect(search.body.data.results[0].snippet.length).toBeGreaterThan(0);

    const relationships = await request(app)
      .get(`/api/repositories/${repository._id}/files/relationships`)
      .query({ path: 'backend/controllers/authController.js', depth: 2 })
      .set(user.auth);
    expect(relationships.status).toBe(200);
    expect(relationships.body.data.graph.nodes.length).toBeGreaterThan(0);
    expect(relationships.body.data.related.imports.some((file) => file.path === 'backend/models/User.js')).toBe(true);
    expect(['low', 'medium', 'high']).toContain(relationships.body.data.impact.riskLevel);

    const detail = await request(app)
      .get(`/api/repositories/${repository._id}`)
      .set(user.auth);
    expect(detail.status).toBe(200);
    expect(detail.body.data.repository.status).toBe('ready');
    expect(detail.body.data.repository.localPath).toBeUndefined();
  });

  test('enforces ownership and prevents duplicate repository names', async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const { repository } = await createIndexedRepository(owner);

    const foreignGet = await request(app)
      .get(`/api/repositories/${repository._id}`)
      .set(intruder.auth);
    expect(foreignGet.status).toBe(404);

    const foreignFiles = await request(app)
      .get(`/api/repositories/${repository._id}/files`)
      .set(intruder.auth);
    expect(foreignFiles.status).toBe(404);

    const foreignDelete = await request(app)
      .delete(`/api/repositories/${repository._id}`)
      .set(intruder.auth);
    expect(foreignDelete.status).toBe(404);

    const duplicate = await request(app)
      .post('/api/repositories')
      .set(owner.auth)
      .send({ name: repository.name, source: 'zip' });
    expect(duplicate.status).toBe(409);
  });

  test('rejects invalid ZIP archives and supports re-indexing', async () => {
    const user = await registerUser();
    const created = await request(app)
      .post('/api/repositories')
      .set(user.auth)
      .send({ name: 'Invalid Archive', source: 'zip' });
    expect(created.status).toBe(201);
    const repositoryId = created.body.data.repository._id;

    const invalid = await request(app)
      .post(`/api/repositories/${repositoryId}/upload`)
      .set(user.auth)
      .attach('file', Buffer.from('this is definitely not a zip'), 'broken.zip');
    expect(invalid.status).toBe(400);

    const failedStatus = await request(app)
      .get(`/api/repositories/${repositoryId}/index-status`)
      .set(user.auth);
    expect(failedStatus.body.data.status).toBe('failed');

    const indexed = await createIndexedRepository(user, { name: 'Reindex Target' });
    const reindex = await request(app)
      .post(`/api/repositories/${indexed.repository._id}/index`)
      .set(user.auth);
    expect(reindex.status).toBe(202);

    const status = await waitForIndex(indexed.repository._id, user.auth);
    expect(status.status).toBe('ready');
    expect(status.indexVersion).toBeGreaterThanOrEqual(2);

    const deleted = await request(app)
      .delete(`/api/repositories/${indexed.repository._id}`)
      .set(user.auth);
    expect(deleted.status).toBe(200);

    const gone = await request(app)
      .get(`/api/repositories/${indexed.repository._id}`)
      .set(user.auth);
    expect(gone.status).toBe(404);
  });

  test('imports a public GitHub repository without requiring a stored token', async () => {
    const originalFetch = global.fetch;
    const archive = await createProjectZip();
    global.fetch = jest.fn(async (url) => {
      const target = String(url);
      if (target.includes('/zipball/')) {
        return new Response(archive, { status: 200, headers: { 'Content-Type': 'application/zip' } });
      }
      return new Response(
        JSON.stringify({
          full_name: 'octocat/Hello-World',
          name: 'Hello-World',
          owner: { login: 'octocat' },
          private: false,
          visibility: 'public',
          default_branch: 'main',
          description: 'A public fixture repository',
          html_url: 'https://github.com/octocat/Hello-World'
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json', 'X-RateLimit-Remaining': '59' }
        }
      );
    });

    try {
      const user = await registerUser();
      const created = await request(app)
        .post('/api/repositories')
        .set(user.auth)
        .send({
          source: 'github',
          name: 'Remote Repository',
          github: { owner: 'octocat', repo: 'Hello-World', branch: 'main' }
        });

      expect(created.status).toBe(201);
      expect(created.body.data.repository.github.fullName).toBe('octocat/Hello-World');

      const connect = await request(app)
        .post(`/api/repositories/${created.body.data.repository._id}/connect-github`)
        .set(user.auth)
        .send({ owner: 'octocat', repo: 'Hello-World', branch: 'main' });

      expect(connect.status).toBe(202);
      expect(connect.body.data.indexing).toBe(true);

      const indexed = await waitForIndex(created.body.data.repository._id, user.auth);
      expect(indexed.status).toBe('ready');

      const githubStatus = await request(app).get('/api/github/status').set(user.auth);
      expect(githubStatus.status).toBe(200);
      expect(githubStatus.body.data.connected).toBe(false);
    } finally {
      global.fetch = originalFetch;
    }
  });

  test('validates repository payloads and ids', async () => {
    const user = await registerUser();

    const missingName = await request(app)
      .post('/api/repositories')
      .set(user.auth)
      .send({ source: 'zip' });
    expect(missingName.status).toBe(400);

    const invalidSource = await request(app)
      .post('/api/repositories')
      .set(user.auth)
      .send({ name: 'Bad Source', source: 'ftp' });
    expect(invalidSource.status).toBe(422);

    const badId = await request(app).get('/api/repositories/not-an-id').set(user.auth);
    expect(badId.status).toBe(422);
  });
});
