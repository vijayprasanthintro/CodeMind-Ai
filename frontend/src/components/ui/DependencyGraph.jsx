import React, { useMemo } from 'react';
import FlowDiagram from '../graph/FlowDiagram';
import { LAYER_META } from '../../utils/constants';

const LAYERS = ['frontend', 'backend', 'database', 'shared', 'docs', 'config', 'other'];

const LAYER_TYPES = {
  frontend: 'component',
  backend: 'endpoint',
  database: 'database',
  shared: 'dependency',
  docs: 'dependency',
  config: 'entry',
  other: 'function'
};

/**
 * Dependency explorer backed by the same interactive canvas as the
 * architecture flowcharts: dagre auto-layout, pan/zoom, search, node details,
 * group collapsing and PNG/SVG export.
 */
export default function DependencyGraph({ graph, impact, selectedPath, onSelect, onExpand }) {
  const flowGraph = useMemo(() => {
    const nodes = graph?.nodes || [];
    const edges = graph?.edges || [];
    const usedLayers = new Set();

    const flowNodes = nodes.map((node) => {
      const layer = LAYER_META[node.layer] ? node.layer : 'other';
      usedLayers.add(layer);
      return {
        id: node.id,
        label: node.label || node.path?.split('/').pop() || node.id,
        group: layer,
        type: LAYER_TYPES[layer] || 'function',
        path: node.path,
        meta: `${LAYER_META[layer].label} · ${node.lines || 0} lines`,
        title: node.path || node.label
      };
    });

    return {
      direction: 'LR',
      nodes: flowNodes,
      edges: edges.map((edge) => ({
        id: edge.id || `${edge.source}->${edge.target}`,
        source: edge.source,
        target: edge.target,
        label: edge.type === 'import' ? '' : edge.type || ''
      })),
      groups: LAYERS.filter((layer) => usedLayers.has(layer)).map((layer) => ({
        id: layer,
        label: LAYER_META[layer].label
      }))
    };
  }, [graph]);

  if (!graph?.nodes?.length) {
    return (
      <div className="graph-empty">
        <p>No dependency edges were detected in this view.</p>
        <span>Imports are resolved for relative paths and common aliases such as @/.</span>
      </div>
    );
  }

  return (
    <FlowDiagram
      graph={flowGraph}
      title="File dependency graph"
      description="Auto-laid-out import graph"
      filename="dependency-graph"
      height={560}
      impact={impact}
      selectedNodeId={selectedPath}
      onNodeSelect={onSelect}
      emptyMessage="No dependency edges were detected in this view."
    />
  );
}
