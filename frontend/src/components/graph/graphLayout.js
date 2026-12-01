import dagre from 'dagre';

export const NODE_TYPE = 'codemindNode';

export function measureNode(label) {
  const lines = String(label || '').split('\n');
  const longest = Math.max(...lines.map((line) => line.length), 8);
  const width = Math.min(236, Math.max(148, longest * 6.9 + 30));
  const height = Math.max(42, 26 + lines.length * 15);
  return { width, height };
}

/**
 * Deterministic dagre layout. Sizes are derived from the label so nodes never
 * overlap, and hidden groups are removed before routing edges.
 */
export function layoutGraph(graph, hiddenGroups = []) {
  const visibleNodes = (graph.nodes || []).filter((node) => !hiddenGroups.includes(node.group));
  const visibleIds = new Set(visibleNodes.map((node) => node.id));
  const visibleEdges = (graph.edges || []).filter(
    (edge) => visibleIds.has(edge.source) && visibleIds.has(edge.target)
  );

  const g = new dagre.graphlib.Graph({ multigraph: true });
  g.setGraph({
    rankdir: graph.direction === 'LR' ? 'LR' : 'TB',
    nodesep: 34,
    ranksep: 54,
    marginx: 24,
    marginy: 24,
    ranker: 'network-simplex'
  });
  g.setDefaultEdgeLabel(() => ({}));

  const sizes = new Map();
  for (const node of visibleNodes) {
    const size = measureNode(node.label);
    sizes.set(node.id, size);
    g.setNode(node.id, size);
  }
  for (const edge of visibleEdges) {
    g.setEdge(edge.source, edge.target, { width: 0, height: 0, label: edge.label || '' }, edge.id);
  }

  dagre.layout(g);

  const nodes = visibleNodes.map((node, index) => {
    const position = g.node(node.id);
    const size = sizes.get(node.id);
    return {
      id: node.id,
      type: NODE_TYPE,
      className: 'flow-node-enter',
      style: { '--enter-delay': `${Math.min(index * 32, 640)}ms` },
      position: {
        x: (position?.x || 0) - size.width / 2,
        y: (position?.y || 0) - size.height / 2
      },
      data: {
        label: node.label,
        meta: node.meta || '',
        group: node.group,
        type: node.type || 'function',
        title: node.title || node.label
      }
    };
  });

  const edges = visibleEdges.map((edge, index) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    label: edge.label || undefined,
    type: 'smoothstep',
    animated: false,
    className: 'flow-edge-enter',
    markerEnd: { type: 'arrowclosed', width: 14, height: 14, color: '#94a3b8' },
    style: {
      stroke: '#94a3b8',
      strokeWidth: 1.4,
      strokeDasharray: edge.dashed ? '5 4' : undefined,
      '--enter-delay': `${Math.min(160 + index * 22, 880)}ms`
    },
    labelBgPadding: [4, 3],
    labelBgBorderRadius: 3,
    labelStyle: { fontSize: 10, fill: 'var(--text-muted)' },
    labelBgStyle: { fill: 'var(--bg-elevated)' }
  }));

  return { nodes, edges, visibleNodes };
}
