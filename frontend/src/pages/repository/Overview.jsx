import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  Code2,
  FileCode2,
  GitFork,
  Layers3,
  MessageSquare,
  Network,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TestTube2,
  XCircle
} from 'lucide-react';
import AnimatedBackdrop from '../../components/AnimatedBackdrop';
import ParticleWave from '../../components/ParticleWave';
import StatCard from '../../components/ui/StatCard';
import { FileSizeBarChart, LanguageDonut } from '../../components/charts/Charts';
import IndexingProgress from '../../components/ui/IndexingProgress';
import ProgressBar from '../../components/ui/ProgressBar';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import { architectureService } from '../../services/architectureService';
import { fileService } from '../../services/fileService';
import { useToast } from '../../context/ToastContext';
import { LANGUAGE_COLORS } from '../../utils/constants';
import { formatDateTime, formatNumber, formatRelativeTime, getErrorMessage } from '../../utils/format';
import { CountUp, Reveal } from '../../motion/MotionSystem';
import '../../styles/aurora-repository.css';

const SECURITY_CHECKS = [
  { key: 'helmet', label: 'Secure headers (helmet)' },
  { key: 'cors', label: 'CORS policy' },
  { key: 'rateLimit', label: 'Rate limiting' },
  { key: 'validation', label: 'Request validation' },
  { key: 'sanitization', label: 'Input sanitisation' },
  { key: 'bcrypt', label: 'Password hashing' },
  { key: 'jwt', label: 'JWT authentication' }
];

const QUICK_ACTIONS = [
  { to: 'chat', icon: MessageSquare, title: 'Ask the codebase', text: 'Grounded answers with file and line citations.' },
  { to: 'code', icon: Code2, title: 'Browse source', text: 'File tree, syntax highlighting and search.' },
  { to: 'architecture', icon: Network, title: 'Architecture', text: 'Six Mermaid diagrams from real structure.' },
  { to: 'relationships', icon: GitFork, title: 'Impact analysis', text: 'Trace dependents before changing a file.' },
  { to: 'tests', icon: TestTube2, title: 'Generate tests', text: 'Test plans from actual exports and routes.' }
];

