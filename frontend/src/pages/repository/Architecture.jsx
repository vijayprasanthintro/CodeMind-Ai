import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useOutletContext } from 'react-router-dom';
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesInitialized,
  useNodesState,
  useReactFlow
} from '@xyflow/react';
import { toPng, toSvg } from 'html-to-image';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Cloud,
  Database,
  Download,
  FileCode2,
  GitBranch,
  Layers3,
  Network,
  Package,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  TestTube2,
  Workflow,
  X,
  XCircle,
  Zap
} from 'lucide-react';
import '@xyflow/react/dist/style.css';
import '../../styles/diagram.css';
import AnimatedBackdrop from '../../components/AnimatedBackdrop';
import PageHeader from '../../components/ui/PageHeader';
import MermaidDiagram from '../../components/ui/MermaidDiagram';
import { layoutGraph } from '../../components/graph/graphLayout';
import { isFlowchart, parseMermaidFlowchart } from '../../components/graph/mermaidGraph';
import Markdown from '../../components/ui/Markdown';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Tabs from '../../components/ui/Tabs';
import { architectureService } from '../../services/architectureService';
import { useToast } from '../../context/ToastContext';
import { downloadTextFile, formatDateTime, formatNumber, getErrorMessage } from '../../utils/format';

const DIAGRAMS = [
  {
    id: 'system',
    label: 'System',
    description: 'Layer-level summary inferred from indexed files; links are structural relationships, not runtime calls.'
  },
  {
    id: 'frontend',
    label: 'Frontend',
    description: 'Detected pages, components and services. Import links are evidence-based; layers group real files.'
  },
  {
    id: 'backend',
    label: 'Backend',
    description: 'Routes, controllers, services and models with import evidence between indexed files.'
  },
  {
    id: 'database',
    label: 'Database',
    description: 'Entity relationships inferred from schema refs. Rendered with the Mermaid fallback.'
  },
  {
    id: 'api',
    label: 'API',
    description: 'Detected endpoints; client-to-endpoint links are inferred from route definitions.'
  },
  {
    id: 'auth',
    label: 'Auth flow',
    description: 'Illustrative sequence inferred from auth files. It is not an executed trace.'
  }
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

const TYPE_LABELS = {
  entry: 'Entry point',
  function: 'Logic / service',
  component: 'Frontend component',
  endpoint: 'API endpoint',
  database: 'Data model',
  external: 'External service',
  auth: 'Auth',
  condition: 'Branch',
  dependency: 'Dependency',
  error: 'Error path'
};

const NODE_ICONS = {
  entry: Zap,
  function: Workflow,
  component: Box,
  endpoint: Server,
  database: Database,
  external: Cloud,
  auth: ShieldCheck,
  condition: GitBranch,
  dependency: Package,
  error: AlertTriangle
};

const LAYER_ICON_RULES = [
  { test: /client|frontend|pages|components|ui/i, icon: Box },
  { test: /server|routes|controllers|api/i, icon: Server },
  { test: /data|model|database|schema/i, icon: Database },
  { test: /middleware|auth|security/i, icon: ShieldCheck },
  { test: /external|third/i, icon: Cloud },
  { test: /service|logic|state/i, icon: Workflow }
];

function getLayerIcon(group) {
  const text = String(group?.label || group?.id || '');
  return LAYER_ICON_RULES.find((rule) => rule.test.test(text))?.icon || Layers3;
}

function nodeIsInferred(node, diagramId) {
  if (!node) return false;
  const id = String(node.id || '').toUpperCase();
  if (/^NO_/.test(id)) return true;
  if (diagramId === 'system') return true;
  if (diagramId === 'api' && id === 'CLIENT') return true;
  return false;
}

/**
 * The backend falls back to a route → controller → service → model chain when
 * no import edges were resolved. Those links are inferred, not observed.
 */
function findFallbackEdgeIds(graph, diagramId) {
  const inferred = new Set();
  if (diagramId !== 'backend' || !graph.nodes?.length) return inferred;

  const groupOf = new Map(graph.nodes.map((node) => [node.id, node.group || '']));
  const candidates = (graph.edges || []).filter((edge) => !edge.label && !edge.dashed);
  const chain = ['routes', 'controllers', 'services', 'models'];
  let cursor = '';

  for (const group of chain) {
    const next = candidates.find((edge) => {
      const sourceGroup = groupOf.get(edge.source) || '';
      const targetGroup = groupOf.get(edge.target) || '';
      if (cursor) return sourceGroup.includes(cursor) && targetGroup.includes(group);
      return targetGroup.includes(group);
    });
    if (!next) return new Set();
    inferred.add(next.id);
    cursor = group;
  }

  return inferred;
}

function edgeIsInferred(edge, diagramId, nodeMap, fallbackEdgeIds) {
  if (edge.dashed || /infer|suggest|possible/i.test(String(edge.label || ''))) return true;
  if (fallbackEdgeIds.has(edge.id)) return true;
  if (diagramId === 'system' || diagramId === 'api') return true;
  if (!nodeMap.get(edge.source) || !nodeMap.get(edge.target)) return true;
  return false;
}

function prepareGraph(graph, diagramId) {
  const nodeMap = new Map((graph.nodes || []).map((node) => [node.id, node]));
  const groupLabels = new Map((graph.groups || []).map((group) => [group.id, group.label]));
  const fallbackEdgeIds = findFallbackEdgeIds(graph, diagramId);

  return {
    direction: graph.direction || 'TB',
    groups: graph.groups || [],
    nodes: (graph.nodes || []).map((node) => {
      const inferred = nodeIsInferred(node, diagramId);
      const layer = groupLabels.get(node.group) || TYPE_LABELS[node.type] || 'Detected file';
      return {
        ...node,
        meta: `${layer} · ${inferred ? 'inferred' : 'evidence-based'}`,
        __layer: layer,
        __inferred: inferred
      };
    }),
    edges: (graph.edges || []).map((edge) => {
      const inferred = edgeIsInferred(edge, diagramId, nodeMap, fallbackEdgeIds);
      return { ...edge, label: inferred ? 'inferred' : 'observed', __inferred: inferred };
    })
  };
}

function ArchitectureNode({ data }) {
  const Icon = NODE_ICONS[data.type] || Workflow;
  const inferred = data.evidence === 'inferred';

  return (
    <div
      className={`arch-node type-${data.type || 'function'} ${inferred ? 'is-inferred' : 'is-evidence'}`}
      title={data.title || data.label}
      data-evidence={inferred ? 'inferred' : 'evidence-based'}
    >
      <Handle type="target" position={Position.Top} className="arch-handle" />
      <span className="arch-node-icon" aria-hidden="true">
        <Icon size={14} />
      </span>
      <span className="arch-node-body">
        <span className="arch-node-label">{data.label}</span>
        <span className="arch-node-meta">
          {data.layer ? `${data.layer} · ` : ''}
          {inferred ? 'Inferred' : 'Evidence-based'}
        </span>
      </span>
      <Handle type="source" position={Position.Bottom} className="arch-handle" />
    </div>
  );
}

const NODE_TYPES = { archNode: ArchitectureNode };

function ArchitectureCanvasInner({ graph, diagramId, source, filename }) {
  const { fitView, zoomIn, zoomOut } = useReactFlow();
  const shellRef = useRef(null);
  const canvasRef = useRef(null);
  const fitFrame = useRef(null);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedId, setSelectedId] = useState('');
  const [hiddenGroups, setHiddenGroups] = useState([]);
  const [expanded, setExpanded] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [exporting, setExporting] = useState('');
  const nodesInitialized = useNodesInitialized();

  const prepared = useMemo(() => prepareGraph(graph, diagramId), [graph, diagramId]);
  const nodeMap = useMemo(() => new Map(prepared.nodes.map((node) => [node.id, node])), [prepared]);
  const layout = useMemo(() => layoutGraph(prepared, hiddenGroups), [prepared, hiddenGroups]);

  const flowNodes = useMemo(
    () =>
      layout.nodes.map((node) => {
        const sourceNode = nodeMap.get(node.id);
        const inferred = Boolean(sourceNode?.__inferred);
        return {
          ...node,
          type: 'archNode',
          data: {
            ...node.data,
            layer: sourceNode?.__layer || TYPE_LABELS[sourceNode?.type] || 'Detected file',
            evidence: inferred ? 'inferred' : 'evidence'
          }
        };
      }),
    [layout.nodes, nodeMap]
  );

  const flowEdges = useMemo(
    () =>
      layout.edges.map((edge) => {
        const inferred = edge.label === 'inferred';
        return {
          ...edge,
          className: inferred ? 'arch-edge arch-edge--inferred' : 'arch-edge arch-edge--observed',
          label: inferred ? 'inferred link' : 'observed link',
          animated: false,
          interactionWidth: 20,
          labelStyle: {
            fontSize: 9.5,
            fill: inferred ? 'var(--text-dim)' : 'var(--theme-primary, var(--accent))'
          },
          labelBgStyle: { fill: 'var(--bg-elevated)', fillOpacity: 0.94 },
          labelBgPadding: [5, 3],
          labelBgBorderRadius: 4,
          style: {
            ...edge.style,
            stroke: inferred ? 'var(--text-dim)' : 'var(--theme-primary, var(--accent))',
            strokeWidth: inferred ? 1.3 : 1.8,
            strokeDasharray: inferred ? '5 5' : '7 5',
            opacity: inferred ? 0.78 : 0.95
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 14,
            height: 14,
            color: inferred ? 'var(--text-dim)' : 'var(--theme-primary, var(--accent))'
          }
        };
      }),
    [layout.edges]
  );

  useEffect(() => {
    setNodes(flowNodes);
    setEdges(flowEdges);
    setSelectedId((current) => (flowNodes.some((node) => node.id === current) ? current : ''));
  }, [flowNodes, flowEdges, setNodes, setEdges]);

  // Fit only after React Flow has measured the nodes. A fixed timeout raced the
  // first paint on slower laptops and mobile viewports and left a blank viewport.
  useEffect(() => {
    if (!nodesInitialized || !flowNodes.length) return undefined;
    const frame = requestAnimationFrame(() => fitView({ padding: 0.18, duration: 220 }));
    return () => cancelAnimationFrame(frame);
  }, [nodesInitialized, flowNodes.length, expanded, fitView]);

  // Keep the graph framed when the responsive container changes size, including
  // device rotation and the mobile detail drawer opening below the canvas.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => {
      if (fitFrame.current) cancelAnimationFrame(fitFrame.current);
      fitFrame.current = requestAnimationFrame(() => {
        if (canvas.clientWidth > 0 && canvas.clientHeight > 0) {
          fitView({ padding: 0.18, duration: 140 });
        }
      });
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      if (fitFrame.current) cancelAnimationFrame(fitFrame.current);
    };
  }, [fitView]);

  useEffect(() => {
    if (!expanded) return undefined;
    const handler = (event) => {
      if (event.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [expanded]);

  const groupCounts = useMemo(() => {
    const counts = new Map();
    prepared.nodes.forEach((node) => {
      const key = node.group || 'ungrouped';
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    if (prepared.groups.length) {
      return prepared.groups.map((group) => ({
        id: group.id,
        label: group.label,
        count: counts.get(group.id) || 0
      }));
    }
    return [{ id: 'ungrouped', label: 'Detected files', count: counts.get('ungrouped') || 0 }];
  }, [prepared]);

  const selected = selectedId ? nodeMap.get(selectedId) : null;
  const connections = selectedId
    ? layout.edges.filter((edge) => edge.source === selectedId || edge.target === selectedId).length
    : 0;

  const exportImage = useCallback(
    async (format) => {
      if (!shellRef.current) return;
      setExporting(format);
      try {
        const options = {
          backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--bg-elevated').trim() || '#ffffff',
          pixelRatio: 2,
          filter: (node) => !node?.classList?.contains('arch-toolbar')
        };
        const dataUrl = format === 'png' ? await toPng(shellRef.current, options) : await toSvg(shellRef.current, options);
        const link = document.createElement('a');
        link.download = `${filename}.${format}`;
        link.href = dataUrl;
        link.click();
      } catch (error) {
        // Image export is best-effort; the canvas remains usable if the browser blocks it.
      } finally {
        setExporting('');
      }
    },
    [filename]
  );

  const shell = (
    <div className={`arch-canvas-shell ${expanded ? 'is-fullscreen' : ''}`} ref={shellRef}>
      <div className="arch-toolbar">
        <div className="arch-toolbar-title">
          <Network size={14} />
          <strong>Interactive canvas</strong>
          <span>React Flow · Dagre layout</span>
        </div>
        <div className="arch-toolbar-group">
          <button type="button" className="icon-btn" onClick={() => zoomOut({ duration: 160 })} aria-label="Zoom out">
            <span aria-hidden="true">−</span>
          </button>
          <span className="arch-zoom">{Math.round(zoom * 100)}%</span>
          <button type="button" className="icon-btn" onClick={() => zoomIn({ duration: 160 })} aria-label="Zoom in">
            <span aria-hidden="true">+</span>
          </button>
          <button type="button" className="icon-btn" onClick={() => fitView({ padding: 0.18, duration: 220 })} aria-label="Fit diagram">
            <RefreshCw size={13} />
          </button>
        </div>
        <div className="arch-toolbar-group">
          <button
            type="button"
            className="icon-btn"
            onClick={() => downloadTextFile(`${filename}.mmd`, source || '', 'text/plain')}
            aria-label="Download Mermaid source"
            title="Download Mermaid source"
          >
            <FileCode2 size={14} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => downloadTextFile(`${filename}.json`, JSON.stringify(graph, null, 2), 'application/json')}
            aria-label="Download graph data"
            title="Download graph data"
          >
            <Package size={14} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => exportImage('png')}
            disabled={Boolean(exporting)}
            aria-label="Download PNG"
            title="Download PNG"
          >
            <Download size={14} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setExpanded((value) => !value)}
            aria-label={expanded ? 'Exit fullscreen' : 'Fullscreen'}
            title={expanded ? 'Exit fullscreen' : 'Fullscreen'}
          >
            {expanded ? <X size={14} /> : <Layers3 size={14} />}
          </button>
        </div>
      </div>

      <div className="arch-legend" aria-label="Diagram legend">
        <div className="arch-legend-block">
          <span className="arch-legend-title">Layers</span>
          <div className="arch-legend-items">
            {groupCounts.map((group) => {
              const Icon = getLayerIcon(group);
              const hidden = hiddenGroups.includes(group.id);
              return (
                <button
                  key={group.id}
                  type="button"
                  className={`arch-legend-item ${hidden ? 'is-hidden' : ''}`}
                  onClick={() =>
                    setHiddenGroups((current) =>
                      current.includes(group.id)
                        ? current.filter((id) => id !== group.id)
                        : [...current, group.id]
                    )
                  }
                  aria-pressed={!hidden}
                  title={hidden ? `Show ${group.label}` : `Hide ${group.label}`}
                >
                  <Icon size={12} />
                  {group.label}
                  <b>{group.count}</b>
                </button>
              );
            })}
          </div>
          {hiddenGroups.length ? (
            <button type="button" className="link-btn" onClick={() => setHiddenGroups([])}>
              Show all layers
            </button>
          ) : null}
        </div>
        <div className="arch-legend-block">
          <span className="arch-legend-title">Evidence</span>
          <div className="arch-legend-items">
            <span className="arch-legend-fact">
              <i className="arch-swatch arch-swatch--evidence" />
              Evidence-based · from indexed files
            </span>
            <span className="arch-legend-fact">
              <i className="arch-swatch arch-swatch--inferred" />
              Inferred · structural summary
            </span>
          </div>
        </div>
      </div>

      <div className="arch-flow-layout">
        <div className="arch-canvas" ref={canvasRef}>
          {flowNodes.length ? (
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={NODE_TYPES}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onNodeClick={(_, node) => setSelectedId(node.id)}
              onPaneClick={() => setSelectedId('')}
              onMove={(_, viewport) => setZoom(viewport.zoom)}
              onInit={(instance) => requestAnimationFrame(() => instance.fitView({ padding: 0.18 }))}
              minZoom={0.2}
              maxZoom={1.8}
              panOnDrag
              zoomOnPinch
              zoomOnScroll
              nodesConnectable={false}
              elementsSelectable
              proOptions={{ hideAttribution: true }}
              fitView
              fitViewOptions={{ padding: 0.18 }}
            >
              <Background color="var(--border)" gap={20} size={1} />
              <Controls showInteractive={false} />
              <MiniMap
                pannable
                zoomable
                nodeStrokeWidth={2}
                nodeColor={(node) => (node.data?.evidence === 'inferred' ? 'var(--text-dim)' : 'var(--theme-primary, var(--accent))')}
                maskColor="rgba(120, 130, 145, 0.18)"
                style={{ width: 130, height: 84 }}
              />
            </ReactFlow>
          ) : (
            <div className="arch-canvas-empty" role="status">
              <EmptyState
                icon={Layers3}
                title="Every layer is hidden"
                description="Show at least one layer to render this diagram."
                action={
                  <Button variant="secondary" size="sm" onClick={() => setHiddenGroups([])}>
                    Show all layers
                  </Button>
                }
              />
            </div>
          )}
        </div>

        {selected ? (
          <aside className="arch-detail" aria-label="Node details">
            <button type="button" className="icon-btn arch-detail-close" onClick={() => setSelectedId('')} aria-label="Close node details">
              <X size={14} />
            </button>
            <span className="eyebrow">Node details</span>
            <h4>{selected.label}</h4>
            <dl>
              <div>
                <dt>Evidence</dt>
                <dd>{selected.__inferred ? 'Inferred' : 'Evidence-based'}</dd>
              </div>
              <div>
                <dt>Layer</dt>
                <dd>{selected.__layer || 'Ungrouped'}</dd>
              </div>
              <div>
                <dt>Type</dt>
                <dd>{TYPE_LABELS[selected.type] || 'Detected file'}</dd>
              </div>
              <div>
                <dt>Connections</dt>
                <dd>{connections}</dd>
              </div>
            </dl>
            <p className="arch-detail-note">
              {selected.__inferred
                ? 'This node summarises a structural signal. Verify it against the source before relying on it.'
                : 'This node was detected in the indexed source tree.'}
            </p>
          </aside>
        ) : null}
      </div>

      <div className="arch-hint">
        Drag nodes · scroll to zoom · click a layer to hide it · click a node for details · connector motion is disabled
        when reduced motion is enabled
      </div>
    </div>
  );

  // Render the fullscreen overlay into the body so `position: fixed` is relative
  // to the viewport. Inside the repository page it was trapped by the staggered
  // panels' transform, which clipped it to a short box below the fold.
  return expanded ? createPortal(shell, document.body) : shell;
}

function ArchitectureCanvas(props) {
  return (
    <ReactFlowProvider>
      <ArchitectureCanvasInner {...props} />
    </ReactFlowProvider>
  );
}

function ArchitectureSkeleton() {
  return (
    <div className="architecture-page arch-skeleton" aria-busy="true" aria-label="Loading architecture report">
      <div className="arch-skeleton-head">
        <span className="arch-skeleton-pill" />
        <span className="arch-skeleton-line wide" />
        <span className="arch-skeleton-line medium" />
      </div>
      <div className="arch-skeleton-stats">
        {Array.from({ length: 5 }, (_, index) => (
          <span key={index} className="arch-skeleton-stat" />
        ))}
      </div>
      <div className="arch-skeleton-canvas">
        <span className="arch-skeleton-bar" />
        <div className="arch-skeleton-nodes">
          {Array.from({ length: 6 }, (_, index) => (
            <span key={index} className="arch-skeleton-node" />
          ))}
        </div>
      </div>
    </div>
  );
}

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
      if (!data?.report || typeof data.report !== 'object') {
        throw new Error('The API returned an invalid architecture report.');
      }
      setReport(data.report);
      setError('');
    } catch (requestError) {
      setReport(null);
      const status = requestError?.response?.status;
      const code = requestError?.response?.data?.error?.code;
      if (status === 404 && code === 'REPORT_NOT_FOUND') {
        setError('');
      } else {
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
    setError('');
    setGenerating(true);
    try {
      const data = await architectureService.generate(repository._id);
      if (!data?.report || typeof data.report !== 'object') {
        throw new Error('The API returned no architecture report.');
      }
      setReport(data.report);
      toast.success('Architecture report ready', 'Diagrams were generated from the indexed files.');
    } catch (requestError) {
      const message = getErrorMessage(requestError, 'Could not generate the architecture report');
      setError(message);
      toast.error('Could not generate architecture', message);
    } finally {
      setGenerating(false);
    }
  };

  const sections = report?.sections || null;
  const activeDiagram = DIAGRAMS.find((item) => item.id === diagram) || DIAGRAMS[0];
  const mermaidCode = report?.diagrams?.[diagram] || '';
  let flowGraph = null;
  let parseError = '';
  if (isFlowchart(mermaidCode)) {
    try {
      flowGraph = parseMermaidFlowchart(mermaidCode);
    } catch (parseFailure) {
      parseError = parseFailure?.message || 'The diagram source could not be parsed.';
    }
  }
  const interactive = Boolean(flowGraph?.nodes.length);

  if (loading) return <ArchitectureSkeleton />;

  if (!report) {
    return (
      <div className="architecture-page architecture-page--empty soft-hero-surface">
        <AnimatedBackdrop variant="compact" className="arch-page-backdrop" />
        <div className="arch-empty-wrap">
          <EmptyState
            icon={Network}
            title={ready ? 'No architecture report yet' : 'Index the repository first'}
            description={
              ready
                ? 'Generate six diagrams and a structural report directly from the indexed source tree. No AI key required.'
                : 'Architecture analysis needs indexed files. Wait for indexing to complete, then generate the report.'
            }
            action={
              <Button icon={Sparkles} onClick={generate} loading={generating} disabled={!ready}>
                Generate architecture
              </Button>
            }
          />
          {error ? (
            <div className="inline-alert danger" role="alert">
              <AlertTriangle size={15} />
              <span>{error}</span>
              <Button variant="secondary" size="sm" icon={RefreshCw} onClick={load}>
                Retry
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="architecture-page cm-stagger">
      <div className="arch-hero animated-surface soft-hero-surface">
        <AnimatedBackdrop variant="compact" className="arch-hero-backdrop" />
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
      </div>

      <div className="architecture-meta">
        <Badge tone={report.metadata?.generatedBy === 'ai+static-analysis' ? 'accent' : 'neutral'}>
          {report.metadata?.generatedBy === 'ai+static-analysis' ? 'AI narrative + static analysis' : 'Static analysis'}
        </Badge>
        <Badge tone="neutral" dot>
          Report generated · not a runtime trace
        </Badge>
        <span>Generated {formatDateTime(report.generatedAt)}</span>
        <span>{formatNumber(report.metadata?.fileCount || 0)} files analysed</span>
        <span>{formatNumber(report.metadata?.chunkCount || 0)} chunks</span>
        {report.metadata?.model ? <span>Model: {report.metadata.model}</span> : null}
      </div>

      {error ? (
        <div className="inline-alert danger" role="alert">
          <AlertTriangle size={15} />
          <span>{error}</span>
          <Button variant="secondary" size="sm" icon={RefreshCw} onClick={load}>
            Retry
          </Button>
        </div>
      ) : null}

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
            <span>{interactive ? 'Interactive canvas · PNG, SVG, JSON and .mmd export' : 'Mermaid fallback · .mmd and .svg export'}</span>
          </div>
        </div>

        <Tabs
          items={DIAGRAMS.map((item) => ({ id: item.id, label: item.label }))}
          value={diagram}
          onChange={setDiagram}
          ariaLabel="Architecture diagrams"
        />

        {parseError ? (
          <div className="inline-alert warning" role="alert">
            <AlertTriangle size={15} />
            <span>The interactive graph could not be parsed ({parseError}). Showing the Mermaid fallback.</span>
          </div>
        ) : null}

        {!mermaidCode.trim() ? (
          <EmptyState
            icon={Network}
            title="No diagram in this report"
            description={`The generated report does not include a ${activeDiagram.label.toLowerCase()} diagram. Regenerate the report to try again.`}
            action={
              <Button variant="secondary" icon={RefreshCw} onClick={generate} loading={generating}>
                Regenerate report
              </Button>
            }
          />
        ) : interactive ? (
          <ArchitectureCanvas
            key={`${report._id}-${diagram}`}
            graph={flowGraph}
            diagramId={diagram}
            source={mermaidCode}
            filename={`${repository.name}-${diagram}`}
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

        <p className="arch-diagram-note">
          {interactive
            ? 'Solid connectors mark evidence found in indexed imports or routes. Dashed connectors mark inferred relationships. Node badges use the same distinction.'
            : 'This diagram uses the Mermaid fallback. Relationships and sequences are inferred from detected source files; they are not executed traces.'}
        </p>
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
