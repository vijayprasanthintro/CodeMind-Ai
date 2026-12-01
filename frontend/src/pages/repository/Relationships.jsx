import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  FileCode2,
  GitFork,
  Info,
  Loader2,
  Network,
  RefreshCw,
  Sparkles,
  Target
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import DependencyGraph from '../../components/ui/DependencyGraph';
import Markdown from '../../components/ui/Markdown';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import ThinkingDots from '../../components/ui/ThinkingDots';
import EmptyState from '../../components/ui/EmptyState';
import Select from '../../components/ui/Select';
import ProgressBar from '../../components/ui/ProgressBar';
import { fileService } from '../../services/fileService';
import { aiService } from '../../services/aiService';
import { useToast } from '../../context/ToastContext';
import { LAYER_META } from '../../utils/constants';
import { formatNumber, getErrorMessage } from '../../utils/format';

const RISK_TONE = { high: 'danger', medium: 'warning', low: 'success' };

export default function Relationships() {
  const { repository, status } = useOutletContext();
  const toast = useToast();
  const [files, setFiles] = useState([]);
  const [focusPath, setFocusPath] = useState('');
  const [depth, setDepth] = useState('2');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [explaining, setExplaining] = useState(false);
  const [explanation, setExplanation] = useState(null);
  const [fileFilter, setFileFilter] = useState('');

  const ready = status?.status === 'ready';

  const loadFiles = useCallback(async () => {
    try {
      const result = await fileService.list(repository._id, { limit: 5000 });
      setFiles(result.files || []);
    } catch (requestError) {
      setFiles([]);
    }
  }, [repository._id]);

  const loadGraph = useCallback(
    async (path = focusPath, graphDepth = depth) => {
      setLoading(true);
      setError('');
      try {
        const result = await fileService.relationships(repository._id, {
          path: path || undefined,
          depth: graphDepth
        });
        setData(result);
      } catch (requestError) {
        setError(getErrorMessage(requestError, 'Could not build the dependency graph'));
        setData(null);
      } finally {
        setLoading(false);
      }
    },
    [repository._id, focusPath, depth]
  );

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  useEffect(() => {
    if (ready) loadGraph('', '2');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, repository._id]);

  const selectFocus = async (path) => {
    setFocusPath(path);
    setExplanation(null);
    await loadGraph(path, depth);
  };

  const changeDepth = async (value) => {
    setDepth(value);
    if (focusPath) await loadGraph(focusPath, value);
  };

  const explainImpact = async () => {
    if (!focusPath) return;
    setExplaining(true);
    setExplanation(null);
    try {
      const result = await aiService.impactAnalysis({ repositoryId: repository._id, path: focusPath });
      setExplanation(result);
    } catch (requestError) {
      setExplanation({ error: getErrorMessage(requestError) });
    } finally {
      setExplaining(false);
    }
  };

  const graph = data?.graph || { nodes: [], edges: [], stats: {} };
  const impact = data?.impact || null;
  const related = data?.related || null;

  const filteredFiles = useMemo(() => {
    const needle = fileFilter.trim().toLowerCase();
    const list = needle ? files.filter((file) => file.path.toLowerCase().includes(needle)) : files;
    return list.slice(0, 80);
  }, [files, fileFilter]);

  const topNodes = useMemo(
    () => [...graph.nodes].sort((a, b) => (b.degree || 0) - (a.degree || 0)).slice(0, 6),
    [graph.nodes]
  );

  if (!ready) {
    return (
      <EmptyState
        icon={GitFork}
        title="Index the repository first"
        description="Dependency mapping needs parsed imports. Wait for indexing to finish, then open this page again."
      />
    );
  }

  return (
    <div className="relationships-page">
      <PageHeader
        eyebrow="Dependency intelligence"
        title="Relationships & impact"
        description="Trace imports across the repository, then measure the blast radius of a change before you make it."
        actions={
          <Button variant="secondary" icon={RefreshCw} onClick={() => loadGraph()} loading={loading}>
            Refresh graph
          </Button>
        }
      />

      <div className="relationship-controls">
        <div className="relationship-focus">
          <Target size={16} />
          <div className="relationship-focus-input">
            <input
              value={fileFilter || focusPath}
              onChange={(event) => {
                setFileFilter(event.target.value);
                if (focusPath) setFocusPath('');
              }}
              placeholder="Focus on a file (path contains…)"
              aria-label="Focus file"
            />
            {fileFilter ? (
              <div className="focus-dropdown">
                {filteredFiles.length ? (
                  filteredFiles.map((file) => (
                    <button
                      key={file.path}
                      type="button"
                      className="focus-option"
                      onClick={() => {
                        setFileFilter('');
                        selectFocus(file.path);
                      }}
                    >
                      <FileCode2 size={13} />
                      <span>{file.path}</span>
                      <em>{file.layer}</em>
                    </button>
                  ))
                ) : (
                  <p className="focus-empty">No files match.</p>
                )}
              </div>
            ) : null}
          </div>
          {focusPath ? (
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setFocusPath('');
                setExplanation(null);
                loadGraph('', depth);
              }}
            >
              Clear focus
            </button>
          ) : null}
        </div>

        <Select value={depth} onChange={(event) => changeDepth(event.target.value)} aria-label="Graph depth">
          <option value="1">Depth 1 — direct imports</option>
          <option value="2">Depth 2 — two hops</option>
          <option value="3">Depth 3 — wider graph</option>
          <option value="4">Depth 4 — maximum</option>
        </Select>

        <div className="relationship-stats">
          <span>{formatNumber(graph.stats?.nodes || 0)} nodes</span>
          <span>{formatNumber(graph.stats?.edges || 0)} edges</span>
          {focusPath ? <Badge tone="accent">Focused</Badge> : <Badge tone="neutral">Whole repo</Badge>}
        </div>
      </div>

      {error ? (
        <div className="inline-alert danger">
          <AlertTriangle size={15} />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="relationship-grid">
        <section className="panel graph-panel">
          <div className="panel-head panel-head-row">
            <div>
              <h2>
                <Network size={17} /> Dependency graph
              </h2>
              <p>
                {focusPath
                  ? `Imports and importers within ${depth} hop(s) of ${focusPath}.`
                  : 'Highest-degree files across the repository, grouped by layer.'}
              </p>
            </div>
          </div>
          {loading ? (
            <div className="graph-loading">
              <Loader2 size={20} className="spin" />
              <span>Resolving imports…</span>
            </div>
          ) : (
            <DependencyGraph
              graph={graph}
              impact={impact}
              selectedPath={focusPath}
              onSelect={(path) => selectFocus(path)}
            />
          )}
        </section>

        <aside className="relationship-side">
          {impact ? (
            <div className="panel impact-panel">
              <div className="panel-head">
                <h2>
                  <Target size={17} /> Impact analysis
                </h2>
                <p>{impact.summary}</p>
              </div>

              <div className="risk-block">
                <div className="risk-head">
                  <span>Risk level</span>
                  <Badge tone={RISK_TONE[impact.riskLevel] || 'neutral'}>{impact.riskLevel}</Badge>
                </div>
                <ProgressBar
                  value={impact.riskScore}
                  tone={impact.riskLevel === 'high' ? 'danger' : impact.riskLevel === 'medium' ? 'warning' : 'success'}
                  showValue
                  label="Blast radius score"
                />
              </div>

              <div className="impact-facts">
                <div>
                  <strong>{impact.directDependents.length}</strong>
                  <span>direct dependents</span>
                </div>
                <div>
                  <strong>{Math.max(0, impact.affectedFiles.length - impact.directDependents.length)}</strong>
                  <span>transitive</span>
                </div>
                <div>
                  <strong>{impact.dependencies.length}</strong>
                  <span>imports</span>
                </div>
                <div>
                  <strong>{impact.apiLinks.length}</strong>
                  <span>API links</span>
                </div>
              </div>

              {impact.affectedFiles.length ? (
                <div className="impact-files">
                  <span className="impact-label">Affected files</span>
                  {impact.affectedFiles.slice(0, 12).map((file) => (
                    <button
                      key={file.path}
                      type="button"
                      className="impact-file"
                      onClick={() => selectFocus(file.path)}
                      title={file.reason}
                    >
                      <span className="impact-distance">D{file.distance}</span>
                      <FileCode2 size={13} />
                      <span>{file.path}</span>
                      <em style={{ color: LAYER_META[file.layer]?.color || '#64748b' }}>{file.layer}</em>
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="impact-suggestions">
                <span className="impact-label">Suggested checks</span>
                <ul>
                  {impact.suggestions.map((suggestion) => (
                    <li key={suggestion}>{suggestion}</li>
                  ))}
                </ul>
              </div>

              <Button
                variant="secondary"
                size="sm"
                icon={Sparkles}
                fullWidth
                onClick={explainImpact}
                loading={explaining}
              >
                Explain impact with AI
              </Button>

              {explaining ? <ThinkingDots label="Analyzing change impact" compact /> : null}

              {explanation ? (
                <div className="impact-explanation">
                  {explanation.error ? (
                    <div className="inline-alert danger">
                      <AlertTriangle size={14} />
                      <span>{explanation.error}</span>
                    </div>
                  ) : explanation.explanation ? (
                    <Markdown>{explanation.explanation}</Markdown>
                  ) : (
                    <div className="inline-alert warning compact">
                      <Info size={14} />
                      <span>
                        AI is not configured, so only the deterministic impact analysis is available.
                      </span>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="panel">
              <div className="panel-head">
                <h2>
                  <Info size={17} /> How to read this
                </h2>
              </div>
              <div className="relationship-help">
                <p>
                  The graph shows resolved relative imports. Click any node to focus on it and compute its blast
                  radius.
                </p>
                <p>
                  Impact analysis follows reverse imports up to three levels and scores risk from direct dependents,
                  layer and entry-point status.
                </p>
              </div>
              {topNodes.length ? (
                <div className="top-nodes">
                  <span className="impact-label">Most connected files</span>
                  {topNodes.map((node) => (
                    <button key={node.id} type="button" className="top-node" onClick={() => selectFocus(node.id)}>
                      <FileCode2 size={13} />
                      <span>{node.path}</span>
                      <b>{node.degree}</b>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          )}

          {related ? (
            <div className="panel">
              <div className="panel-head">
                <h2>
                  <GitFork size={17} /> Direct relationships
                </h2>
                <p>{related.file?.path}</p>
              </div>
              <div className="related-groups">
                {[
                  { key: 'imports', label: 'Imports', items: related.imports },
                  { key: 'importedBy', label: 'Imported by', items: related.importedBy },
                  { key: 'siblings', label: 'Same folder', items: related.siblings }
                ]
                  .filter((group) => group.items?.length)
                  .map((group) => (
                    <div key={group.key} className="related-group">
                      <span className="related-group-label">
                        {group.label}
                        <b>{group.items.length}</b>
                      </span>
                      {group.items.slice(0, 8).map((item) => (
                        <button
                          key={`${group.key}-${item.path}`}
                          type="button"
                          className="related-row"
                          onClick={() => selectFocus(item.path)}
                          title={item.path}
                        >
                          <FileCode2 size={13} />
                          <span>{item.path}</span>
                        </button>
                      ))}
                    </div>
                  ))}
              </div>
              {related.file?.path ? (
                <Link
                  to={`../code?path=${encodeURIComponent(related.file.path)}`}
                  className="link-arrow"
                >
                  Open in code explorer <ArrowRight size={14} />
                </Link>
              ) : null}
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
