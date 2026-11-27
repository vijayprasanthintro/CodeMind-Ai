const { app, request, registerUser } = require('./helpers');
const User = require('../models/User');
const ActivityEvent = require('../models/ActivityEvent');
const env = require('../config/env');
const { createOAuthState } = require('../services/oauthStateService');
const { selectVerifiedEmail } = require('../services/githubLoginService');

const originalFetch = global.fetch;

const GOOGLE_AUTHORIZE = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO = 'https://openidconnect.googleapis.com/v1/userinfo';
const GITHUB_AUTHORIZE = 'https://github.com/login/oauth/authorize';
const GITHUB_TOKEN = 'https://github.com/login/oauth/access_token';
const GITHUB_USER = 'https://api.github.com/user';
const GITHUB_EMAILS = 'https://api.github.com/user/emails';

function response(body, { ok = true, status = 200 } = {}) {
  return {
    ok,
    status,
    statusText: ok ? 'OK' : 'Error',
    headers: { get: () => null },
    json: async () => body,
    text: async () => JSON.stringify(body)
  };
}

function locationUrl(res) {
  expect(res.status).toBe(302);
  return new URL(res.headers.location);
}

function stateFrom(res) {
  return locationUrl(res).searchParams.get('state');
}

function expectSuccess(res, provider) {
  expect(res.status).toBe(302);
  const location = res.headers.location;
  expect(location).toBe(`http://localhost:5173/login?auth=success&provider=${provider}`);
  expect(location).not.toMatch(/cm_token|token=|Bearer|eyJ/);
  expect(res.headers['set-cookie']?.join(';')).toContain('cm_token=');
}

function expectError(res, text) {
  expect(res.status).toBe(302);
  const location = res.headers.location;
  expect(location).toMatch(/^http:\/\/localhost:5173\/login\?auth=error&message=/);
  expect(location).not.toMatch(/cm_token|token=|Bearer|eyJ/);
  if (text) expect(decodeURIComponent(location)).toContain(text);
}

afterEach(() => {
  global.fetch = originalFetch;
});

describe('OAuth login URLs and state', () => {
  test('start URLs use configured client IDs and the exact login callbacks', async () => {
    const google = await request(app).get('/api/auth/google');
    const googleUrl = locationUrl(google);
    expect(`${googleUrl.origin}${googleUrl.pathname}`).toBe(GOOGLE_AUTHORIZE);
    expect(googleUrl.searchParams.get('client_id')).toBe(env.google.clientId);
    expect(googleUrl.searchParams.get('redirect_uri')).toBe(
      'http://localhost:5000/api/auth/google/callback'
    );
    expect(googleUrl.searchParams.get('scope')).toBe('openid email profile');
    expect(googleUrl.searchParams.get('state')).toBeTruthy();

    const github = await request(app).get('/api/auth/github');
    const githubUrl = locationUrl(github);
    expect(`${githubUrl.origin}${githubUrl.pathname}`).toBe(GITHUB_AUTHORIZE);
    expect(githubUrl.searchParams.get('client_id')).toBe(env.githubLogin.clientId);
    expect(githubUrl.searchParams.get('redirect_uri')).toBe(
      'http://localhost:5000/api/auth/github/callback'
    );
    expect(githubUrl.searchParams.get('scope')).toBe('read:user user:email');
    expect(githubUrl.searchParams.get('state')).toBeTruthy();

    // Repository authorization must keep its own distinct callback.
    expect(env.github.callbackUrl).toBe('http://localhost:5000/api/github/oauth/callback');
    expect(env.github.scopes).toBe('read:user repo');
  });

  test('rejects tampered, wrong-provider, missing and replayed states', async () => {
    const start = await request(app).get('/api/auth/google');
    const state = stateFrom(start);
    const tampered = `${state.slice(0, -2)}ZZ`;

    const bad = await request(app)
      .get('/api/auth/google/callback')
      .query({ code: 'unused-code', state: tampered });
    expectError(bad, 'Invalid or expired sign-in state');

    const wrongProvider = await request(app)
      .get('/api/auth/google/callback')
      .query({ code: 'unused-code', state: createOAuthState('github') });
    expectError(wrongProvider, 'Invalid or expired sign-in state');

    const missing = await request(app)
      .get('/api/auth/google/callback')
      .query({ code: 'unused-code' });
    expectError(missing, 'Invalid or expired sign-in state');

    global.fetch = jest.fn(async () => response({ access_token: 'google-access-token' }));
    const first = await request(app)
      .get('/api/auth/google/callback')
      .query({ code: 'google-code', state });
    expectError(first);
    expect(first.headers.location).toContain('auth=error');

    // A state that was valid but already consumed must not work a second time.
    const callsAfterFirst = global.fetch.mock.calls.length;
    const replay = await request(app)
      .get('/api/auth/google/callback')
      .query({ code: 'google-code', state });
    expectError(replay, 'Invalid or expired sign-in state');
    expect(global.fetch).toHaveBeenCalledTimes(callsAfterFirst);
  });
});

