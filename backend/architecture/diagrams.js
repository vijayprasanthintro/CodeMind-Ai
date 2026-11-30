function sanitizeId(value, prefix = 'n') {
  const clean = String(value || '')
    .replace(/[^A-Za-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return `${prefix}_${clean || 'node'}`;
}

function escapeLabel(value) {
  return String(value || '')
    .replace(/"/g, "'")
    .replace(/`/g, '')
    .replace(/\r?\n/g, '<br/>')
    .replace(/[<>](?!br\/>)/g, '')
    .slice(0, 80);
}

function shortPath(path) {
  const segments = String(path).split('/');
  if (segments.length <= 2) return path;
  return `${segments.slice(0, 2).join('/')}/.../${segments[segments.length - 1]}`;
}

function buildSystemDiagram(structural) {
  const { overview, frontend, backend, database, auth } = structural;
  const lines = ['flowchart TB'];
  const links = [];

  lines.push('  subgraph client_layer["Client"]');
  lines.push(`    FE["React frontend<br/>${frontend.files} files"]`);
  lines.push('  end');

  lines.push('  subgraph server_layer["Server"]');
  lines.push(`    API["REST API<br/>${backend.routes.length} routes"]`);
  if (auth.detected) lines.push('    AUTH["JWT authentication"]');
  if (backend.files) lines.push(`    SVC["Services & controllers<br/>${backend.files} files"]`);
  lines.push('  end');

  lines.push('  subgraph data_layer["Data"]');
  lines.push(`    DB[("MongoDB / data store<br/>${database.models.length} models")]`);
  lines.push(`    VEC["Indexed code chunks<br/>${overview.chunks} chunks"]`);
  lines.push('  end');

  const external = [];
  if (frontend.apiCalls.some((call) => /^https?:\/\//.test(call.url))) external.push('EXT["Third-party APIs"]');
  if (overview.dependencies.some((name) => /openai|anthropic|ollama|langchain/i.test(name))) external.push('LLM["AI provider"]');
  if (external.length) {
    lines.push('  subgraph external_layer["External services"]');
    lines.push(...external.map((node) => `    ${node}`));
    lines.push('  end');
  }

  if (frontend.files) links.push('  FE --> API');
  if (auth.detected) links.push('  API --> AUTH');
  if (backend.files) links.push('  API --> SVC');
  if (database.models.length) links.push('  API --> DB');
  links.push('  API --> VEC');
  if (external.length) links.push('  API --> EXT');

  return `${lines.join('\n')}\n${links.join('\n')}`;
}

function buildFrontendDiagram(structural, files) {
  const frontend = files.filter((file) => file.layer === 'frontend');
  if (!frontend.length) {
    return 'flowchart LR\n  NO_FE["No frontend files detected in this repository"]';
  }

  const byPath = new Map(frontend.map((file) => [file.path, file]));
  const degree = new Map();
  for (const file of frontend) {
    for (const target of file.resolvedImports || []) {
      if (!byPath.has(target)) continue;
      degree.set(file.path, (degree.get(file.path) || 0) + 1);
      degree.set(target, (degree.get(target) || 0) + 1);
    }
  }

  const selected = frontend
    .slice()
    .sort((a, b) => (degree.get(b.path) || 0) - (degree.get(a.path) || 0))
    .slice(0, 22);
  const selectedPaths = new Set(selected.map((file) => file.path));

  const groups = {
    pages: [],
    components: [],
    logic: [],
    other: []
  };

  for (const file of selected) {
    const id = sanitizeId(file.path, 'fe');
    const label = escapeLabel(file.name);
    if (/(^|\/)pages\//i.test(file.path)) groups.pages.push({ id, label, path: file.path });
    else if (/(^|\/)components\//i.test(file.path)) groups.components.push({ id, label, path: file.path });
    else if (/(^|\/)(services|context|hooks|store|redux)\//i.test(file.path)) groups.logic.push({ id, label, path: file.path });
    else groups.other.push({ id, label, path: file.path });
  }

  const lines = ['flowchart LR'];
  const groupLabels = {
    pages: 'Pages',
    components: 'Components',
    logic: 'State & services',
    other: 'Other frontend'
  };
  for (const [key, items] of Object.entries(groups)) {
    if (!items.length) continue;
    lines.push(`  subgraph ${key}_group["${groupLabels[key]}"]`);
    for (const item of items) lines.push(`    ${item.id}["${item.label}"]`);
    lines.push('  end');
  }

  const nodeByPath = new Map();
  for (const items of Object.values(groups)) {
    for (const item of items) nodeByPath.set(item.path, item.id);
  }

  const edges = [];
  for (const file of selected) {
    for (const target of file.resolvedImports || []) {
      if (!selectedPaths.has(target) || target === file.path) continue;
      const sourceId = nodeByPath.get(file.path);
      const targetId = nodeByPath.get(target);
      if (sourceId && targetId) edges.push(`  ${sourceId} --> ${targetId}`);
    }
  }

  return `${lines.join('\n')}\n${[...new Set(edges)].join('\n')}`;
}

function buildBackendDiagram(structural, files) {
  const backend = files.filter((file) => file.layer === 'backend' || file.layer === 'database');
  if (!backend.length) {
    return 'flowchart LR\n  NO_BE["No backend files detected in this repository"]';
  }

  const byPath = new Map(backend.map((file) => [file.path, file]));
  const selected = backend
    .slice()
    .sort((a, b) => {
      const weight = (file) =>
        (file.routes?.length || 0) * 5 +
        (/controller/i.test(file.path) ? 4 : 0) +
        (/service/i.test(file.path) ? 3 : 0) +
        (/model/i.test(file.path) ? 3 : 0) +
        (/middleware/i.test(file.path) ? 2 : 0);
      return weight(b) - weight(a);
    })
    .slice(0, 24);

  const groups = { routes: [], controllers: [], services: [], models: [], middleware: [], other: [] };
  for (const file of selected) {
    const id = sanitizeId(file.path, 'be');
    const label = escapeLabel(file.name);
    const entry = { id, label, path: file.path };
    if (file.routes?.length || /route/i.test(file.path)) groups.routes.push(entry);
    else if (/controller/i.test(file.path)) groups.controllers.push(entry);
    else if (/service/i.test(file.path)) groups.services.push(entry);
    else if (file.layer === 'database' || /model|schema/i.test(file.path)) groups.models.push(entry);
    else if (/middleware|auth|validat/i.test(file.path)) groups.middleware.push(entry);
    else groups.other.push(entry);
  }

  const lines = ['flowchart LR'];
  const labels = {
    routes: 'Routes',
    controllers: 'Controllers',
    services: 'Services',
    models: 'Models & data',
    middleware: 'Middleware',
    other: 'Other backend'
  };

  for (const [key, items] of Object.entries(groups)) {
    if (!items.length) continue;
    lines.push(`  subgraph ${key}_layer["${labels[key]}"]`);
    for (const item of items) lines.push(`    ${item.id}["${item.label}"]`);
    lines.push('  end');
  }

  const nodeByPath = new Map();
  for (const items of Object.values(groups)) for (const item of items) nodeByPath.set(item.path, item.id);

  const selectedPaths = new Set(selected.map((file) => file.path));
  const edges = [];
  for (const file of selected) {
    for (const target of file.resolvedImports || []) {
      if (!selectedPaths.has(target) || target === file.path) continue;
      const sourceId = nodeByPath.get(file.path);
      const targetId = nodeByPath.get(target);
      if (sourceId && targetId) edges.push(`  ${sourceId} --> ${targetId}`);
    }
  }

  if (!edges.length) {
    const routeId = groups.routes[0]?.id;
    const controllerId = groups.controllers[0]?.id;
    const serviceId = groups.services[0]?.id;
    const modelId = groups.models[0]?.id;
    if (routeId && controllerId) edges.push(`  ${routeId} --> ${controllerId}`);
    if (controllerId && serviceId) edges.push(`  ${controllerId} --> ${serviceId}`);
    if (serviceId && modelId) edges.push(`  ${serviceId} --> ${modelId}`);
    if (controllerId && modelId) edges.push(`  ${controllerId} --> ${modelId}`);
  }

  return `${lines.join('\n')}\n${[...new Set(edges)].join('\n')}`;
}

function sanitizeEntity(name) {
  const clean = String(name || '').replace(/[^A-Za-z0-9_]/g, '');
  return (clean || 'ENTITY').slice(0, 32);
}

function buildDatabaseDiagram(structural) {
  const models = structural.database.models || [];
  if (!models.length) {
    return 'erDiagram\n  NO_MODELS {\n    string note\n  }';
  }

  const entities = new Map();
  for (const model of models.slice(0, 8)) {
    entities.set(model.name.toUpperCase(), model);
  }

  const lines = ['erDiagram'];
  for (const [entityName, model] of entities.entries()) {
    const id = sanitizeEntity(entityName);
    const fields = (model.fields || []).slice(0, 7);
    lines.push(`  ${id} {`);
    lines.push('    objectid _id');
    for (const field of fields) {
      const type = ['objectid', 'number', 'boolean', 'date', 'object', 'array'].includes(field.type)
        ? field.type
        : 'string';
      const name = String(field.name).replace(/[^A-Za-z0-9_]/g, '_').slice(0, 32);
      lines.push(`    ${type} ${name}`);
    }
    lines.push('  }');
  }

  const relationshipLines = [];
  for (const relation of structural.database.relationships || []) {
    const from = sanitizeEntity(relation.from.toUpperCase());
    const to = sanitizeEntity(String(relation.to).toUpperCase());
    if (!from || !to || from === to) continue;
    const label = String(relation.field || 'references').replace(/[^A-Za-z0-9_]/g, '_');
    relationshipLines.push(`  ${from} ||--o{ ${to} : ${label}`);
  }

  return `${lines.join('\n')}\n${relationshipLines.join('\n')}`;
}

function buildApiDiagram(structural) {
  const endpoints = structural.api.endpoints || [];
  if (!endpoints.length) {
    return 'flowchart LR\n  NO_API["No Express-style routes detected"]';
  }

  const unique = [];
  const seen = new Set();
  for (const endpoint of endpoints) {
    const key = `${endpoint.method} ${endpoint.fullPath}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(endpoint);
    if (unique.length >= 18) break;
  }

  const lines = ['flowchart LR', '  CLIENT["Frontend / API client"]'];
  const groups = new Map();
  for (const endpoint of unique) {
    const resource = endpoint.fullPath.split('/').filter(Boolean)[1] || 'root';
    const key = resource.replace(/[^A-Za-z0-9_]/g, '_') || 'root';
    const list = groups.get(key) || [];
    list.push(endpoint);
    groups.set(key, list);
  }

  const edges = [];
  for (const [resource, list] of groups.entries()) {
    lines.push(`  subgraph api_${resource}["/${escapeLabel(resource)}"]`);
    for (const endpoint of list) {
      const id = sanitizeId(`${endpoint.method}_${endpoint.fullPath}`, 'ep');
      const label = `${endpoint.method} ${endpoint.fullPath}`;
      lines.push(`    ${id}["${escapeLabel(label)}"]`);
      edges.push(`  CLIENT --> ${id}`);
    }
    lines.push('  end');
  }

  return `${lines.join('\n')}\n${edges.join('\n')}`;
}

function buildAuthDiagram(structural) {
  const auth = structural.auth || {};
  if (!auth.detected) {
    return 'sequenceDiagram\n  participant C as Client\n  Note over C: No authentication files detected in this repository';
  }

  const authFile = (auth.files || [])[0] || 'auth module';
  const lines = [
    'sequenceDiagram',
    '  autonumber',
    '  participant C as Client',
    '  participant A as API',
    '  participant M as Auth middleware',
    '  participant D as User store',
    '  participant J as Token service',
    `  Note over M,D: ${escapeLabel(shortPath(authFile))}`,
    '  C->>A: POST /login (email, password)',
    '  A->>D: Load user by email',
    '  D-->>A: User record',
    '  A->>A: Verify password hash',
    '  A->>J: Sign JWT',
    '  J-->>A: Access token',
    '  A-->>C: Token + user profile',
    '  C->>A: Request with Bearer token',
    '  A->>M: Verify token',
    '  M->>J: Validate signature & expiry',
    '  J-->>M: Payload',
    '  M-->>A: Authenticated user',
    '  A-->>C: Protected resource'
  ];
  return lines.join('\n');
}

function buildDiagrams(structural, files) {
  return {
    system: buildSystemDiagram(structural),
    frontend: buildFrontendDiagram(structural, files),
    backend: buildBackendDiagram(structural, files),
    database: buildDatabaseDiagram(structural),
    api: buildApiDiagram(structural),
    auth: buildAuthDiagram(structural)
  };
}

module.exports = {
  buildDiagrams,
  buildSystemDiagram,
  buildFrontendDiagram,
  buildBackendDiagram,
  buildDatabaseDiagram,
  buildApiDiagram,
  buildAuthDiagram,
  sanitizeId,
  escapeLabel
};
