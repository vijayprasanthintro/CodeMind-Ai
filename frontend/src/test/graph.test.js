import { describe, expect, it } from 'vitest';
import { flowchartStats, isFlowchart, parseMermaidFlowchart } from '../components/graph/mermaidGraph';
import { layoutGraph, measureNode } from '../components/graph/graphLayout';

const SYSTEM_DIAGRAM = `
flowchart TB
  subgraph client_layer["Client"]
    FE["React frontend<br/>4 files"]
  end
  subgraph server_layer["Server"]
    API["REST API<br/>6 routes"]
    AUTH["JWT authentication"]
  end
  subgraph data_layer["Data"]
    DB[("MongoDB / data store<br/>2 models")]
  end
  FE --> API
  API --> AUTH
  API -->|reads| DB
`;

describe('Mermaid flowchart parser', () => {
  it('recognises only flowcharts', () => {
    expect(isFlowchart(SYSTEM_DIAGRAM)).toBe(true);
    expect(isFlowchart('erDiagram\n  USER {}')).toBe(false);
    expect(isFlowchart('')).toBe(false);
  });

  it('extracts nodes, edges, groups and semantic types', () => {
    const graph = parseMermaidFlowchart(SYSTEM_DIAGRAM);

    expect(graph.direction).toBe('TB');
    expect(graph.nodes).toHaveLength(4);
    expect(graph.groups.map((group) => group.label)).toEqual(['Client', 'Server', 'Data']);
    expect(graph.edges).toHaveLength(3);
    expect(graph.edges.find((edge) => edge.target === 'DB')).toMatchObject({ label: 'reads' });

    const types = Object.fromEntries(graph.nodes.map((node) => [node.id, node.type]));
    expect(types).toMatchObject({
      FE: 'component',
      API: 'endpoint',
      AUTH: 'auth',
      DB: 'database'
    });
    expect(flowchartStats(graph)).toEqual({ nodes: 4, edges: 3, groups: 3 });
  });

  it('adds edge-only nodes and classifies conditions and errors', () => {
    const graph = parseMermaidFlowchart(`
flowchart LR
  START(["Entry point"]) --> CHECK{Valid token?}
  CHECK -->|no| ERR["Error handler"]
  CHECK -->|yes| WORK["Worker service"]
`);

    expect(graph.direction).toBe('LR');
    expect(graph.nodes.map((node) => node.id)).toEqual(['START', 'CHECK', 'ERR', 'WORK']);
    expect(graph.nodes.find((node) => node.id === 'START').type).toBe('entry');
    expect(graph.nodes.find((node) => node.id === 'CHECK').type).toBe('condition');
    expect(graph.nodes.find((node) => node.id === 'ERR').type).toBe('error');
    expect(graph.nodes.find((node) => node.id === 'WORK').type).toBe('function');
  });
});

describe('Dagre graph layout', () => {
  it('positions nodes without rectangle overlap', () => {
    const graph = parseMermaidFlowchart(SYSTEM_DIAGRAM);
    const layout = layoutGraph(graph, []);

    expect(layout.nodes).toHaveLength(4);
    expect(layout.edges).toHaveLength(3);
    expect(layout.nodes.every((node) => Number.isFinite(node.position.x) && Number.isFinite(node.position.y))).toBe(true);

    const rectangles = layout.nodes.map((node) => {
      const size = measureNode(node.data.label);
      return {
        id: node.id,
        left: node.position.x,
        top: node.position.y,
        right: node.position.x + size.width,
        bottom: node.position.y + size.height
      };
    });

    for (let first = 0; first < rectangles.length; first += 1) {
      for (let second = first + 1; second < rectangles.length; second += 1) {
        const a = rectangles[first];
        const b = rectangles[second];
        const overlaps = a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        expect(overlaps, `${a.id} overlaps ${b.id}`).toBe(false);
      }
    }
  });

  it('removes hidden groups and edges that point to hidden nodes', () => {
    const graph = parseMermaidFlowchart(SYSTEM_DIAGRAM);
    const layout = layoutGraph(graph, ['data_layer']);

    expect(layout.nodes.map((node) => node.id)).toEqual(['FE', 'API', 'AUTH']);
    expect(layout.edges.some((edge) => edge.source === 'API' && edge.target === 'DB')).toBe(false);
  });
});
