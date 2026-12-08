import { useEffect, useRef, useState } from 'react';
import {
  EMPTY_CAMPAIGN,
  STARTER_PRESETS,
  isPresets,
  isUtmDraft,
  type Preset,
  type UtmDraft,
} from '../lib/utm';
import { EMPTY_QR, isQrDraft, type QrDraft } from '../lib/qr';
import { clearSavedData, currentPageUrl, unwrapSession, writeSession } from '../lib/storage';
import { Icon } from './Icons';
import { Brand } from './Brand';
import { ToolGlyph } from './ToolGlyph';
import { Feedback } from './Feedback';
import { UtmTool } from './UtmTool';
import { ColorTool } from './ColorTool';
import { installFontInspector } from '../lib/font-inspector';
import { activeWebTab, pageAccessError, requireInspectionApi } from '../lib/page-access';
import { Picker } from './Picker';
import { QrTool } from './QrTool';
import s from './App.module.css';

type Screen = 'home' | 'utm' | 'qr' | 'color' | 'font' | 'settings';
type Theme = 'system' | 'light' | 'dark';
const isScreen = (v: unknown): v is Screen =>
  ['home', 'utm', 'qr', 'color', 'font'].includes(v as string);
const isTheme = (v: unknown): v is Theme => ['system', 'light', 'dark'].includes(v as string);

