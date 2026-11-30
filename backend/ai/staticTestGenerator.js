/**
 * Deterministic test-suggestion generator based on static symbol analysis.
 * Used when no AI provider is configured (or the provider fails).
 */

function escapeFence(content) {
  return String(content).includes('```') ? '~~~' : '```';
}

function relativeImportPath(filePath) {
  const clean = filePath.replace(/\\/g, '/').replace(/\.[^./]+$/, '');
  const base = clean.split('/').pop();
  return `./${base}`;
}

function buildCases(symbols, file) {
  const cases = [];
  const functions = symbols.filter((symbol) => symbol.kind === 'function').slice(0, 6);
  const classes = symbols.filter((symbol) => symbol.kind === 'class').slice(0, 3);
  const isAsync = /async\s+function|await\s|Promise/.test(file.content || '');
  const throws = /throw\s+new|\.catch\(|try\s*\{/.test(file.content || '');
  const network = (file.apiCalls || []).length > 0 || /fetch\(|axios\./.test(file.content || '');

  functions.forEach((fn) => {
    cases.push({
      name: `${fn.name} returns a valid result for normal input`,
      type: 'happy path',
      expected: 'Resolves/returns the documented output without throwing'
    });
    cases.push({
      name: `${fn.name} handles missing or invalid arguments`,
      type: 'edge case',
      expected: isAsync ? 'Rejects with a meaningful error or returns a safe fallback' : 'Returns a safe fallback or throws a descriptive error'
    });
  });

  classes.forEach((cls) => {
    cases.push({
      name: `${cls.name} can be instantiated and exposes its public methods`,
      type: 'happy path',
      expected: 'Instance is created with the expected methods and initial state'
    });
  });

  if (throws) {
    cases.push({
      name: 'Error path propagates a descriptive error',
      type: 'error scenario',
      expected: 'Caller receives an error with an actionable message'
    });
  }
  if (network) {
    cases.push({
      name: 'Network/API failure is handled',
      type: 'error scenario',
      expected: 'Rejects or returns a controlled error without crashing'
    });
  }
  if (!functions.length && !classes.length) {
    cases.push({
      name: 'Module loads without side effects',
      type: 'smoke test',
      expected: 'Importing the module does not throw'
    });
  }

  return cases;
}

function buildSkeleton(file, cases, framework) {
  const exported = (file.exports || []).filter((name) => name !== 'default').slice(0, 6);
  const importPath = relativeImportPath(file.path);
  const moduleName = file.name.replace(/\.[^.]+$/, '');
  const lines = [];

  if (framework === 'vitest') {
    lines.push("import { describe, it, expect, vi } from 'vitest';");
  }
  if (exported.length) {
    lines.push(`import { ${exported.join(', ')} } from '${importPath}'; // adjust path if tests live elsewhere`);
  } else {
    lines.push(`import * as moduleUnderTest from '${importPath}';`);
  }
  lines.push('');
  lines.push(`describe('${moduleName}', () => {`);

  const functionSymbols = (file.symbols || []).filter((symbol) => symbol.kind === 'function').slice(0, 4);
  const isAsync = /async\s+function|await\s|Promise/.test(file.content || '');
  const network = (file.apiCalls || []).length > 0 || /fetch\(|axios\./.test(file.content || '');

  if (network) {
    lines.push("  beforeEach(() => {");
    lines.push("    // Mock network calls so tests stay deterministic");
    if (framework === 'vitest') lines.push('    vi.stubGlobal(\'fetch\', vi.fn());');
    else lines.push('    // jest.spyOn(global, \'fetch\').mockResolvedValue({ ok: true, json: async () => ({}) });');
    lines.push('  });');
    lines.push('');
  }

  functionSymbols.forEach((fn) => {
    const callable = exported.includes(fn.name) ? fn.name : `moduleUnderTest.${fn.name}`;
    const awaitPrefix = isAsync ? 'await ' : '';
    lines.push(`  it('${fn.name} handles valid input', ${isAsync ? 'async ' : ''}() => {`);
    lines.push(`    // Arrange: build a realistic input for ${fn.name}`);
    lines.push('    const input = undefined;');
    lines.push(`    // Act`);
    lines.push(`    const result = ${awaitPrefix}${callable}(input);`);
    lines.push('    // Assert: replace with the real contract');
    lines.push('    expect(result).toBeDefined();');
    lines.push('  });');
    lines.push('');
    lines.push(`  it('${fn.name} handles invalid input', ${isAsync ? 'async ' : ''}() => {`);
    if (isAsync) {
      lines.push(`    await expect(${callable}(null)).rejects.toBeDefined();`);
    } else {
      lines.push(`    expect(() => ${callable}(null)).toThrow();`);
    }
    lines.push('  });');
    lines.push('');
  });

  if (!functionSymbols.length) {
    lines.push("  it('imports successfully', () => {");
    lines.push('    expect(moduleUnderTest).toBeDefined();');
    lines.push('  });');
    lines.push('');
  }

  lines.push('});');
  return lines.join('\n');
}

function generateStaticTests(file, options = {}) {
  const framework = options.framework === 'vitest' ? 'vitest' : 'jest';
  const cases = buildCases(file.symbols || [], file);
  const skeleton = buildSkeleton(file, cases, framework);
  const fence = escapeFence(skeleton);

  const table = [
    '| # | Test case | Type | Expected outcome |',
    '| --- | --- | --- | --- |',
    ...cases.map((testCase, index) => `| ${index + 1} | ${testCase.name} | ${testCase.type} | ${testCase.expected} |`)
  ].join('\n');

  const notes = [];
  if ((file.apiCalls || []).length) {
    notes.push(`Detected ${file.apiCalls.length} API call(s); mock them before asserting behavior.`);
  }
  if ((file.symbols || []).some((symbol) => symbol.kind === 'class')) {
    notes.push('Class methods should be tested individually, including constructor validation.');
  }
  if (!(file.symbols || []).length) {
    notes.push('No functions or classes were detected by static parsing. Review the module manually.');
  }
  notes.push('This plan was produced by static analysis, not by an AI model. Configure an AI provider in Settings for richer test generation.');

  return {
    content: `# Test plan for \`${file.path}\`

> Generated by static analysis (no AI provider configured). The skeleton is a starting point - fill in real assertions and fixtures.

## Suggested test cases

${table}

## ${framework} skeleton

${fence}js
${skeleton}
${fence}

## Notes

${notes.map((note) => `- ${note}`).join('\n')}
`,
    generatedBy: 'static-analysis',
    framework,
    cases
  };
}

module.exports = { generateStaticTests };
