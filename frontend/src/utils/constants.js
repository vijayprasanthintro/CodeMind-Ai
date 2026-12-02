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
  frontend: { label: 'Frontend', color: '#7C6CFF' },
  backend: { label: 'Backend', color: '#3DD6F5' },
  database: { label: 'Data', color: '#60A5FA' },
  shared: { label: 'Shared', color: '#9486FF' },
  docs: { label: 'Docs', color: '#A8B0BF' },
  config: { label: 'Config', color: '#6F7788' },
  other: { label: 'Other', color: '#A8B0BF' }
};

/* Data colors aligned to the single indigo-violet identity. */
export const LANGUAGE_COLORS = {
  javascript: '#7C6CFF',
  typescript: '#60A5FA',
  json: '#A8B0BF',
  markdown: '#9486FF',
  css: '#3DD6F5',
  scss: '#9486FF',
  less: '#9486FF',
  html: '#F87171',
  python: '#60A5FA',
  java: '#9486FF',
  kotlin: '#A8B0BF',
  go: '#3DD6F5',
  ruby: '#F87171',
  php: '#9486FF',
  csharp: '#34D399',
  cpp: '#60A5FA',
  c: '#60A5FA',
  rust: '#F87171',
  swift: '#9486FF',
  vue: '#34D399',
  svelte: '#F87171',
  sql: '#7C6CFF',
  graphql: '#9486FF',
  yaml: '#A8B0BF',
  toml: '#A8B0BF',
  shell: '#34D399',
  dotenv: '#7C6CFF',
  text: '#A8B0BF'
};

export const CHART_COLORS = ['#7C6CFF', '#3DD6F5', '#9486FF', '#60A5FA', '#34D399', '#A8B0BF'];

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
