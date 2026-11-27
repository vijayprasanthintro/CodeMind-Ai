import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileCode2,
  GitBranch,
  Layers3,
  Network,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  TestTube2,
  XCircle
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import MermaidDiagram from '../../components/ui/MermaidDiagram';
import FlowDiagram from '../../components/graph/FlowDiagram';
import { isFlowchart, parseMermaidFlowchart } from '../../components/graph/mermaidGraph';
import Markdown from '../../components/ui/Markdown';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Tabs from '../../components/ui/Tabs';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { architectureService } from '../../services/architectureService';
import { useToast } from '../../context/ToastContext';
import { formatDateTime, formatNumber, getErrorMessage } from '../../utils/format';

const DIAGRAMS = [
  { id: 'system', label: 'System', description: 'End-to-end system layers and how they communicate.' },
  { id: 'frontend', label: 'Frontend', description: 'Pages, components and the services they call.' },
  { id: 'backend', label: 'Backend', description: 'Route files, controllers, services and models.' },
  { id: 'database', label: 'Database', description: 'Entity relationships inferred from schema refs.' },
  { id: 'api', label: 'API', description: 'Detected endpoints and frontend consumers.' },
  { id: 'auth', label: 'Auth flow', description: 'Authentication sequence across middleware and controllers.' }
];

const SECURITY_ITEMS = [
  { key: 'helmet', label: 'Secure headers' },
  { key: 'cors', label: 'CORS' },
  { key: 'rateLimit', label: 'Rate limiting' },
  { key: 'validation', label: 'Validation' },
  { key: 'sanitization', label: 'Sanitisation' },
  { key: 'bcrypt', label: 'bcrypt hashing' },
  { key: 'jwt', label: 'JWT' }
];

