import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Braces,
  ChevronDown,
  ChevronRight,
  Code2,
  FileCode2,
  FileSearch,
  GitBranch,
  Layers3,
  Loader2,
  MessageSquare,
  Search,
  Sparkles,
  X
} from 'lucide-react';
import FileTree from '../../components/ui/FileTree';
import CodeBlock from '../../components/ui/CodeBlock';
import Markdown from '../../components/ui/Markdown';
import SourceList from '../../components/ui/SourceList';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import ThinkingDots from '../../components/ui/ThinkingDots';
import Input from '../../components/ui/Input';
import { fileService } from '../../services/fileService';
import { aiService } from '../../services/aiService';
import { useDebounce } from '../../hooks/useDebounce';
import { useToast } from '../../context/ToastContext';
import { LAYER_META } from '../../utils/constants';
import { formatNumber, getErrorMessage } from '../../utils/format';

export default function CodeExplorer() {
  const { repository, status } = useOutletContext();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedPath = searchParams.get('path') || '';
  const highlightStart = Number(searchParams.get('line')) || null;
  const highlightEnd = Number(searchParams.get('end')) || highlightStart;

  const [tree, setTree] = useState(null);
  const [files, setFiles] = useState([]);
  const [treeLoading, setTreeLoading] = useState(true);
  const [treeFilter, setTreeFilter] = useState('');
  const [file, setFile] = useState(null);
  const [related, setRelated] = useState(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [fileError, setFileError] = useState('');
  const [searchMode, setSearchMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const [explanation, setExplanation] = useState(null);
  const [infoOpen, setInfoOpen] = useState(true);
  const debouncedFilter = useDebounce(treeFilter, 200);
  const debouncedSearch = useDebounce(searchQuery, 350);
  const autoSelected = useRef(false);

  const ready = status?.status === 'ready';

  const loadTree = useCallback(async () => {
    if (!repository?._id) return;
    setTreeLoading(true);
    try {
      const data = await fileService.list(repository._id, { limit: 5000 });
      setTree(data.tree);
      setFiles(data.files || []);
    } catch (error) {
      toast.error('Could not load the file tree', getErrorMessage(error));
    } finally {
      setTreeLoading(false);
    }
  }, [repository?._id, toast]);

  useEffect(() => {
    loadTree();
  }, [loadTree]);

  const openFile = useCallback(
    async (path, { line = null, end = null } = {}) => {
      if (!path) return;
      const params = { path };
      if (line) {
        params.line = String(line);
        params.end = String(end || line);
      }
      setSearchParams(params, { replace: true });
      setExplanation(null);
    },
    [setSearchParams]
  );

  useEffect(() => {
    if (!selectedPath) return;
    let cancelled = false;
    setFileLoading(true);
    setFileError('');
    fileService
      .content(repository._id, selectedPath)
      .then((data) => {
        if (cancelled) return;
        setFile(data.file);
        setRelated(data.related);
      })
      .catch((error) => {
        if (cancelled) return;
        setFile(null);
        setRelated(null);
        setFileError(getErrorMessage(error, 'Could not open this file'));
      })
      .finally(() => {
        if (!cancelled) setFileLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [repository._id, selectedPath]);

  useEffect(() => {
    if (autoSelected.current || selectedPath || !files.length) return;
    autoSelected.current = true;
    const preferred =
      files.find((item) => item.isEntryPoint) ||
      files.find((item) => /(^|\/)(app|server|index)\.(js|jsx|ts|tsx)$/i.test(item.path)) ||
      files[0];
    if (preferred) openFile(preferred.path);
  }, [files, selectedPath, openFile]);

  useEffect(() => {
    if (!debouncedSearch.trim()) {
      setSearchResults([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    fileService
      .search(repository._id, debouncedSearch.trim())
      .then((data) => {
        if (!cancelled) setSearchResults(data.results || []);
      })
      .catch(() => {
        if (!cancelled) setSearchResults([]);
      })
      .finally(() => {
        if (!cancelled) setSearching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [repository._id, debouncedSearch]);

  const explain = async () => {
    if (!file) return;
    setExplaining(true);
    setExplanation(null);
    try {
      const data = await aiService.explainFile({
        repositoryId: repository._id,
        path: file.path,
        question: 'Explain what this file does, its responsibilities and how it connects to the rest of the repository.'
      });
      setExplanation(data);
    } catch (error) {
      setExplanation({ error: getErrorMessage(error) });
    } finally {
      setExplaining(false);
    }
  };

  const symbols = file?.symbols || [];
  const routes = file?.routes || [];
  const apiCalls = file?.apiCalls || [];
  const exports = file?.exports || [];

  const relatedGroups = useMemo(() => {
    if (!related) return [];
    return [
      { key: 'imports', label: 'Imports', items: related.imports || [] },
      { key: 'importedBy', label: 'Imported by', items: related.importedBy || [] },
      { key: 'siblings', label: 'Same folder', items: related.siblings || [] },
      { key: 'apiLinks', label: 'API links', items: related.apiLinks || [] }
    ].filter((group) => group.items.length);
  }, [related]);

  return (
    <div className="code-explorer">
      <aside className={`code-sidebar ${searchMode ? 'searching' : ''}`}>
        <div className="code-sidebar-head">
          <div className="segmented">
            <button
              type="button"
              className={!searchMode ? 'active' : ''}
              onClick={() => setSearchMode(false)}
            >
              <Layers3 size={14} /> Files
            </button>
            <button type="button" className={searchMode ? 'active' : ''} onClick={() => setSearchMode(true)}>
              <Search size={14} /> Search
            </button>
          </div>
        </div>

        {searchMode ? (
          <div className="code-search">
            <Input
              icon={Search}
              autoFocus
              placeholder="Search code and paths…"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              aria-label="Search repository files"
            />
            <div className="code-search-results">
              {searching ? (
                <div className="code-search-loading">
                  <Loader2 size={16} className="spin" /> Searching indexed content…
                </div>
              ) : searchResults.length ? (
                searchResults.map((result) => (
                  <button
                    key={result.id}
                    type="button"
                    className="search-result"
                    onClick={() => openFile(result.path, { line: result.line })}
                  >
                    <span className="search-result-head">
                      <FileCode2 size={14} />
                      <strong>{result.path}</strong>
                      {result.line ? <span className="search-result-line">:{result.line}</span> : null}
                    </span>
                    {result.snippet ? <span className="search-result-snippet">{result.snippet}</span> : null}
                    <span className="search-result-meta">
                      {result.language} · {result.matchType === 'content' ? 'content match' : 'path match'}
                    </span>
                  </button>
                ))
              ) : debouncedSearch ? (
                <p className="code-search-empty">No matches for “{debouncedSearch}”.</p>
              ) : (
                <p className="code-search-empty">Search function names, routes, strings or file paths.</p>
              )}
            </div>
          </div>
        ) : (
          <div className="code-tree-wrap">
            <Input
              icon={Search}
              placeholder="Filter files…"
              value={treeFilter}
              onChange={(event) => setTreeFilter(event.target.value)}
              aria-label="Filter file tree"
            />
            {treeLoading ? (
              <div className="code-search-loading">
                <Loader2 size={16} className="spin" /> Loading file tree…
              </div>
            ) : (
              <FileTree
                tree={tree}
                selectedPath={selectedPath}
                onSelect={(path) => openFile(path)}
                filter={debouncedFilter}
                emptyLabel={ready ? 'No files were indexed.' : 'Index the repository to browse files.'}
              />
            )}
          </div>
        )}
      </aside>

      <section className="code-main">
        {fileLoading && !file ? (
          <div className="code-placeholder">
            <Loader2 size={22} className="spin" />
            <span>Opening file…</span>
          </div>
        ) : fileError ? (
          <div className="code-placeholder">
            <AlertTriangle size={22} />
            <span>{fileError}</span>
          </div>
        ) : file ? (
          <>
            <div className="code-file-head">
              <div className="code-file-title">
                <span className="code-file-icon">
                  <FileCode2 size={18} />
                </span>
                <div>
                  <h2>{file.name}</h2>
                  <span className="code-file-path">{file.path}</span>
                </div>
              </div>
              <div className="code-file-actions">
                <Badge tone="neutral">{file.language}</Badge>
                {file.layer ? <Badge tone="accent">{LAYER_META[file.layer]?.label || file.layer}</Badge> : null}
                <Button variant="secondary" size="sm" icon={Sparkles} onClick={explain} loading={explaining}>
                  Explain with AI
                </Button>
                {explaining ? <ThinkingDots label="Explaining file" compact /> : null}
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setInfoOpen((value) => !value)}
                  aria-label={infoOpen ? 'Hide file details' : 'Show file details'}
                  title={infoOpen ? 'Hide details' : 'Show details'}
                >
                  {infoOpen ? <ChevronRight size={17} /> : <ChevronLeftIcon />}
                </button>
              </div>
            </div>

            {highlightStart ? (
              <div className="code-citation-banner">
                <MessageSquare size={14} />
                <span>
                  Showing lines {highlightStart}-{highlightEnd} from a citation.
                </span>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => openFile(file.path)}
                >
                  Show whole file
                </button>
              </div>
            ) : null}

            <CodeBlock
              code={file.content}
              language={file.language}
              filename={file.path}
              showLineNumbers
              highlightStart={highlightStart}
              highlightEnd={highlightEnd}
              scrollToLine={highlightStart}
              className="code-viewer"
            />

            {explanation ? (
              <div className="explain-panel">
                <div className="explain-head">
                  <h3>
                    <Sparkles size={16} /> AI explanation
                  </h3>
                  <button type="button" className="icon-btn" onClick={() => setExplanation(null)} aria-label="Close explanation">
                    <X size={15} />
                  </button>
                </div>
                {explanation.error ? (
                  <div className="inline-alert danger">
                    <AlertTriangle size={15} />
                    <span>{explanation.error}</span>
                  </div>
                ) : (
                  <>
                    <Markdown>{explanation.answer}</Markdown>
                    {explanation.sources?.length ? (
                      <SourceList sources={explanation.sources} repositoryId={repository._id} title="Referenced files" />
                    ) : null}
                    {explanation.warnings?.length ? (
                      <div className="inline-alert warning">
                        <AlertTriangle size={14} />
                        <span>{explanation.warnings.join(' ')}</span>
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            ) : null}
          </>
        ) : (
          <div className="code-placeholder">
            <EmptyState
              icon={Code2}
              title="Choose a file"
              description="Pick a file from the tree to read the indexed source with line numbers."
            />
          </div>
        )}
      </section>

      {file && infoOpen ? (
        <aside className="code-info">
          <div className="code-info-section">
            <h3>File details</h3>
            <dl className="detail-list">
              <div>
                <dt>Lines</dt>
                <dd>{formatNumber(file.lines || 0)}</dd>
              </div>
              <div>
                <dt>Layer</dt>
                <dd>{LAYER_META[file.layer]?.label || file.layer || '—'}</dd>
              </div>
              <div>
                <dt>Entry point</dt>
                <dd>{file.isEntryPoint ? 'Yes' : 'No'}</dd>
              </div>
              <div>
                <dt>Hash</dt>
                <dd className="mono truncate" title={file.hash}>
                  {file.hash?.slice(0, 12) || '—'}…
                </dd>
              </div>
            </dl>
          </div>

          {exports.length ? (
            <div className="code-info-section">
              <h3>Exports</h3>
              <div className="chip-row">
                {exports.slice(0, 24).map((name) => (
                  <span key={name} className="code-chip">
                    {name}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {symbols.length ? (
            <div className="code-info-section">
              <h3>Symbols</h3>
              <div className="symbol-list">
                {symbols.slice(0, 20).map((symbol) => (
                  <button
                    key={`${symbol.name}-${symbol.line}`}
                    type="button"
                    className="symbol-row"
                    onClick={() => openFile(file.path, { line: symbol.line })}
                  >
                    <Braces size={13} />
                    <span>{symbol.name}</span>
                    <em>{symbol.kind}</em>
                    <b>:{symbol.line}</b>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {routes.length ? (
            <div className="code-info-section">
              <h3>Routes defined</h3>
              <div className="symbol-list">
                {routes.map((route, index) => (
                  <button
                    key={`${route.method}-${route.path}-${index}`}
                    type="button"
                    className="symbol-row"
                    onClick={() => openFile(file.path, { line: route.line })}
                  >
                    <GitBranch size={13} />
                    <span>{route.path}</span>
                    <em>{route.method}</em>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {apiCalls.length ? (
            <div className="code-info-section">
              <h3>API calls</h3>
              <div className="symbol-list">
                {apiCalls.slice(0, 20).map((call, index) => (
                  <button
                    key={`${call.method}-${call.url}-${index}`}
                    type="button"
                    className="symbol-row"
                    onClick={() => openFile(file.path, { line: call.line })}
                  >
                    <ArrowRight size={13} />
                    <span>{call.url}</span>
                    <em>{call.method}</em>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {relatedGroups.length ? (
            <div className="code-info-section">
              <h3>Relationships</h3>
              <div className="related-groups">
                {relatedGroups.map((group) => (
                  <div key={group.key} className="related-group">
                    <span className="related-group-label">
                      {group.label}
                      <b>{group.items.length}</b>
                    </span>
                    {group.items.slice(0, 8).map((item) => (
                      <button
                        key={`${group.key}-${item.path}-${item.route || ''}`}
                        type="button"
                        className="related-row"
                        onClick={() => openFile(item.path)}
                        title={item.path}
                      >
                        <FileCode2 size={13} />
                        <span>{item.path}</span>
                        {item.method ? <em>{item.method}</em> : null}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
              <Link to="../relationships" className="link-arrow">
                Open relationship map <ArrowRight size={14} />
              </Link>
            </div>
          ) : null}

          <div className="code-info-section">
            <h3>Search this repository</h3>
            <Button
              variant="secondary"
              size="sm"
              icon={FileSearch}
              fullWidth
              onClick={() => setSearchMode(true)}
            >
              Open content search
            </Button>
          </div>
        </aside>
      ) : null}
    </div>
  );
}

function ChevronLeftIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
