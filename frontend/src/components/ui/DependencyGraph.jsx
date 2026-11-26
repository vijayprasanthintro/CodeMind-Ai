import React, { useMemo, useState } from 'react';
import { Maximize2, Minus, Plus, RotateCcw } from 'lucide-react';
import { LAYER_META } from '../../utils/constants';

const LAYERS = ['frontend', 'backend', 'database', 'shared', 'docs', 'config', 'other'];
const NODE_WIDTH = 156;
const NODE_HEIGHT = 34;
const COLUMN_GAP = 220;
const ROW_GAP = 48;

function truncateLabel(value, length = 20) {
  const text = String(value || '');
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

export default function DependencyGraph({ graph, selectedPath, onSelect, onExpand }) {
  const [zoom, setZoom] = useState(1);
  const nodes = graph?.nodes || [];
  const edges = graph?.edges || [];

  const layout = useMemo(() => {
    const grouped = new Map(LAYERS.map((layer) => [layer, []]));
    for (const node of nodes) {
      const key = grouped.has(node.layer) ? node.layer : 'other';
      grouped.get(key).push(node);
    }
    const positions = new Map();
    let maxRows = 0;
    const activeLayers = [];
    LAYERS.forEach((layer) => {
      const list = grouped.get(layer) || [];
      if (!list.length) return;
      activeLayers.push(layer);
      list.sort((a, b) => (b.degree || 0) - (a.degree || 0));
      maxRows = Math.max(maxRows, list.length);
      const x = 36 + activeLayers.length * COLUMN_GAP;
      list.forEach((node, index) => {
        positions.set(node.id, { x, y: 54 + index * ROW_GAP, node, layer });
      });
    });

    const width = Math.max(680, 80 + activeLayers.length * COLUMN_GAP);
    const height = Math.max(420, 90 + maxRows * ROW_GAP);
    return { positions, width, height, activeLayers };
  }, [nodes]);

  const neighbours = useMemo(() => {
    if (!selectedPath) return null;
    const set = new Set([selectedPath]);
    for (const edge of edges) {
      if (edge.source === selectedPath) set.add(edge.target);
      if (edge.target === selectedPath) set.add(edge.source);
    }
    return set;
  }, [edges, selectedPath]);

  if (!nodes.length) {
    return (
      <div className="graph-empty">
        <p>No dependency edges were detected in this view.</p>
        <span>Imports are resolved for relative paths and common aliases such as @/.</span>
      </div>
    );
  }

  return (
    <div className="dependency-graph">
      <div className="graph-toolbar">
        <div className="graph-legend">
          {LAYERS.filter((layer) => layout.activeLayers.includes(layer)).map((layer) => (
            <span key={layer} className="legend-item">
              <i style={{ background: LAYER_META[layer].color }} />
              {LAYER_META[layer].label}
            </span>
          ))}
        </div>
        <div className="graph-controls">
          <button type="button" className="icon-btn" onClick={() => setZoom((z) => Math.max(0.5, z - 0.15))} aria-label="Zoom out">
            <Minus size={14} />
          </button>
          <span className="graph-zoom">{Math.round(zoom * 100)}%</span>
          <button type="button" className="icon-btn" onClick={() => setZoom((z) => Math.min(1.8, z + 0.15))} aria-label="Zoom in">
            <Plus size={14} />
          </button>
          <button type="button" className="icon-btn" onClick={() => setZoom(1)} aria-label="Reset zoom">
            <RotateCcw size={14} />
          </button>
          {onExpand ? (
            <button type="button" className="icon-btn" onClick={onExpand} aria-label="Open full graph">
              <Maximize2 size={14} />
            </button>
          ) : null}
        </div>
      </div>

      <div className="graph-canvas">
        <svg
          width={layout.width * zoom}
          height={layout.height * zoom}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          role="img"
          aria-label="File dependency graph"
        >
          <defs>
            <marker id="graph-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 Z" fill="currentColor" opacity="0.55" />
            </marker>
          </defs>
          <g className="graph-edges">
            {edges.map((edge) => {
              const from = layout.positions.get(edge.source);
              const to = layout.positions.get(edge.target);
              if (!from || !to) return null;
              const dimmed =
                selectedPath && !(neighbours?.has(edge.source) && neighbours?.has(edge.target));
              const x1 = from.x + NODE_WIDTH;
              const y1 = from.y + NODE_HEIGHT / 2;
              const x2 = to.x;
              const y2 = to.y + NODE_HEIGHT / 2;
              const midX = (x1 + x2) / 2;
              return (
                <path
                  key={edge.id}
                  d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                  className={`graph-edge ${dimmed ? 'dimmed' : ''}`}
                  markerEnd="url(#graph-arrow)"
                />
              );
            })}
          </g>
          <g className="graph-nodes">
            {[...layout.positions.values()].map(({ x, y, node, layer }) => {
              const color = LAYER_META[layer]?.color || '#64748b';
              const selected = selectedPath === node.id;
              const dimmed = selectedPath && !neighbours?.has(node.id);
              return (
                <g
                  key={node.id}
                  className={`graph-node ${selected ? 'selected' : ''} ${dimmed ? 'dimmed' : ''}`}
                  transform={`translate(${x}, ${y})`}
                  onClick={() => onSelect?.(node.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') onSelect?.(node.id);
                  }}
                >
                  <title>{node.path}</title>
                  <rect
                    width={NODE_WIDTH}
                    height={NODE_HEIGHT}
                    rx={8}
                    fill={color}
                    fillOpacity={selected ? 0.24 : 0.1}
                    stroke={color}
                    strokeWidth={selected ? 2 : 1}
                  />
                  <text x={10} y={14} className="graph-node-label">
                    {truncateLabel(node.label, 22)}
                  </text>
                  <text x={10} y={27} className="graph-node-meta">
                    {node.type} · {node.lines || 0} lines
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </div>
  );
}
