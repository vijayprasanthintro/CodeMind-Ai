import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Github,
  Globe2,
  KeyRound,
  Laptop,
  Lock,
  MonitorSmartphone,
  Palette,
  Save,
  Server,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Zap
} from 'lucide-react';
import AnimatedBackdrop from '../components/AnimatedBackdrop';
import ParticleWave from '../components/ParticleWave';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge from '../components/ui/Badge';
import { PageLoader } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { settingsService } from '../services/settingsService';
import { githubService } from '../services/githubService';
import GitHubPatGuide from '../components/GitHubPatGuide';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { AI_PROVIDERS } from '../utils/constants';
import { formatDateTime, getErrorMessage } from '../utils/format';

const SECTIONS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'ai', label: 'AI provider', icon: Sparkles },
  { id: 'github', label: 'GitHub', icon: Github },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'security', label: 'Security', icon: Lock }
];

export default function Settings() {
  const { user, refresh } = useAuth();
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [github, setGithub] = useState({ connected: false, username: '', connectedAt: null });
  const [oauthConfigured, setOauthConfigured] = useState(false);
  const [connectingGithub, setConnectingGithub] = useState(false);
  const [notifications, setNotifications] = useState({
    indexingAlerts: true,
    productUpdates: false,
    weeklyDigest: false
  });
  const [error, setError] = useState('');
  const [testResult, setTestResult] = useState(null);
  const [profile, setProfile] = useState({ name: '', email: '' });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [ai, setAi] = useState({
    provider: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    embeddingModel: 'text-embedding-3-small',
    apiKey: '',
    apiKeySet: false,
    keySource: 'none',
    temperature: 0.2,
    maxTokens: 1800,
    embeddingEnabled: true
  });
  const [githubToken, setGithubToken] = useState('');

  useDocumentTitle('Settings');

  useEffect(() => {
    let cancelled = false;
    settingsService
      .get()
      .then((data) => {
        if (cancelled) return;
        setAiConfigured(Boolean(data.aiConfigured));
        setGithub(data.settings.github || { connected: false });
        setNotifications(
          data.settings.notifications || { indexingAlerts: true, productUpdates: false, weeklyDigest: false }
        );
        setProfile({ name: user?.name || '', email: user?.email || '' });
        setAi((current) => ({ ...current, ...data.settings.ai }));
        githubService
          .status()
          .then((status) => setOauthConfigured(Boolean(status.oauthConfigured)))
          .catch(() => setOauthConfigured(false));
      })
      .catch((requestError) => setError(getErrorMessage(requestError, 'Could not load settings')))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.name, user?.email]);

  const providerHint = useMemo(
    () => AI_PROVIDERS.find((provider) => provider.value === ai.provider)?.hint || '',
    [ai.provider]
  );

  const save = async (payload, successMessage = 'Settings saved') => {
    setSaving(true);
    setError('');
    try {
      const data = await settingsService.update(payload);
      setAiConfigured(Boolean(data.aiConfigured));
      setGithub(data.settings.github || github);
      setAi((current) => ({ ...current, ...data.settings.ai, apiKey: '' }));
      if (data.settings.notifications) setNotifications(data.settings.notifications);
      setGithubToken('');
      if (data.user) setProfile({ name: data.user.name, email: data.user.email });
      await refresh();
      toast.success(successMessage);
      return true;
    } catch (requestError) {
      const message = getErrorMessage(requestError, 'Could not save settings');
      setError(message);
      toast.error('Could not save settings', message);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    await save({ name: profile.name, email: profile.email }, 'Profile updated');
  };

  const savePassword = async (event) => {
    event.preventDefault();
    if (passwords.newPassword !== passwords.confirm) {
      setError('New passwords do not match');
      return;
    }
    const ok = await save(
      { currentPassword: passwords.currentPassword, newPassword: passwords.newPassword },
      'Password updated'
    );
    if (ok) setPasswords({ currentPassword: '', newPassword: '', confirm: '' });
  };

  const saveAI = async (event) => {
    event.preventDefault();
    await save(
      {
        ai: {
          provider: ai.provider,
          baseUrl: ai.baseUrl,
          model: ai.model,
          embeddingModel: ai.embeddingModel,
          temperature: Number(ai.temperature),
          maxTokens: Number(ai.maxTokens),
          embeddingEnabled: ai.embeddingEnabled,
          ...(ai.apiKey ? { apiKey: ai.apiKey } : {})
        }
      },
      'AI settings saved'
    );
  };

  const testAI = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const result = await settingsService.testAI();
      setTestResult({ ok: true, ...result });
      toast.success('AI connection works', result.model ? `Model: ${result.model}` : undefined);
    } catch (requestError) {
      setTestResult({ ok: false, message: getErrorMessage(requestError, 'Connection test failed') });
    } finally {
      setTesting(false);
    }
  };

  const clearKey = async () => {
    if (!window.confirm('Remove the stored API key? AI chat will stop working until a new key is added.')) return;
    await save({ ai: { clearApiKey: true } }, 'API key removed');
  };

  const saveGithub = async (event) => {
    event.preventDefault();
    if (!githubToken.trim()) {
      setError('Paste a GitHub personal access token first.');
      return;
    }
    const ok = await save({ githubToken: githubToken.trim() }, 'GitHub connected');
    if (ok) setGithubToken('');
  };

  const disconnectGithub = async () => {
    if (!window.confirm('Disconnect GitHub? Private repository imports will stop working.')) return;
    await save({ disconnectGithub: true }, 'GitHub disconnected');
  };

  const changeTheme = async (nextTheme) => {
    setTheme(nextTheme);
    await save({ theme: nextTheme }, 'Theme updated');
  };

  const saveNotifications = async (event) => {
    event.preventDefault();
    await save({ notifications }, 'Notification preferences saved');
  };

  const startGithubOAuth = async () => {
    setConnectingGithub(true);
    setError('');
    try {
      const data = await githubService.oauthStart();
      window.location.href = data.url;
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'GitHub OAuth is not configured on this server'));
      setConnectingGithub(false);
    }
  };

  const sessionInfo = useMemo(() => {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const browser = /Edg\//.test(ua)
      ? 'Microsoft Edge'
      : /Chrome\//.test(ua)
        ? 'Google Chrome'
        : /Firefox\//.test(ua)
          ? 'Mozilla Firefox'
          : /Safari\//.test(ua)
            ? 'Safari'
            : 'Current browser';
    const platform = /Windows/.test(ua)
      ? 'Windows'
      : /Mac OS/.test(ua)
        ? 'macOS'
        : /Android/.test(ua)
          ? 'Android'
          : /iPhone|iPad/.test(ua)
            ? 'iOS'
            : 'Desktop';
    let timezone = 'Unknown';
    try {
      timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unknown';
    } catch (error) {
      timezone = 'Unknown';
    }
    return { browser, platform, timezone };
  }, []);

  if (loading) {
    return (
      <div className="page">
        <PageLoader label="Loading settings" />
      </div>
    );
  }

  return (
    <div className="page settings-page">
      <div className="dash-hero animated-surface" style={{ marginBottom: 18 }}>
        <AnimatedBackdrop variant="hero" particle />
        <ParticleWave className="dash-particle-wave" />
        <div className="dash-hero-text">
          <span className="eyebrow">Configuration</span>
          <h1>Settings</h1>
          <p>Manage your profile, appearance, AI provider and GitHub connection.</p>
        </div>
      </div>

      {error ? (
        <div className="inline-alert danger">
          <AlertTriangle size={15} />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {SECTIONS.map((section) => (
            <a key={section.id} href={`#${section.id}`}>
              <section.icon size={15} />
              {section.label}
            </a>
          ))}
          <div className="settings-nav-status">
            <span className={aiConfigured ? 'ok' : 'warn'}>
              {aiConfigured ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
              AI {aiConfigured ? 'connected' : 'not configured'}
            </span>
            <span className={github.connected ? 'ok' : 'warn'}>
              {github.connected ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
              GitHub {github.connected ? 'connected' : 'not connected'}
            </span>
          </div>
        </nav>

        <div className="settings-main">
          <section className="panel" id="profile">
            <div className="panel-head">
              <h2>
                <User size={17} /> Profile
              </h2>
              <p>Your display name and sign-in email.</p>
            </div>
            <form onSubmit={saveProfile} className="settings-form">
              <div className="form-grid">
                <Input
                  label="Full name"
                  value={profile.name}
                  onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))}
                  required
                  minLength={2}
                  maxLength={60}
                />
                <Input
                  label="Email"
                  type="email"
                  value={profile.email}
                  onChange={(event) => setProfile((current) => ({ ...current, email: event.target.value }))}
                  required
                />
              </div>
              <div className="settings-actions">
                <Button type="submit" icon={Save} loading={saving}>
                  Save profile
                </Button>
              </div>
            </form>
          </section>

          <section className="panel" id="appearance">
            <div className="panel-head">
              <h2>
                <Palette size={17} /> Appearance
              </h2>
              <p>Theme is stored in your account and applied on every device.</p>
            </div>
            <div className="theme-options">
              {[
                { value: 'light', label: 'Light', description: 'Bright blue-tinted glass surfaces.' },
                { value: 'dark', label: 'Dark', description: 'Deep midnight navy with electric-blue ambient lighting. Default.' },
                { value: 'system', label: 'System', description: 'Follow your operating system preference.' }
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`theme-option ${theme === option.value ? 'selected' : ''}`}
                  onClick={() => changeTheme(option.value)}
                >
                  <span className={`theme-swatch theme-${option.value}`}>
                    <i />
                    <i />
                  </span>
                  <strong>{option.label}</strong>
                  <span>{option.description}</span>
                  {theme === option.value ? <CheckCircle2 size={15} className="theme-check" /> : null}
                </button>
              ))}
            </div>
          </section>

          <section className="panel" id="ai">
            <div className="panel-head panel-head-row">
              <div>
                <h2>
                  <Sparkles size={17} /> AI provider
                </h2>
                <p>Any OpenAI-compatible endpoint. Keys are encrypted at rest with AES-256-GCM.</p>
              </div>
              <Badge tone={aiConfigured ? 'success' : 'warning'} dot>
                {aiConfigured ? `Connected · ${ai.keySource === 'server' ? 'server key' : 'your key'}` : 'Not configured'}
              </Badge>
            </div>

            <form onSubmit={saveAI} className="settings-form">
              <div className="form-grid">
                <Select
                  label="Provider"
                  value={ai.provider}
                  onChange={(event) => setAi((current) => ({ ...current, provider: event.target.value }))}
                  hint={providerHint}
                >
                  {AI_PROVIDERS.map((provider) => (
                    <option key={provider.value} value={provider.value}>
                      {provider.label}
                    </option>
                  ))}
                </Select>
                <Input
                  label="Base URL"
                  value={ai.baseUrl}
                  onChange={(event) => setAi((current) => ({ ...current, baseUrl: event.target.value }))}
                  placeholder="https://api.openai.com/v1"
                  mono
                />
                <Input
                  label="Chat model"
                  value={ai.model}
                  onChange={(event) => setAi((current) => ({ ...current, model: event.target.value }))}
                  placeholder="gpt-4o-mini"
                  mono
                />
                <Input
                  label="Embedding model"
                  value={ai.embeddingModel}
                  onChange={(event) => setAi((current) => ({ ...current, embeddingModel: event.target.value }))}
                  placeholder="text-embedding-3-small"
                  mono
                  hint="Used for new embeddings; existing local embeddings still retrieve."
                />
              </div>

              <div className="form-grid">
                <Input
                  label={ai.apiKeySet ? 'Replace API key' : 'API key'}
                  type="password"
                  icon={KeyRound}
                  value={ai.apiKey}
                  onChange={(event) => setAi((current) => ({ ...current, apiKey: event.target.value }))}
                  placeholder={ai.apiKeySet ? '•••••••••••• (stored, encrypted)' : 'sk-…'}
                  hint={ai.apiKeySet ? 'Leave blank to keep the stored key.' : 'Stored encrypted; never returned by the API.'}
                  autoComplete="off"
                />
                <Input
                  label="Max tokens"
                  type="number"
                  min={128}
                  max={8000}
                  value={ai.maxTokens}
                  onChange={(event) => setAi((current) => ({ ...current, maxTokens: event.target.value }))}
                />
                <Input
                  label="Temperature"
                  type="number"
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={ai.temperature}
                  onChange={(event) => setAi((current) => ({ ...current, temperature: event.target.value }))}
                  hint="Lower is more deterministic. 0.2 is a good default for code."
                />
                <label className="toggle-field">
                  <input
                    type="checkbox"
                    checked={ai.embeddingEnabled}
                    onChange={(event) =>
                      setAi((current) => ({ ...current, embeddingEnabled: event.target.checked }))
                    }
                  />
                  <span>
                    <strong>Generate embeddings</strong>
                    <span>Disable to use lexical retrieval only on the next index.</span>
                  </span>
                </label>
              </div>

              <div className="settings-actions settings-actions-split">
                <div className="settings-actions-left">
                  <Button type="submit" icon={Save} loading={saving}>
                    Save AI settings
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    icon={Zap}
                    onClick={testAI}
                    loading={testing}
                    disabled={!aiConfigured}
                  >
                    Test connection
                  </Button>
                  {ai.keySource === 'user' ? (
                    <Button type="button" variant="ghost" icon={Trash2} onClick={clearKey}>
                      Remove key
                    </Button>
                  ) : null}
                </div>
              </div>

              {testResult ? (
                <div className={`inline-alert ${testResult.ok ? 'success' : 'danger'}`}>
                  {testResult.ok ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                  <span>
                    {testResult.ok
                      ? `Connection succeeded${testResult.model ? ` with ${testResult.model}` : ''}${
                          testResult.latencyMs ? ` in ${testResult.latencyMs} ms` : ''
                        }.`
                      : testResult.message}
                  </span>
                </div>
              ) : null}
            </form>

            <div className="settings-note">
              <Server size={15} />
              <div>
                <strong>Server-level fallback</strong>
                <p>
                  If you do not store a personal key, the API falls back to <code>AI_API_KEY</code> from the backend
                  environment. Without either, chat returns a clear configuration error instead of a fabricated
                  answer.
                </p>
              </div>
            </div>
          </section>

          <section className="panel" id="github">
            <div className="panel-head panel-head-row">
              <div>
                <h2>
                  <Github size={17} /> GitHub
                </h2>
                <p>Connect with GitHub OAuth, or use a personal access token as a fallback.</p>
              </div>
              <Badge tone={github.connected ? 'success' : 'neutral'} dot>
                {github.connected ? github.username || 'Connected' : 'Not connected'}
              </Badge>
            </div>

            <div className="github-connect-actions" style={{ justifyContent: 'flex-start', marginBottom: 16 }}>
              <Button
                icon={Github}
                onClick={startGithubOAuth}
                loading={connectingGithub}
                disabled={!oauthConfigured}
                title={
                  oauthConfigured
                    ? 'Authorize CodeMind with GitHub'
                    : 'Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET on the backend to enable OAuth'
                }
              >
                {github.connected ? 'Reconnect with GitHub' : 'Connect with GitHub'}
              </Button>
              {!oauthConfigured ? (
                <span style={{ fontSize: 11.5, color: 'var(--text-dim)' }}>
                  OAuth is not configured on this deployment — use a token below.
                </span>
              ) : null}
            </div>

            {github.connected ? (
              <div className="github-status">
                <div className="github-status-main">
                  <span className="github-status-icon">
                    <Github size={20} />
                  </span>
                  <div>
                    <strong>Connected as {github.username || 'GitHub user'}</strong>
                    <span>
                      {github.connectedAt
                        ? `Since ${formatDateTime(github.connectedAt)}`
                        : 'Token stored encrypted'}
                    </span>
                  </div>
                </div>
                <Button variant="danger" size="sm" icon={Trash2} onClick={disconnectGithub}>
                  Disconnect
                </Button>
              </div>
            ) : null}

            <form onSubmit={saveGithub} className="settings-form">
              <Input
                label={github.connected ? 'Replace token' : 'Personal access token'}
                type="password"
                icon={KeyRound}
                value={githubToken}
                onChange={(event) => setGithubToken(event.target.value)}
                placeholder="ghp_… or github_pat_…"
                hint="Fine-grained: Contents (read) + Metadata (read). Classic: repo scope."
                autoComplete="off"
              />
              <div className="settings-actions">
                <Button type="submit" icon={ShieldCheck} loading={saving}>
                  {github.connected ? 'Replace token' : 'Connect with token'}
                </Button>
              </div>
            </form>

            <GitHubPatGuide />

            <div className="settings-note">
              <ShieldCheck size={15} />
              <div>
                <strong>Token handling</strong>
                <p>
                  The token is validated against the GitHub API, encrypted with AES-256-GCM and never sent back to
                  the browser. Revoke it on GitHub at any time. OAuth access tokens follow the same storage rules.
                </p>
              </div>
            </div>
          </section>

          <section className="panel" id="notifications">
            <div className="panel-head">
              <h2>
                <Bell size={17} /> Notifications
              </h2>
              <p>Choose which workspace events should reach you. Preferences are stored with your account.</p>
            </div>
            <form onSubmit={saveNotifications} className="settings-form">
              <label className="toggle-field">
                <input
                  type="checkbox"
                  checked={notifications.indexingAlerts}
                  onChange={(event) =>
                    setNotifications((current) => ({ ...current, indexingAlerts: event.target.checked }))
                  }
                />
                <span>
                  <strong>Indexing alerts</strong>
                  <span>Notify me when a repository finishes indexing or fails.</span>
                </span>
              </label>
              <label className="toggle-field">
                <input
                  type="checkbox"
                  checked={notifications.productUpdates}
                  onChange={(event) =>
                    setNotifications((current) => ({ ...current, productUpdates: event.target.checked }))
                  }
                />
                <span>
                  <strong>Product updates</strong>
                  <span>Occasional notes about new CodeMind capabilities.</span>
                </span>
              </label>
              <label className="toggle-field">
                <input
                  type="checkbox"
                  checked={notifications.weeklyDigest}
                  onChange={(event) =>
                    setNotifications((current) => ({ ...current, weeklyDigest: event.target.checked }))
                  }
                />
                <span>
                  <strong>Weekly digest</strong>
                  <span>A summary of repository and AI activity in your workspace.</span>
                </span>
              </label>
              <div className="settings-actions">
                <Button type="submit" icon={Save} loading={saving}>
                  Save notifications
                </Button>
              </div>
            </form>
            <div className="settings-note">
              <Server size={15} />
              <div>
                <strong>Delivery</strong>
                <p>
                  Preferences are persisted now. Outbound email delivery requires an SMTP provider in the backend
                  environment; until then, critical indexing status is always visible in the app.
                </p>
              </div>
            </div>
          </section>

          <section className="panel" id="security">
            <div className="panel-head">
              <h2>
                <Lock size={17} /> Security
              </h2>
              <p>Update your password and review how credentials are protected.</p>
            </div>

            <div className="security-facts" style={{ marginBottom: 18 }}>
              <div className="security-fact">
                <ShieldCheck size={15} />
                <div>
                  <strong>Password hashing</strong>
                  <span>bcrypt with a per-user salt; plaintext is never stored.</span>
                </div>
              </div>
              <div className="security-fact">
                <KeyRound size={15} />
                <div>
                  <strong>Encrypted secrets</strong>
                  <span>AI keys and GitHub tokens use AES-256-GCM at rest.</span>
                </div>
              </div>
              <div className="security-fact">
                <MonitorSmartphone size={15} />
                <div>
                  <strong>Scoped sessions</strong>
                  <span>JWT sessions expire automatically and are bound to your account.</span>
                </div>
              </div>
              <div className="security-fact">
                <Globe2 size={15} />
                <div>
                  <strong>No token exposure</strong>
                  <span>Secrets are never returned by the API or written to the browser.</span>
                </div>
              </div>
            </div>

            <div className="panel-head" style={{ marginTop: 8 }}>
              <h3 style={{ fontSize: 14 }}>Current session</h3>
              <p>This device is signed in to your CodeMind workspace.</p>
            </div>
            <div className="session-row">
              <span className="session-icon">
                <Laptop size={16} />
              </span>
              <div className="session-text">
                <strong>
                  {sessionInfo.browser} on {sessionInfo.platform}
                </strong>
                <span>
                  {sessionInfo.timezone} · signed in as {user?.email || 'your account'}
                </span>
              </div>
              <Badge tone="success" dot>
                Active
              </Badge>
            </div>

            <div className="panel-head" style={{ marginTop: 20 }}>
              <h3 style={{ fontSize: 14 }}>Change password</h3>
              <p>You must confirm your current password before setting a new one.</p>
            </div>
            <form onSubmit={savePassword} className="settings-form">
              <Input
                label="Current password"
                type="password"
                icon={Lock}
                autoComplete="current-password"
                value={passwords.currentPassword}
                onChange={(event) =>
                  setPasswords((current) => ({ ...current, currentPassword: event.target.value }))
                }
                required
              />
              <div className="form-grid">
                <Input
                  label="New password"
                  type="password"
                  icon={Lock}
                  autoComplete="new-password"
                  minLength={8}
                  value={passwords.newPassword}
                  onChange={(event) => setPasswords((current) => ({ ...current, newPassword: event.target.value }))}
                  required
                />
                <Input
                  label="Confirm new password"
                  type="password"
                  icon={Lock}
                  autoComplete="new-password"
                  value={passwords.confirm}
                  onChange={(event) => setPasswords((current) => ({ ...current, confirm: event.target.value }))}
                  required
                />
              </div>
              <div className="settings-actions">
                <Button type="submit" icon={Save} loading={saving}>
                  Update password
                </Button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
