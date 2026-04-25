import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useTweaks, TweaksPanel, TweakSection, TweakSlider, TweakRadio, TweakColor, TweakSelect } from './tweaks-panel';
import './styles.css';
import html2canvas from 'html2canvas';
import { invoke } from '@tauri-apps/api/core';
// ────────────────────────────────────────────────────────────────────────────
// Presets
// ────────────────────────────────────────────────────────────────────────────
const PRESETS = [
  { id: 'midnight',  name: 'Midnight',  bg: '#0a0a0a', fg: '#ffffff', kind: 'solid' },
  { id: 'paper',     name: 'Paper',     bg: '#f5f3ee', fg: '#1a1a1a', kind: 'solid' },
  { id: 'mocha',     name: 'Mocha',     bg: '#2a1f1a', fg: '#f0e4d3', kind: 'solid' },
  { id: 'forest',    name: 'Forest',    bg: '#0f1f17', fg: '#d8e8d6', kind: 'solid' },
  { id: 'denim',     name: 'Denim',     bg: '#0e1a2b', fg: '#cfe0f5', kind: 'solid' },
  { id: 'pastel',    name: 'Pastel',    bg: '#f5e6d3', fg: '#3a2e2a', kind: 'solid' },
  { id: 'sunset',    name: 'Sunset',    bg: 'linear-gradient(135deg,#1a0f1f 0%,#3a1a2a 50%,#5a2a1a 100%)', fg: '#ffe9c2', kind: 'gradient' },
  { id: 'aurora',    name: 'Aurora',    bg: 'linear-gradient(160deg,#0c1420 0%,#1a2f3a 45%,#2a4a3a 100%)', fg: '#e8f5ec', kind: 'gradient' },
];

