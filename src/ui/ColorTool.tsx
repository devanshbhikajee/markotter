import { useEffect, useState } from 'react';
import { colorFormats, isColor, isColorHistory } from '../lib/colors';
import { readLocal } from '../lib/storage';
import { activeWebTab } from '../lib/page-access';
import { removeFontInspector } from '../lib/font-inspector';
import { Icon } from './Icons';
import s from './App.module.css';

type EyeDropperWindow = Window & {
  EyeDropper?: new () => {
    open: (options?: { signal: AbortSignal }) => Promise<{ sRGBHex: string }>;
  };
};
export function ColorTool({ notify }: { notify: (message: string) => void }) {
  useEffect(() => {
    void activeWebTab()
      .then((tab) =>
        chrome.scripting.executeScript({ target: { tabId: tab.id }, func: removeFontInspector }),
      )
      .catch(() => undefined);
  }, []);
  const [history, setHistory] = useState<string[]>([]);
  const [color, setColor] = useState('');
  const [error, setError] = useState('');
  const [copiedFormat, setCopiedFormat] = useState('');
  const [picking, setPicking] = useState(false);
  useEffect(() => {
    void readLocal('colors', isColorHistory, [])
      .then((values) => {
        setHistory(values);
        setColor(values[0] ?? '');
      })
      .catch(() => setError('Recent colors could not be loaded.'));
  }, []);
  const formats = color ? colorFormats(color) : undefined;
  const pick = () => {
    const NativeEyeDropper = (window as EyeDropperWindow).EyeDropper;
    if (!NativeEyeDropper) {
      setError('Screen color picking is unavailable in this browser.');
      return;
    }
    setError('');
    setPicking(true);
    // Start native selection synchronously in the user gesture, before storage/clipboard work.
    void new NativeEyeDropper()
      .open()
      .then(async ({ sRGBHex }) => {
        if (!isColor(sRGBHex)) throw new Error('Invalid color response.');
        setColor(sRGBHex);
        setCopiedFormat('');
        const next = [
          sRGBHex,
          ...history.filter((value) => value.toLowerCase() !== sRGBHex.toLowerCase()),
        ].slice(0, 12);
        setHistory(next);
        // Preserve the choice even if automatic clipboard access is unavailable.
        try {
          await chrome.storage.local.set({ colors: next });
        } catch {
          setError('Color selected, but history could not be saved.');
        }
        try {
          await navigator.clipboard.writeText(sRGBHex.toUpperCase());
          notify('HEX copied.');
        } catch {
          notify('Color selected. Choose a format below to copy.');
        }
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') notify('Selection cancelled.');
        else setError('Color selection could not start. Try again.');
      })
      .finally(() => setPicking(false));
  };
  return (
    <div className={s.tool}>
      <button className={s.primary} disabled={picking} onClick={pick}>
        <Icon name="color" size={18} />
        {picking ? 'Selecting…' : 'Pick screen color'}
      </button>
      <p className={s.hint}>Click “Pick screen color” first, then choose a color. Esc cancels.</p>
      {formats && (
        <div className={s.colorResult}>
          <div
            className={s.colorSample}
            style={{ backgroundColor: color }}
            aria-label={`Selected color ${formats.HEX}`}
          />
          <div className={s.resultList}>
            {Object.entries(formats).map(([format, value]) => (
              <button
                key={format}
                className={s.resultRow}
                aria-label={`Copy ${format}`}
                onClick={() => {
                  void navigator.clipboard
                    .writeText(value)
                    .then(() => {
                      setCopiedFormat(format);
                      notify(`${format} copied.`);
                    })
                    .catch(() =>
                      setError('Could not copy. Select the value and copy it manually.'),
                    );
                }}
              >
                <span>{format}</span>
                <code>{value}</code>
                <Icon name={copiedFormat === format ? 'check' : 'copy'} size={14} />
              </button>
            ))}
          </div>
        </div>
      )}
      {history.length > 0 && (
        <div>
          <p className={s.label}>Recent colors</p>
          <div className={s.swatches}>
            {history.map((value) => (
              <button
                key={value}
                aria-label={`Select ${value.toUpperCase()}`}
                title={value.toUpperCase()}
                style={{ backgroundColor: value }}
                onClick={() => {
                  setColor(value);
                  setCopiedFormat('');
                }}
              />
            ))}
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className={s.error}>
          {error}
        </p>
      )}
    </div>
  );
}
