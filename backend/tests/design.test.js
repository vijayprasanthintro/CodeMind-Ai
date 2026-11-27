const { app, request, registerUser } = require('./helpers');
const User = require('../models/User');
const PlatformTheme = require('../models/PlatformTheme');

async function makeAdmin() {
  const user = await registerUser();
  await User.updateOne({ _id: user.user.id }, { $set: { role: 'admin' } });
  return user;
}

describe('Platform design APIs', () => {
  test('serves the default premium-dark theme anonymously', async () => {
    const response = await request(app).get('/api/design/theme');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      preset: 'premium-dark',
      label: 'Premium Dark',
      description: 'Charcoal surfaces, warm metallic accents, and calm contrast.',
      updatedAt: null
    });
    expect(response.body.data.tokens.dark).toMatchObject({
      primary: '#7dd3c0',
      background: '#090c10',
      text: '#e9eef2'
    });
    expect(response.body.data.tokens.light).toMatchObject({
      primary: '#0f766e',
      background: '#f6f7f9'
    });
    expect(response.body.data.presets).toBeUndefined();
    expect(response.body.data.modes).toBeUndefined();
    expect(await PlatformTheme.countDocuments()).toBe(0);
  });

  test('lets an admin apply a preset, patch dark tokens and reset to defaults', async () => {
    const admin = await makeAdmin();

    const catalog = await request(app).get('/api/admin/design').set(admin.auth);
    expect(catalog.status).toBe(200);
    expect(catalog.body.data.preset).toBe('premium-dark');
    expect(catalog.body.data.modes).toEqual(['dark', 'light']);
    expect(catalog.body.data.presets.length).toBeGreaterThanOrEqual(7);
    expect(catalog.body.data.presets.find((preset) => preset.key === 'midnight-blue').label).toBe('Midnight Blue');

    const applied = await request(app)
      .put('/api/admin/design')
      .set(admin.auth)
      .send({ preset: 'midnight-blue' });
    expect(applied.status).toBe(200);
    expect(applied.body.data.theme).toMatchObject({ preset: 'midnight-blue', label: 'Midnight Blue' });
    expect(applied.body.data.theme.tokens.dark.primary).toBe('#60a5fa');

    let publicTheme = await request(app).get('/api/design/theme');
    expect(publicTheme.status).toBe(200);
    expect(publicTheme.body.data.preset).toBe('midnight-blue');
    expect(publicTheme.body.data.tokens.dark.primary).toBe('#60a5fa');
    expect(publicTheme.body.data.updatedAt).toBeTruthy();

    const patched = await request(app)
      .put('/api/admin/design')
      .set(admin.auth)
      .send({
        preset: 'midnight-blue',
        mode: 'dark',
        tokens: { primary: '#123456', accent: '#ABCDEF' }
      });
    expect(patched.status).toBe(200);
    expect(patched.body.data.theme.tokens.dark).toMatchObject({ primary: '#123456', accent: '#abcdef' });
    expect(patched.body.data.theme.tokens.light.primary).toBe('#1d4ed8');

    publicTheme = await request(app).get('/api/design/theme');
    expect(publicTheme.body.data.tokens.dark.primary).toBe('#123456');
    expect(publicTheme.body.data.tokens.light.primary).toBe('#1d4ed8');

    const reset = await request(app).post('/api/admin/design/reset').set(admin.auth);
    expect(reset.status).toBe(200);
    expect(reset.body.data.theme).toMatchObject({ preset: 'premium-dark', label: 'Premium Dark' });
    expect(reset.body.data.theme.tokens.dark.primary).toBe('#7dd3c0');
    expect(await PlatformTheme.countDocuments()).toBe(0);

    publicTheme = await request(app).get('/api/design/theme');
    expect(publicTheme.body.data.preset).toBe('premium-dark');
    expect(publicTheme.body.data.tokens.dark.primary).toBe('#7dd3c0');

    const logs = await request(app).get('/api/admin/audit-logs').set(admin.auth);
    expect(logs.body.data.logs.map((log) => log.action)).toEqual(
      expect.arrayContaining(['design.updated', 'design.reset'])
    );
    expect(logs.body.data.logs.filter((log) => log.action === 'design.updated')).toHaveLength(2);
  });
});
