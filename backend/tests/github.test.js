const { app, request, registerUser } = require('./helpers');
const UserSettings = require('../models/UserSettings');

const originalFetch = global.fetch;

function response(body, { ok = true, status = 200, headers = {} } = {}) {
  return {
    ok,
    status,
    statusText: ok ? 'OK' : 'Error',
    headers: {
      get: (name) => headers[String(name).toLowerCase()] ?? null
    },
    json: async () => body,
    text: async () => JSON.stringify(body)
  };
}

function gitHubFetch(overrides = {}) {
  return jest.fn(async (url) => {
    const target = String(url);
    if (overrides.user) return overrides.user(target);
    if (target.includes('/login/oauth/access_token')) {
      return response({ access_token: 'gho_oauth_test_token', scope: 'read:user,repo' });
    }
    if (target.endsWith('https://api.github.com/user')) {
      return response({ login: 'octocat', name: 'The Octocat', avatar_url: 'https://example.com/a.png', public_repos: 8 });
    }
    if (target.includes('/user/repos')) {
      return response([
        {
          id: 1,
          name: 'private-app',
          full_name: 'octocat/private-app',
          owner: { login: 'octocat' },
          private: true,
          default_branch: 'main',
          description: 'Private fixture',
          language: 'JavaScript',
          stargazers_count: 3,
          html_url: 'https://github.com/octocat/private-app',
          updated_at: '2026-01-01T00:00:00Z'
        }
      ]);
    }
    if (target.includes('/branches')) {
      return response([{ name: 'main', protected: true, commit: { sha: 'abc123' } }]);
    }
    throw new Error(`Unexpected fetch: ${target}`);
  });
}

afterEach(() => {
  global.fetch = originalFetch;
});

describe('GitHub connection and import APIs', () => {
  test('reports OAuth availability without exposing any credential', async () => {
    const user = await registerUser();
    const result = await request(app).get('/api/github/status').set(user.auth);

    expect(result.status).toBe(200);
    expect(result.body.data).toMatchObject({
      connected: false,
      username: '',
      oauthConfigured: true
    });
    expect(JSON.stringify(result.body)).not.toContain('test-github-client-secret');

    const start = await request(app).get('/api/github/oauth/start').set(user.auth);
    expect(start.status).toBe(200);
    const authorize = new URL(start.body.data.url);
    expect(authorize.origin + authorize.pathname).toBe('https://github.com/login/oauth/authorize');
    expect(authorize.searchParams.get('client_id')).toBe('test-github-client-id');
    expect(authorize.searchParams.get('scope')).toContain('repo');
    expect(authorize.searchParams.get('state')).toBeTruthy();
  });

  test('validates and encrypts a personal token, then lists private repositories and branches', async () => {
    const user = await registerUser();
    global.fetch = gitHubFetch();

    const saved = await request(app)
      .put('/api/settings')
      .set(user.auth)
      .send({ githubToken: 'ghp_private_fixture_token' });

    expect(saved.status).toBe(200);
    expect(saved.body.data.settings.github).toMatchObject({ connected: true, username: 'octocat' });
    expect(saved.body.data.settings.github.tokenEncrypted).toBeUndefined();
    expect(JSON.stringify(saved.body)).not.toContain('ghp_private_fixture_token');

    const stored = await UserSettings.findOne({ user: user.user.id }).select('+github.tokenEncrypted');
    expect(stored.github.tokenEncrypted).toBeTruthy();
    expect(stored.github.tokenEncrypted).not.toContain('ghp_private_fixture_token');

    const status = await request(app).get('/api/github/status').set(user.auth);
    expect(status.body.data).toMatchObject({ connected: true, username: 'octocat', validationError: '' });

    const repos = await request(app).get('/api/github/repos').set(user.auth);
    expect(repos.status).toBe(200);
    expect(repos.body.data.repositories[0]).toMatchObject({
      fullName: 'octocat/private-app',
      private: true,
      defaultBranch: 'main'
    });

    const branches = await request(app).get('/api/github/repos/octocat/private-app/branches').set(user.auth);
    expect(branches.status).toBe(200);
    expect(branches.body.data.branches[0]).toMatchObject({ name: 'main', protected: true });
  });

  test('stores an OAuth token from a signed callback redirect', async () => {
    const user = await registerUser();
    global.fetch = gitHubFetch();

    const start = await request(app).get('/api/github/oauth/start').set(user.auth);
    const state = new URL(start.body.data.url).searchParams.get('state');

    const callback = await request(app)
      .get('/api/github/oauth/callback')
      .query({ code: 'oauth-code-fixture', state });

    expect(callback.status).toBe(302);
    expect(callback.headers.location).toContain('github=connected');
    expect(callback.headers.location).toContain('username=octocat');

    const status = await request(app).get('/api/github/status').set(user.auth);
    expect(status.body.data).toMatchObject({ connected: true, username: 'octocat' });
    expect(JSON.stringify(status.body)).not.toContain('gho_oauth_test_token');

    const stored = await UserSettings.findOne({ user: user.user.id }).select('+github.tokenEncrypted');
    expect(stored.github.tokenEncrypted).not.toContain('gho_oauth_test_token');
  });

  test('detects a revoked token and disconnects instead of reporting a false connection', async () => {
    const user = await registerUser();
    global.fetch = gitHubFetch();

    await request(app).put('/api/settings').set(user.auth).send({ githubToken: 'ghp_revoked_token' });

    global.fetch = jest.fn(async (url) => {
      if (String(url).endsWith('https://api.github.com/user')) {
        return response({ message: 'Bad credentials' }, { ok: false, status: 401 });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const status = await request(app).get('/api/github/status').set(user.auth);
    expect(status.body.data).toMatchObject({ connected: false, username: '' });
    expect(status.body.data.validationError).toMatch(/revoked|invalid/i);

    const repos = await request(app).get('/api/github/repos').set(user.auth);
    expect(repos.status).toBe(400);
    expect(repos.body.error.code).toBe('GITHUB_NOT_CONNECTED');
  });

  test('rejects a callback with tampered state', async () => {
    const result = await request(app)
      .get('/api/github/oauth/callback')
      .query({ code: 'oauth-code-fixture', state: 'not-a-signed-state' });

    expect(result.status).toBe(302);
    expect(result.headers.location).toContain('github=error');
    expect(result.headers.location).toContain('state');
  });
});
