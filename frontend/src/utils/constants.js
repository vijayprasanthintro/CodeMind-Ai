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
  frontend: { label: 'Frontend', color: '#8b5cf6' },
  backend: { label: 'Backend', color: '#6366f1' },
  database: { label: 'Data', color: '#22d3ee' },
  shared: { label: 'Shared', color: '#34d399' },
  docs: { label: 'Docs', color: '#fbbf24' },
  config: { label: 'Config', color: '#94a3b8' },
  other: { label: 'Other', color: '#64748b' }
};

export const LANGUAGE_COLORS = {
  javascript: '#f7df1e',
  typescript: '#3178c6',
  json: '#a3a3a3',
  markdown: '#60a5fa',
  css: '#38bdf8',
  scss: '#f472b6',
  less: '#f472b6',
  html: '#f97316',
  python: '#3776ab',
  java: '#f89820',
  kotlin: '#a97bff',
  go: '#00add8',
  ruby: '#ef4444',
  php: '#777bb4',
  csharp: '#9b4f96',
  cpp: '#00599c',
  c: '#00599c',
  rust: '#dea584',
  swift: '#fa7343',
  vue: '#41b883',
  svelte: '#ff3e00',
  sql: '#e38c00',
  graphql: '#e535ab',
  yaml: '#cb171e',
  toml: '#9c4221',
  shell: '#89e051',
  dotenv: '#ecd53f',
  text: '#94a3b8'
};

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
