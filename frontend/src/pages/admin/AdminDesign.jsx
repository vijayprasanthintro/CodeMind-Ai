import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  Layers3,
  Monitor,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Sparkles
} from 'lucide-react';
import { designService } from '../../services/designService';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { formatDateTime, getErrorMessage } from '../../utils/format';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';
import { useDebounce } from '../../hooks/useDebounce';
import '../../styles/design-studio.css';

const TOKEN_FIELDS = [
  { key: 'primary', label: 'Primary', description: 'Buttons, links and active controls' },
  { key: 'accent', label: 'Accent', description: 'Secondary highlights and glows' },
  { key: 'background', label: 'Background', description: 'Page canvas' },
  { key: 'surface', label: 'Surface', description: 'Cards and panels' },
  { key: 'surfaceAlt', label: 'Surface alt', description: 'Subtle sections and inputs' },
  { key: 'border', label: 'Border', description: 'Dividers and outlines' },
  { key: 'text', label: 'Text', description: 'Primary typography' },
  { key: 'muted', label: 'Muted', description: 'Secondary typography' }
];

function editableTokenPatch(values = {}) {
  return TOKEN_FIELDS.reduce((patch, { key }) => {
    if (values[key] !== undefined) patch[key] = values[key];
    return patch;
  }, {});
}

function previewVars(preset, mode) {
  const tokens = preset?.tokens?.[mode] || {};
  return {
    '--pv-bg': tokens.background || '#000',
    '--pv-surface': tokens.surface || '#111',
    '--pv-card': tokens.card || tokens.surface || '#111',
    '--pv-border': tokens.border || '#333',
    '--pv-text': tokens.text || '#fff',
    '--pv-muted': tokens.muted || '#999',
    '--pv-primary': tokens.primary || '#fff',
    '--pv-accent': tokens.accent || '#aaa',
    '--pv-button': tokens.buttonBackground || tokens.primary || '#fff',
    '--pv-button-text': tokens.buttonText || tokens.background || '#000',
    '--pv-glass': tokens.glassBackground || tokens.surface || '#111',
    '--pv-glass-border': tokens.glassBorder || tokens.border || '#333',
    '--pv-blur': tokens.glassBlur || '16px',
    '--pv-shadow': tokens.shadow || '0 12px 30px rgba(0,0,0,.4)',
    '--pv-chart': String(tokens.chartSeries || tokens.primary || '#fff').split(',')[0].trim()
  };
}