export default function RepositoryOverview() {
  const { repository, status, languages, recentConversations, active, refresh, reindex } = useOutletContext();
  const toast = useToast();
  const [files, setFiles] = useState([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [report, setReport] = useState(null);
  const [reportLoading, setReportLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const ready = status?.status === 'ready';

  const loadFiles = useCallback(async () => {
    if (!ready) return;
    setFilesLoading(true);
    try {
      const data = await fileService.list(repository._id, { limit: 5000 });
      setFiles(data.files || []);
    } catch (error) {
      setFiles([]);
    } finally {
      setFilesLoading(false);
    }
  }, [ready, repository?._id]);

  const loadReport = useCallback(async () => {
    if (!ready) {
      setReport(null);
      setReportLoading(false);
      return;
    }
    setReportLoading(true);
    try {
      const data = await architectureService.get(repository._id);
      setReport(data.report);
    } catch (error) {
      setReport(null);
    } finally {
      setReportLoading(false);
    }
  }, [ready, repository?._id]);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const largestFiles = useMemo(
    () => [...files].sort((a, b) => (b.lines || 0) - (a.lines || 0)).slice(0, 5),
    [files]
  );

  const topDirectories = useMemo(() => {
    const map = new Map();
    for (const file of files) {
      const top = file.path.includes('/') ? file.path.split('/')[0] : '(root)';
      map.set(top, (map.get(top) || 0) + 1);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [files]);

  const stats = status?.stats || {};
  const totalLanguageFiles = languages.reduce((sum, language) => sum + language.files, 0);

  const generateReport = async () => {
    setGenerating(true);
    try {
      const data = await architectureService.generate(repository._id);
      setReport(data.report);
      toast.success('Architecture generated', 'Structural report and diagrams are ready.');
    } catch (error) {
      toast.error('Could not generate architecture', getErrorMessage(error));
    } finally {
      setGenerating(false);
    }
  };

  const sections = report?.sections || null;

  return (
    <div className="repository-overview aurora-overview">
      <Reveal className="aurora-overview-reveal" delay={0}>
        <div className="aurora-index-wrap">
          <IndexingProgress data={status} onRetry={reindex} />
        </div>
      </Reveal>

      <Reveal className="aurora-overview-reveal" delay={0.06}>
        <div className="stats-grid aurora-stat-grid">
          <StatCard
            icon={FileCode2}
            label="Indexed files"
            value={<CountUp value={formatNumber(stats.fileCount || 0)} className="aurora-count" />}
            hint={`${formatNumber(stats.totalLines || 0)} lines`}
            accent="indigo"
          />
          <StatCard
            icon={Layers3}
            label="Code chunks"
            value={<CountUp value={formatNumber(stats.chunkCount || 0)} className="aurora-count" />}
            hint={stats.embeddingModel ? `Embedded with ${stats.embeddingModel}` : 'Awaiting embeddings'}
            accent="violet"
          />
          <StatCard
            icon={Boxes}
            label="Languages"
            value={<CountUp value={formatNumber(languages.length)} className="aurora-count" />}
            hint={languages.slice(0, 2).map((language) => language.name).join(', ') || 'None detected'}
            accent="cyan"
          />
          <StatCard
            icon={MessageSquare}
            label="Conversations"
            value={<CountUp value={formatNumber(recentConversations.length)} className="aurora-count" />}
            hint="AI chat history for this repo"
            accent="emerald"
          />
        </div>
      </Reveal>

      <Reveal className="aurora-overview-reveal" delay={0.12}>
        <div className="repo-chart-grid aurora-chart-grid">
          <div className="repo-chart-card aurora-chart-card">
            <h3>
              <Layers3 size={15} /> Language mix
            </h3>
            <p>Share of indexed lines by language.</p>
            <LanguageDonut
              languages={languages.map((language) => ({
                language: language.name,
                lines: language.lines,
                files: language.files
              }))}
            />
          </div>
          <div className="repo-chart-card aurora-chart-card">
            <h3>
              <FileCode2 size={15} /> Largest files
            </h3>
            <p>Size in kilobytes — useful refactor candidates.</p>
            <FileSizeBarChart files={files} />
          </div>
        </div>
      </Reveal>

      {!ready && !active ? (
        <div className="inline-alert warning aurora-index-alert">
          <RefreshCw size={15} />
          <span>
            This repository is not indexed yet. Upload the archive or start indexing to unlock code browsing, AI chat
            and diagrams.
          </span>
        </div>
      ) : null}

      <div className="overview-grid aurora-overview-grid">
        <div className="overview-main aurora-overview-main">
          <section className="panel aurora-overview-panel aurora-report-panel">
            <div className="panel-head panel-head-row">
              <div>
                <h2>
                  <Network size={17} /> Architecture snapshot
                </h2>
                <p>Deterministic structural analysis of the indexed source tree.</p>
              </div>
              <Link to="architecture" className="link-arrow">
                Open diagrams <ArrowRight size={14} />
              </Link>
            </div>

            {reportLoading ? (
              <p className="panel-loading aurora-loading-text">Loading latest architecture report…</p>
            ) : report ? (
              <>
                <p className="report-summary aurora-report-summary">{report.summary}</p>
                <div className="report-facts aurora-report-facts">
                  <div>
                    <span>Frameworks</span>
                    <strong>{sections?.overview?.frameworks?.join(', ') || 'Not detected'}</strong>
                  </div>
                  <div>
                    <span>API routes</span>
                    <strong>{formatNumber(sections?.backend?.routes?.length || 0)}</strong>
                  </div>
                  <div>
                    <span>Data models</span>
                    <strong>{formatNumber(sections?.database?.models?.length || 0)}</strong>
                  </div>
                  <div>
                    <span>Test files</span>
                    <strong>{formatNumber(sections?.tests?.count || 0)}</strong>
                  </div>
                </div>

                {sections?.overview?.frameworks?.length ? (
                  <div className="chip-row aurora-chip-row">
                    {sections.overview.frameworks.map((framework) => (
                      <Badge key={framework} tone="accent">
                        {framework}
                      </Badge>
                    ))}
                  </div>
                ) : null}

                {sections?.security ? (
                  <div className="security-checks aurora-security-checks">
                    {SECURITY_CHECKS.map((check) => {
                      const ok = Boolean(sections.security[check.key]);
                      return (
                        <span key={check.key} className={ok ? 'ok' : 'missing'}>
                          {ok ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                          {check.label}
                        </span>
                      );
                    })}
                  </div>
                ) : null}

                <div className="report-footer">
                  <span>
                    Generated {formatDateTime(report.generatedAt)} ·{' '}
                    {report.metadata?.generatedBy === 'ai+static-analysis' ? 'AI narrative + static analysis' : 'static analysis'}
                  </span>
                  <Button variant="ghost" size="sm" icon={RefreshCw} onClick={generateReport} loading={generating}>
                    Regenerate
                  </Button>
                </div>
              </>
            ) : (
              <div className="report-empty">
                <span className="report-empty-icon">
                  <Network size={22} />
                </span>
                <div>
                  <strong>No architecture report yet</strong>
                  <p>
                    Generate the system, frontend, backend, data, API and authentication diagrams from the indexed
                    files. No AI key required.
                  </p>
                </div>
                <Button icon={Sparkles} onClick={generateReport} loading={generating} disabled={!ready}>
                  Generate report
                </Button>
              </div>
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>
                <Layers3 size={17} /> Languages
              </h2>
              <p>Distribution of indexed files by language.</p>
            </div>
            {languages.length ? (
              <div className="language-breakdown">
                <div className="language-bar" aria-hidden="true">
                  {languages.map((language) => (
                    <span
                      key={language.name}
                      style={{
                        width: `${Math.max(2, (language.files / totalLanguageFiles) * 100)}%`,
                        background: LANGUAGE_COLORS[language.name] || '#64748b'
                      }}
                      title={`${language.name}: ${language.files} files`}
                    />
                  ))}
                </div>
                <div className="language-legend">
                  {languages.map((language) => (
                    <div key={language.name} className="language-legend-row">
                      <span className="language-legend-name">
                        <i style={{ background: LANGUAGE_COLORS[language.name] || '#64748b' }} />
                        {language.name}
                      </span>
                      <span>{formatNumber(language.files)} files</span>
                      <span>{formatNumber(language.lines)} lines</span>
                      <b>{Math.round((language.files / totalLanguageFiles) * 100)}%</b>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="panel-loading">Language statistics will appear after indexing completes.</p>
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>
                <FileCode2 size={17} /> Largest files
              </h2>
              <p>Big files are often the hardest to reason about — and the best refactor candidates.</p>
            </div>
            {filesLoading ? (
              <p className="panel-loading">Reading the indexed file list…</p>
            ) : largestFiles.length ? (
              <div className="largest-files">
                {largestFiles.map((file) => (
                  <Link key={file.path} to={`code?path=${encodeURIComponent(file.path)}`} className="largest-file">
                    <span className="largest-file-name">{file.path}</span>
                    <span className="largest-file-lines">{formatNumber(file.lines || 0)} lines</span>
                    <ArrowRight size={14} />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="panel-loading">No indexed files yet.</p>
            )}
          </section>
        </div>

        <aside className="overview-side">
          <div className="side-card">
            <div className="side-card-head">
              <h3>Quick actions</h3>
            </div>
            <div className="quick-actions">
              {QUICK_ACTIONS.map((action) => (
                <Link key={action.to} to={action.to} className="quick-action">
                  <span className="quick-action-icon">
                    <action.icon size={16} />
                  </span>
                  <span>
                    <strong>{action.title}</strong>
                    <span>{action.text}</span>
                  </span>
                  <ArrowRight size={14} />
                </Link>
              ))}
            </div>
          </div>

          <div className="side-card">
            <div className="side-card-head">
              <h3>Index details</h3>
            </div>
            <dl className="detail-list">
              <div>
                <dt>Source</dt>
                <dd>{repository?.source === 'github' ? 'GitHub import' : 'ZIP upload'}</dd>
              </div>
              <div>
                <dt>Branch</dt>
                <dd>{repository?.github?.branch || '—'}</dd>
              </div>
              <div>
                <dt>Index version</dt>
                <dd>{repository?.indexVersion || 0}</dd>
              </div>
              <div>
                <dt>Embedding model</dt>
                <dd>{stats.embeddingModel || '—'}</dd>
              </div>
              <div>
                <dt>Embedding provider</dt>
                <dd>{stats.embeddingProvider || '—'}</dd>
              </div>
              <div>
                <dt>Last indexed</dt>
                <dd>{repository?.lastIndexedAt ? formatRelativeTime(repository.lastIndexedAt) : 'Never'}</dd>
              </div>
            </dl>
            {status?.warnings?.length ? (
              <div className="inline-alert warning compact">
                <ShieldCheck size={14} />
                <span>{status.warnings.join(' ')}</span>
              </div>
            ) : null}
          </div>

          <div className="side-card">
            <div className="side-card-head">
              <h3>Top folders</h3>
            </div>
            {topDirectories.length ? (
              <div className="top-folders">
                {topDirectories.map(([name, count]) => (
                  <div key={name} className="top-folder">
                    <span>{name}</span>
                    <div className="top-folder-bar">
                      <ProgressBar value={(count / (files.length || 1)) * 100} size="sm" />
                    </div>
                    <b>{count}</b>
                  </div>
                ))}
              </div>
            ) : (
              <p className="side-empty">Folder statistics appear after indexing.</p>
            )}
          </div>

          <div className="side-card">
            <div className="side-card-head">
              <h3>Recent conversations</h3>
            </div>
            {recentConversations.length ? (
              <div className="mini-conversations">
                {recentConversations.map((conversation) => (
                  <Link
                    key={conversation._id}
                    to={`chat?conversation=${conversation._id}`}
                    className="mini-conversation"
                  >
                    <MessageSquare size={14} />
                    <span>
                      <strong>{conversation.title}</strong>
                      <span>{formatRelativeTime(conversation.lastMessageAt || conversation.updatedAt)}</span>
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={MessageSquare}
                title="No conversations"
                description="Ask the first question about this repository."
                action={
                  <Link to="chat" className="btn btn-secondary btn-sm">
                    Open AI chat
                  </Link>
                }
              />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
