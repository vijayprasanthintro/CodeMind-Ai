import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Github,
  GitBranch,
  Globe2,
  Info,
  Link2,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Star
} from 'lucide-react';
import AnimatedBackdrop from '../AnimatedBackdrop';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Input from '../ui/Input';
import ProgressBar from '../ui/ProgressBar';
import Select from '../ui/Select';
import Textarea from '../ui/Textarea';
import { githubService } from '../../services/githubService';
import { repositoryService } from '../../services/repositoryService';
import { formatNumber, getErrorCode, getErrorMessage } from '../../utils/format';
import '../../styles/github-import.css';

const SEGMENT_PATTERN = /^[A-Za-z0-9_.-]{1,100}$/;

const IMPORT_STEPS = [
  { id: 'created', label: 'Create workspace' },
  { id: 'downloading', label: 'Download branch' },
  { id: 'indexing', label: 'Index files' },
  { id: 'ready', label: 'Ready' }
];

/** Accept URLs, github.com/owner/repo, owner/repo shorthand and git@ SSH remotes. */
function normalizeGitHubInput(value) {
  const input = String(value || '').trim().replace(/\s+/g, '');
  if (!input) return '';

  const ssh = input.match(
    /^(?:git@github\.com:|ssh:\/\/git@github\.com\/)([^/]+)\/([^/]+?)(?:\.git)?(?:\/tree\/(.+))?\/?$/i
  );
  if (ssh) {
    return `https://github.com/${ssh[1]}/${ssh[2]}${ssh[3] ? `/tree/${ssh[3]}` : ''}`;
  }

  if (/^github\.com\//i.test(input)) return `https://${input}`;

  if (/^[\w.-]+\/[\w.-]+(?:\/(?:tree|blob)\/.+)?$/i.test(input)) {
    return `https://github.com/${input}`;
  }

  return input;
}

function friendlyParseError(error) {
  const raw = getErrorMessage(error, 'Could not read that GitHub URL');
  const lower = raw.toLowerCase();
  if (
    getErrorCode(error) === 'INVALID_GITHUB_URL' ||
    lower.includes('valid github') ||
    lower.includes('url is required')
  ) {
    return 'Enter a valid GitHub repository URL, such as https://github.com/owner/repo or owner/repo.';
  }
  return raw;
}

function friendlyDetailsError(error) {
  const raw = getErrorMessage(error, 'Could not load this repository');
  const lower = raw.toLowerCase();
  if (getErrorCode(error) === 'GITHUB_NOT_CONNECTED' || lower.includes('connect a github token')) {
    return 'Connect GitHub to read private repositories. Public repositories work without a token.';
  }
  if (lower.includes('rate limit')) {
    return 'GitHub API rate limit reached. Wait for it to reset, or connect an account for a higher limit.';
  }
  if (lower.includes('not found') || lower.includes('404')) {
    return 'Repository not found. Check the owner and repository name, or connect GitHub if the repository is private.';
  }
  if (lower.includes('denied access') || lower.includes('private')) {
    return 'GitHub denied access to this repository. Connect an account with access to import it.';
  }
  return raw;
}

function friendlyImportError(error) {
  const raw = getErrorMessage(error, 'Could not import this repository');
  const lower = raw.toLowerCase();
  if (
    getErrorCode(error) === 'GITHUB_NOT_CONNECTED' ||
    lower.includes('connect a github token') ||
    (lower.includes('connect github') && lower.includes('private'))
  ) {
    return 'Connect a GitHub account to import this repository. Public repositories can be imported without connecting.';
  }
  if (
    getErrorCode(error) === 'GITHUB_RATE_LIMIT' ||
    error?.response?.status === 429 ||
    lower.includes('rate limit')
  ) {
    return 'GitHub API rate limit reached. Connect GitHub or wait for the limit to reset, then try again.';
  }
  if (lower.includes('private') && (lower.includes('connect') || lower.includes('token'))) {
    return 'This repository is private. Connect GitHub with OAuth or a token to import it.';
  }
  if (
    lower.includes('branch') ||
    lower.includes('not found') ||
    lower.includes('invalid github owner') ||
    lower.includes('invalid github repository')
  ) {
    return 'GitHub could not find that repository or branch. Check the owner, repository and branch name, then try again.';
  }
  if (lower.includes('invalid url') || lower.includes('invalid github url')) {
    return 'That GitHub URL is not valid. Use https://github.com/owner/repo or owner/repo.';
  }
  return raw;
}

export default function RepositoryImportPanel({
  selectedRepository = null,
  connected = false,
  oauthConfigured = false,
  onConnectOAuth,
  onOpenSettings,
  onImported,
  poll = false,
  className = ''
}) {
  const [url, setUrl] = useState('');
  const [parsing, setParsing] = useState(false);
  const [urlError, setUrlError] = useState('');
  const [parsed, setParsed] = useState(null);

  const [owner, setOwner] = useState('');
  const [repo, setRepo] = useState('');
  const [accessMode, setAccessMode] = useState(connected ? 'account' : 'public');

  const [details, setDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const [detailsSource, setDetailsSource] = useState('');

  const [branches, setBranches] = useState([]);
  const [branchesLoading, setBranchesLoading] = useState(false);
  const [branchError, setBranchError] = useState('');
  const [branchFallback, setBranchFallback] = useState(false);
  const [branch, setBranch] = useState('');
  const [defaultBranch, setDefaultBranch] = useState('main');

  const [workspaceName, setWorkspaceName] = useState('');
  const [description, setDescription] = useState('');
  const [importing, setImporting] = useState(null);
  const [importError, setImportError] = useState('');

  useEffect(() => {
    setAccessMode(connected ? 'account' : 'public');
  }, [connected]);

  // Switching access mode re-reads details through the public API or the account.
  useEffect(() => {
    if (!owner || !repo) return;
    void loadDetails(owner, repo, branch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessMode, connected]);

  const loadBranches = useCallback(async (nextOwner, nextRepo, publicMode) => {
    setBranchesLoading(true);
    setBranchError('');
    try {
      const data = await githubService.branches(nextOwner, nextRepo);
      setBranches(data?.branches || []);
      setBranchFallback(!(data?.branches || []).length);
    } catch (error) {
      setBranches([]);
      setBranchFallback(true);
      if (!publicMode) setBranchError(`Could not load branches: ${getErrorMessage(error)}`);
    } finally {
      setBranchesLoading(false);
    }
  }, []);

  const loadDetails = useCallback(
    async (nextOwner, nextRepo, preferredBranch = '') => {
      const cleanOwner = String(nextOwner || '').trim();
      const cleanRepo = String(nextRepo || '').trim().replace(/\.git$/i, '');
      if (!cleanOwner || !cleanRepo) {
        setDetailsError('Enter both an owner and a repository name.');
        return;
      }
      if (!SEGMENT_PATTERN.test(cleanOwner) || !SEGMENT_PATTERN.test(cleanRepo)) {
        setDetailsError('Owner and repository may only contain letters, numbers, dots, underscores and hyphens.');
        return;
      }

      const publicMode = !connected || accessMode === 'public';
      setDetailsError('');
      setBranchError('');
      setDetailsLoading(true);
      setDetails(null);
      try {
        const data = publicMode
          ? await githubService.publicRepository(cleanOwner, cleanRepo)
          : await githubService.repository(cleanOwner, cleanRepo);
        const repository = data?.repository || null;
        setDetails(repository);
        setDetailsSource(data?.source || (publicMode ? 'public-api' : 'authorized-account'));
        const resolvedDefault = repository?.defaultBranch || 'main';
        setDefaultBranch(resolvedDefault);
        setBranch((current) => current || preferredBranch || resolvedDefault);
        setWorkspaceName((current) => current || repository?.name || cleanRepo);
        setDescription((current) => current || repository?.description || '');

        const suppliedBranches = Array.isArray(data?.branches) ? data.branches : [];
        if (suppliedBranches.length) {
          setBranches(suppliedBranches);
          setBranchFallback(false);
          setBranchesLoading(false);
        } else if (publicMode && !connected) {
          // Anonymous public imports rely on the default branch unless branches are supplied.
          setBranches([]);
          setBranchFallback(true);
        } else {
          await loadBranches(cleanOwner, cleanRepo, publicMode);
        }
      } catch (error) {
        setDetails(null);
        setBranches([]);
        setDetailsError(friendlyDetailsError(error));
      } finally {
        setDetailsLoading(false);
      }
    },
    [accessMode, connected, loadBranches]
  );

  useEffect(() => {
    if (!selectedRepository?.owner || !selectedRepository?.name) return;
    const nextOwner = selectedRepository.owner;
    const nextRepo = selectedRepository.name;
    const preferredBranch = selectedRepository.defaultBranch || 'main';
    setOwner(nextOwner);
    setRepo(nextRepo);
    setUrl(`https://github.com/${nextOwner}/${nextRepo}`);
    setParsed({ owner: nextOwner, repo: nextRepo, branch: '', valid: true });
    setBranch(preferredBranch);
    setDefaultBranch(preferredBranch);
    setWorkspaceName(selectedRepository.name || '');
    setDescription(selectedRepository.description || '');
    void loadDetails(nextOwner, nextRepo, preferredBranch);
    // Reload when a different repository is picked from the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRepository?.id, selectedRepository?.fullName]);

  const parseRepositoryUrl = async (event) => {
    event.preventDefault();
    const raw = url.trim();
    const normalized = normalizeGitHubInput(raw);
    if (!normalized) {
      setUrlError('Enter a GitHub repository URL or owner/repo shorthand first.');
      setParsed(null);
      return;
    }
    setParsing(true);
    setUrlError('');
    try {
      let result;
      try {
        // Let the backend parse shorthand directly when supported; normalize as a fallback.
        result = await githubService.parseUrl(raw);
      } catch (error) {
        if (normalized === raw) throw error;
        result = await githubService.parseUrl(normalized);
      }
      if (!result?.owner || !result?.repo) throw new Error('The URL did not include an owner and repository');
      setParsed({ ...result, valid: true });
      setOwner(result.owner);
      setRepo(result.repo);
      setBranch(result.branch || '');
      setWorkspaceName('');
      setDescription('');
      setImportError('');
      await loadDetails(result.owner, result.repo, result.branch || '');
    } catch (error) {
      setParsed(null);
      setUrlError(friendlyParseError(error));
    } finally {
      setParsing(false);
    }
  };

  const pollIndexing = useCallback(async (repositoryId) => {
    for (let attempt = 0; attempt < 180; attempt += 1) {
      await new Promise((resolve) => {
        window.setTimeout(resolve, 2000);
      });
      try {
        const status = await repositoryService.indexStatus(repositoryId);
        const percent = status?.progress?.percent || 0;
        setImporting((current) =>
          current
            ? {
                ...current,
                percent: Math.max(current.percent, percent),
                step: status.status === 'ready' ? 'ready' : status.active ? 'indexing' : status.status
              }
            : current
        );
        if (status.status === 'ready') return;
        if (status.status === 'failed') throw new Error(status.errorMessage || 'Indexing failed');
      } catch (error) {
        if (attempt > 5) throw error;
      }
    }
    throw new Error('Indexing is taking longer than expected. Open the repository to check progress.');
  }, []);

  const importRepository = async (event) => {
    event.preventDefault();
    setImportError('');
    if (!owner || !repo) {
      setImportError('Choose a GitHub repository by URL, from the list, or by entering owner and repository.');
      return;
    }
    if (!branch) {
      setImportError('Choose or enter a branch to import.');
      return;
    }
    if (branchError) {
      setImportError('Resolve the branch-loading error before importing.');
      return;
    }

    setImporting({ repositoryId: null, name: `${owner}/${repo}`, step: 'created', percent: 4 });
    try {
      const repository = await repositoryService.create({
        name: workspaceName.trim() || repo,
        description: description.trim(),
        source: 'github',
        github: {
          owner,
          repo,
          fullName: details?.fullName || `${owner}/${repo}`,
          branch,
          defaultBranch: details?.defaultBranch || defaultBranch,
          isPrivate: Boolean(details?.private),
          stars: details?.stars || 0,
          htmlUrl: details?.htmlUrl || `https://github.com/${owner}/${repo}`,
          description: details?.description || ''
        }
      });

      setImporting((current) => ({ ...current, repositoryId: repository._id, step: 'downloading', percent: 18 }));
      await repositoryService.connectGithub(repository._id, {
        owner,
        repo,
        branch,
        name: workspaceName.trim() || repo
      });

      setImporting((current) => ({ ...current, step: 'indexing', percent: 36 }));
      if (poll) await pollIndexing(repository._id);
      setImporting((current) => ({ ...current, step: 'ready', percent: 100 }));
      onImported?.(repository._id, { owner, repo, branch });
    } catch (error) {
      setImportError(friendlyImportError(error));
      setImporting(null);
    }
  };

  const currentStepIndex = IMPORT_STEPS.findIndex((step) => step.id === importing?.step);
  const busy = Boolean(importing);

  return (
    <section
      className={`gh-import-panel panel animated-surface ${className}`.trim()}
      aria-label="Import a GitHub repository"
    >
      <AnimatedBackdrop variant="compact surface" />

      <div className="panel-head panel-head-row gh-import-head">
        <div>
          <h2>
            <GitBranch size={17} /> Import by GitHub URL
          </h2>
          <p>
            Paste a repository URL or <code>owner/repo</code>. Public repositories can be imported without connecting
            GitHub.
          </p>
        </div>
        <Badge tone={connected && accessMode === 'account' ? 'success' : 'neutral'} dot>
          {connected && accessMode === 'account' ? 'Connected account' : 'Public access'}
        </Badge>
      </div>

      <form className="gh-import-url-form" onSubmit={parseRepositoryUrl}>
        <Input
          icon={Link2}
          label="GitHub repository URL"
          placeholder="https://github.com/owner/repo/tree/main"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          error={urlError}
          hint="Accepted: full URLs, github.com/owner/repo, owner/repo, /tree/branch and git@ SSH remotes."
          aria-label="GitHub repository URL"
        />
        <Button type="submit" variant="secondary" icon={Search} loading={parsing}>
          Check URL
        </Button>
      </form>

      {parsed ? (
        <div className="gh-import-parsed" aria-live="polite">
          <span className="gh-import-parsed-label">
            <CheckCircle2 size={14} /> Parsed repository
          </span>
          <span className="gh-import-chip mono">{parsed.owner}</span>
          <span className="gh-import-chip-divider">/</span>
          <span className="gh-import-chip mono">{parsed.repo}</span>
          {parsed.branch ? (
            <>
              <span className="gh-import-chip-divider">@</span>
              <span className="gh-import-chip mono">{parsed.branch}</span>
            </>
          ) : null}
        </div>
      ) : null}

      {connected ? (
        <div className="gh-import-access" role="group" aria-label="GitHub access mode">
          <button
            type="button"
            className={accessMode === 'account' ? 'active' : ''}
            aria-pressed={accessMode === 'account'}
            onClick={() => setAccessMode('account')}
          >
            <ShieldCheck size={14} /> Connected account
            <small>Private repositories</small>
          </button>
          <button
            type="button"
            className={accessMode === 'public' ? 'active' : ''}
            aria-pressed={accessMode === 'public'}
            onClick={() => setAccessMode('public')}
          >
            <Globe2 size={14} /> Public access
            <small>No credentials used in the browser</small>
          </button>
        </div>
      ) : (
        <div className="gh-import-public-note">
          <Info size={16} />
          <div>
            <strong>Public repositories need no connection</strong>
            <p>
              Details are read through GitHub's public API. Connect OAuth or add a token only when you need private
              repositories — OAuth/token values stay on the server and are never exposed to the browser.
            </p>
            {(onConnectOAuth || onOpenSettings) && !connected ? (
              <div className="gh-import-note-actions">
                {onConnectOAuth ? (
                  <Button variant="ghost" size="sm" icon={Github} onClick={onConnectOAuth} disabled={!oauthConfigured}>
                    Connect with GitHub
                  </Button>
                ) : null}
                {onOpenSettings ? (
                  <Button variant="ghost" size="sm" icon={ShieldCheck} onClick={onOpenSettings}>
                    Use a token instead
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      )}

      <div className="gh-import-identity">
        <div className="form-grid">
          <Input
            label="Owner"
            placeholder="octocat"
            value={owner}
            onChange={(event) => setOwner(event.target.value)}
            aria-label="Repository owner"
          />
          <Input
            label="Repository"
            placeholder="Hello-World"
            value={repo}
            onChange={(event) => setRepo(event.target.value)}
            aria-label="Repository name"
          />
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          icon={RefreshCw}
          loading={detailsLoading}
          onClick={() => void loadDetails(owner, repo, branch)}
        >
          Load details
        </Button>
      </div>

      <div className="gh-import-details" aria-live="polite">
        {detailsLoading ? (
          <div className="gh-import-status" role="status">
            <Loader2 size={16} className="spin" /> Loading repository details…
          </div>
        ) : detailsError ? (
          <div className="inline-alert danger compact" role="alert">
            <AlertTriangle size={14} />
            <span>{detailsError}</span>
          </div>
        ) : details ? (
          <>
            <div className="gh-import-details-head">
              <span className="gh-import-details-icon">
                <Github size={18} />
              </span>
              <div className="gh-import-details-title">
                <strong>{details.fullName || `${details.owner}/${details.name}`}</strong>
                <span>{details.description || 'No description provided.'}</span>
              </div>
              <Badge tone={details.private ? 'warning' : 'neutral'}>
                {details.private ? (
                  <>
                    <Lock size={11} /> Private
                  </>
                ) : (
                  'Public'
                )}
              </Badge>
            </div>
            <dl className="gh-import-detail-grid">
              <div>
                <dt>Owner</dt>
                <dd>{details.owner || owner}</dd>
              </div>
              <div>
                <dt>Default branch</dt>
                <dd>
                  <GitBranch size={12} /> {details.defaultBranch || defaultBranch}
                </dd>
              </div>
              <div>
                <dt>Language</dt>
                <dd>{details.language || '—'}</dd>
              </div>
              <div>
                <dt>Stars</dt>
                <dd>
                  <Star size={12} /> {formatNumber(details.stars)}
                </dd>
              </div>
              <div>
                <dt>Visibility</dt>
                <dd>{details.visibility || (details.private ? 'private' : 'public')}</dd>
              </div>
            </dl>
            {detailsSource ? (
              <span className="gh-import-details-source">
                {detailsSource === 'public-api' ? 'Read from GitHub public API' : 'Read with your connected account'}
              </span>
            ) : null}
            {details.htmlUrl ? (
              <a className="link-arrow" href={details.htmlUrl} target="_blank" rel="noreferrer noopener">
                View on GitHub <ExternalLink size={13} />
              </a>
            ) : null}
          </>
        ) : (
          <div className="gh-import-status muted">
            <Info size={15} /> Enter a URL or choose a repository from the list to see its details.
          </div>
        )}
      </div>

      <form className="gh-import-form" onSubmit={importRepository}>
        <div className="form-grid">
          <Input
            label="Workspace name"
            required
            maxLength={80}
            placeholder={repo || 'my-repository'}
            value={workspaceName}
            onChange={(event) => setWorkspaceName(event.target.value)}
          />
          {branchesLoading ? (
            <div className="gh-import-branch-loading" role="status">
              <Loader2 size={15} className="spin" /> Loading branches…
            </div>
          ) : branches.length ? (
            <Select
              label="Branch"
              value={branch}
              onChange={(event) => setBranch(event.target.value)}
              error={branchError}
            >
              {branches.map((item) => (
                <option key={item.name} value={item.name}>
                  {item.name}
                  {item.protected ? ' (protected)' : ''}
                </option>
              ))}
            </Select>
          ) : (
            <Input
              label="Branch"
              required
              value={branch}
              placeholder="main"
              onChange={(event) => setBranch(event.target.value)}
              error={branchError}
              hint="Type a branch name. Branch discovery needs a connected account."
            />
          )}
        </div>

        <Textarea
          label="Description"
          rows={2}
          maxLength={500}
          placeholder="Optional workspace description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />

        <div className="gh-import-submit">
          <Button type="submit" size="lg" loading={busy} iconRight={ArrowRight} disabled={detailsLoading}>
            Download and index
          </Button>
          <span className="gh-import-security">
            <ShieldCheck size={14} /> OAuth/token is used server-side only; credentials are never sent to the browser.
          </span>
        </div>

        {importing ? (
          <div className="gh-import-progress" role="status">
            <div className="gh-import-progress-head">
              <strong>Importing {importing.name}</strong>
              <span>{importing.percent}%</span>
            </div>
            <ProgressBar value={importing.percent} showValue={false} />
            <div className="gh-import-progress-steps">
              {IMPORT_STEPS.map((step) => {
                const done = currentStepIndex >= 0 && currentStepIndex >= IMPORT_STEPS.indexOf(step);
                return (
                  <span key={step.id} className={done ? 'done' : ''}>
                    {done ? <CheckCircle2 size={12} /> : <span className="badge-dot" />}
                    {step.label}
                  </span>
                );
              })}
            </div>
            {!poll && importing.step === 'ready' ? (
              <span className="gh-import-queued">Queued — indexing runs in the background.</span>
            ) : null}
          </div>
        ) : null}

        {importError ? (
          <div className="inline-alert danger compact" role="alert">
            <AlertTriangle size={14} />
            <span>{importError}</span>
          </div>
        ) : null}
      </form>
    </section>
  );
}