/** Representative product UI rendered entirely from the candidate preset tokens. */
function DesignMockup({ preset, mode = 'dark', detailed = false }) {
  const variables = previewVars(preset, mode);
  return (
    <div
      className={`design-mockup${detailed ? ' is-detailed' : ''}`}
      style={variables}
      data-preset={preset?.key}
      data-motion={preset?.motion?.reveal}
      aria-hidden="true"
    >
      <div className="dm-navbar">
        <span className="dm-brand"><i />CodeMind</span>
        <span className="dm-navlinks"><b /><b /><b /></span>
        <span className="dm-avatar" />
      </div>
      <div className="dm-body">
        <div className="dm-sidebar">
          <span className="dm-side-brand" />
          <span className="dm-side-item is-current" />
          <span className="dm-side-item" />
          <span className="dm-side-item" />
          <span className="dm-side-item is-short" />
        </div>
        <div className="dm-main">
          <div className="dm-heading">
            <span className="dm-title" />
            <span className="dm-subtitle" />
          </div>
          <div className="dm-stats">
            <span className="dm-stat"><i /><b /><small /></span>
            <span className="dm-stat"><i /><b /><small /></span>
            <span className="dm-stat"><i /><b /><small /></span>
          </div>
          <div className="dm-chart">
            <svg viewBox="0 0 120 42" preserveAspectRatio="none">
              <path d="M0 36 L16 28 L32 31 L48 18 L64 23 L80 11 L96 16 L120 4" />
              <path className="dm-chart-fill" d="M0 36 L16 28 L32 31 L48 18 L64 23 L80 11 L96 16 L120 4 L120 42 L0 42 Z" />
            </svg>
          </div>
          {detailed ? (
            <>
              <div className="dm-controls">
                <span className="dm-input">Search repositories…</span>
                <span className="dm-button">Primary action</span>
                <span className="dm-button is-ghost">Secondary</span>
              </div>
              <div className="dm-architecture">
                <span className="dm-node">UI</span>
                <span className="dm-connector" />
                <span className="dm-node">API</span>
                <span className="dm-connector" />
                <span className="dm-node">Data</span>
              </div>
              <div className="dm-dialog">
                <b>Preview dialog</b>
                <small>Glass surface, tokens and shadows</small>
                <span className="dm-button">Continue</span>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function presetToDesign(preset) {
  return {
    ...preset,
    preset: preset.key,
    activeTheme: preset.key,
    identity: preset.identity,
    glass: preset.glass,
    motion: preset.motion,
    tokens: { dark: { ...preset.tokens.dark }, light: { ...preset.tokens.light } }
  };
}

export default function AdminDesign() {
  const { design, activePreset, isPreviewing, selectDesign, startPreview, stopPreview, publishDesign } = useTheme();
  const toast = useToast();
  const [theme, setTheme] = useState(null);
  const [selectedKey, setSelectedKey] = useState('');
  const [mode, setMode] = useState('dark');
  const [applyingSelection, setApplyingSelection] = useState(false);
  const [tokens, setTokens] = useState({ dark: {}, light: {} });
  const [applyToBoth, setApplyToBoth] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [catalogQuery, setCatalogQuery] = useState('');
  const debouncedCatalogQuery = useDebounce(catalogQuery, 200);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await designService.adminTheme();
      setTheme(data);
      setSelectedKey(data.preset);
      setTokens({ dark: { ...data.tokens.dark }, light: { ...data.tokens.light } });
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Unable to load the design settings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    return () => stopPreview();
  }, [load, stopPreview]);

  const presets = theme?.presets || [];
  const selectedPreset = presets.find((preset) => preset.key === selectedKey) || null;
  const activeLabel = design?.label || 'Default platform theme';
  const visiblePresets = useMemo(() => {
    const needle = debouncedCatalogQuery.trim().toLowerCase();
    if (!needle) return presets;
    return presets.filter((preset) =>
      [preset.label, preset.description, preset.identity?.surfaceStyle, preset.identity?.navigation]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle))
    );
  }, [presets, debouncedCatalogQuery]);

  const selectPreset = useCallback(async (preset) => {
    setSelectedKey(preset.key);
    setTokens({
      dark: { ...preset.tokens.dark },
      light: { ...preset.tokens.light }
    });
    setError('');

    // One click is the real action: apply locally now, then persist globally.
    const previousDesign = design;
    const applied = selectDesign(preset.key);
    if (!applied) return;

    setApplyingSelection(true);
    try {
      const result = await designService.update({
        preset: preset.key,
        tokens: {
          dark: editableTokenPatch(preset.tokens.dark),
          light: editableTokenPatch(preset.tokens.light)
        }
      });
      publishDesign(result.theme);
      setTheme((current) => ({ ...current, ...result.theme }));
      toast.success('Design applied', `${preset.label} is active across the entire platform.`);
    } catch (selectionError) {
      // The platform kept the previous theme, so the studio must show that
      // same theme rather than a local selection that was never published.
      if (previousDesign?.preset) {
        publishDesign(previousDesign);
        setSelectedKey(previousDesign.preset);
        setTokens({
          dark: { ...previousDesign.tokens.dark },
          light: { ...previousDesign.tokens.light }
        });
      }
      const message = getErrorMessage(selectionError, 'Unable to apply this design.');
      setError(message);
      toast.error('Theme update failed', message);
    } finally {
      setApplyingSelection(false);
    }
  }, [design, publishDesign, selectDesign, toast]);

  const updateToken = (key, value) => {
    setTokens((current) => ({ ...current, [mode]: { ...current[mode], [key]: value } }));
  };

  const preview = () => {
    if (!selectedPreset) return;
    startPreview(presetToDesign(selectedPreset));
    toast.info('Preview enabled', `You are viewing ${selectedPreset.label}. Publish to apply it for everyone.`);
  };

  const cancelPreview = () => {
    stopPreview();
    toast.info('Preview cancelled', 'The published platform theme is active again.');
  };

  const apply = async () => {
    if (!selectedPreset) return;
    setSaving(true);
    setError('');
    try {
      const result = await designService.update({
        preset: selectedPreset.key,
        tokens: applyToBoth
          ? { dark: editableTokenPatch(tokens.dark), light: editableTokenPatch(tokens.light) }
          : editableTokenPatch(tokens[mode]),
        ...(applyToBoth ? {} : { mode })
      });
      publishDesign(result.theme);
      setTheme((current) => ({ ...current, ...result.theme }));
      setTokens({ dark: { ...result.theme.tokens.dark }, light: { ...result.theme.tokens.light } });
      toast.success('Theme published', `${result.theme.label} is now active across the entire platform.`);
    } catch (applyError) {
      stopPreview();
      const message = getErrorMessage(applyError, 'Unable to publish this theme.');
      setError(message);
      toast.error('Theme update failed', message);
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    setSaving(true);
    setConfirmReset(false);
    try {
      const result = await designService.reset();
      publishDesign(result.theme);
      setTheme((current) => ({ ...current, ...result.theme }));
      setSelectedKey(result.theme.preset);
      setTokens({ dark: { ...result.theme.tokens.dark }, light: { ...result.theme.tokens.light } });
      toast.success('Design reset', 'The default platform theme has been restored.');
    } catch (resetError) {
      const message = getErrorMessage(resetError, 'Unable to reset the design settings.');
      setError(message);
      toast.error('Reset failed', message);
    } finally {
      setSaving(false);
    }
  };

  const selectedPreview = useMemo(
    () => (selectedPreset ? presetToDesign(selectedPreset) : null),
    [selectedPreset]
  );

  if (loading) {
    return (
      <div className="admin-section design-studio studio-loading" aria-busy="true" aria-label="Loading Design Studio">
        <div className="studio-loading-head">
          <span className="skeleton studio-loading-title" />
          <span className="skeleton studio-loading-subtitle" />
        </div>
        <div className="studio-preset-grid">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="admin-card studio-loading-card">
              <span className="skeleton studio-loading-preview" />
              <span className="skeleton studio-loading-line" />
              <span className="skeleton studio-loading-line is-short" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!theme || presets.length !== 4) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Design Studio unavailable"
        description={error || 'The four platform design identities could not be loaded.'}
        action={<Button icon={RefreshCw} onClick={load}>Try again</Button>}
      />
    );
  }

  return (
    <div className="admin-section design-studio cm-stagger">
      <div className="section-heading">
        <div>
          <h2>Design Studio</h2>
          <p>Customize the visual experience of your entire CodeMind AI platform.</p>
        </div>
        <div className="heading-actions">
          <Badge tone="success"><Check size={12} /> Currently active: {activeLabel}</Badge>
          <Button variant="ghost" size="sm" icon={RotateCcw} onClick={() => setConfirmReset(true)}>Reset</Button>
        </div>
      </div>

      {error ? <p className="inline-notice is-error">{error}</p> : null}
      {isPreviewing ? (
        <div className="studio-preview-banner">
          <Eye size={15} /> Preview mode is active for this administrator only. Nothing has been published.
          <Button variant="ghost" size="sm" icon={EyeOff} onClick={cancelPreview}>Cancel preview</Button>
        </div>
      ) : null}

      <section className="admin-card studio-catalog">
        <div className="card-heading">
          <div>
            <h3><Layers3 size={16} /> Four complete design identities</h3>
            <span className="muted-text">Each preset controls every surface, chart, control and animation.</span>
          </div>
          <div className="mode-switch" role="group" aria-label="Preview color mode">
            {theme.modes.map((item) => (
              <button key={item} type="button" className={mode === item ? 'is-active' : ''} onClick={() => setMode(item)}>
                {item === 'dark' ? 'Dark' : 'Light'}
              </button>
            ))}
          </div>
        </div>

        <label className="studio-search">
          <Search size={16} />
          <input
            type="search"
            value={catalogQuery}
            onChange={(event) => setCatalogQuery(event.target.value)}
            placeholder="Search design identities…"
            aria-label="Search design identities"
          />
        </label>

        {visiblePresets.length ? (
          <div className="studio-preset-grid">
            {visiblePresets.map((preset) => {
              const isSelected = selectedKey === preset.key;
              const isActive = activePreset === preset.key;
              return (
              <button
                type="button"
                key={preset.key}
                className={`studio-preset-card${isSelected ? ' is-selected' : ''}`}
                onClick={() => selectPreset(preset)}
                aria-pressed={isSelected}
              >
                <div className="studio-preset-top">
                  <span className="studio-preset-index">0{presets.indexOf(preset) + 1}</span>
                  {isActive ? <Badge tone="success">Active</Badge> : null}
                  {isSelected ? <span className="studio-selection-indicator"><Check size={12} /></span> : null}
                </div>
                <DesignMockup preset={preset} mode={mode} />
                <div className="studio-preset-copy">
                  <strong>{preset.label}</strong>
                  <p>{preset.description}</p>
                  <div className="studio-palette" aria-label={`${preset.label} palette`}>
                    {(preset.identity?.palette || []).map((color, index) => (
                      <i key={`${color}-${index}`} style={{ background: color }} title={color} />
                    ))}
                  </div>
                  <div className="studio-meta">
                    <span><Monitor size={12} /> {preset.identity?.surfaceStyle}</span>
                    <span><Palette size={12} /> {preset.identity?.navigation}</span>
                    <span><Sparkles size={12} /> {preset.identity?.animationStyle}</span>
                    <span><Eye size={12} /> Glass {preset.glass?.blur} · blur {preset.glass?.blur}</span>
                  </div>
                </div>
                <span className="studio-select-label">
                  {isSelected ? (applyingSelection ? 'Applying…' : 'Selected') : 'Select design'}
                </span>
              </button>
            );
          })}
          </div>
        ) : (
          <p className="studio-empty">No design identities match “{catalogQuery}”.</p>
        )}
      </section>

      {selectedPreview ? (
        <div className="studio-workbench">
          <section className="admin-card studio-stage">
            <div className="card-heading">
              <div>
                <h3>Live preview · {selectedPreview.label}</h3>
                <span className="muted-text">Navbar, sidebar, cards, controls, charts, architecture and dialog.</span>
              </div>
              <Badge tone="accent">{mode} mode</Badge>
            </div>
            <div className="studio-stage-frame">
              <DesignMockup preset={selectedPreview} mode={mode} detailed />
            </div>
            <div className="studio-actions">
              <Button variant="secondary" icon={Eye} onClick={preview} disabled={isPreviewing}>
                Preview theme
              </Button>
              <Button icon={Save} loading={saving} onClick={apply}>
                Apply theme globally
              </Button>
              <Button variant="ghost" icon={EyeOff} onClick={cancelPreview} disabled={!isPreviewing}>
                Cancel preview
              </Button>
            </div>
            <p className="admin-timestamp">
              Published: {activeLabel} · Updated {formatDateTime(theme.updatedAt)}
            </p>
          </section>

          <section className="admin-card studio-tokens">
            <div className="card-heading">
              <div>
                <h3>Palette fine-tuning</h3>
                <span className="muted-text">Optional overrides on top of the selected identity.</span>
              </div>
              <label className="check-row">
                <input type="checkbox" checked={applyToBoth} onChange={(event) => setApplyToBoth(event.target.checked)} />
                <span>Both modes</span>
              </label>
            </div>
            <div className="token-grid">
              {TOKEN_FIELDS.map((field) => (
                <label key={field.key} className="token-row">
                  <span className="token-swatch" style={{ background: tokens[mode]?.[field.key] || '#000000' }} />
                  <span className="token-copy">
                    <strong>{field.label}</strong>
                    <small>{field.description}</small>
                  </span>
                  <input
                    type="color"
                    value={tokens[mode]?.[field.key] || '#000000'}
                    onChange={(event) => updateToken(field.key, event.target.value)}
                    aria-label={`${field.label} color`}
                  />
                  <code>{tokens[mode]?.[field.key] || '—'}</code>
                </label>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset Design Studio?"
        subtitle="This restores the default platform theme for all users."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>Cancel</Button>
            <Button variant="danger" icon={RotateCcw} loading={saving} onClick={reset}>Reset theme</Button>
          </>
        }
      >
        <p>Local per-user light, dark and system preferences are preserved.</p>
      </Modal>
    </div>
  );
}
