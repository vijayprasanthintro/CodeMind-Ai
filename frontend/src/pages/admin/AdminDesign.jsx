import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Palette,
  RefreshCw,
  RotateCcw,
  Save
} from 'lucide-react';
import { designService } from '../../services/designService';
import { useTheme } from '../../context/ThemeContext';
import { formatDateTime, getErrorMessage } from '../../utils/format';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';
import { SkeletonCard } from '../../components/ui/Skeleton';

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

function ThemePreview({ tokens, mode, compact = false }) {
  if (!tokens) return null;
  return (
    <div
      className={`theme-preview${compact ? ' is-compact' : ''}`}
      style={{
        background: tokens.background,
        color: tokens.text,
        borderColor: tokens.border
      }}
      aria-hidden="true"
    >
      <span className="preview-top">
        <i style={{ background: tokens.primary }} />
        <i style={{ background: tokens.accent }} />
        <i style={{ background: tokens.border }} />
      </span>
      <span className="preview-card" style={{ background: tokens.surface, borderColor: tokens.border }}>
        <span className="preview-title" style={{ background: tokens.text }} />
        <span className="preview-line" style={{ background: tokens.muted }} />
        <span className="preview-line is-short" style={{ background: tokens.muted }} />
        <span className="preview-button" style={{ background: tokens.primary, color: tokens.background }}>
          {mode === 'dark' ? 'Dark' : 'Light'}
        </span>
      </span>
    </div>
  );
}

export default function AdminDesign() {
  const { refreshDesign } = useTheme();
  const [theme, setTheme] = useState(null);
  const [selectedPreset, setSelectedPreset] = useState('');
  const [mode, setMode] = useState('dark');
  const [tokens, setTokens] = useState({ dark: {}, light: {} });
  const [applyToBoth, setApplyToBoth] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setNotice('');
    try {
      const data = await designService.adminTheme();
      setTheme(data);
      setSelectedPreset(data.preset);
      setTokens({ dark: { ...data.tokens.dark }, light: { ...data.tokens.light } });
    } catch (error) {
      setNotice(getErrorMessage(error, 'Unable to load the design settings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const choosePreset = (preset) => {
    setSelectedPreset(preset.key);
    setTokens((current) => ({
      ...current,
      dark: { ...preset.tokens.dark },
      light: { ...preset.tokens.light }
    }));
  };

  const updateToken = (key, value) => {
    setTokens((current) => ({
      ...current,
      [mode]: { ...current[mode], [key]: value }
    }));
  };

  const apply = async () => {
    setSaving(true);
    setNotice('');
    try {
      const result = await designService.update({
        preset: selectedPreset,
        tokens: tokens[mode],
        mode: applyToBoth ? undefined : mode
      });
      setTheme((current) => ({ ...current, ...result.theme }));
      setTokens({ dark: { ...result.theme.tokens.dark }, light: { ...result.theme.tokens.light } });
      await refreshDesign();
      setNotice(`Applied ${result.theme.label} across the platform.`);
    } catch (error) {
      setNotice(getErrorMessage(error, 'Unable to apply this theme.'));
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    setSaving(true);
    setConfirmReset(false);
    try {
      const result = await designService.reset();
      setTheme((current) => ({ ...current, ...result.theme }));
      setSelectedPreset(result.theme.preset);
      setTokens({ dark: { ...result.theme.tokens.dark }, light: { ...result.theme.tokens.light } });
      await refreshDesign();
      setNotice('Design settings reset to the default platform theme.');
    } catch (error) {
      setNotice(getErrorMessage(error, 'Unable to reset the design settings.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="admin-grid"><SkeletonCard lines={6} /><SkeletonCard lines={6} /></div>;
  }

  if (!theme) {
    return <EmptyState icon={AlertTriangle} title="Design settings unavailable" description={notice} action={<Button icon={RefreshCw} onClick={load}>Try again</Button>} />;
  }

  return (
    <div className="admin-section">
      <div className="section-heading">
        <div>
          <h2>Design management</h2>
          <p>Choose a platform preset, fine-tune palette tokens and apply them globally.</p>
        </div>
        <div className="heading-actions">
          <Badge tone="success"><Check size={12} /> Live globally</Badge>
          <Button variant="ghost" size="sm" icon={RotateCcw} onClick={() => setConfirmReset(true)}>Reset</Button>
        </div>
      </div>

      {notice ? <p className={`inline-notice ${notice.startsWith('Applied') || notice.startsWith('Design') ? 'is-success' : 'is-error'}`}>{notice}</p> : null}

      <section className="admin-card">
        <div className="card-heading">
          <h3>Palette presets</h3>
          <span className="muted-text">{theme.presets.length} available presets</span>
        </div>
        <div className="preset-grid">
          {theme.presets.map((preset) => (
            <button
              type="button"
              key={preset.key}
              className={`preset-card${selectedPreset === preset.key ? ' is-selected' : ''}`}
              onClick={() => choosePreset(preset)}
              aria-pressed={selectedPreset === preset.key}
            >
              <ThemePreview tokens={preset.tokens[mode]} mode={mode} compact />
              <span className="preset-copy">
                <strong>{preset.label}</strong>
                <small>{preset.description}</small>
              </span>
              {selectedPreset === preset.key ? <span className="preset-check"><Check size={13} /></span> : null}
            </button>
          ))}
        </div>
      </section>

      <div className="design-editor-grid">
        <section className="admin-card">
          <div className="card-heading">
            <h3>Palette editor</h3>
            <div className="mode-switch" role="group" aria-label="Theme mode">
              {theme.modes.map((item) => (
                <button key={item} type="button" className={mode === item ? 'is-active' : ''} onClick={() => setMode(item)}>
                  {item === 'dark' ? 'Dark tokens' : 'Light tokens'}
                </button>
              ))}
            </div>
          </div>
          <div className="token-grid">
            {TOKEN_FIELDS.map((field) => (
              <label key={field.key} className="token-row">
                <span className="token-swatch" style={{ background: tokens[mode]?.[field.key] || '#000' }} />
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

        <section className="admin-card">
          <div className="card-heading"><h3>Live preview</h3></div>
          <ThemePreview tokens={tokens[mode]} mode={mode} />
          <p className="form-hint">
            {applyToBoth
              ? 'These colors will be applied to both dark and light token sets.'
              : `These colors will only be applied to the ${mode} token set.`}
          </p>
          <label className="check-row">
            <input type="checkbox" checked={applyToBoth} onChange={(event) => setApplyToBoth(event.target.checked)} />
            <span>Apply palette to both themes</span>
          </label>
          <div className="design-actions">
            <Button icon={Save} loading={saving} onClick={apply}>Apply globally</Button>
          </div>
          <p className="admin-timestamp">Current preset: {theme.label} · Updated {formatDateTime(theme.updatedAt)}</p>
        </section>
      </div>

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset design settings?"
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
