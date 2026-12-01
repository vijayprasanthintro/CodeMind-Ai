import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCode2,
  Info,
  RefreshCw,
  Search,
  Sparkles,
  TestTube2,
  Wand2,
  X
} from 'lucide-react';
import '../../styles/diagram.css';
import AnimatedBackdrop from '../../components/AnimatedBackdrop';
import PageHeader from '../../components/ui/PageHeader';
import Markdown from '../../components/ui/Markdown';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import ThinkingDots from '../../components/ui/ThinkingDots';
import Select from '../../components/ui/Select';
import { fileService } from '../../services/fileService';
import { aiService } from '../../services/aiService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { downloadTextFile, formatDateTime, formatNumber, getErrorMessage } from '../../utils/format';

const FRAMEWORKS = [
  { value: 'jest', label: 'Jest', extension: 'test.js' },
  { value: 'vitest', label: 'Vitest', extension: 'test.js' },
  { value: 'mocha', label: 'Mocha + Chai', extension: 'spec.js' },
  { value: 'pytest', label: 'Pytest', extension: 'test.py' }
];

function isAiPlan(plan) {
  return plan?.generatedBy === 'ai';
}

function sourceLabel(plan) {
  return isAiPlan(plan) ? 'AI generated' : 'Static analysis';
}

function matchesSource(plan, value) {
  if (value === 'all') return true;
  if (value === 'ai') return isAiPlan(plan);
  if (value === 'static') return !isAiPlan(plan);
  if (value.startsWith('provider:')) return String(plan.provider || '') === value.slice('provider:'.length);
  return true;
}

function planFilename(plan) {
  const framework = plan?.framework || 'jest';
  const meta = FRAMEWORKS.find((item) => item.value === framework) || FRAMEWORKS[0];
  const base = String(plan?.filePath || 'test-plan').split('/').pop().replace(/\.[^.]+$/, '');
  return framework === 'pytest' ? `test_${base}.py` : `${base}.${meta.extension}`;
}

function tokenCount(plan) {
  const usage = plan?.tokenUsage || {};
  return usage.totalTokens ?? usage.total ?? usage.total_token_count ?? 0;
}

function PlansSkeleton() {
  return (
    <div className="tests-plans-skeleton" aria-busy="true" aria-label="Loading saved test plans">
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="tests-plan-skeleton-row">
          <span />
          <span />
          <span />
        </div>
      ))}
    </div>
  );
}

