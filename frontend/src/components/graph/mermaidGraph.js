/**
 * Minimal, dependency-free parser for the Mermaid flowcharts produced by the
 * CodeMind backend. It intentionally supports only the syntax the analyzer
 * emits (flowchart/graph, subgraphs, shaped nodes and simple edges) so we can
 * render the same structure with React Flow and a deterministic auto-layout.
 */

const SHAPE_PATTERN = /([A-Za-z0-9_]+)\s*(\[\[.*?\]\]|\[.*?\]|\(\(.*?\)\)|\(.*?\)|\{.*?\})/g;
const EDGE_PATTERN =
  /^\s*([A-Za-z0-9_]+)(?:\s*(?:\[\[.*?\]\]|\[.*?\]|\(\(.*?\)\)|\(.*?\)|\{.*?\}))?\s*(-->|---|==>|-\.->|--x|--o)\s*(?:\|([^|]*)\|)?\s*([A-Za-z0-9_]+)(?:\s*(?:\[\[.*?\]\]|\[.*?\]|\(\(.*?\)\)|\(.*?\)|\{.*?\}))?\s*$/;

/**
 * Restricted semantic palette used by the React Flow renderer. The backend
 * diagrams encode intent in subgraph ids and node shapes, so we can classify
 * a node without inventing data or changing the diagram source.
 */
function inferNodeType(groupId, label, shape) {
  const text = `${groupId || ''} ${label || ''}`.toLowerCase();
  const nodeText = String(label || '').toLowerCase();

  if (/\b(entry|entry point|bootstrap|main|index|app\.js|server\.js)\b/.test(nodeText)) return 'entry';
  if (/error|fail|exception|catch|retry|fallback/.test(text)) return 'error';
  if (/auth|jwt|login|session|permission|middleware/.test(text)) return 'auth';
  if (/external|third.party|llm|ai provider|webhook|cdn/.test(text)) return 'external';
  if (shape?.startsWith('{')) return 'condition';
  if (/database|data_layer|model|schema|mongo|store|vector|chunk|cache/.test(text)) return 'database';
  if (/api|route|endpoint|controller|\bget\b|\bpost\b|\bput\b|\bdelete\b/.test(text)) return 'endpoint';
  if (/client_layer|frontend|pages_group|components_group|\bpage\b|component|\bui\b|view/.test(text)) {
    return 'component';
  }
  if (/service|logic|function|state/.test(text) || groupId === 'logic') return 'function';
  if (/dependenc|import|module|package|library/.test(text)) return 'dependency';
  return 'function';
}

function cleanLabel(raw) {
  return String(raw || '')
    .replace(/^\[\[|\]\]$/g, '')
    .replace(/^\[|\]$/g, '')
    .replace(/^\(\(|\)\)$/g, '')
    .replace(/^\(|\)$/g, '')
    .replace(/^\{|\}$/g, '')
    .replace(/^"|"$/g, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .trim();
}

function parseNodeShapes(line, nodes, groupId) {
  let match;
  SHAPE_PATTERN.lastIndex = 0;
  while ((match = SHAPE_PATTERN.exec(line))) {
    const id = match[1];
    const label = cleanLabel(match[2]);
    const type = inferNodeType(groupId, label, match[2]);
    if (!label) continue;
    const existing = nodes.get(id);
    if (existing) {
      if (!existing.label || existing.label === id) existing.label = label;
      if (groupId && !existing.group) existing.group = groupId;
      if (!existing.type || existing.type === 'function') existing.type = type;
    } else {
      nodes.set(id, { id, label, group: groupId || null, type });
    }
  }
}

export function isFlowchart(code) {
  return /^\s*(flowchart|graph)\b/im.test(String(code || ''));
}

export function parseMermaidFlowchart(code) {
  const source = String(code || '');
  const nodes = new Map();
  const edges = [];
  const groups = new Map();
  const groupStack = [];
  let direction = 'TB';

  const lines = source.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.replace(/%%.*$/, '').trim();
    if (!line) continue;

    const header = line.match(/^(flowchart|graph)\s+(TB|TD|BT|LR|RL)\b/i);
    if (header) {
      direction = header[2].toUpperCase() === 'TD' ? 'TB' : header[2].toUpperCase();
      continue;
    }

    const subgraph = line.match(/^subgraph\s+([A-Za-z0-9_]+)\s*(?:\[(.*?)\])?$/i);
    if (subgraph) {
      const id = subgraph[1];
      const label = cleanLabel(subgraph[2]) || id;
      groups.set(id, { id, label });
      groupStack.push(id);
      continue;
    }

    if (/^end$/i.test(line)) {
      groupStack.pop();
      continue;
    }

    if (/^(classDef|class|style|linkStyle|click|direction)\b/i.test(line)) continue;

    const groupId = groupStack.length ? groupStack[groupStack.length - 1] : null;
    parseNodeShapes(line, nodes, groupId);

    const edge = line.match(EDGE_PATTERN);
    if (edge) {
      const [, sourceId, arrow, label, targetId] = edge;
      if (sourceId !== targetId) {
        edges.push({
          id: `e_${sourceId}_${targetId}_${edges.length}`,
          source: sourceId,
          target: targetId,
          label: label ? cleanLabel(label) : '',
          dashed: arrow === '-.->'
        });
      }
    }
  }

  // Ensure every node referenced by an edge exists even when the diagram
  // omits an explicit declaration.
  for (const edge of edges) {
    for (const id of [edge.source, edge.target]) {
      if (!nodes.has(id)) nodes.set(id, { id, label: id, group: null, type: 'dependency' });
    }
  }

  return {
    direction,
    nodes: [...nodes.values()],
    edges,
    groups: [...groups.values()]
  };
}

export function flowchartStats(graph) {
  return {
    nodes: graph.nodes.length,
    edges: graph.edges.length,
    groups: graph.groups.length
  };
}
