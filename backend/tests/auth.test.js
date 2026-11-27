const { app, request, registerUser } = require('./helpers');

describe('Authentication API', () => {
  test('registers a user, hashes the password and returns a JWT', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'Password123'
    });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.token).toBeTruthy();
    expect(response.body.data.user.email).toBe('ada@example.com');
    expect(response.body.data.user.passwordHash).toBeUndefined();
    expect(response.headers['set-cookie']?.join(';')).toContain('cm_token');
  });

  test('rejects duplicate emails and weak passwords', async () => {
    await registerUser({ email: 'duplicate@example.com' });

    const duplicate = await request(app).post('/api/auth/register').send({
      name: 'Another User',
      email: 'duplicate@example.com',
      password: 'Password123'
    });
    expect(duplicate.status).toBe(409);

    const weak = await request(app).post('/api/auth/register').send({
      name: 'Weak User',
      email: 'weak@example.com',
      password: 'short'
    });
    expect(weak.status).toBe(422);
    expect(weak.body.error.details.length).toBeGreaterThan(0);
  });

  test('logs in, returns the current user and rejects bad credentials', async () => {
    const user = await registerUser({ email: 'login@example.com' });

    const login = await request(app).post('/api/auth/login').send({
      email: 'login@example.com',
      password: user.password
    });
    expect(login.status).toBe(200);
    expect(login.body.data.token).toBeTruthy();

    const me = await request(app).get('/api/auth/me').set(user.auth);
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe('login@example.com');
    expect(me.body.data.settings.theme).toBe('light');

    const bad = await request(app).post('/api/auth/login').send({
      email: 'login@example.com',
      password: 'WrongPassword1'
    });
    expect(bad.status).toBe(401);

    const unauthorized = await request(app).get('/api/auth/me');
    expect(unauthorized.status).toBe(401);
  });

  test('supports forgot-password and reset-password', async () => {
    const user = await registerUser({ email: 'reset@example.com' });

    const forgot = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'reset@example.com' });
    expect(forgot.status).toBe(200);
    expect(forgot.body.data.resetToken).toBeTruthy();

    const reset = await request(app).post('/api/auth/reset-password').send({
      token: forgot.body.data.resetToken,
      password: 'NewPassword456'
    });
    expect(reset.status).toBe(200);

    const oldLogin = await request(app).post('/api/auth/login').send({
      email: user.email,
      password: user.password
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post('/api/auth/login').send({
      email: user.email,
      password: 'NewPassword456'
    });
    expect(newLogin.status).toBe(200);

    const reuse = await request(app).post('/api/auth/reset-password').send({
      token: forgot.body.data.resetToken,
      password: 'AnotherPass789'
    });
    expect(reuse.status).toBe(400);
  });

  test('forgot-password does not reveal whether an account exists', async () => {
    const response = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'nobody@example.com' });
    expect(response.status).toBe(200);
    expect(response.body.data.resetToken).toBeUndefined();
  });
});
