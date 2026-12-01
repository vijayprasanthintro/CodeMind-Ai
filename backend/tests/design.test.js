const { app, request, registerUser } = require('./helpers');
const User = require('../models/User');
const PlatformTheme = require('../models/PlatformTheme');

async function makeAdmin() {
  const user = await registerUser();
  await User.updateOne({ _id: user.user.id }, { $set: { role: 'admin' } });
  return user;
}

describe('Platform design APIs', () => {
  test('serves the default obsidian-glass theme anonymously with a complete identity', async () => {
    const response = await request(app).get('/api/design/theme');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      preset: 'obsidian-glass',
      activeTheme: 'obsidian-glass',
      label: 'Obsidian Glass',
      updatedAt: null
    });
    expect(response.body.data.identity.style).toBe('Deep midnight-navy glass');
    expect(response.body.data.glass.blur).toBeTruthy();
    expect(response.body.data.motion.animationStyle || response.body.data.motion.reveal).toBeTruthy();
    expect(response.body.data.tokens.dark).toMatchObject({
      primary: '#38bdf8',
      background: '#030712',
      text: '#e8f2ff',
      chartSeries: expect.any(String),
      glassBlur: '22px',
      sidebarBackground: '#050a14'
    });
    expect(response.body.data.tokens.light).toMatchObject({
      primary: '#0284c7',
      background: '#f4f9ff'
    });
    expect(response.body.data.presets).toBeUndefined();
    expect(response.body.data.modes).toBeUndefined();
    expect(await PlatformTheme.countDocuments()).toBe(0);
  });

  test('publishes exactly four complete presets and applies one globally', async () => {
    const admin = await makeAdmin();

    const catalog = await request(app).get('/api/admin/design').set(admin.auth);
    expect(catalog.status).toBe(200);
    expect(catalog.body.data.preset).toBe('obsidian-glass');
    expect(catalog.body.data.modes).toEqual(['dark', 'light']);
    expect(catalog.body.data.presets.map((preset) => preset.key)).toEqual([
      'obsidian-glass',
      'crystal-white',
      'graphite-luxury',
      'monochrome-fusion'
    ]);
    for (const preset of catalog.body.data.presets) {
      expect(preset.label).toBeTruthy();
      expect(preset.description).toBeTruthy();
      expect(preset.identity.palette.length).toBeGreaterThanOrEqual(5);
      expect(preset.identity.animationStyle).toBeTruthy();
      expect(preset.glass.blur).toBeTruthy();
      expect(preset.motion.duration).toBeGreaterThan(0);
      for (const mode of ['dark', 'light']) {
        expect(preset.tokens[mode].background).toMatch(/^#[0-9a-f]{6}$/);
        expect(preset.tokens[mode].chartSeries).toBeTruthy();
        expect(preset.tokens[mode].sidebarBackground).toBeTruthy();
      }
    }

    const applied = await request(app)
      .put('/api/admin/design')
      .set(admin.auth)
      .send({ preset: 'graphite-luxury' });
    expect(applied.status).toBe(200);
    expect(applied.body.data.theme).toMatchObject({
      preset: 'graphite-luxury',
      activeTheme: 'graphite-luxury',
      label: 'Graphite Luxury'
    });
    expect(applied.body.data.theme.tokens.dark.primary).toBe('#c8ced5');

    const publicTheme = await request(app).get('/api/design/theme');
    expect(publicTheme.body.data.preset).toBe('graphite-luxury');
    expect(publicTheme.body.data.tokens.dark.primary).toBe('#c8ced5');
    expect(publicTheme.body.data.updatedAt).toBeTruthy();
  });

  test('patches tokens per mode, rejects invalid values and resets globally', async () => {
    const admin = await makeAdmin();

    const patched = await request(app)
      .put('/api/admin/design')
      .set(admin.auth)
      .send({
        preset: 'crystal-white',
        mode: 'dark',
        tokens: { primary: '#123456', accent: '#ABCDEF' }
      });
    expect(patched.status).toBe(200);
    expect(patched.body.data.theme.tokens.dark).toMatchObject({ primary: '#123456', accent: '#abcdef' });
    expect(patched.body.data.theme.tokens.light.primary).toBe('#111820');

    const invalid = await request(app)
      .put('/api/admin/design')
      .set(admin.auth)
      .send({ preset: 'not-a-preset' });
    expect(invalid.status).toBe(422);

    const invalidColor = await request(app)
      .put('/api/admin/design')
      .set(admin.auth)
      .send({ tokens: { primary: 'red; background:url(javascript:alert(1))' } });
    expect(invalidColor.status).toBe(422);

    const unchanged = await request(app).get('/api/design/theme');
    expect(unchanged.body.data.preset).toBe('crystal-white');
    expect(unchanged.body.data.tokens.dark.primary).toBe('#123456');

    const reset = await request(app).post('/api/admin/design/reset').set(admin.auth);
    expect(reset.status).toBe(200);
    expect(reset.body.data.theme).toMatchObject({ preset: 'obsidian-glass', label: 'Obsidian Glass' });
    expect(reset.body.data.theme.tokens.dark.primary).toBe('#38bdf8');
    expect(await PlatformTheme.countDocuments()).toBe(0);

    const logs = await request(app).get('/api/admin/audit-logs').set(admin.auth);
    expect(logs.body.data.logs.map((log) => log.action)).toEqual(
      expect.arrayContaining(['design.updated', 'design.reset'])
    );
    expect(logs.body.data.logs.filter((log) => log.action === 'design.updated')).toHaveLength(1);
  });

  test('applies both mode token patches in one validated publish', async () => {
    const admin = await makeAdmin();

    const patched = await request(app)
      .put('/api/admin/design')
      .set(admin.auth)
      .send({
        preset: 'monochrome-fusion',
        tokens: {
          dark: { primary: '#010101' },
          light: { primary: '#fefefe' }
        }
      });
    expect(patched.status).toBe(200);
    expect(patched.body.data.theme.tokens.dark.primary).toBe('#010101');
    expect(patched.body.data.theme.tokens.light.primary).toBe('#fefefe');

    const invalidNested = await request(app)
      .put('/api/admin/design')
      .set(admin.auth)
      .send({ tokens: { light: { primary: 'not-a-color' } } });
    expect(invalidNested.status).toBe(422);

    const invalidKey = await request(app)
      .put('/api/admin/design')
      .set(admin.auth)
      .send({ tokens: { dark: { primary: '#020202', secret: 'not-a-theme-token' } } });
    expect(invalidKey.status).toBe(422);

    const unchanged = await request(app).get('/api/design/theme');
    expect(unchanged.body.data.tokens.light.primary).toBe('#fefefe');
  });

  test('accepts a complete catalog token round trip without rejecting derived tokens', async () => {
    const admin = await makeAdmin();
    const catalog = await request(app).get('/api/admin/design').set(admin.auth);
    const preset = catalog.body.data.presets.find((entry) => entry.key === 'crystal-white');

    const response = await request(app)
      .put('/api/admin/design')
      .set(admin.auth)
      .send({ preset: preset.key, tokens: preset.tokens });

    expect(response.status).toBe(200);
    expect(response.body.error).toBeUndefined();
    expect(response.body.data.theme.tokens.dark.chartSeries).toBeTruthy();
    expect(response.body.data.theme.tokens.dark.glassBlur).toBeTruthy();
    expect(response.body.data.theme.tokens.dark.foreground).toBeTruthy();
    expect(response.body.data.theme.tokens.dark.primary).toBe(preset.tokens.dark.primary);
  });

  test('resolves legacy stored themes without breaking existing database records', async () => {
    await PlatformTheme.create({
      key: 'global',
      preset: 'aurora',
      tokens: { dark: { primary: '#123456' }, light: {} },
      updatedBy: null
    });

    const response = await request(app).get('/api/design/theme');
    expect(response.status).toBe(200);
    expect(response.body.data.preset).toBe('obsidian-glass');
    expect(response.body.data.label).toBe('Obsidian Glass');
    expect(response.body.data.tokens.dark.primary).toBe('#123456');
  });
});