describe('Google OAuth login', () => {
  test('creates an OAuth-only user, sets cm_token and never leaks the token in the redirect', async () => {
    const state = stateFrom(await request(app).get('/api/auth/google'));

    global.fetch = jest.fn(async (url, options) => {
      if (String(url) === GOOGLE_TOKEN) {
        const body = new URLSearchParams(String(options.body));
        expect(body.get('redirect_uri')).toBe('http://localhost:5000/api/auth/google/callback');
        expect(body.get('code')).toBe('google-code');
        return response({ access_token: 'google-access-token' });
      }
      if (String(url) === GOOGLE_USERINFO) {
        expect(options.headers.Authorization).toBe('Bearer google-access-token');
        return response({
          sub: 'google-uid-1',
          email: 'newgoogle@example.com',
          email_verified: true,
          name: 'New Google User',
          picture: 'https://example.com/avatar.png'
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const callback = await request(app)
      .get('/api/auth/google/callback')
      .query({ code: 'google-code', state });
    expectSuccess(callback, 'google');
    expect(global.fetch).toHaveBeenCalledTimes(2);

    const user = await User.findOne({ email: 'newgoogle@example.com' }).select('+passwordHash');
    expect(user).toMatchObject({
      googleId: 'google-uid-1',
      emailVerified: true,
      avatarUrl: 'https://example.com/avatar.png',
      isActive: true
    });
    expect(user.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(await user.comparePassword('Password123')).toBe(false);

    const loginEvents = await ActivityEvent.find({ user: user._id, type: 'auth.login' });
    expect(loginEvents).toHaveLength(1);
    expect(loginEvents[0].metadata.provider).toBe('google');

    const me = await request(app)
      .get('/api/auth/me')
      .set('Cookie', callback.headers['set-cookie'][0].split(';')[0]);
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe('newgoogle@example.com');
  });

  test('rejects unverified Google emails and does not create an account', async () => {
    const state = stateFrom(await request(app).get('/api/auth/google'));
    global.fetch = jest.fn(async (url) => {
      if (String(url) === GOOGLE_TOKEN) return response({ access_token: 'google-access-token' });
      if (String(url) === GOOGLE_USERINFO) {
        return response({
          sub: 'google-uid-unverified',
          email: 'unverified@example.com',
          email_verified: false,
          name: 'Unverified User'
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const callback = await request(app)
      .get('/api/auth/google/callback')
      .query({ code: 'google-code', state });
    expectError(callback, 'not verified');
    expect(await User.findOne({ email: 'unverified@example.com' })).toBeNull();
  });

  test('links an existing account by verified email and rejects inactive users', async () => {
    const existing = await registerUser({ email: 'existing@example.com' });

    const state = stateFrom(await request(app).get('/api/auth/google'));
    global.fetch = jest.fn(async (url) => {
      if (String(url) === GOOGLE_TOKEN) return response({ access_token: 'google-access-token' });
      if (String(url) === GOOGLE_USERINFO) {
        return response({
          sub: 'google-link-1',
          email: 'existing@example.com',
          email_verified: true,
          name: 'Different Display Name'
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const callback = await request(app)
      .get('/api/auth/google/callback')
      .query({ code: 'google-code', state });
    expectSuccess(callback, 'google');

    const linked = await User.findById(existing.user.id).select('+passwordHash');
    expect(linked.googleId).toBe('google-link-1');
    expect(linked.name).toBe('Test Engineer');
    expect(await linked.comparePassword(existing.password)).toBe(true);

    const inactive = await registerUser({ email: 'inactive@example.com' });
    await User.findByIdAndUpdate(inactive.user.id, { isActive: false });

    const inactiveState = stateFrom(await request(app).get('/api/auth/google'));
    global.fetch = jest.fn(async (url) => {
      if (String(url) === GOOGLE_TOKEN) return response({ access_token: 'google-access-token' });
      if (String(url) === GOOGLE_USERINFO) {
        return response({
          sub: 'google-inactive-1',
          email: 'inactive@example.com',
          email_verified: true,
          name: 'Inactive User'
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    const inactiveCallback = await request(app)
      .get('/api/auth/google/callback')
      .query({ code: 'google-code', state: inactiveState });
    expectError(inactiveCallback, 'inactive');

    const untouched = await User.findById(inactive.user.id);
    expect(untouched.googleId).toBeUndefined();
  });
});

describe('GitHub OAuth login', () => {
  test('selects a verified non-noreply email when the primary address is private', async () => {
    const state = stateFrom(await request(app).get('/api/auth/github'));

    global.fetch = jest.fn(async (url, options) => {
      if (String(url) === GITHUB_TOKEN) {
        expect(options.headers.Accept).toBe('application/json');
        const payload = JSON.parse(options.body);
        expect(payload.redirect_uri).toBe('http://localhost:5000/api/auth/github/callback');
        return response({ access_token: 'github-access-token' });
      }
      if (String(url) === GITHUB_USER) {
        return response({
          id: 4242,
          login: 'octocat',
          name: 'The Octocat',
          avatar_url: 'https://avatars.example/octocat'
        });
      }
      if (String(url) === GITHUB_EMAILS) {
        return response([
          {
            email: 'octocat@users.noreply.github.com',
            primary: true,
            verified: true
          },
          { email: 'unverified@example.com', primary: true, verified: false },
          { email: 'verified@example.com', primary: false, verified: true }
        ]);
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const callback = await request(app)
      .get('/api/auth/github/callback')
      .query({ code: 'github-code', state });
    expectSuccess(callback, 'github');

    const user = await User.findOne({ email: 'verified@example.com' });
    expect(user).toMatchObject({
      githubId: '4242',
      emailVerified: true,
      name: 'The Octocat'
    });
    expect(await User.findOne({ email: 'octocat@users.noreply.github.com' })).toBeNull();

    expect(
      selectVerifiedEmail([
        { email: 'private@users.noreply.github.com', primary: true, verified: true },
        { email: 'real@example.com', primary: false, verified: true }
      ])
    ).toBe('real@example.com');
  });

  test('rejects accounts without any usable verified email', async () => {
    const state = stateFrom(await request(app).get('/api/auth/github'));
    global.fetch = jest.fn(async (url) => {
      if (String(url) === GITHUB_TOKEN) return response({ access_token: 'github-access-token' });
      if (String(url) === GITHUB_USER) return response({ id: 99, login: 'private-user' });
      if (String(url) === GITHUB_EMAILS) {
        return response([{ email: 'private-user@users.noreply.github.com', primary: true, verified: true }]);
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const callback = await request(app)
      .get('/api/auth/github/callback')
      .query({ code: 'github-code', state });
    expectError(callback, 'no verified email');
    expect(await User.findOne({ githubId: '99' })).toBeNull();
  });

  test('provider-denied callbacks redirect to a safe frontend error', async () => {
    global.fetch = jest.fn();
    const denied = await request(app)
      .get('/api/auth/github/callback')
      .query({ error: 'access_denied', error_description: '<script>evil()</script>' });
    expectError(denied, 'cancelled');
    expect(denied.headers.location).not.toContain('script');
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

describe('Password login cookie lifetime', () => {
  test('rememberMe changes the cookie lifetime without changing the login response', async () => {
    const user = await registerUser();
    const login = await request(app).post('/api/auth/login').send({
      email: user.email,
      password: user.password,
      rememberMe: false
    });
    expect(login.status).toBe(200);
    expect(login.body.success).toBe(true);
    expect(login.body.data.token).toBeTruthy();
    expect(login.body.data.user.email).toBe(user.email);
    expect(login.headers['set-cookie']?.join(';')).toContain('Max-Age=43200');

    const legacy = await request(app).post('/api/auth/login').send({
      email: user.email,
      password: user.password
    });
    expect(legacy.status).toBe(200);
    expect(legacy.headers['set-cookie']?.join(';')).toContain('Max-Age=604800');

    const remembered = await request(app).post('/api/auth/login').send({
      email: user.email,
      password: user.password,
      rememberMe: true
    });
    expect(remembered.status).toBe(200);
    expect(remembered.headers['set-cookie']?.join(';')).toContain('Max-Age=2592000');

    const rejected = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password, rememberMe: 'yes' });
    expect(rejected.status).toBe(422);
  });
});