export default function Tests() {
  const { repository, status } = useOutletContext();
  const { aiConfigured } = useAuth();
  const toast = useToast();
  const [files, setFiles] = useState([]);
  const [filter, setFilter] = useState('');
  const [selectedPath, setSelectedPath] = useState('');
  const [framework, setFramework] = useState('jest');
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [plans, setPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [plansError, setPlansError] = useState('');
  const [frameworkFilter, setFrameworkFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [planSearch, setPlanSearch] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState('');

  const ready = status?.status === 'ready';

  const loadFiles = useCallback(async () => {
    try {
      const data = await fileService.list(repository._id, { limit: 5000 });
      setFiles(data.files || []);
    } catch (requestError) {
      setFiles([]);
    }
  }, [repository._id]);

  const loadPlans = useCallback(async () => {
    setPlansLoading(true);
    try {
      const data = await aiService.testPlans(repository._id);
      const list = Array.isArray(data?.plans) ? data.plans : [];
      setPlans(list);
      setPlansError('');
      return list;
    } catch (requestError) {
      setPlans([]);
      setPlansError(getErrorMessage(requestError, 'Could not load saved test plans'));
      return [];
    } finally {
      setPlansLoading(false);
    }
  }, [repository._id]);

  useEffect(() => {
    if (ready) loadFiles();
  }, [ready, loadFiles]);

  useEffect(() => {
    if (ready) loadPlans();
  }, [ready, loadPlans]);

  const filteredFiles = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    const list = needle
      ? files.filter((file) => file.path.toLowerCase().includes(needle))
      : files;
    return [...list].sort((a, b) => (b.symbolCount || 0) - (a.symbolCount || 0)).slice(0, 60);
  }, [files, filter]);

  const frameworkOptions = useMemo(() => {
    const values = new Set(FRAMEWORKS.map((item) => item.value));
    plans.forEach((plan) => {
      if (plan.framework) values.add(plan.framework);
    });
    return [
      { value: 'all', label: 'All frameworks' },
      ...[...values].map((value) => ({ value, label: FRAMEWORKS.find((item) => item.value === value)?.label || value }))
    ];
  }, [plans]);

  const sourceOptions = useMemo(() => {
    const providers = new Set();
    plans.forEach((plan) => {
      if (plan.provider && plan.provider !== 'static') providers.add(plan.provider);
    });
    return [
      { value: 'all', label: 'All sources' },
      { value: 'ai', label: 'AI generated' },
      { value: 'static', label: 'Static analysis' },
      ...[...providers].map((provider) => ({ value: `provider:${provider}`, label: `Provider: ${provider}` }))
    ];
  }, [plans]);

  const filteredPlans = useMemo(() => {
    const needle = planSearch.trim().toLowerCase();
    return plans
      .filter((plan) => {
        if (frameworkFilter !== 'all' && plan.framework !== frameworkFilter) return false;
        if (!matchesSource(plan, sourceFilter)) return false;
        if (!needle) return true;
        return [plan.filePath, plan.title, plan.summary, plan.framework, plan.provider, plan.model, plan.content]
          .some((value) => String(value || '').toLowerCase().includes(needle));
      })
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  }, [plans, frameworkFilter, sourceFilter, planSearch]);

  const selectedPlan = plans.find((plan) => plan._id === selectedPlanId) || null;
  const activePlan = selectedPlan || result;
  const filtersActive = Boolean(planSearch || frameworkFilter !== 'all' || sourceFilter !== 'all');

  const generate = async () => {
    if (!selectedPath) {
      setError('Select a file to generate tests for.');
      return;
    }
    setError('');
    setGenerating(true);
    setResult(null);
    try {
      const data = await aiService.generateTests({
        repositoryId: repository._id,
        path: selectedPath,
        framework
      });
      setResult(data);
      if (data?.testPlanId) setSelectedPlanId(data.testPlanId);
      const refreshed = await loadPlans();
      if (data?.testPlanId && refreshed.some((plan) => plan._id === data.testPlanId)) {
        setSelectedPlanId(data.testPlanId);
      }
      toast.success(
        data.generatedBy === 'ai' ? 'Test plan generated by AI' : 'Static test plan generated',
        'Suggested cases only — no tests were executed.'
      );
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not generate tests'));
    } finally {
      setGenerating(false);
    }
  };

  const download = (plan = result) => {
    if (!plan?.content) return;
    downloadTextFile(planFilename(plan), plan.content, 'text/plain');
  };

  if (!ready) {
    return (
      <EmptyState
        icon={TestTube2}
        title="Index the repository first"
        description="Test generation uses parsed exports and symbols from the index. Wait for indexing to complete."
      />
    );
  }

  return (
    <div className="tests-page">
      <div className="tests-hero animated-surface">
        <AnimatedBackdrop variant="compact" className="tests-hero-backdrop" />
        <PageHeader
          eyebrow="Quality"
          title="Test generation"
          description="Generate framework-ready test plans from a file's real exports, routes and error paths."
          actions={
            activePlan ? (
              <Button variant="secondary" icon={Download} onClick={() => download(activePlan)}>
                Download test file
              </Button>
            ) : null
          }
        />
      </div>

      <div className="tests-notice">
        <Info size={15} />
        <span>
          <strong>Generated, not executed.</strong> CodeMind suggests test plans and case outlines. It never runs the
          tests — review and run them in your own environment.
        </span>
      </div>

      {!aiConfigured ? (
        <div className="inline-alert warning">
          <AlertTriangle size={15} />
          <span>
            No AI provider is configured. CodeMind will produce a deterministic static test plan with a runnable
            skeleton — never an invented AI answer. <Link to="/settings">Configure AI</Link> for richer plans.
          </span>
        </div>
      ) : null}

      <div className="tests-grid">
        <section className="panel tests-picker">
          <div className="panel-head">
            <h2>
              <FileCode2 size={17} /> Choose a file
            </h2>
            <p>Files with the most detected symbols are listed first.</p>
          </div>

          <div className="tests-search">
            <Search size={15} />
            <input
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder="Filter files…"
              aria-label="Filter files for test generation"
            />
            {filter ? (
              <button type="button" className="icon-btn" onClick={() => setFilter('')} aria-label="Clear file filter">
                <X size={13} />
              </button>
            ) : null}
          </div>

          <div className="tests-file-list">
            {filteredFiles.map((file) => (
              <button
                key={file.path}
                type="button"
                className={`tests-file ${selectedPath === file.path ? 'selected' : ''}`}
                onClick={() => {
                  setSelectedPath(file.path);
                  setResult(null);
                  setError('');
                }}
                title={file.path}
                aria-pressed={selectedPath === file.path}
              >
                <FileCode2 size={14} />
                <span className="tests-file-path">{file.path}</span>
                <span className="tests-file-meta">{file.symbolCount || 0} symbols</span>
              </button>
            ))}
            {!filteredFiles.length ? (
              <EmptyState
                icon={Search}
                title="No files match that filter"
                description="Try a shorter file name or clear the filter to see the indexed files."
                action={
                  <Button variant="secondary" size="sm" onClick={() => setFilter('')}>
                    Clear filter
                  </Button>
                }
              />
            ) : null}
          </div>
        </section>

        <section className="panel tests-output">
          <div className="panel-head panel-head-row">
            <div>
              <h2>
                <TestTube2 size={17} /> Generated plan
              </h2>
              <p>{selectedPath || 'Select a file to begin.'}</p>
            </div>
            <div className="tests-controls">
              <Select
                value={framework}
                onChange={(event) => setFramework(event.target.value)}
                aria-label="Test framework"
              >
                {FRAMEWORKS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </Select>
              <Button icon={Wand2} onClick={generate} loading={generating} disabled={!selectedPath}>
                Generate tests
              </Button>
            </div>
          </div>

          {error ? (
            <div className="inline-alert danger" role="alert">
              <AlertTriangle size={15} />
              <span>{error}</span>
            </div>
          ) : null}

          {generating ? (
            <div className="tests-loading">
              <ThinkingDots label="Building suggested test cases" compact />
              <span>Analysing exports and building suggested cases…</span>
            </div>
          ) : result ? (
            <>
              <div className="tests-result-meta">
                <Badge tone={result.generatedBy === 'ai' ? 'accent' : 'neutral'}>
                  <Sparkles size={11} />
                  {result.generatedBy === 'ai' ? 'AI generated' : 'Static analysis'}
                </Badge>
                <Badge tone="accent" dot>
                  Generated · not executed
                </Badge>
                <Badge tone="neutral">{result.framework}</Badge>
                {result.testPlanId ? <span>Saved to plans</span> : null}
                {result.provider ? <span>Provider: {result.provider}</span> : null}
                {result.model ? <span>{result.model}</span> : null}
                {result.latencyMs ? <span>{(result.latencyMs / 1000).toFixed(1)}s</span> : null}
              </div>

              {result.warnings?.length ? (
                <div className="inline-alert warning compact">
                  <AlertTriangle size={14} />
                  <span>{result.warnings.join(' ')}</span>
                </div>
              ) : null}

              {result.cases?.length || result.caseCount ? (
                <div className="test-cases">
                  <span className="impact-label">Suggested cases ({formatNumber(result.caseCount || result.cases?.length || 0)})</span>
                  <div className="test-case-list">
                    {(result.cases || []).map((testCase, index) => (
                      <div key={`${testCase.name}-${index}`} className="test-case">
                        <CheckCircle2 size={14} />
                        <div>
                          <strong>{testCase.name}</strong>
                          <span>
                            {testCase.type} · {testCase.expected}
                          </span>
                        </div>
                      </div>
                    ))}
                    {!result.cases?.length ? (
                      <p className="panel-loading">
                        {formatNumber(result.caseCount || 0)} suggested cases are listed in the generated content below.
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div
                key={result.testPlanId || result.content.slice(0, 64)}
                className="tests-plan-reveal"
              >
                <Markdown className="tests-markdown" codeReveal>
                  {result.content}
                </Markdown>
              </div>

              <div className="tests-actions">
                <Button variant="secondary" icon={Download} onClick={() => download(result)}>
                  Download test file
                </Button>
              </div>
            </>
          ) : (
            <EmptyState
              icon={Wand2}
              title="No test plan generated yet"
              description="Pick a file on the left, choose a framework and generate a plan. The static fallback works without any AI key. Generated plans are never executed."
            />
          )}
        </section>
      </div>

      <section className="panel tests-plans-panel">
        <div className="panel-head panel-head-row">
          <div>
            <h2>
              <TestTube2 size={17} /> Saved test plans
            </h2>
            <p>Previously generated suggestions for this repository. Status is always generated, never executed.</p>
          </div>
          <Button variant="secondary" icon={RefreshCw} onClick={loadPlans} loading={plansLoading}>
            Refresh plans
          </Button>
        </div>

        {plansError ? (
          <div className="inline-alert danger" role="alert">
            <AlertTriangle size={15} />
            <span>{plansError}</span>
            <Button variant="secondary" size="sm" icon={RefreshCw} onClick={loadPlans}>
              Retry
            </Button>
          </div>
        ) : null}

        <div className="tests-plan-filters">
          <div className="tests-search tests-plan-search">
            <Search size={15} />
            <input
              value={planSearch}
              onChange={(event) => setPlanSearch(event.target.value)}
              placeholder="Search plans, paths or content…"
              aria-label="Search saved test plans"
            />
            {planSearch ? (
              <button type="button" className="icon-btn" onClick={() => setPlanSearch('')} aria-label="Clear plan search">
                <X size={13} />
              </button>
            ) : null}
          </div>
          <Select
            options={frameworkOptions}
            value={frameworkFilter}
            onChange={(event) => setFrameworkFilter(event.target.value)}
            aria-label="Filter test plans by framework"
          />
          <Select
            options={sourceOptions}
            value={sourceFilter}
            onChange={(event) => setSourceFilter(event.target.value)}
            aria-label="Filter test plans by source"
          />
          {filtersActive ? (
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setPlanSearch('');
                setFrameworkFilter('all');
                setSourceFilter('all');
              }}
            >
              Clear filters
            </button>
          ) : null}
        </div>

        {plansLoading ? (
          <PlansSkeleton />
        ) : filteredPlans.length ? (
          <div className="tests-plan-layout">
            <div className="tests-plan-list" aria-label="Saved test plans">
              {filteredPlans.map((plan) => (
                <button
                  key={plan._id || `${plan.filePath}-${plan.createdAt}`}
                  type="button"
                  className={`tests-plan-card ${selectedPlanId === plan._id ? 'selected' : ''}`}
                  onClick={() => setSelectedPlanId(plan._id)}
                  aria-pressed={selectedPlanId === plan._id}
                >
                  <span className="tests-plan-card-head">
                    <strong>{plan.title || plan.filePath}</strong>
                    <span className="tests-status">Generated · not executed</span>
                  </span>
                  <code>{plan.filePath}</code>
                  <span className="tests-plan-card-meta">
                    <Badge tone="neutral">{plan.framework}</Badge>
                    <Badge tone={isAiPlan(plan) ? 'accent' : 'neutral'}>{sourceLabel(plan)}</Badge>
                    <span>{formatNumber(plan.caseCount || 0)} suggested cases</span>
                    <span>{formatDateTime(plan.createdAt)}</span>
                  </span>
                  {plan.summary ? <span className="tests-plan-summary">{plan.summary}</span> : null}
                </button>
              ))}
            </div>

            <aside className="tests-plan-detail" aria-label="Saved plan details">
              {selectedPlan ? (
                <>
                  <div className="tests-plan-detail-head">
                    <div>
                      <span className="eyebrow">Plan detail</span>
                      <h3>{selectedPlan.title || selectedPlan.filePath}</h3>
                    </div>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setSelectedPlanId('')}
                      aria-label="Close plan detail"
                    >
                      <X size={14} />
                    </button>
                  </div>

                  <div className="tests-result-meta tests-plan-detail-meta">
                    <Badge tone="accent" dot>
                      Generated · not executed
                    </Badge>
                    <Badge tone={isAiPlan(selectedPlan) ? 'accent' : 'neutral'}>{sourceLabel(selectedPlan)}</Badge>
                    <Badge tone="neutral">{selectedPlan.framework}</Badge>
                    {selectedPlan.provider ? <span>Provider: {selectedPlan.provider}</span> : null}
                    {selectedPlan.model ? <span>Model: {selectedPlan.model}</span> : null}
                    {selectedPlan.latencyMs ? <span>{(selectedPlan.latencyMs / 1000).toFixed(1)}s</span> : null}
                    {tokenCount(selectedPlan) ? <span>{formatNumber(tokenCount(selectedPlan))} tokens</span> : null}
                  </div>

                  <p className="tests-plan-path">
                    <FileCode2 size={13} /> <code>{selectedPlan.filePath}</code>
                  </p>

                  {selectedPlan.warnings?.length ? (
                    <div className="inline-alert warning compact">
                      <AlertTriangle size={14} />
                      <span>{selectedPlan.warnings.join(' ')}</span>
                    </div>
                  ) : null}

                  <div key={selectedPlan._id} className="tests-plan-reveal">
                    <Markdown className="tests-markdown" codeReveal>
                      {selectedPlan.content || 'No generated content is stored for this plan.'}
                    </Markdown>
                  </div>

                  <div className="tests-actions">
                    <Button variant="secondary" icon={Download} onClick={() => download(selectedPlan)}>
                      Download test file
                    </Button>
                  </div>
                </>
              ) : (
                <EmptyState
                  icon={FileCode2}
                  title="Select a saved plan"
                  description="Choose a plan on the left to review its generated content, warnings and provenance."
                />
              )}
            </aside>
          </div>
        ) : (
          <EmptyState
            icon={TestTube2}
            title={plans.length ? 'No plans match these filters' : 'No saved test plans yet'}
            description={
              plans.length
                ? 'Try a different framework, source or search term. Clear the filters to see every saved plan.'
                : 'Generate a plan for a file above. Saved plans appear here with their generated content and warnings.'
            }
            action={
              plans.length ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setPlanSearch('');
                    setFrameworkFilter('all');
                    setSourceFilter('all');
                  }}
                >
                  Clear filters
                </Button>
              ) : null
            }
          />
        )}
      </section>
    </div>
  );
}
