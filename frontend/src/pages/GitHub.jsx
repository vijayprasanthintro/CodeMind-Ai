import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Github,
  GitBranch,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Unplug,
  UploadCloud
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import AnimatedBackdrop from '../components/AnimatedBackdrop';
import ParticleWave from '../components/ParticleWave';
import RepositoryImportPanel from '../components/github/RepositoryImportPanel';
import GitHubPatGuide from '../components/GitHubPatGuide';
import { githubService } from '../services/githubService';
import { settingsService } from '../services/settingsService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatDateTime, formatNumber, getErrorMessage } from '../utils/format';

export default function GitHub() {
  const { refresh } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [status, setStatus] = useState({ connected: false, username: '', connectedAt: null, oauthConfigured: false });
  const [account, setAccount] = useState(null);
  const [repos, setRepos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reposLoading, setReposLoading] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [visibility, setVisibility] = useState('all');
  const [selected, setSelected] = useState(null);
  const [token, setToken] = useState('');
  const [savingToken, setSavingToken] = useState(false);
  const [connecting, setConnecting] = useState(false);

  useDocumentTitle('GitHub');

  const loadStatus = useCallback(async () => {
    try {
      const data = await githubService.status();
      setStatus(data);
      setError(data.validationError || '');
      if (data.connected) {
        const accountData = await githubService.account().catch(() => null);
        setAccount(accountData);
        const repoData = await githubService.repositories(1).catch(() => null);
        setRepos(repoData?.repositories || []);
      } else {
        setAccount(null);
        setRepos([]);
        setSelected(null);
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load GitHub connection'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    const state = searchParams.get('github');
    if (!state) return;
    const message = searchParams.get('message');
    if (state === 'connected') {
      toast.success('GitHub connected', 'You can now import public and private repositories.');
      refresh();
      loadStatus();
    } else if (state === 'error') {
      toast.error('GitHub connection failed', message || 'Authorization was cancelled.');
    }
    const next = new URLSearchParams(searchParams);
    next.delete('github');
    next.delete('message');
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const startOAuth = async () => {
    setConnecting(true);
    setError('');
    try {
      const data = await githubService.oauthStart();
      window.location.href = data.url;
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'GitHub OAuth is not available'));
      setConnecting(false);
    }
  };

  const saveToken = async (event) => {
    event.preventDefault();
    if (!token.trim()) {
      setError('Paste a personal access token first.');
      return;
    }
    setSavingToken(true);
    setError('');
    try {
      await settingsService.update({ githubToken: token.trim() });
      setToken('');
      toast.success('GitHub connected', 'The token is encrypted on the server.');
      await refresh();
      await loadStatus();
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not validate the token'));
    } finally {
      setSavingToken(false);
    }
  };

  const disconnect = async () => {
    if (!window.confirm('Disconnect GitHub? Private repository imports will stop working.')) return;
    try {
      await githubService.disconnect();
      setSelected(null);
      toast.success('GitHub disconnected', 'Public repositories can still be imported by URL.');
      await refresh();
      await loadStatus();
    } catch (requestError) {
      toast.error('Could not disconnect GitHub', getErrorMessage(requestError));
    }
  };

  const refreshRepos = async () => {
    setReposLoading(true);
    try {
      const data = await githubService.repositories(1);
      setRepos(data.repositories || []);
    } catch (requestError) {
      toast.error('Could not refresh repositories', getErrorMessage(requestError));
    } finally {
      setReposLoading(false);
    }
  };

  // Selecting a row only updates state; the panel below loads details and branches.
  const selectRepo = (repository) => {
    setSelected(repository);
    setError('');
  };

  const filteredRepos = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return repos.filter((repository) => {
      if (visibility === 'private' && !repository.private) return false;
      if (visibility === 'public' && repository.private) return false;
      if (!needle) return true;
      return (
        repository.fullName.toLowerCase().includes(needle) ||
        (repository.description || '').toLowerCase().includes(needle) ||
        (repository.language || '').toLowerCase().includes(needle)
      );
    });
  }, [repos, query, visibility]);

  if (loading) {
    return (
      <div className="page">
        <div className="page-loading">
          <RefreshCw size={18} className="spin" style={{ marginRight: 8 }} />
          Loading GitHub connection…
        </div>
      </div>
    );
  }

  return (
    <div className="page github-page">
      <div className="dash-hero animated-surface" style={{ marginBottom: 18 }}>
        <AnimatedBackdrop variant="hero" particle />
        <ParticleWave className="dash-particle-wave" />
        <div className="dash-hero-text">
          <span className="eyebrow">Workspace</span>
          <h1>GitHub</h1>
          <p>Import public repositories by URL without connecting, or authorize GitHub once to import private repositories with branch selection and live progress.</p>
        </div>
        <div className="dash-hero-actions">
          {status.connected ? (
            <Button variant="secondary" icon={RefreshCw} onClick={loadStatus} loading={reposLoading}>
              Refresh
            </Button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div className="inline-alert danger" role="alert">
          <AlertTriangle size={15} />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="github-page-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          {status.connected ? (
            <>
              <div className="github-account-card">
                <span className="github-account-avatar">
                  {account?.avatarUrl ? (
                    <img src={account.avatarUrl} alt={`${account.username} avatar`} />
                  ) : (
                    <Github size={20} />
                  )}
                </span>
                <div className="github-account-text">
                  <strong>{account?.name || status.username || 'GitHub account'}</strong>
                  <span>
                    @{account?.username || status.username}
                    {status.connectedAt ? ` · connected ${formatDateTime(status.connectedAt)}` : ''}
                  </span>
                  <span>
                    {formatNumber(account?.publicRepos || 0)} public repositories · {formatNumber(repos.length)} accessible
                    to this connection
                  </span>
                </div>
                <Badge tone="success" dot>
                  Connected
                </Badge>
                <Button variant="ghost" size="sm" icon={Unplug} onClick={disconnect}>
                  Disconnect
                </Button>
              </div>

              <div className="github-toolbar">
                <Input
                  icon={Search}
                  placeholder="Search repositories by name, description or language…"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  aria-label="Search GitHub repositories"
                />
                <Select value={visibility} onChange={(event) => setVisibility(event.target.value)} aria-label="Visibility">
                  <option value="all">All visibility</option>
                  <option value="public">Public only</option>
                  <option value="private">Private only</option>
                </Select>
                <Button variant="ghost" size="sm" icon={RefreshCw} onClick={refreshRepos} loading={reposLoading}>
                  Refresh list
                </Button>
              </div>

              <div className="github-list">
                {reposLoading ? (
                  <div className="github-import-empty">
                    <EmptyState
                      icon={Github}
                      title="Loading repositories"
                      description="Asking GitHub for repositories available to your connection…"
                    />
                  </div>
                ) : filteredRepos.length ? (
                  filteredRepos.slice(0, 80).map((repository) => (
                    <button
                      key={repository.id}
                      type="button"
                      className={`github-list-row ${selected?.id === repository.id ? 'selected' : ''}`}
                      onClick={() => selectRepo(repository)}
                    >
                      <span className="github-repo-icon">
                        <Github size={15} />
                      </span>
                      <span className="github-list-main">
                        <strong>{repository.fullName}</strong>
                        <span>{repository.description || 'No description'}</span>
                      </span>
                      <span className="github-list-meta">
                        {repository.private ? (
                          <Badge tone="warning">
                            <Lock size={10} /> Private
                          </Badge>
                        ) : (
                          <Badge tone="neutral">Public</Badge>
                        )}
                        {repository.language ? <span>{repository.language}</span> : null}
                        <span>{formatNumber(repository.stars || 0)} stars</span>
                      </span>
                    </button>
                  ))
                ) : (
                  <div className="github-import-empty animated-surface">
                    <AnimatedBackdrop variant="compact surface" />
                    <EmptyState
                      icon={Github}
                      title={repos.length ? 'No matching repositories' : 'No repositories available'}
                      description={
                        repos.length
                          ? 'Adjust the search or visibility filter, or import by URL below.'
                          : 'Import a public repository by URL below, or check that this connection has repository access.'
                      }
                    />
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="github-connect-panel animated-surface">
              <AnimatedBackdrop variant="compact surface" />
              <span className="github-connect-icon">
                <Github size={26} />
              </span>
              <h2>Connect GitHub</h2>
              <p>
                Public repositories can be imported below without an account. Authorize GitHub OAuth to list
                repositories and import private code without copying tokens. A personal access token remains available
                as a fallback.
              </p>
              <div className="github-connect-actions">
                <Button
                  icon={Github}
                  onClick={startOAuth}
                  loading={connecting}
                  disabled={!status.oauthConfigured}
                  title={
                    status.oauthConfigured
                      ? 'Authorize with GitHub'
                      : 'Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET on the backend to enable OAuth'
                  }
                >
                  Connect with GitHub
                </Button>
                <a
                  href="https://github.com/settings/installations"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="btn btn-secondary"
                >
                  Manage GitHub access
                </a>
              </div>
              {!status.oauthConfigured ? (
                <p style={{ marginTop: 12, fontSize: 11.5 }}>
                  OAuth is not configured on this deployment. Use a personal access token below — it is encrypted at
                  rest and never returned to the browser.
                </p>
              ) : null}

              <form onSubmit={saveToken} style={{ marginTop: 18, textAlign: 'left' }}>
                <Input
                  label="Personal access token (optional fallback)"
                  type="password"
                  icon={ShieldCheck}
                  value={token}
                  onChange={(event) => setToken(event.target.value)}
                  placeholder="github_pat_… or ghp_…"
                  hint="Fine-grained: Contents (read) + Metadata (read). Classic: repo scope for private repositories."
                  autoComplete="off"
                />
                <Button type="submit" icon={Github} loading={savingToken}>
                  Connect with token
                </Button>
              </form>

              <GitHubPatGuide />
            </div>
          )}

          {/* Repository selection + branch picker always sit below the repository list. */}
          <RepositoryImportPanel
            selectedRepository={selected}
            connected={status.connected}
            oauthConfigured={status.oauthConfigured}
            poll
            onImported={(repositoryId) => {
              toast.success('Import complete', 'The repository is indexed and ready to explore.');
              navigate(`/repositories/${repositoryId}`);
            }}
          />
        </div>

        <aside style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="panel">
            <div className="panel-head">
              <h2>
                <ShieldCheck size={16} /> Connection security
              </h2>
            </div>
            <div className="security-facts">
              <div className="security-fact">
                <ShieldCheck size={15} />
                <div>
                  <strong>Encrypted at rest</strong>
                  <span>AES-256-GCM with the server ENCRYPTION_KEY.</span>
                </div>
              </div>
              <div className="security-fact">
                <Lock size={15} />
                <div>
                  <strong>Never exposed</strong>
                  <span>OAuth/token credentials are used server-side and never returned to the browser.</span>
                </div>
              </div>
              <div className="security-fact">
                <RefreshCw size={15} />
                <div>
                  <strong>Revocable</strong>
                  <span>Disconnect here or revoke access on GitHub at any time.</span>
                </div>
              </div>
              <div className="security-fact">
                <GitBranch size={15} />
                <div>
                  <strong>Branch-aware</strong>
                  <span>Import any branch, not only the default.</span>
                </div>
              </div>
            </div>
          </div>

          <div className="panel panel-muted">
            <h3>How import works</h3>
            <ol className="side-list side-list-ordered">
              <li>CodeMind downloads the selected branch zipball through the GitHub API.</li>
              <li>The archive is extracted with the same safe extractor as ZIP uploads.</li>
              <li>Source files are parsed, chunked and embedded for retrieval.</li>
              <li>Architecture, dependencies and AI chat unlock when indexing finishes.</li>
            </ol>
          </div>

          <div className="panel panel-muted">
            <h3>Prefer a ZIP?</h3>
            <p className="side-note">
              You can always download a repository archive from GitHub and upload it directly without connecting an
              account.
            </p>
            <Link to="/repositories/new" className="link-arrow">
              <UploadCloud size={14} /> Upload a ZIP
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
