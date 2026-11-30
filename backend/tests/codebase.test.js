const { analyzeSource, resolveImportPath } = require('../codebase/parser');
const { chunkFile } = require('../codebase/chunker');
const { normalizeEntryPath } = require('../codebase/zipExtractor');
const { rankChunks } = require('../retrieval/search');
const { localEmbedding, cosineSimilarity } = require('../ai/embeddingService');
const { generateStaticTests } = require('../ai/staticTestGenerator');
const { parseSchemaFields, inferRoutePrefix } = require('../architecture/analyzer');
const { detectLanguage, detectLayer, isSupportedFile } = require('../codebase/language');
const { isIgnoredFile, isIgnoredDirectory } = require('../codebase/ignore');

describe('Source parsing and chunking', () => {
  const content = `import jwt from 'jsonwebtoken';
import User from '../models/User';

export async function login(req, res) {
  const user = await User.findOne({ email: req.body.email });
  const token = jwt.sign({ sub: user._id }, process.env.JWT_SECRET);
  res.json({ token });
}

export const register = async (req, res) => {
  const user = await User.create(req.body);
  res.status(201).json({ id: user._id });
};

router.post('/login', login);
router.get('/profile', login);
`;

  const pathSet = new Set(['backend/models/User.js', 'backend/controllers/authController.js']);

  test('extracts imports, resolved paths, exports, symbols and routes', () => {
    const analysis = analyzeSource(
      content,
      'backend/controllers/authController.js',
      'javascript',
      pathSet
    );

    expect(analysis.imports).toContain('jsonwebtoken');
    expect(analysis.imports).toContain('../models/User');
    expect(analysis.resolvedImports).toContain('backend/models/User.js');
    expect(analysis.exports).toContain('login');
    expect(analysis.exports).toContain('register');
    expect(analysis.symbols.some((symbol) => symbol.name === 'login' && symbol.kind === 'function')).toBe(true);
    expect(analysis.routes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ method: 'POST', path: '/login' }),
        expect.objectContaining({ method: 'GET', path: '/profile' })
      ])
    );
    expect(analysis.hash).toHaveLength(64);
  });

  test('resolves relative imports with extensions and index files', () => {
    const files = new Set(['src/components/Button.jsx', 'src/utils/index.js', 'src/services/api.js']);
    expect(resolveImportPath('./Button', 'src/components/Card.jsx', files)).toBe('src/components/Button.jsx');
    expect(resolveImportPath('../utils', 'src/components/Button.jsx', files)).toBe('src/utils/index.js');
    expect(resolveImportPath('axios', 'src/services/api.js', files)).toBeNull();
  });

  test('chunks long files with preserved, overlapping line ranges', () => {
    const lines = Array.from({ length: 300 }, (_, index) => `const value${index} = ${index};`);
    const chunks = chunkFile({
      path: 'src/big.js',
      language: 'javascript',
      content: lines.join('\n')
    });

    expect(chunks.length).toBeGreaterThan(2);
    expect(chunks[0].startLine).toBe(1);
    expect(chunks[chunks.length - 1].endLine).toBe(300);
    for (const chunk of chunks) {
      expect(chunk.startLine).toBeLessThanOrEqual(chunk.endLine);
      expect(chunk.tokenCount).toBeGreaterThan(0);
      expect(chunk.hash).toHaveLength(64);
    }
    expect(chunks[1].startLine).toBeLessThanOrEqual(chunks[0].endLine);
  });

  test('splits markdown by headings while keeping line numbers', () => {
    const markdown = [
      '# Intro',
      'Some text',
      '## Setup',
      'Install dependencies',
      '## API',
      'Endpoint docs'
    ].join('\n');
    const chunks = chunkFile({ path: 'README.md', language: 'markdown', content: markdown });
    expect(chunks.length).toBeGreaterThanOrEqual(1);
    expect(chunks[0].startLine).toBe(1);
    expect(chunks[chunks.length - 1].endLine).toBe(6);
  });
});

