import React, { useEffect, useMemo, useRef, useState } from 'react';
import Prism from 'prismjs';
import 'prismjs/components/prism-markup';
import 'prismjs/components/prism-css';
import 'prismjs/components/prism-clike';
import 'prismjs/components/prism-javascript';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-tsx';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-scss';
import 'prismjs/components/prism-markdown';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-diff';
import 'prismjs/components/prism-yaml';
import 'prismjs/components/prism-sql';
import 'prismjs/components/prism-java';
import 'prismjs/components/prism-go';
import 'prismjs/components/prism-rust';
import 'prismjs/components/prism-csharp';
import 'prismjs/components/prism-c';
import 'prismjs/components/prism-cpp';
import CopyButton from './CopyButton';

const LANGUAGE_ALIASES = {
  js: 'javascript',
  jsx: 'jsx',
  ts: 'typescript',
  tsx: 'tsx',
  json: 'json',
  css: 'css',
  scss: 'scss',
  sass: 'scss',
  less: 'css',
  md: 'markdown',
  markdown: 'markdown',
  py: 'python',
  python: 'python',
  bash: 'bash',
  sh: 'bash',
  shell: 'bash',
  yml: 'yaml',
  yaml: 'yaml',
  sql: 'sql',
  java: 'java',
  go: 'go',
  rust: 'rust',
  rs: 'rust',
  cs: 'csharp',
  csharp: 'csharp',
  cpp: 'cpp',
  c: 'cpp',
  h: 'cpp',
  html: 'markup',
  xml: 'markup',
  vue: 'markup',
  svelte: 'markup',
  text: 'text',
  dotenv: 'bash',
  dockerfile: 'bash'
};

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const MAX_DISPLAY_LINES = 4000;
const LINE_HEIGHT = 22;

export default function CodeBlock({
  code = '',
  language = 'text',
  filename,
  showLineNumbers = false,
  highlightStart = null,
  highlightEnd = null,
  scrollToLine = null,
  maxHeight,
  className = '',
  actions,
  compact = false,
  showHeader = true,
  reveal = false
}) {
  const scrollRef = useRef(null);
  const loweredLanguage = String(language || '').toLowerCase();
  const normalizedLanguage =
    LANGUAGE_ALIASES[loweredLanguage] ||
    (Prism.languages[loweredLanguage] ? loweredLanguage : 'text');

  const { displayCode, truncated, totalLines } = useMemo(() => {
    const allLines = String(code || '').split('\n');
    if (allLines.length > MAX_DISPLAY_LINES) {
      return {
        displayCode: allLines.slice(0, MAX_DISPLAY_LINES).join('\n'),
        truncated: allLines.length - MAX_DISPLAY_LINES,
        totalLines: allLines.length
      };
    }
    return { displayCode: String(code || ''), truncated: 0, totalLines: allLines.length };
  }, [code]);

  const html = useMemo(() => {
    const grammar = Prism.languages[normalizedLanguage];
    if (!grammar) return escapeHtml(displayCode);
    try {
      return Prism.highlight(displayCode, grammar, normalizedLanguage);
    } catch (error) {
      return escapeHtml(displayCode);
    }
  }, [displayCode, normalizedLanguage]);

  const lineCount = displayCode.split('\n').length;
  const revealStyle = reveal
    ? {
        '--reveal-steps': Math.max(12, Math.min(140, displayCode.length)),
        '--reveal-duration': `${Math.max(450, Math.min(1500, displayCode.length * 5))}ms`
      }
    : undefined;

  useEffect(() => {
    if (!scrollRef.current || !scrollToLine) return;
    const target = Math.max(0, (Number(scrollToLine) - 1) * LINE_HEIGHT - 70);
    scrollRef.current.scrollTop = target;
  }, [scrollToLine, displayCode]);

  const highlightTop =
    highlightStart && Number(highlightStart) > 0
      ? 16 + (Number(highlightStart) - 1) * LINE_HEIGHT
      : null;
  const highlightHeight =
    highlightTop && highlightEnd
      ? Math.max(LINE_HEIGHT, (Number(highlightEnd) - Number(highlightStart) + 1) * LINE_HEIGHT)
      : LINE_HEIGHT;

  return (
    <div
      className={`code-block aurora-code-block ${compact ? 'code-block-compact' : ''} ${reveal ? 'is-revealing' : ''} ${className}`}
      style={revealStyle}
    >
      {showHeader ? (
        <div className="code-block-header aurora-code-head">
          <div className="code-block-title aurora-code-title">
            <span className="code-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="code-filename">{filename || 'snippet'}</span>
            <span className="code-lang aurora-code-lang">{normalizedLanguage}</span>
          </div>
          <div className="code-block-actions aurora-code-actions">
            {actions}
            <CopyButton value={code} label="Copy" />
          </div>
        </div>
      ) : null}
      <div
        ref={scrollRef}
        className="code-block-scroll aurora-code-scroll"
        style={maxHeight ? { maxHeight } : undefined}
      >
        <div className="code-block-inner aurora-code-inner">
          {showLineNumbers ? (
            <div className="code-gutter aurora-code-gutter" aria-hidden="true">
              {Array.from({ length: lineCount }).map((_, index) => (
                <span
                  key={index}
                  className={
                    highlightStart &&
                    index + 1 >= Number(highlightStart) &&
                    index + 1 <= Number(highlightEnd || highlightStart)
                      ? 'highlighted'
                      : ''
                  }
                >
                  {index + 1}
                </span>
              ))}
            </div>
          ) : null}
          <div className="code-content aurora-code-content">
            {highlightTop ? (
              <div
                className="code-line-highlight aurora-code-highlight"
                style={{ top: highlightTop, height: highlightHeight }}
                aria-hidden="true"
              />
            ) : null}
            <pre>
              <code
                className={`language-${normalizedLanguage}`}
                dangerouslySetInnerHTML={{ __html: html }}
              />
            </pre>
          </div>
        </div>
      </div>
      {truncated ? (
        <div className="code-truncated aurora-code-truncated">
          Showing first {MAX_DISPLAY_LINES.toLocaleString()} of {totalLines.toLocaleString()} lines. Open the
          repository locally for the complete file.
        </div>
      ) : null}
    </div>
  );
}