export function App() {
  const [inspectionTab, setInspectionTab] = useState<number>();
  const [inspecting, setInspecting] = useState(false);
  const [screen, setScreen] = useState<Screen>('home');
  const [utm, setUtm] = useState<UtmDraft>({ destination: '', fields: { ...EMPTY_CAMPAIGN } });
  const [qr, setQr] = useState<QrDraft>({ ...EMPTY_QR });
  const [presets, setPresets] = useState<Preset[]>(STARTER_PRESETS);
  const [theme, setTheme] = useState<Theme>('system');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [noticeId, setNoticeId] = useState(0);
  const [clearConfirm, setClearConfirm] = useState(false);
  const [clearing, setClearing] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const lastTool = useRef<Screen>('home');
  const lastScreen = useRef<Screen>('home');
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    void activeWebTab()
      .then(async (tab) => {
        requireInspectionApi('sidePanel');
        await chrome.sidePanel.setOptions({
          tabId: tab.id,
          path: `sidepanel.html?tab=${tab.id}`,
          enabled: true,
        });
        setInspectionTab(tab.id);
      })
      .catch(() => undefined);
  }, []);
  const startFonts = () => {
    setInspecting(true);
    setError('');
    void Promise.resolve()
      .then(() => {
        requireInspectionApi('scripting');
        return activeWebTab();
      })
      .then((tab) =>
        chrome.scripting.executeScript({ target: { tabId: tab.id }, func: installFontInspector }),
      )
      .then(() => window.close())
      .catch((error: unknown) => setError(pageAccessError(error)))
      .finally(() => setInspecting(false));
  };
  const openSeo = () => {
    try {
      requireInspectionApi('sidePanel');
      requireInspectionApi('scripting');
    } catch (error) {
      setError(pageAccessError(error));
      return;
    }
    if (!inspectionTab) {
      setError(pageAccessError());
      return;
    }
    // Options are prepared on popup load so open stays directly inside the click gesture.
    void chrome.sidePanel
      .open({ tabId: inspectionTab })
      .then(() => window.close())
      .catch(() => setError('Could not open the side panel. Close Markotter and try again.'));
  };
  useEffect(() => {
    let active = true;
    Promise.all([
      chrome.storage.session.get(['utm', 'qr', 'screen']),
      chrome.storage.local.get(['presets', 'theme']),
      currentPageUrl().catch(() => undefined),
    ])
      .then(([session, local, pageUrl]) => {
        if (!active) return;
        const savedUtm = unwrapSession(session.utm, isUtmDraft);
        const savedQr = unwrapSession(session.qr, isQrDraft);
        const savedScreen = unwrapSession(session.screen, isScreen);
        const expired = Object.entries({ utm: savedUtm, qr: savedQr, screen: savedScreen })
          .filter(([key, value]) => session[key] !== undefined && value === undefined)
          .map(([key]) => key);
        if (expired.length) void chrome.storage.session.remove(expired).catch(() => undefined);
        setUtm(savedUtm ?? { destination: pageUrl ?? '', fields: { ...EMPTY_CAMPAIGN } });
        setQr(savedQr ?? { ...EMPTY_QR, text: pageUrl ?? '' });
        setScreen(savedScreen ?? 'home');
        setPresets(isPresets(local.presets) ? local.presets : STARTER_PRESETS);
        setTheme(isTheme(local.theme) ? local.theme : 'system');
        setReady(true);
      })
      .catch(() => {
        if (active) {
          setError('Saved data could not be loaded. Reopen Markotter to try again.');
          setReady(true);
        }
      });
    return () => {
      active = false;
      clearTimeout(noticeTimer.current);
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    if (!ready) return;
    if (screen === 'home')
      document
        .getElementById(
          lastScreen.current !== 'home' ? `launch-${lastTool.current}` : 'markotter-app',
        )
        ?.focus();
    else heading.current?.focus();
    lastScreen.current = screen;
  }, [screen, ready]);

  const notify = (message: string) => {
    clearTimeout(noticeTimer.current);
    setStatus(message);
    setNoticeId((value) => value + 1);
    noticeTimer.current = setTimeout(() => setStatus(''), /copied/i.test(message) ? 1800 : 3200);
  };
  const save = (key: string, value: unknown) => {
    void writeSession(key, value).catch(() =>
      setError('This draft could not be saved. Copy it before closing Markotter.'),
    );
  };
  const navigate = (next: Screen) => {
    if (screen !== 'settings') lastTool.current = screen === 'home' ? next : screen;
    setScreen(next);
    setStatus('');
    setClearConfirm(false);
    if (next !== 'settings') save('screen', next);
  };
  const updateUtm = (value: UtmDraft) => {
    setUtm(value);
    save('utm', value);
  };
  const updateQr = (value: QrDraft) => {
    setQr(value);
    save('qr', value);
  };
  const updatePresets = async (value: Preset[]) => {
    if (!isPresets(value)) throw new Error('Use up to 30 presets with names under 41 characters.');
    await chrome.storage.local.set({ presets: value });
    setPresets(value);
  };
  const title = {
    home: 'Tools',
    utm: 'UTM builder',
    qr: 'QR code maker',
    color: 'Color picker',
    font: 'Font finder',
    settings: 'Settings',
  }[screen];

  return (
    <div
      id="markotter-app"
      tabIndex={-1}
      className={s.app}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || event.repeat) return;
        if (event.key === 'Escape' && screen !== 'home') {
          event.preventDefault();
          event.stopPropagation();
          navigate('home');
        }
      }}
    >
      <header className={s.header}>
        <button className={s.wordmark} onClick={() => navigate('home')} aria-label="Markotter home">
          <Brand />
        </button>
        <div className={s.headerRight}>
          <button
            className={`${s.iconButton} ${s.settingsButton}`}
            aria-label="Settings"
            onClick={() => navigate('settings')}
          >
            <Icon name="settings" size={15} />
          </button>
        </div>
      </header>
      <main className={`${s.main} ${screen !== 'home' ? s.compact : ''}`}>
        {error && (
          <div role="alert" className={s.error}>
            {error}
            <button className={s.textButton} onClick={() => setError('')}>
              Dismiss
            </button>
          </div>
        )}
        {!ready ? (
          <p className={s.loading} role="status">
            Opening your tools…
          </p>
        ) : (
          <>
            {screen !== 'home' && (
              <div className={s.navigation}>
                <button
                  className={s.iconButton}
                  aria-label="All tools"
                  onClick={() => navigate('home')}
                >
                  <Icon name="back" size={17} />
                </button>
                <h1 ref={heading} tabIndex={-1}>
                  {title}
                </h1>
              </div>
            )}
            {screen === 'home' && (
              <div className={s.launcher} aria-label="Marketing tools">
                {(
                  [
                    ['color', 'Pick a color', 'Pick any color from your screen'],
                    ['font', 'Find a font', 'Inspect typefaces and text styles'],
                    ['seo', 'Check SEO', 'Check metadata and heading structure'],
                    ['utm', 'Build a UTM link', 'Add tracking tags to a URL'],
                    ['qr', 'Make a QR code', 'Turn a link into a scannable image'],
                  ] as const
                ).map(([tool, action, description]) => (
                  <div key={tool}>
                    {(tool === 'color' || tool === 'utm') && (
                      <h2 className={s.groupLabel}>{tool === 'color' ? 'Inspect' : 'Create'}</h2>
                    )}
                    <button
                      id={`launch-${tool}`}
                      className={s.toolRow}
                      aria-label={action}
                      aria-describedby={`describe-${tool}`}
                      data-tool={tool}
                      onClick={() => (tool === 'seo' ? openSeo() : navigate(tool))}
                    >
                      <ToolGlyph name={tool} />
                      <span className={s.toolCopy}>
                        <strong>{action}</strong>
                        <small id={`describe-${tool}`}>{description}</small>
                      </span>
                      <Icon name="arrow" size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {screen === 'utm' && (
              <UtmTool
                draft={utm}
                onChange={updateUtm}
                presets={presets}
                onPresetsChange={updatePresets}
                notify={notify}
              />
            )}
            {screen === 'color' && <ColorTool notify={notify} />}
            {screen === 'font' && (
              <div className={s.tool}>
                <button className={s.primary} disabled={inspecting} onClick={startFonts}>
                  <Icon name="font" size={17} />
                  {inspecting ? 'Starting…' : 'Inspect page text'}
                </button>
                <p className={s.hint}>
                  Click “Inspect page text”, then hover over text to see its styles.
                </p>
              </div>
            )}
            {screen === 'qr' && <QrTool draft={qr} onChange={updateQr} notify={notify} />}
            {screen === 'settings' && (
              <div className={s.settings}>
                <label className={s.label} htmlFor="theme">
                  Appearance
                </label>
                <Picker
                  id="theme"
                  label="Appearance"
                  value={theme}
                  options={[
                    { value: 'system', label: 'Match your system' },
                    { value: 'light', label: 'Light' },
                    { value: 'dark', label: 'Dark' },
                  ]}
                  onChange={(value) => {
                    const next = value as Theme;
                    setTheme(next);
                    void chrome.storage.local
                      .set({ theme: next })
                      .catch(() => setError('Could not save your appearance preference.'));
                  }}
                />

                <div className={s.infoCard}>
                  <Icon name="shield" />
                  <div>
                    <strong>Your work stays here.</strong>
                    <p>
                      Drafts can be reopened for eight hours during this browser session. Restarting
                      Chrome clears session drafts. Presets and appearance preferences stay on this
                      device.
                    </p>
                    <p>No account, analytics, or page data sent to a server.</p>
                  </div>
                </div>
                <button
                  className={s.secondary}
                  disabled={clearing}
                  onClick={() => setClearConfirm(true)}
                >
                  Clear saved data
                </button>
                {clearConfirm && (
                  <div
                    className={s.warning}
                    role="group"
                    aria-label="Clear saved data confirmation"
                  >
                    <p>Remove your drafts, custom presets, and preferences?</p>
                    <div className={s.actions}>
                      <button
                        className={s.danger}
                        disabled={clearing}
                        onClick={() => {
                          setClearing(true);
                          void clearSavedData()
                            .then(() => {
                              setUtm({ destination: '', fields: { ...EMPTY_CAMPAIGN } });
                              setQr({ ...EMPTY_QR });
                              setPresets(STARTER_PRESETS);
                              setTheme('system');
                              setClearConfirm(false);
                              notify('Saved data cleared.');
                            })
                            .catch(() =>
                              setError('Could not clear all saved data. Please try again.'),
                            )
                            .finally(() => setClearing(false));
                        }}
                      >
                        Clear everything
                      </button>
                      <button
                        className={s.textButton}
                        disabled={clearing}
                        onClick={() => setClearConfirm(false)}
                      >
                        Keep my data
                      </button>
                    </div>
                  </div>
                )}
                <p className={s.finePrint}>Markotter {chrome.runtime.getManifest().version}</p>
              </div>
            )}
          </>
        )}
      </main>
      <div
        id="tool-actions"
        className={s.fixedActions}
        hidden={screen !== 'utm' && screen !== 'qr'}
      />
      <Feedback message={status} noticeId={noticeId} />
    </div>
  );
}
