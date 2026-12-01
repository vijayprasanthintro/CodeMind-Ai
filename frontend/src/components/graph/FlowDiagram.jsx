import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow
} from '@xyflow/react';
import { toPng, toSvg } from 'html-to-image';
import {
  FileCode2,
  FileImage,
  FileJson,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Search,
  X
} from 'lucide-react';
import '@xyflow/react/dist/style.css';
import { downloadTextFile } from '../../utils/format';
import { layoutGraph, NODE_TYPE } from './graphLayout';

function FlowNode({ data }) {
  return (
    <div
      className={`flow-node type-${data.type || 'function'} ${data.className || ''}`}
      title={data.title || data.label}
      data-group={data.group || undefined}
      data-type={data.type || undefined}
    >
      <Handle type="target" position={Position.Top} style={{ opacity: 0 }} />
      <span className="flow-node-label">{data.label}</span>
      {data.meta ? <span className="flow-node-meta">{data.meta}</span> : null}
      <Handle type="source" position={Position.Bottom} style={{ opacity: 0 }} />
    </div>
  );
}

const NODE_TYPES = { [NODE_TYPE]: FlowNode };

function FlowDiagramInner({
  graph,
  title,
  description,
  filename = 'diagram',
  height = 520,
  emptyMessage = 'No graph data to display.',
  selectedNodeId,
  onNodeSelect,
  impact
}) {
  const { fitView, zoomIn, zoomOut } = useReactFlow();
  const shellRef = useRef(null);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedId, setSelectedId] = useState('');
  const [query, setQuery] = useState('');
  const [hiddenGroups, setHiddenGroups] = useState([]);
  const [expanded, setExpanded] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [exporting, setExporting] = useState('');

  const safeGraph = useMemo(
    () => graph || { direction: 'TB', nodes: [], edges: [], groups: [] },
    [graph]
  );

  const nodeMap = useMemo(
    () => new Map(safeGraph.nodes.map((node) => [node.id, node])),
    [safeGraph]
  );

  const neighbourMap = useMemo(() => {
    const map = new Map();
    for (const edge of safeGraph.edges) {
      if (!map.has(edge.source)) map.set(edge.source, new Set());
      if (!map.has(edge.target)) map.set(edge.target, new Set());
      map.get(edge.source).add(edge.target);
      map.get(edge.target).add(edge.source);
    }
    return map;
  }, [safeGraph]);

  useEffect(() => {
    const layout = layoutGraph(safeGraph, hiddenGroups);
    setNodes(layout.nodes);
    setEdges(layout.edges);
    setSelectedId((current) => (layout.nodes.some((node) => node.id === current) ? current : ''));
    const timer = setTimeout(() => fitView({ padding: 0.16, duration: 260 }), 80);
    return () => clearTimeout(timer);
  }, [safeGraph, hiddenGroups, setNodes, setEdges, fitView]);

  useEffect(() => {
    if (selectedNodeId !== undefined) setSelectedId(selectedNodeId || '');
  }, [selectedNodeId]);

  useEffect(() => {
    if (!expanded) return undefined;
    const handler = (event) => {
      if (event.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [expanded]);

  const normalisedQuery = query.trim().toLowerCase();
  const matchingIds = useMemo(() => {
    if (!normalisedQuery) return new Set();
    return new Set(
      safeGraph.nodes
        .filter((node) => String(node.label || '').toLowerCase().includes(normalisedQuery))
        .map((node) => node.id)
    );
  }, [normalisedQuery, safeGraph.nodes]);

  const selected = selectedId ? nodeMap.get(selectedId) : null;
  const selectedNeighbours = selectedId ? neighbourMap.get(selectedId) || new Set() : null;

  const impactPaths = useMemo(() => {
    const direct = new Set(impact?.directDependents || []);
    const dependencies = new Set(impact?.dependencies || []);
    const affected = new Map(
      (impact?.affectedFiles || []).map((file) => [file.path, file])
    );
    const viaPairs = new Set(
      (impact?.affectedFiles || [])
        .filter((file) => file.via && file.path)
        .map((file) => `${file.via}\u0000${file.path}`)
    );
    return { direct, dependencies, affected, viaPairs };
  }, [impact]);

  const displayNodes = useMemo(
    () =>
      nodes.map((node) => {
        const isMatch = matchingIds.has(node.id);
        const dimmed = Boolean(normalisedQuery) && !isMatch;
        const impactEntry = impactPaths.affected.get(node.id);
        const isDirect =
          impactPaths.direct.has(node.id) ||
          impactPaths.dependencies.has(node.id) ||
          impactEntry?.distance === 1;
        const isIndirect = Boolean(impactEntry) && !isDirect;
        return {
          ...node,
          data: {
            ...node.data,
            className: [
              node.data.className || '',
              node.id === selectedId ? 'is-selected' : '',
              selectedNeighbours?.has(node.id) ? 'is-neighbour' : '',
              isMatch ? 'is-match' : '',
              dimmed ? 'is-dimmed' : '',
              impactEntry || isDirect ? 'is-impact' : '',
              isDirect ? 'is-direct' : '',
              isIndirect ? 'is-indirect' : ''
            ]
              .filter(Boolean)
              .join(' ')
          }
        };
      }),
    [nodes, matchingIds, normalisedQuery, selectedId, selectedNeighbours, impactPaths]
  );

  const displayEdges = useMemo(
    () =>
      edges.map((edge) => {
        const related = Boolean(selectedId && (edge.source === selectedId || edge.target === selectedId));
        const impactPath = Boolean(
          impact &&
            (impactPaths.affected.has(edge.source) ||
              impactPaths.affected.has(edge.target) ||
              impactPaths.direct.has(edge.source) ||
              impactPaths.direct.has(edge.target) ||
              impactPaths.viaPairs.has(`${edge.source}\u0000${edge.target}`) ||
              impactPaths.viaPairs.has(`${edge.target}\u0000${edge.source}`))
        );
        const dimmed =
          (normalisedQuery && !(matchingIds.has(edge.source) || matchingIds.has(edge.target))) ||
          (selectedId && !related);
        return {
          ...edge,
          className: [edge.className, related ? 'is-related' : '', impactPath ? 'is-impact-path' : '']
            .filter(Boolean)
            .join(' '),
          animated: related || impactPath ? true : edge.animated,
          style: { ...edge.style, opacity: dimmed ? 0.18 : 1 }
        };
      }),
    [edges, matchingIds, normalisedQuery, selectedId, impact, impactPaths]
  );

  const exportImage = useCallback(
    async (format) => {
      if (!shellRef.current) return;
      setExporting(format);
      try {
        const options = {
          backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--bg-elevated').trim() || '#ffffff',
          pixelRatio: 2,
          filter: (node) => !node?.classList?.contains('flow-toolbar')
        };
        if (format === 'png') {
          const dataUrl = await toPng(shellRef.current, options);
          const link = document.createElement('a');
          link.download = `${filename}.png`;
          link.href = dataUrl;
          link.click();
        } else {
          const dataUrl = await toSvg(shellRef.current, options);
          const link = document.createElement('a');
          link.download = `${filename}.svg`;
          link.href = dataUrl;
          link.click();
        }
      } catch (error) {
        // Export is best-effort; the canvas stays usable if the browser blocks it.
      } finally {
        setExporting('');
      }
    },
    [filename]
  );

  const exportData = useCallback(() => {
    const payload = {
      direction: safeGraph.direction || 'TB',
      nodes: safeGraph.nodes,
      edges: safeGraph.edges,
      groups: safeGraph.groups || []
    };
    downloadTextFile(`${filename}.json`, JSON.stringify(payload, null, 2), 'application/json');
  }, [filename, safeGraph]);

  if (!safeGraph.nodes.length) {
    return <div className="flow-empty">{emptyMessage}</div>;
  }

  return (
    <div
      className={`flow-shell ${expanded ? 'is-fullscreen' : ''} ${exporting ? 'is-exporting' : ''}`}
      ref={shellRef}
    >
      <div className="flow-toolbar">
        <div className="flow-search">
          <Search size={14} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search nodes…"
            aria-label="Search diagram nodes"
          />
          {query ? (
            <button type="button" className="icon-btn" onClick={() => setQuery('')} aria-label="Clear search">
              <X size={13} />
            </button>
          ) : null}
        </div>

        <div className="flow-toolbar-group">
          <button type="button" className="icon-btn" onClick={() => zoomOut({ duration: 160 })} aria-label="Zoom out">
            <Minus size={14} />
          </button>
          <span className="flow-zoom">{Math.round(zoom * 100)}%</span>
          <button type="button" className="icon-btn" onClick={() => zoomIn({ duration: 160 })} aria-label="Zoom in">
            <Plus size={14} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => fitView({ padding: 0.16, duration: 220 })}
            aria-label="Fit diagram"
            title="Fit to view"
          >
            <RotateCcw size={14} />
          </button>
        </div>

        <span className="flow-toolbar-spacer" />

        <div className="flow-toolbar-group">
          <button
            type="button"
            className="icon-btn"
            onClick={exportData}
            aria-label="Download graph data"
            title="Download graph data (JSON)"
          >
            <FileJson size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => exportImage('png')}
            disabled={Boolean(exporting)}
            aria-label="Download PNG"
            title="Download PNG"
          >
            <FileImage size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => exportImage('svg')}
            disabled={Boolean(exporting)}
            aria-label="Download SVG"
            title="Download SVG"
          >
            <FileCode2 size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setExpanded((value) => !value)}
            aria-label={expanded ? 'Exit fullscreen' : 'Fullscreen'}
            title={expanded ? 'Exit fullscreen' : 'Fullscreen'}
          >
            {expanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>
      </div>

      {safeGraph.groups.length ? (
        <div className="flow-toolbar" style={{ borderTop: 0 }}>
          <span style={{ fontSize: 10.5, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Groups
          </span>
          {safeGraph.groups.map((group) => {
            const hidden = hiddenGroups.includes(group.id);
            return (
              <button
                key={group.id}
                type="button"
                className={`badge ${hidden ? 'badge-neutral' : 'badge-accent'}`}
                onClick={() =>
                  setHiddenGroups((current) =>
                    current.includes(group.id)
                      ? current.filter((id) => id !== group.id)
                      : [...current, group.id]
                  )
                }
                title={hidden ? `Show ${group.label}` : `Hide ${group.label}`}
                style={{ cursor: 'pointer' }}
              >
                {group.label}
              </button>
            );
          })}
          {hiddenGroups.length ? (
            <button type="button" className="link-btn" onClick={() => setHiddenGroups([])}>
              Reset
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="flow-layout">
        <div className="flow-canvas" style={expanded ? undefined : { height }}>
          <ReactFlow
            nodes={displayNodes}
            edges={displayEdges}
            nodeTypes={NODE_TYPES}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeClick={(_, node) => {
              setSelectedId(node.id);
              onNodeSelect?.(node.id);
            }}
            onPaneClick={() => setSelectedId('')}
            onMove={(_, viewport) => setZoom(viewport.zoom)}
            minZoom={0.2}
            maxZoom={1.8}
            nodesConnectable={false}
            elementsSelectable
            proOptions={{ hideAttribution: true }}
            fitView
          >
            <Background color="var(--border)" gap={20} size={1} />
            <Controls showInteractive={false} />
            <MiniMap
              pannable
              zoomable
              nodeStrokeWidth={2}
              nodeColor="var(--primary)"
              maskColor="rgba(255,255,255,0.72)"
              style={{ width: 130, height: 84 }}
            />
          </ReactFlow>
        </div>

        {selected ? (
          <aside className="flow-detail" aria-label="Node details">
            <button
              type="button"
              className="icon-btn flow-detail-close"
              onClick={() => setSelectedId('')}
              aria-label="Close node details"
            >
              <X size={14} />
            </button>
            <span className="eyebrow">Node details</span>
            <h4>{selected.label}</h4>
            <dl>
              <div>
                <dt>Group</dt>
                <dd>
                  {safeGraph.groups.find((group) => group.id === selected.group)?.label || 'Ungrouped'}
                </dd>
              </div>
              <div>
                <dt>Type</dt>
                <dd>{selected.type ? selected.type.replace(/^./, (char) => char.toUpperCase()) : 'Component'}</dd>
              </div>
              <div>
                <dt>Connections</dt>
                <dd>{selectedNeighbours?.size || 0}</dd>
              </div>
              <div>
                <dt>Incoming</dt>
                <dd>{safeGraph.edges.filter((edge) => edge.target === selected.id).length}</dd>
              </div>
              <div>
                <dt>Outgoing</dt>
                <dd>{safeGraph.edges.filter((edge) => edge.source === selected.id).length}</dd>
              </div>
              {selected.path ? (
                <div>
                  <dt>Path</dt>
                  <dd className="mono" style={{ fontSize: 10 }}>{selected.path}</dd>
                </div>
              ) : null}
            </dl>
            {selectedNeighbours?.size ? (
              <div style={{ marginTop: 12 }}>
                <span className="eyebrow">Connected to</span>
                <div className="chip-row" style={{ marginTop: 6 }}>
                  {[...selectedNeighbours].slice(0, 8).map((id) => (
                    <button
                      key={id}
                      type="button"
                      className="badge badge-neutral"
                      onClick={() => setSelectedId(id)}
                      style={{ cursor: 'pointer' }}
                    >
                      {nodeMap.get(id)?.label || id}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </aside>
        ) : null}
      </div>

      <div className="flow-hint">
        Drag nodes · scroll to zoom · drag the canvas to pan · click a node for details ·{' '}
        {title || description || 'auto-layout enabled'}
      </div>
    </div>
  );
}

export default function FlowDiagram(props) {
  return (
    <ReactFlowProvider>
      <FlowDiagramInner {...props} />
    </ReactFlowProvider>
  );
}
