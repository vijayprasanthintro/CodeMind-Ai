import React, { useEffect, useId, useRef, useState } from 'react';
import mermaid from 'mermaid';
import { AlertTriangle, Download, Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import CopyButton from './CopyButton';
import { downloadTextFile } from '../../utils/format';

export default function MermaidDiagram({ title, code, description, filename = 'diagram' }) {
  const { resolvedTheme, activeDesign } = useTheme();
  const rawId = useId();
  const [svg, setSvg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const id = `mermaid-${rawId.replace(/[^a-zA-Z0-9]/g, '')}-${Math.random().toString(36).slice(2, 8)}`;
    setLoading(true);
    setError('');

    const palette = activeDesign?.tokens?.[resolvedTheme] || {};
    const dark = resolvedTheme === 'dark';

    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: dark ? 'dark' : 'default',
      fontFamily: 'Inter, system-ui, sans-serif',
      themeVariables: {
        primaryColor: palette.surface || (dark ? '#1e232b' : '#f2f4f7'),
        primaryTextColor: palette.text || (dark ? '#e2e8f0' : '#1e293b'),
        primaryBorderColor: palette.border || (dark ? '#64748b' : '#475569'),
        lineColor: palette.muted || (dark ? '#64748b' : '#94a3b8'),
        secondaryColor: palette.surfaceAlt || (dark ? '#232830' : '#e2e8f0'),
        tertiaryColor: palette.background || (dark ? '#13161c' : '#ffffff'),
        fontSize: '14px'
      }
    });

    mermaid
      .render(id, code)
      .then((result) => {
        if (!cancelled) setSvg(result.svg);
      })
      .catch((renderError) => {
        if (!cancelled) setError(renderError?.message || 'Could not render this diagram');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
        document.getElementById(id)?.remove();
        document.getElementById(`d${id}`)?.remove();
      });

    return () => {
      cancelled = true;
    };
  }, [code, resolvedTheme, activeDesign, rawId]);

  return (
    <div className={`mermaid-card ${expanded ? 'is-expanded' : ''}`} ref={containerRef}>
      <div className="mermaid-header">
        <div>
          <h3>{title}</h3>
          {description ? <p>{description}</p> : null}
        </div>
        <div className="mermaid-actions">
          <CopyButton value={code} label="Source" />
          <button
            type="button"
            className="icon-btn"
            onClick={() => downloadTextFile(`${filename}.mmd`, code)}
            aria-label="Download Mermaid source"
            title="Download .mmd"
          >
            <Download size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              if (svg) downloadTextFile(`${filename}.svg`, svg, 'image/svg+xml');
            }}
            aria-label="Download SVG"
            title="Download SVG"
          >
            <Download size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setExpanded((value) => !value)}
            aria-label={expanded ? 'Collapse diagram' : 'Expand diagram'}
            title={expanded ? 'Collapse' : 'Expand'}
          >
            {expanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>
      </div>

      <div className="mermaid-body">
        {loading ? (
          <div className="mermaid-loading">
            <RotateCcw size={18} className="spin" />
            <span>Rendering diagram…</span>
          </div>
        ) : null}
        {error ? (
          <div className="mermaid-error">
            <AlertTriangle size={18} />
            <div>
              <strong>Diagram could not be rendered</strong>
              <p>{error}</p>
              <pre>{code}</pre>
            </div>
          </div>
        ) : null}
        {!loading && !error ? (
          <div className="mermaid-svg" dangerouslySetInnerHTML={{ __html: svg }} />
        ) : null}
      </div>
    </div>
  );
}
