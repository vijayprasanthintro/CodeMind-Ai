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

afterEach(() => {
  global.fetch = originalFetch;
});

describe('GitHub URL parsing and public repository APIs', () => {
  test('rejects missing and invalid repository URLs', async () => {
    const user = await registerUser();

    const missing = await request(app).get('/api/github/parse-url').set(user.auth);
    expect(missing.status).toBe(422);

    const tooShort = await request(app).get('/api/github/parse-url').query({ url: 'bad' }).set(user.auth);
    expect(tooShort.status).toBe(422);

    const wrongHost = await request(app)
      .get('/api/github/parse-url')
      .query({ url: 'https://example.com/octocat/Hello-World' })
      .set(user.auth);
    expect(wrongHost.status).toBe(400);
    expect(wrongHost.body.error.message).toMatch(/valid GitHub repository URL/i);
    expect(
      wrongHost.body.error.code === 'INVALID_GITHUB_URL' ||
        wrongHost.body.error.details?.code === 'INVALID_GITHUB_URL'
    ).toBe(true);

    const missingRepo = await request(app)
      .get('/api/github/parse-url')
      .query({ url: 'https://github.com/octocat' })
      .set(user.auth);
    expect(missingRepo.status).toBe(400);
    expect(
      missingRepo.body.error.code === 'INVALID_GITHUB_URL' ||
        missingRepo.body.error.details?.code === 'INVALID_GITHUB_URL'
    ).toBe(true);
  });

  test('parses valid GitHub URLs into owner, repository and branch metadata', async () => {
    const user = await registerUser();

    const cases = [
      [
        'https://github.com/octocat/Hello-World.git',
        { owner: 'octocat', repo: 'Hello-World', branch: '' }
      ],
      [
        'github.com/octocat/Hello-World/tree/feature/ui',
        { owner: 'octocat', repo: 'Hello-World', branch: 'feature/ui' }
      ],
      [
        'http://www.github.com/octocat/Hello-World',
        { owner: 'octocat', repo: 'Hello-World', branch: '' }
      ]
    ];

    for (const [url, expected] of cases) {
      const result = await request(app).get('/api/github/parse-url').query({ url }).set(user.auth);
      expect(result.status).toBe(200);
      expect(result.body.success).toBe(true);
      expect(result.body.data).toMatchObject({ ...expected, valid: true });
    }
  });

  test('fetches a public repository with global.fetch and no stored GitHub token', async () => {
    const user = await registerUser();
    const stored = await UserSettings.findOne({ user: user.user.id }).select('+github.tokenEncrypted');
    expect(stored.github.tokenEncrypted).toBe('');

    global.fetch = jest.fn(async (url) => {
      expect(String(url)).toBe('https://api.github.com/repos/octocat/Hello-World');
      return response({
        id: 1,
        name: 'Hello-World',
        full_name: 'octocat/Hello-World',
        owner: { login: 'octocat' },
        private: false,
        visibility: 'public',
        default_branch: 'main',
        description: 'My first repository',
        language: 'JavaScript',
        stargazers_count: 80,
        html_url: 'https://github.com/octocat/Hello-World',
        updated_at: '2026-01-01T00:00:00Z'
      });
    });

    const result = await request(app).get('/api/github/public/octocat/Hello-World').set(user.auth);

    expect(result.status).toBe(200);
    expect(result.body.success).toBe(true);
    expect(result.body.data.source).toBe('public-api');
    expect(result.body.data.oauthConfigured).toBe(true);
    expect(result.body.data.repository).toMatchObject({
      owner: 'octocat',
      name: 'Hello-World',
      fullName: 'octocat/Hello-World',
      private: false,
      visibility: 'public',
      defaultBranch: 'main',
      description: 'My first repository',
      language: 'JavaScript',
      stars: 80,
      htmlUrl: 'https://github.com/octocat/Hello-World'
    });
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });
});
