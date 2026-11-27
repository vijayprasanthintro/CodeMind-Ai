const { app, request, registerUser } = require('./helpers');

describe('Settings and profile management', () => {
  test('returns safe defaults and never exposes stored secrets', async () => {
    const user = await registerUser();

    const initial = await request(app).get('/api/settings').set(user.auth);
    expect(initial.status).toBe(200);
    expect(initial.body.data.settings.theme).toBe('light');
    expect(initial.body.data.settings.ai.apiKeySet).toBe(false);
    expect(initial.body.data.settings.ai.apiKey).toBeUndefined();
    expect(initial.body.data.settings.ai.apiKeyEncrypted).toBeUndefined();

    const updated = await request(app)
      .put('/api/settings')
      .set(user.auth)
      .send({
        name: 'Updated Name',
        theme: 'light',
        ai: {
          provider: 'openai',
          baseUrl: 'https://api.example.com/v1',
          model: 'example-model',
          embeddingModel: 'example-embed',
          apiKey: 'sk-test-secret-value',
          temperature: 0.4,
          maxTokens: 1200
        },
        notifications: {
          indexingAlerts: false,
          productUpdates: true,
          weeklyDigest: true
        }
      });

    expect(updated.status).toBe(200);
    expect(updated.body.data.user.name).toBe('Updated Name');
    expect(updated.body.data.settings.theme).toBe('light');
    expect(updated.body.data.settings.ai.apiKeySet).toBe(true);
    expect(updated.body.data.settings.ai.keySource).toBe('user');
    expect(JSON.stringify(updated.body)).not.toContain('sk-test-secret-value');
    expect(updated.body.data.settings.ai.apiKeyEncrypted).toBeUndefined();
    expect(updated.body.data.settings.notifications).toEqual({
      indexingAlerts: false,
      productUpdates: true,
      weeklyDigest: true
    });

    const me = await request(app).get('/api/auth/me').set(user.auth);
    expect(me.body.data.user.name).toBe('Updated Name');
    expect(me.body.data.settings.ai.apiKeySet).toBe(true);
  });

  test('changes password only with the current password', async () => {
    const user = await registerUser();

    const wrong = await request(app)
      .put('/api/settings')
      .set(user.auth)
      .send({ currentPassword: 'WrongPassword1', newPassword: 'ChangedPass123' });
    expect(wrong.status).toBe(400);

    const correct = await request(app)
      .put('/api/settings')
      .set(user.auth)
      .send({ currentPassword: user.password, newPassword: 'ChangedPass123' });
    expect(correct.status).toBe(200);

    const oldLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'ChangedPass123' });
    expect(newLogin.status).toBe(200);
  });

  test('validates theme and disconnects GitHub safely', async () => {
    const user = await registerUser();

    const invalidTheme = await request(app)
      .put('/api/settings')
      .set(user.auth)
      .send({ theme: 'neon' });
    expect(invalidTheme.status).toBe(422);

    const disconnect = await request(app)
      .put('/api/settings')
      .set(user.auth)
      .send({ disconnectGithub: true });
    expect(disconnect.status).toBe(200);
    expect(disconnect.body.data.settings.github.connected).toBe(false);

    const githubStatus = await request(app).get('/api/github/status').set(user.auth);
    expect(githubStatus.body.data.connected).toBe(false);
  });

  test('reports health and database status', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('ok');
    expect(response.body.data.database).toBe('connected');
  });
});
