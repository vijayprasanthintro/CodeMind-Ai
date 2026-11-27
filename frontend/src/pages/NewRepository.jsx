import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileArchive,
  Github,
  GitBranch,
  Link2,
  Lock,
  RefreshCw,
  Search,
  Settings,
  UploadCloud,
  X
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Textarea from '../components/ui/Textarea';
import Select from '../components/ui/Select';
import Tabs from '../components/ui/Tabs';
import ProgressBar from '../components/ui/ProgressBar';
import Badge from '../components/ui/Badge';
import GitHubPatGuide from '../components/GitHubPatGuide';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { repositoryService } from '../services/repositoryService';
import { githubService } from '../services/githubService';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatBytes, formatNumber, getErrorMessage } from '../utils/format';

const TABS = [
  { id: 'zip', label: 'ZIP upload', icon: FileArchive },
  { id: 'github', label: 'GitHub import', icon: Github }
];

function nameFromFile(fileName) {
  return fileName
    .replace(/\.zip$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

export default function NewRepository() {
  const navigate = useNavigate();
  const toast = useToast();
  const { githubConnected } = useAuth();
  const [tab, setTab] = useState('zip');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  const [repos, setRepos] = useState([]);
  const [reposLoading, setReposLoading] = useState(false);
  const [githubStatus, setGithubStatus] = useState({ connected: Boolean(githubConnected), validationError: '' });
  const [oauthConfigured, setOauthConfigured] = useState(false);
  const [connectingGithub, setConnectingGithub] = useState(false);
  const [repoSearch, setRepoSearch] = useState('');
  const [selectedRepo, setSelectedRepo] = useState(null);
  const [branches, setBranches] = useState([]);
  const [branchesLoading, setBranchesLoading] = useState(false);
  const [branch, setBranch] = useState('');

  useDocumentTitle('Add repository');

  const loadGithubRepos = useCallback(async () => {
    if (!githubStatus.connected) return;
    setReposLoading(true);
    try {
      const data = await githubService.repositories(1);
      setRepos(data.repositories || []);
    } catch (requestError) {
      toast.error('Could not list GitHub repositories', getErrorMessage(requestError));
    } finally {
      setReposLoading(false);
    }
  }, [githubStatus.connected, toast]);

  useEffect(() => {
    if (tab !== 'github') return;
    githubService
      .status()
      .then((data) => {
        setGithubStatus({
          connected: Boolean(data.connected),
          validationError: data.validationError || ''
        });
        setOauthConfigured(Boolean(data.oauthConfigured));
        if (data.validationError) setError(data.validationError);
      })
      .catch(() => {
        setGithubStatus({ connected: false, validationError: '' });
        setOauthConfigured(false);
      });
  }, [tab]);

  useEffect(() => {
    if (tab === 'github' && githubStatus.connected) loadGithubRepos();
  }, [tab, githubStatus.connected, loadGithubRepos]);

  const connectOAuth = async () => {
    setConnectingGithub(true);
    try {
      const data = await githubService.oauthStart();
      window.location.href = data.url;
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'GitHub OAuth is not configured on this server'));
      setConnectingGithub(false);
    }
  };

  const selectRepo = async (repository) => {
    setSelectedRepo(repository);
    setName(repository.name);
    setDescription(repository.description || '');
    setBranch(repository.defaultBranch || 'main');
    setBranches([]);
    setBranchesLoading(true);
    try {
      const data = await githubService.branches(repository.owner, repository.name);
      setBranches(data.branches || []);
    } catch (requestError) {
      toast.error('Could not load branches', getErrorMessage(requestError));
    } finally {
      setBranchesLoading(false);
    }
  };

  const handleFile = (incoming) => {
    if (!incoming) return;
    if (!/\.zip$/i.test(incoming.name)) {
      setError('Choose a .zip archive. Other formats are not supported.');
      return;
    }
    if (incoming.size > 200 * 1024 * 1024) {
      setError('Archives larger than 200 MB are rejected by the API.');
      return;
    }
    setError('');
    setFile(incoming);
    if (!name) setName(nameFromFile(incoming.name));
  };

  const filteredRepos = useMemo(() => {
    const needle = repoSearch.trim().toLowerCase();
    if (!needle) return repos;
    return repos.filter(
      (repository) =>
        repository.fullName.toLowerCase().includes(needle) ||
        (repository.description || '').toLowerCase().includes(needle)
    );
  }, [repos, repoSearch]);

  const submitZip = async (event) => {
    event.preventDefault();
    setError('');
    if (!file) {
      setError('Attach a ZIP archive before continuing.');
      return;
    }
    if (!name.trim()) {
      setError('Give the repository a name.');
      return;
    }

    setSubmitting(true);
    setUploadPercent(0);
    let repositoryId = null;
    try {
      const repository = await repositoryService.create({
        name: name.trim(),
        description: description.trim(),
        source: 'zip'
      });
      repositoryId = repository._id;
      await repositoryService.upload(repository._id, file, setUploadPercent);
      toast.success('Repository uploaded', 'Indexing started in the background.');
      navigate(`/repositories/${repository._id}`);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Upload failed'));
      if (repositoryId) {
        toast.warning('Repository created, upload failed', 'Open the repository to retry the upload.');
        navigate(`/repositories/${repositoryId}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const submitGithub = async (event) => {
    event.preventDefault();
    setError('');
    if (!selectedRepo) {
      setError('Select a GitHub repository first.');
      return;
    }

    setSubmitting(true);
    try {
      const repository = await repositoryService.create({
        name: name.trim() || selectedRepo.name,
        description: description.trim(),
        source: 'github',
        github: {
          owner: selectedRepo.owner,
          repo: selectedRepo.name,
          fullName: selectedRepo.fullName,
          branch: branch || selectedRepo.defaultBranch,
          defaultBranch: selectedRepo.defaultBranch,
          isPrivate: selectedRepo.private,
          stars: selectedRepo.stars,
          htmlUrl: selectedRepo.htmlUrl,
          description: selectedRepo.description
        }
      });

      await repositoryService.connectGithub(repository._id, {
        owner: selectedRepo.owner,
        repo: selectedRepo.name,
        branch: branch || selectedRepo.defaultBranch,
        name: name.trim() || selectedRepo.name
      });

      toast.success('GitHub repository queued', 'Downloading and indexing in the background.');
      navigate(`/repositories/${repository._id}`);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not import this repository'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page new-repository-page">
      <PageHeader
        eyebrow="Add repository"
        title="Bring in a codebase"
        description="Upload an archive or import from GitHub. Indexing scans only source files and ignores dependencies and build output."
        actions={
          <Button variant="ghost" onClick={() => navigate(-1)}>
            Cancel
          </Button>
        }
      />

      <Tabs items={TABS} value={tab} onChange={setTab} ariaLabel="Repository source" />

      {error ? (
        <div className="inline-alert danger" role="alert">
          <AlertTriangle size={15} />
          <span>{error}</span>
        </div>
      ) : null}

      {tab === 'zip' ? (
        <form className="new-repo-grid" onSubmit={submitZip}>
          <div className="new-repo-main">
            <div className="panel">
              <div className="panel-head">
                <h2>Repository details</h2>
                <p>This name is only used inside your workspace.</p>
              </div>
              <Input
                label="Repository name"
                required
                maxLength={80}
                placeholder="my-mern-app"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <Textarea
                label="Description"
                rows={3}
                maxLength={500}
                placeholder="What does this codebase do?"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>

            <div className="panel">
              <div className="panel-head">
                <h2>Archive</h2>
                <p>ZIP only, up to 200 MB. node_modules, .git, dist and build are ignored.</p>
              </div>

              <div
                className={`dropzone ${dragging ? 'is-dragging' : ''} ${file ? 'has-file' : ''}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  handleFile(event.dataTransfer.files?.[0]);
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') fileInputRef.current?.click();
                }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".zip,application/zip"
                  hidden
                  onChange={(event) => handleFile(event.target.files?.[0])}
                />
                {file ? (
                  <div className="dropzone-file">
                    <span className="dropzone-file-icon">
                      <FileArchive size={22} />
                    </span>
                    <div>
                      <strong>{file.name}</strong>
                      <span>{formatBytes(file.size)} · ready to upload</span>
                    </div>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={(event) => {
                        event.stopPropagation();
                        setFile(null);
                        setUploadPercent(0);
                      }}
                      aria-label="Remove file"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="dropzone-icon">
                      <UploadCloud size={24} />
                    </span>
                    <strong>Drop a .zip archive here</strong>
                    <span>or click to browse your computer</span>
                  </>
                )}
              </div>

              {submitting ? (
                <ProgressBar
                  value={uploadPercent}
                  label={uploadPercent < 100 ? 'Uploading archive' : 'Extracting and starting index'}
                  showValue
                />
              ) : null}

              <ul className="check-list">
                <li>
                  <CheckCircle2 size={14} /> Safe extraction blocks path traversal
                </li>
                <li>
                  <CheckCircle2 size={14} /> Files are parsed with exact line numbers
                </li>
                <li>
                  <CheckCircle2 size={14} /> Chunks are embedded for semantic retrieval
                </li>
              </ul>

              <Button type="submit" size="lg" loading={submitting} iconRight={ArrowRight}>
                Upload and index
              </Button>
            </div>
          </div>

          <aside className="new-repo-side">
            <div className="panel panel-muted">
              <h3>What gets indexed</h3>
              <ul className="side-list">
                <li>JavaScript, TypeScript, JSX, TSX</li>
                <li>Python, Java, Go, Ruby, PHP, C#, Rust</li>
                <li>CSS, SCSS, HTML, Vue, Svelte</li>
                <li>JSON, YAML, Markdown, SQL, shell</li>
              </ul>
            </div>
            <div className="panel panel-muted">
              <h3>Ignored automatically</h3>
              <ul className="side-list">
                <li>node_modules and vendor folders</li>
                <li>.git, dist, build, coverage</li>
                <li>Lock files, minified assets, binaries</li>
                <li>Files above the per-file size limit</li>
              </ul>
            </div>
          </aside>
        </form>
      ) : (
        <div className="new-repo-grid">
          <div className="new-repo-main">
            {!githubStatus.connected ? (
              <div className="panel github-connect">
                <span className="github-connect-icon">
                  <Github size={26} />
                </span>
                <h2>Connect GitHub to import repositories</h2>
                <p>
                  Authorize with GitHub OAuth, or connect a personal access token in Settings. Credentials are
                  encrypted on the server and never returned to the browser.
                </p>
                <div className="github-connect-actions">
                  <Button
                    icon={Github}
                    onClick={connectOAuth}
                    loading={connectingGithub}
                    disabled={!oauthConfigured}
                    title={
                      oauthConfigured
                        ? 'Authorize with GitHub'
                        : 'Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET on the backend to enable OAuth'
                    }
                  >
                    Connect with GitHub
                  </Button>
                  <Button variant="secondary" icon={Settings} onClick={() => navigate('/settings')}>
                    Token settings
                  </Button>
                </div>
                {!oauthConfigured ? (
                  <p style={{ marginTop: 10, fontSize: 11.5 }}>
                    OAuth is not configured on this deployment. Use a personal access token in Settings.
                  </p>
                ) : null}
                <GitHubPatGuide />
              </div>
            ) : (
              <>
                <div className="panel">
                  <div className="panel-head panel-head-row">
                    <div>
                      <h2>Choose a repository</h2>
                      <p>{formatNumber(repos.length)} repositories available to your token.</p>
                    </div>
                    <Button variant="ghost" size="sm" icon={RefreshCw} onClick={loadGithubRepos} loading={reposLoading}>
                      Refresh
                    </Button>
                  </div>

                  <Input
                    icon={Search}
                    placeholder="Filter by name or description…"
                    value={repoSearch}
                    onChange={(event) => setRepoSearch(event.target.value)}
                    aria-label="Filter GitHub repositories"
                  />

                  <div className="github-repo-list">
                    {reposLoading ? (
                      <p className="github-empty">Loading repositories from GitHub…</p>
                    ) : filteredRepos.length ? (
                      filteredRepos.slice(0, 60).map((repository) => (
                        <button
                          key={repository.id}
                          type="button"
                          className={`github-repo ${selectedRepo?.id === repository.id ? 'selected' : ''}`}
                          onClick={() => selectRepo(repository)}
                        >
                          <span className="github-repo-icon">
                            <Github size={16} />
                          </span>
                          <span className="github-repo-text">
                            <strong>{repository.fullName}</strong>
                            <span>{repository.description || 'No description'}</span>
                          </span>
                          <span className="github-repo-meta">
                            {repository.private ? (
                              <Badge tone="warning">
                                <Lock size={11} /> Private
                              </Badge>
                            ) : (
                              <Badge tone="neutral">Public</Badge>
                            )}
                            {repository.language ? <span>{repository.language}</span> : null}
                          </span>
                        </button>
                      ))
                    ) : (
                      <p className="github-empty">No repositories match “{repoSearch}”.</p>
                    )}
                  </div>
                </div>

                {selectedRepo ? (
                  <form className="panel" onSubmit={submitGithub}>
                    <div className="panel-head">
                      <h2>Import {selectedRepo.fullName}</h2>
                      <p>Pick a branch and confirm the workspace name.</p>
                    </div>

                    <div className="form-grid">
                      <Input
                        label="Workspace name"
                        required
                        value={name}
                        maxLength={80}
                        onChange={(event) => setName(event.target.value)}
                      />
                      <Select
                        label={branchesLoading ? 'Loading branches…' : 'Branch'}
                        value={branch}
                        onChange={(event) => setBranch(event.target.value)}
                        disabled={branchesLoading}
                      >
                        {branches.length ? (
                          branches.map((item) => (
                            <option key={item.name} value={item.name}>
                              {item.name}
                              {item.protected ? ' (protected)' : ''}
                            </option>
                          ))
                        ) : (
                          <option value={branch || selectedRepo.defaultBranch}>
                            {branch || selectedRepo.defaultBranch}
                          </option>
                        )}
                      </Select>
                    </div>

                    <Textarea
                      label="Description"
                      rows={2}
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                    />

                    <div className="github-selected-meta">
                      <span>
                        <GitBranch size={14} /> {branch || selectedRepo.defaultBranch}
                      </span>
                      <span>
                        <Link2 size={14} /> {selectedRepo.htmlUrl || selectedRepo.fullName}
                      </span>
                      <span>{formatNumber(selectedRepo.stars || 0)} stars</span>
                    </div>

                    <Button type="submit" size="lg" loading={submitting} iconRight={ArrowRight}>
                      Download and index
                    </Button>
                  </form>
                ) : null}
              </>
            )}
          </div>

          <aside className="new-repo-side">
            <div className="panel panel-muted">
              <h3>GitHub access</h3>
              <p className="side-note">
                OAuth requests <code>read:user</code> and <code>repo</code> so private repositories can be imported.
                A fine-grained token needs <strong>Contents: Read</strong> and <strong>Metadata: Read</strong>; a
                classic token needs the <code>repo</code> scope.
              </p>
            </div>
            <div className="panel panel-muted">
              <h3>How import works</h3>
              <ol className="side-list side-list-ordered">
                <li>CodeMind downloads a branch zipball through the GitHub API.</li>
                <li>The archive is extracted with the same safe extractor as uploads.</li>
                <li>Indexing runs in the background with live progress.</li>
              </ol>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