const FONT_FAMILIES = [
  { value: 'system',    label: 'System',    css: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif' },
  { value: 'helvetica', label: 'Helvetica', css: '"Helvetica Neue", Helvetica, Arial, sans-serif' },
  { value: 'serif',     label: 'Serif',     css: 'Georgia, "Iowan Old Style", "Times New Roman", serif' },
  { value: 'mono',      label: 'Mono',      css: '"JetBrains Mono", "SF Mono", Menlo, Consolas, monospace' },
  { value: 'rounded',   label: 'Rounded',   css: '"SF Pro Rounded", "Avenir Next", "Nunito", system-ui, sans-serif' },
];

const STORAGE_KEY = 'taskwallpaper.v1';

// ────────────────────────────────────────────────────────────────────────────
// Icons (minimal, hand-drawn line icons — no emoji)
// ────────────────────────────────────────────────────────────────────────────
const Icon = {
  alignLeft:   (p) => <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" {...p}><path d="M2 4h12M2 8h8M2 12h12"/></svg>,
  alignCenter: (p) => <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" {...p}><path d="M2 4h12M4 8h8M2 12h12"/></svg>,
  alignRight:  (p) => <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" {...p}><path d="M2 4h12M6 8h8M2 12h12"/></svg>,
  monitor:     (p) => <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" {...p}><rect x="1.5" y="2.5" width="13" height="9" rx="1.2"/><path d="M5.5 14h5M8 11.5V14"/></svg>,
  check:       (p) => <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M3.5 8.5l3 3 6-7"/></svg>,
  sparkle:     (p) => <svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor" {...p}><path d="M8 1l1.2 4.2L13.5 6.5 9.2 7.8 8 12 6.8 7.8 2.5 6.5l4.3-1.3z"/></svg>,
};

// ────────────────────────────────────────────────────────────────────────────
// Window chrome (cross-platform — neutral titlebar with traffic lights that
// double as Windows-style controls)
// ────────────────────────────────────────────────────────────────────────────
function WindowChrome({ children, platform }) {
  return (
    <div className="app-window">
      <div className="titlebar" data-platform={platform}>
        <div className="tl-controls">
          <span className="tl tl-close" />
          <span className="tl tl-min" />
          <span className="tl tl-max" />
        </div>
        <div className="tl-title">
          <Icon.sparkle style={{ opacity: 0.5 }} />
          <span>Task Wallpaper</span>
        </div>
        <div className="tl-spacer" />
      </div>
      {children}
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Wallpaper preview (16:9, scaled down) with menubar + dock chrome
// ────────────────────────────────────────────────────────────────────────────
function WallpaperPreview({ text, bg, fg, fontFamily, fontSize, align, lineHeight, weight, showChrome }) {
  const fontCss = FONT_FAMILIES.find((f) => f.value === fontFamily)?.css || FONT_FAMILIES[0].css;
  const lines = text.split('\n');
  const isGradient = bg.startsWith('linear-gradient') || bg.startsWith('radial-gradient');

  // Scale font size — wallpaper is rendered at 16:9, the preview shows it shrunk.
  // We want the preview to *look* like a real wallpaper, so use proportional sizes.
  const previewFontPx = fontSize; // visually displayed in the preview

  return (
    <div className="wp-preview-frame">
      <div className="wp-preview-canvas" style={{ background: bg }}>
        {/* very subtle grain */}
        <div className="wp-grain" />

        {showChrome && (
          <>
            {/* macOS menu bar */}
            <div className="wp-menubar" style={{ color: fg }}>
              <span style={{ opacity: 0.85, fontWeight: 600 }}>Finder</span>
              <span style={{ opacity: 0.6 }}>File</span>
              <span style={{ opacity: 0.6 }}>Edit</span>
              <span style={{ opacity: 0.6 }}>View</span>
              <span style={{ marginLeft: 'auto', opacity: 0.7, fontVariantNumeric: 'tabular-nums' }}>Fri 9:41</span>
            </div>
            {/* dock */}
            <div className="wp-dock">
              <div className="wp-dock-glass">
                {[0,1,2,3,4,5,6].map((i) => (
                  <div key={i} className="wp-dock-app" style={{
                    background: `hsl(${i * 47}, 60%, 65%)`,
                  }} />
                ))}
              </div>
            </div>
          </>
        )}

        {/* the actual task text */}
        <div
          className="wp-text"
          style={{
            color: fg,
            fontFamily: fontCss,
            fontSize: previewFontPx,
            textAlign: align,
            lineHeight: lineHeight,
            fontWeight: weight,
            alignItems: align === 'center' ? 'center' : (align === 'right' ? 'flex-end' : 'flex-start'),
          }}
        >
          <div className="wp-text-inner">
            {lines.map((line, i) => {
              if (line.trim() === '') return <div key={i} className="wp-line wp-empty">&nbsp;</div>;
              const m = line.match(/^(\s*)([-*•])\s+(.*)$/);
              if (m) {
                return (
                  <div key={i} className="wp-line wp-bullet">
                    <span className="wp-dot" style={{ background: fg }} />
                    <span>{m[3]}</span>
                  </div>
                );
              }
              const checkM = line.match(/^(\s*)\[(\s|x|X)\]\s+(.*)$/);
              if (checkM) {
                const checked = checkM[2].toLowerCase() === 'x';
                return (
                  <div key={i} className="wp-line wp-check" style={{ opacity: checked ? 0.5 : 1 }}>
                    <span className="wp-box" style={{
                      borderColor: fg,
                      background: checked ? fg : 'transparent',
                    }}>
                      {checked && <Icon.check style={{ color: isGradient ? '#000' : bg, width: '0.7em', height: '0.7em' }} />}
                    </span>
                    <span style={{ textDecoration: checked ? 'line-through' : 'none' }}>{checkM[3]}</span>
                  </div>
                );
              }
              return <div key={i} className="wp-line">{line}</div>;
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Color swatch button (custom — native pickers are ugly)
// ────────────────────────────────────────────────────────────────────────────
function SwatchButton({ value, onChange, label }) {
  const inputRef = useRef(null);
  return (
    <button
      type="button"
      className="swatch-btn"
      onClick={() => inputRef.current?.click()}
      title={label}
    >
      <span className="swatch-chip" style={{ background: value }} />
      <span className="swatch-label">
        <span className="swatch-label-name">{label}</span>
        <span className="swatch-label-hex">{value.toUpperCase()}</span>
      </span>
      <input
        ref={inputRef}
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 0, height: 0 }}
      />
    </button>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Toolbar segmented control
// ────────────────────────────────────────────────────────────────────────────
function Segmented({ value, onChange, options }) {
  return (
    <div className="seg" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={value === o.value ? 'seg-btn active' : 'seg-btn'}
          onClick={() => onChange(o.value)}
          title={o.title || o.label}
        >
          {o.icon ? o.icon : o.label}
        </button>
      ))}
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Default state + persistence
// ────────────────────────────────────────────────────────────────────────────
const DEFAULT_TEXT = `Today

[ ] Ship wallpaper v1.2
[ ] Review design feedback
[x] Reply to Maya about Q3 plan

Focus
- Deep work block 9:30 – 11:30
- No meetings before noon

Remember
- Pick up dry cleaning
- Call mom on Sunday`;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) { return null; }
}
function saveState(state) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
}

// ────────────────────────────────────────────────────────────────────────────
// Main app
// ────────────────────────────────────────────────────────────────────────────
const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "platform": "macos",
  "showDesktopChrome": true,
  "windowAccent": "neutral"
}/*EDITMODE-END*/;

function App() {
  const [tweaks, setTweak] = useTweaks(TWEAK_DEFAULTS);

  const saved = useMemo(loadState, []);
  const [text, setText] = useState(saved?.text ?? DEFAULT_TEXT);
  const [bg, setBg] = useState(saved?.bg ?? '#0a0a0a');
  const [fg, setFg] = useState(saved?.fg ?? '#ffffff');
  const [fontFamily, setFontFamily] = useState(saved?.fontFamily ?? 'system');
  const [fontSize, setFontSize] = useState(saved?.fontSize ?? 22);
  const [align, setAlign] = useState(saved?.align ?? 'left');
  const [lineHeight, setLineHeight] = useState(saved?.lineHeight ?? 1.5);
  const [weight, setWeight] = useState(saved?.weight ?? 500);

  const [toast, setToast] = useState(null);
  const [setting, setSetting] = useState(false);

  // autosave
  useEffect(() => {
    const t = setTimeout(() => {
      saveState({ text, bg, fg, fontFamily, fontSize, align, lineHeight, weight });
    }, 200);
    return () => clearTimeout(t);
  }, [text, bg, fg, fontFamily, fontSize, align, lineHeight, weight]);

  const applyPreset = useCallback((preset) => {
    setBg(preset.bg);
    setFg(preset.fg);
  }, []);

  const onSetWallpaper = async () => {
    setSetting(true);
    try {
      const el = document.querySelector('.wp-preview-canvas');
      if (!el) throw new Error("Preview canvas not found");
      const canvas = await html2canvas(el, { 
        scale: 4,
        ignoreElements: (node) => node.classList && (node.classList.contains('wp-menubar') || node.classList.contains('wp-dock'))
      });
      const base64Image = canvas.toDataURL('image/png').replace(/^data:image\/png;base64,/, '');
      await invoke('set_wallpaper', { base64Image });
      
      setToast({ msg: 'Wallpaper updated', sub: `Applied to desktop natively` });
    } catch (e) {
      console.error(e);
      setToast({ msg: 'Failed to update wallpaper', sub: e.message || String(e) });
    } finally {
      setSetting(false);
      setTimeout(() => setToast(null), 3200);
    }
  };

  const charCount = text.length;
  const lineCount = text.split('\n').filter((l) => l.trim()).length;

  const activePresetId = PRESETS.find((p) => p.bg === bg && p.fg === fg)?.id;

  return (
    <div className="page">
      <WindowChrome platform={tweaks.platform}>
        <div className="app-body">
          {/* LEFT — editor */}
          <section className="pane pane-editor">
            <header className="pane-header">
              <div>
                <h1 className="pane-title">Tasks</h1>
                <p className="pane-sub">Anything here will appear on your desktop.</p>
              </div>
              <div className="pane-meta">
                <span>{lineCount} line{lineCount === 1 ? '' : 's'}</span>
                <span className="dot" />
                <span>{charCount} chars</span>
                <span className="dot" />
                <span className="autosave">
                  <span className="pulse" /> Autosaved
                </span>
              </div>
            </header>

            {/* Toolbar */}
            <div className="toolbar">
              <div className="toolbar-group">
                <select
                  className="select"
                  value={fontFamily}
                  onChange={(e) => setFontFamily(e.target.value)}
                  aria-label="Font family"
                >
                  {FONT_FAMILIES.map((f) => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>

              <div className="toolbar-group stepper">
                <button type="button" onClick={() => setFontSize((s) => Math.max(12, s - 2))} aria-label="Smaller">−</button>
                <span className="stepper-val">{fontSize}px</span>
                <button type="button" onClick={() => setFontSize((s) => Math.min(72, s + 2))} aria-label="Bigger">+</button>
              </div>

              <Segmented
                value={align}
                onChange={setAlign}
                options={[
                  { value: 'left',   icon: <Icon.alignLeft />,   title: 'Align left' },
                  { value: 'center', icon: <Icon.alignCenter />, title: 'Align center' },
                  { value: 'right',  icon: <Icon.alignRight />,  title: 'Align right' },
                ]}
              />

              <Segmented
                value={weight}
                onChange={setWeight}
                options={[
                  { value: 400, label: 'Reg' },
                  { value: 500, label: 'Med' },
                  { value: 600, label: 'Semi' },
                ]}
              />
            </div>

            <div className="editor-wrap">
              <textarea
                className="editor"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="What's on your mind today?"
                spellCheck={false}
              />
              <div className="editor-hints">
                <span><kbd>-</kbd> bullet</span>
                <span><kbd>[ ]</kbd> checkbox</span>
                <span><kbd>[x]</kbd> done</span>
              </div>
            </div>

            {/* Footer w/ action button */}
            <div className="action-bar">
              <div className="action-meta">
                <Icon.monitor style={{ opacity: 0.5 }} />
                <span>Will be set as wallpaper on <strong>{tweaks.platform === 'windows' ? 'Windows' : 'macOS'}</strong></span>
              </div>
              <button
                type="button"
                className={setting ? 'btn-primary loading' : 'btn-primary'}
                onClick={onSetWallpaper}
                disabled={setting}
              >
                {setting ? (
                  <>
                    <span className="spin" />
                    <span>Setting wallpaper…</span>
                  </>
                ) : (
                  <>
                    <span>Set as Wallpaper</span>
                    <span className="kbd-hint">⌘↵</span>
                  </>
                )}
              </button>
            </div>
          </section>

          {/* RIGHT — preview + customization */}
          <section className="pane pane-preview">
            <header className="pane-header">
              <div>
                <h2 className="pane-title small">Preview</h2>
                <p className="pane-sub">Live — what you'll see on your desktop.</p>
              </div>
            </header>

            <div className="preview-stage">
              <WallpaperPreview
                text={text}
                bg={bg}
                fg={fg}
                fontFamily={fontFamily}
                fontSize={fontSize * 0.6}
                align={align}
                lineHeight={lineHeight}
                weight={weight}
                showChrome={tweaks.showDesktopChrome}
              />
              <div className="preview-meta">
                <span>2560 × 1440</span>
                <span className="dot" />
                <span>{tweaks.platform === 'windows' ? 'Primary display' : 'All displays'}</span>
              </div>
            </div>

            {/* Color controls */}
            <div className="customize">
              <div className="customize-group">
                <label className="group-label">Colors</label>
                <div className="swatch-row">
                  <SwatchButton value={bg.startsWith('linear') ? '#0a0a0a' : bg} onChange={setBg} label="Background" />
                  <SwatchButton value={fg} onChange={setFg} label="Text" />
                </div>
              </div>

              <div className="customize-group">
                <label className="group-label">Themes</label>
                <div className="preset-grid">
                  {PRESETS.map((p) => {
                    const active = activePresetId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className={active ? 'preset active' : 'preset'}
                        onClick={() => applyPreset(p)}
                      >
                        <span className="preset-swatch" style={{ background: p.bg }}>
                          <span className="preset-letter" style={{ color: p.fg }}>Aa</span>
                        </span>
                        <span className="preset-name">{p.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="customize-group">
                <label className="group-label">Line spacing</label>
                <div className="slider-row">
                  <input
                    type="range"
                    min="1.1"
                    max="2.2"
                    step="0.05"
                    value={lineHeight}
                    onChange={(e) => setLineHeight(Number(e.target.value))}
                  />
                  <span className="slider-val">{lineHeight.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </WindowChrome>

      {/* Toast */}
      <div className={toast ? 'toast show' : 'toast'} aria-live="polite">
        {toast && (
          <>
            <span className="toast-check">
              <Icon.check />
            </span>
            <div>
              <div className="toast-msg">{toast.msg}</div>
              <div className="toast-sub">{toast.sub}</div>
            </div>
          </>
        )}
      </div>

      <TweaksPanel>
        <TweakSection label="Platform" />
        <TweakRadio
          label="OS frame"
          value={tweaks.platform}
          options={[{ value: 'macos', label: 'macOS' }, { value: 'windows', label: 'Windows' }]}
          onChange={(v) => setTweak('platform', v)}
        />
        <TweakRadio
          label="Desktop chrome"
          value={tweaks.showDesktopChrome ? 'on' : 'off'}
          options={[{ value: 'on', label: 'Show' }, { value: 'off', label: 'Hide' }]}
          onChange={(v) => setTweak('showDesktopChrome', v === 'on')}
        />
      </TweaksPanel>
    </div>
  );
}

export default App;
