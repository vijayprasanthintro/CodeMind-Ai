export const STATUS_META = {
  pending: { label: 'Pending', tone: 'neutral' },
  queued: { label: 'Queued', tone: 'info' },
  extracting: { label: 'Extracting', tone: 'info' },
  scanning: { label: 'Scanning', tone: 'info' },
  indexing: { label: 'Indexing', tone: 'accent' },
  ready: { label: 'Ready', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' }
};

export const LAYER_META = {
  frontend: { label: 'Frontend', color: '#1f2937' },
  backend: { label: 'Backend', color: '#475569' },
  database: { label: 'Data', color: '#0f766e' },
  shared: { label: 'Shared', color: '#047857' },
  docs: { label: 'Docs', color: '#b45309' },
  config: { label: 'Config', color: '#8a929e' },
  other: { label: 'Other', color: '#64748b' }
};

/* Muted, professional data colours. Kept deliberately desaturated so
   charts and graphs read as enterprise analytics rather than decoration. */
export const LANGUAGE_COLORS = {
  javascript: '#a16207',
  typescript: '#1e3a5f',
  json: '#6b7280',
  markdown: '#475569',
  css: '#0f766e',
  scss: '#92400e',
  less: '#92400e',
  html: '#9a3412',
  python: '#1e3a5f',
  java: '#92400e',
  kotlin: '#475569',
  go: '#0f766e',
  ruby: '#991b1b',
  php: '#334155',
  csharp: '#0f766e',
  cpp: '#1e3a5f',
  c: '#1e3a5f',
  rust: '#7c2d12',
  swift: '#b45309',
  vue: '#047857',
  svelte: '#9a3412',
  sql: '#a16207',
  graphql: '#b45309',
  yaml: '#7f1d1d',
  toml: '#7c2d12',
  shell: '#3f6212',
  dotenv: '#a16207',
  text: '#8a929e'
};

export const CHART_COLORS = ['#1f2937', '#475569', '#0f766e', '#b45309', '#7f1d1d', '#64748b'];

export const SUGGESTED_QUESTIONS = [
  'Explain the entire project and how the main pieces fit together.',
  'Where is authentication implemented and how does the login flow work?',
  'Explain the backend architecture and request lifecycle.',
  'Explain the database models and how they relate.',
  'How does the login API work end to end?',
  'Which files are connected to the main frontend component?',
  'What could break if I modify the authentication middleware?',
  'Identify potential bugs or risky patterns in this codebase.',
  'Suggest concrete improvements for maintainability.',
  'Generate test cases for the most critical module.'
];

export const AI_PROVIDERS = [
  {
    value: 'openai',
    label: 'OpenAI-compatible',
    hint: 'OpenAI, OpenRouter, Groq, Together, LM Studio, vLLM'
  },
  { value: 'ollama', label: 'Ollama (local)', hint: 'Runs on http://localhost:11434/v1' },
  { value: 'custom', label: 'Custom endpoint', hint: 'Any server implementing /chat/completions' },
  { value: 'none', label: 'Disabled', hint: 'Static analysis only — no AI calls' }
];

export const INDEX_ACTIVE_STATUSES = ['pending', 'queued', 'extracting', 'scanning', 'indexing'];