export default function Architecture() {
  const { repository, status } = useOutletContext();
  const toast = useToast();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [diagram, setDiagram] = useState('system');

  const ready = status?.status === 'ready';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await architectureService.get(repository._id);
      setReport(data.report);
      setError('');
    } catch (requestError) {
      setReport(null);
      if (requestError?.response?.status !== 404) {
        setError(getErrorMessage(requestError, 'Could not load the architecture report'));
      }
    } finally {
      setLoading(false);
    }
  }, [repository._id]);

  useEffect(() => {
    load();
  }, [load]);

  const generate = async () => {
    setGenerating(true);
    try {
      const data = await architectureService.generate(repository._id);
      setReport(data.report);
      toast.success('Architecture report ready', 'Diagrams were generated from the indexed files.');
    } catch (requestError) {
      toast.error('Could not generate architecture', getErrorMessage(requestError));
    } finally {
      setGenerating(false);
    }
  };

  const sections = report?.sections || null;
  const activeDiagram = DIAGRAMS.find((item) => item.id === diagram) || DIAGRAMS[0];
  const mermaidCode = report?.diagrams?.[diagram] || '';
  const interactive = isFlowchart(mermaidCode);
  const flowGraph = interactive ? parseMermaidFlowchart(mermaidCode) : null;

  if (loading) {
    return (
      <div className="architecture-page">
        <SkeletonCard lines={6} />
        <SkeletonCard lines={4} />
      </div>
    );
  }

  if (!report) {
    return (
      <div className="architecture-page">
        <EmptyState
          icon={Network}
          title={ready ? 'No architecture report yet' : 'Index the repository first'}
          description={
            ready
              ? 'Generate six Mermaid diagrams and a structural report directly from the indexed source tree. No AI key required.'
              : 'Architecture analysis needs indexed files. Wait for indexing to complete, then generate the report.'
          }
          action={
            <Button icon={Sparkles} onClick={generate} loading={generating} disabled={!ready}>
              Generate architecture
            </Button>
          }
        />
        {error ? <div className="inline-alert danger">{error}</div> : null}
      </div>
    );
  }

  return (
    <div className="architecture-page">
      <PageHeader
        eyebrow="Structural analysis"
        title="Architecture"
        description={report.summary}
        actions={
          <Button variant="secondary" icon={RefreshCw} onClick={generate} loading={generating}>
            Regenerate
          </Button>
        }
      />

      <div className="architecture-meta">
        <Badge tone={report.metadata?.generatedBy === 'ai+static-analysis' ? 'accent' : 'neutral'}>
          {report.metadata?.generatedBy === 'ai+static-analysis' ? 'AI narrative + static analysis' : 'Static analysis'}
        </Badge>
        <span>Generated {formatDateTime(report.generatedAt)}</span>
        <span>{formatNumber(report.metadata?.fileCount || 0)} files analysed</span>
        <span>{formatNumber(report.metadata?.chunkCount || 0)} chunks</span>
        {report.metadata?.model ? <span>Model: {report.metadata.model}</span> : null}
      </div>

      {report.warnings?.length ? (
        <div className="inline-alert warning">
          <AlertTriangle size={15} />
          <span>{report.warnings.join(' ')}</span>
        </div>
      ) : null}

      <div className="architecture-stats">
        <div className="architecture-stat">
          <Layers3 size={16} />
          <strong>{formatNumber(sections?.overview?.files || 0)}</strong>
          <span>files</span>
        </div>
        <div className="architecture-stat">
          <FileCode2 size={16} />
          <strong>{formatNumber(sections?.overview?.lines || 0)}</strong>
          <span>lines</span>
        </div>
        <div className="architecture-stat">
          <GitBranch size={16} />
          <strong>{formatNumber(sections?.backend?.routes?.length || 0)}</strong>
          <span>API routes</span>
        </div>
        <div className="architecture-stat">
          <Database size={16} />
          <strong>{formatNumber(sections?.database?.models?.length || 0)}</strong>
          <span>models</span>
        </div>
        <div className="architecture-stat">
          <TestTube2 size={16} />
          <strong>{formatNumber(sections?.tests?.count || 0)}</strong>
          <span>test files</span>
        </div>
      </div>

      <section className="panel diagram-panel">
        <div className="panel-head panel-head-row">
          <div>
            <h2>
              <Network size={17} /> Diagrams
            </h2>
            <p>{activeDiagram.description}</p>
          </div>
          <div className="diagram-download">
            <Download size={14} />
            <span>{interactive ? 'Interactive canvas · PNG and SVG export' : 'Export as .mmd or .svg'}</span>
          </div>
        </div>

        <Tabs
          items={DIAGRAMS.map((item) => ({ id: item.id, label: item.label }))}
          value={diagram}
          onChange={setDiagram}
          ariaLabel="Architecture diagrams"
        />

        {interactive ? (
          <FlowDiagram
            key={`${report._id}-${diagram}`}
            graph={flowGraph}
            title={`${activeDiagram.label} diagram`}
            description={activeDiagram.description}
            filename={`${repository.name}-${diagram}`}
            emptyMessage="This diagram has no renderable nodes."
          />
        ) : (
          <MermaidDiagram
            key={`${report._id}-${diagram}`}
            title={`${activeDiagram.label} diagram`}
            description={activeDiagram.description}
            code={mermaidCode}
            filename={`${repository.name}-${diagram}`}
          />
        )}
      </section>

      {report.aiNarrative ? (
        <section className="panel">
          <div className="panel-head">
            <h2>
              <Sparkles size={17} /> AI narrative
            </h2>
            <p>Generated from the structural report. Verify details against the source.</p>
          </div>
          <Markdown>{report.aiNarrative}</Markdown>
        </section>
      ) : null}

      <div className="architecture-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>
              <Layers3 size={17} /> Stack & structure
            </h2>
          </div>
          <div className="chip-row">
            {(sections?.overview?.frameworks || []).map((framework) => (
              <Badge key={framework} tone="accent">
                {framework}
              </Badge>
            ))}
          </div>
          <dl className="detail-list">
            <div>
              <dt>Entry points</dt>
              <dd>{(sections?.overview?.entryPoints || []).join(', ') || 'Not detected'}</dd>
            </div>
            <div>
              <dt>README</dt>
              <dd>{sections?.overview?.readme ? 'Present' : 'Missing'}</dd>
            </div>
            <div>
              <dt>.env.example</dt>
              <dd>{sections?.overview?.envExample ? 'Present' : 'Missing'}</dd>
            </div>
            <div>
              <dt>Docker</dt>
              <dd>{sections?.overview?.docker ? 'Present' : 'Not detected'}</dd>
            </div>
            <div>
              <dt>CI workflows</dt>
              <dd>{sections?.overview?.ci ? 'Present' : 'Not detected'}</dd>
            </div>
          </dl>

          {sections?.overview?.topDirectories?.length ? (
            <div className="top-dirs">
              {sections.overview.topDirectories.map((directory) => (
                <span key={directory.name} className="top-dir">
                  {directory.name}
                  <b>{directory.files}</b>
                </span>
              ))}
            </div>
          ) : null}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>
              <ShieldCheck size={17} /> Security posture
            </h2>
          </div>
          <div className="security-checks vertical">
            {SECURITY_ITEMS.map((item) => {
              const ok = Boolean(sections?.security?.[item.key]);
              return (
                <span key={item.key} className={ok ? 'ok' : 'missing'}>
                  {ok ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                  {item.label}
                  <b>{ok ? 'detected' : 'not detected'}</b>
                </span>
              );
            })}
          </div>
          <div className="auth-facts">
            <span>Authentication files: {formatNumber(sections?.auth?.files?.length || 0)}</span>
            <span>JWT: {sections?.auth?.jwt ? 'yes' : 'no'}</span>
            <span>Password hashing: {sections?.auth?.passwordHashing ? 'yes' : 'no'}</span>
          </div>
        </section>

        <section className="panel panel-wide">
          <div className="panel-head">
            <h2>
              <Server size={17} /> Detected API routes
            </h2>
            <p>Inferred from route definitions in the indexed backend files.</p>
          </div>
          {sections?.backend?.routes?.length ? (
            <div className="route-table">
              <div className="route-row route-row-head">
                <span>Method</span>
                <span>Path</span>
                <span>File</span>
              </div>
              {sections.backend.routes.map((route, index) => (
                <div key={`${route.method}-${route.fullPath}-${index}`} className="route-row">
                  <span className={`method method-${String(route.method).toLowerCase()}`}>{route.method}</span>
                  <code>{route.fullPath}</code>
                  <span className="route-file" title={route.file}>
                    {route.file}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="panel-loading">No backend routes were detected.</p>
          )}
        </section>

        <section className="panel panel-wide">
          <div className="panel-head">
            <h2>
              <Database size={17} /> Data models
            </h2>
          </div>
          {sections?.database?.models?.length ? (
            <div className="model-grid">
              {sections.database.models.map((model) => (
                <div key={model.path} className="model-card">
                  <div className="model-card-head">
                    <strong>{model.name}</strong>
                    <span>{model.fields.length} fields</span>
                  </div>
                  <code className="model-path">{model.path}</code>
                  <div className="model-fields">
                    {model.fields.slice(0, 10).map((field) => (
                      <span key={field.name} className="model-field">
                        {field.name}
                        <em>{field.type}</em>
                      </span>
                    ))}
                  </div>
                  {model.refs?.length ? (
                    <div className="model-refs">
                      {model.refs.map((ref) => (
                        <Badge key={`${model.name}-${ref.field}`} tone="cyan">
                          {ref.field} → {ref.target}
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <p className="panel-loading">No Mongoose or ORM schemas were detected.</p>
          )}
        </section>
      </div>

      {sections?.recommendations?.length ? (
        <section className="panel">
          <div className="panel-head">
            <h2>
              <Sparkles size={17} /> Recommendations
            </h2>
            <p>Derived from deterministic checks over the indexed files.</p>
          </div>
          <ul className="recommendations">
            {sections.recommendations.map((recommendation) => (
              <li key={recommendation}>{recommendation}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