describe('ZIP safety and ignore rules', () => {
  test('normalizes safe paths and rejects traversal', () => {
    expect(normalizeEntryPath('folder\\src\\index.js')).toBe('folder/src/index.js');
    expect(normalizeEntryPath('./src/./app.js')).toBe('src/app.js');
    expect(() => normalizeEntryPath('../evil.sh')).toThrow();
    expect(() => normalizeEntryPath('src/../../evil.sh')).toThrow();
    expect(() => normalizeEntryPath('/etc/passwd')).toThrow();
  });

  test('ignores generated directories and lock files', () => {
    expect(isIgnoredDirectory('node_modules')).toBe(true);
    expect(isIgnoredDirectory('src')).toBe(false);
    expect(isIgnoredFile('package-lock.json')).toBe(true);
    expect(isIgnoredFile('app.min.js')).toBe(true);
    expect(isIgnoredFile('server.js')).toBe(false);
  });

  test('detects languages, layers and supported files', () => {
    expect(detectLanguage('src/App.jsx')).toBe('javascript');
    expect(detectLanguage('src/types.ts')).toBe('typescript');
    expect(detectLayer('backend/models/User.js')).toBe('database');
    expect(detectLayer('frontend/src/pages/Login.jsx')).toBe('frontend');
    expect(isSupportedFile('src/index.js')).toBe(true);
    expect(isSupportedFile('image.png')).toBe(false);
  });
});

describe('Embeddings and hybrid retrieval', () => {
  test('local embeddings are deterministic and similarity is meaningful', () => {
    const first = localEmbedding('login authentication password jwt');
    const second = localEmbedding('login authentication password jwt');
    const different = localEmbedding('css animation gradient button');

    expect(first).toEqual(second);
    expect(first).toHaveLength(384);
    expect(cosineSimilarity(first, second)).toBeCloseTo(1, 5);
    expect(cosineSimilarity(first, different)).toBeLessThan(0.6);
  });

  test('ranks the authentication controller above unrelated files', () => {
    const chunks = [
      {
        path: 'backend/controllers/authController.js',
        content: 'login authentication password jwt token user credentials',
        keywords: ['login', 'authentication', 'password', 'jwt'],
        embedding: localEmbedding('login authentication password jwt token user credentials'),
        chunkIndex: 0,
        startLine: 1,
        endLine: 10
      },
      {
        path: 'frontend/src/styles/app.css',
        content: 'button gradient animation colors layout',
        keywords: ['gradient', 'animation'],
        embedding: localEmbedding('button gradient animation colors layout'),
        chunkIndex: 0,
        startLine: 1,
        endLine: 10
      },
      {
        path: 'backend/models/User.js',
        content: 'user schema email password hash role',
        keywords: ['user', 'schema', 'password'],
        embedding: localEmbedding('user schema email password hash role'),
        chunkIndex: 0,
        startLine: 1,
        endLine: 10
      }
    ];

    const query = 'where is login authentication handled with jwt';
    const ranked = rankChunks(chunks, query, localEmbedding(query), { topK: 2 });
    expect(ranked[0].chunk.path).toBe('backend/controllers/authController.js');
    expect(ranked[0].score).toBeGreaterThan(0);
  });
});

describe('Static analysis helpers', () => {
  test('parses Mongoose schema fields and refs', () => {
    const content = `const schema = new mongoose.Schema({
  name: { type: String, required: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  tags: [String],
  createdAt: { type: Date, default: Date.now }
});`;
    const parsed = parseSchemaFields(content);
    expect(parsed.fields.map((field) => field.name)).toEqual(
      expect.arrayContaining(['name', 'owner', 'tags', 'createdAt'])
    );
    expect(parsed.refs).toEqual([{ field: 'owner', target: 'User' }]);
  });

  test('infers API prefixes from route file names', () => {
    expect(inferRoutePrefix('backend/routes/authRoutes.js')).toBe('/api/auth');
    expect(inferRoutePrefix('backend/routes/repositoryRoutes.js')).toBe('/api/repositories');
  });

  test('generates a static Jest skeleton with edge cases', () => {
    const result = generateStaticTests(
      {
        path: 'backend/controllers/authController.js',
        name: 'authController.js',
        language: 'javascript',
        lines: 20,
        content: 'export async function login() { throw new Error("bad"); }',
        exports: ['login'],
        symbols: [{ name: 'login', kind: 'function', line: 1 }],
        apiCalls: [],
        routes: []
      },
      { framework: 'jest' }
    );

    expect(result.generatedBy).toBe('static-analysis');
    expect(result.content).toContain('Test plan');
    expect(result.content).toContain('login');
    expect(result.content).toContain('error scenario');
    expect(result.cases.length).toBeGreaterThan(0);
  });
});
