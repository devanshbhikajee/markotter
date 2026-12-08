import { useMemo, useState } from 'react';
import { EMPTY_QR, qrMatrix, qrPng, renderQr, type QrDraft } from '../lib/qr';
import { download } from '../lib/storage';
import { Icon } from './Icons';
import { ToolActions } from './ToolActions';
import s from './App.module.css';

export function QrTool({
  draft,
  onChange,
  notify,
}: {
  draft: QrDraft;
  onChange: (value: QrDraft) => void;
  notify: (value: string) => void;
}) {
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [exported, setExported] = useState(false);
  const [busy, setBusy] = useState(false);
  const matrixResult = useMemo(() => {
    try {
      // The URL parser silently drops inner tabs and newlines, so check the exact text the QR will encode.
      const text = draft.text.trim();
      if (/[\p{Cc}\s]/u.test(text))
        throw new Error('Remove spaces or control characters from the URL.');
      const url = new URL(text);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
        throw new Error('Enter a public http:// or https:// URL.');
      return { matrix: qrMatrix(text) };
    } catch (e) {
      return {
        error: draft.text
          ? (e as Error).message.includes('Invalid URL')
            ? 'Enter a complete URL, starting with https://.'
            : (e as Error).message
          : 'Enter a URL to preview your QR code.',
      };
    }
  }, [draft.text]);
  const rendered = useMemo(() => {
    try {
      if (!matrixResult.matrix) return;
      return renderQr(matrixResult.matrix, EMPTY_QR.foreground, EMPTY_QR.background, draft.size);
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [matrixResult, draft.size]);
  const output = rendered && 'svg' in rendered ? rendered : undefined;
  const change = (value: QrDraft) => {
    setError('');
    setCopied(false);
    setExported(false);
    onChange(value);
  };
  const png = () =>
    qrPng(matrixResult.matrix!, EMPTY_QR.foreground, EMPTY_QR.background, output!.scale);
  const exportPng = () => {
    if (!output) return;
    setBusy(true);
    void png()
      .then((blob) => {
        download(blob, 'markotter-qr.png');
        setExported(true);
        notify('PNG download started.');
      })
      .catch(() => setError('PNG export failed. Try again or download SVG.'))
      .finally(() => setBusy(false));
  };
  const canCopy =
    typeof ClipboardItem !== 'undefined' && typeof navigator.clipboard?.write === 'function';

  return (
    <div className={s.tool}>
      <div>
        <div className={s.labelRow}>
          <label className={s.label} htmlFor="qr-content">
            URL
          </label>
        </div>
        <input
          type="url"
          id="qr-content"
          value={draft.text}
          maxLength={8192}
          autoComplete="off"
          spellCheck={false}
          placeholder="https://example.com"
          onChange={(e) => change({ ...draft, text: e.target.value })}
        />
      </div>
      <div className={s.qrStage}>
        <div className={s.qrStageHeader}>
          <span>Your QR code</span>
        </div>
        <div className={s.qrPreview}>
          {output ? (
            <svg
              role="img"
              aria-label="Generated QR code"
              width="210"
              height="210"
              viewBox={`0 0 ${output.modules} ${output.modules}`}
              shapeRendering="crispEdges"
            >
              <rect width={output.modules} height={output.modules} fill={EMPTY_QR.background} />
              <path d={output.path} fill={EMPTY_QR.foreground} />
            </svg>
          ) : (
            <div className={s.qrEmpty}>
              <Icon name="qr" size={48} />
              <p>
                {matrixResult.error ??
                  (rendered && 'error' in rendered
                    ? rendered.error
                    : 'Your QR code will appear here.')}
              </p>
            </div>
          )}
        </div>
        <div className={s.qrStageFooter}>
          <span title={draft.text}>
            {output ? new URL(draft.text).hostname : 'Your link, ready to scan'}
          </span>
          <button
            className={s.copyImage}
            aria-label="Copy image"
            disabled={!output || busy || !canCopy}
            onClick={() => {
              if (!output) return;
              setBusy(true);
              const item = new ClipboardItem({ 'image/png': png() });
              void navigator.clipboard
                .write([item])
                .then(() => {
                  setCopied(true);
                  notify('QR image copied.');
                })
                .catch(() => setError('Could not copy. Download PNG instead.'))
                .finally(() => setBusy(false));
            }}
          >
            <Icon name={copied ? 'check' : 'copy'} size={14} />
            {copied ? 'Copied' : 'Copy image'}
          </button>
        </div>
      </div>
      <fieldset className={s.sizeOptions}>
        <legend>PNG size</legend>
        <div role="radiogroup" aria-label="Export size">
          {[
            { size: 512, label: 'Web', detail: '512 px' },
            { size: 1024, label: 'Slides', detail: '1024 px' },
            { size: 2048, label: 'Print', detail: '2048 px' },
          ].map((option) => (
            <button
              key={option.size}
              role="radio"
              aria-checked={draft.size === option.size}
              tabIndex={draft.size === option.size ? 0 : -1}
              onKeyDown={(event) => {
                if (
                  !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(
                    event.key,
                  )
                )
                  return;
                event.preventDefault();
                const sizes = [512, 1024, 2048];
                const index = sizes.indexOf(draft.size);
                const next =
                  event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? 2
                      : (index + (['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1) + 3) %
                        3;
                change({ ...draft, size: sizes[next]! });
                (event.currentTarget.parentElement?.children[next] as HTMLButtonElement)?.focus();
              }}
              onClick={() => change({ ...draft, size: option.size })}
            >
              <strong>{option.label}</strong>
              <span>{option.detail}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <p className={s.hint}>
        {output ? `${output.size} × ${output.size} px · ` : ''}
        {draft.size === 512
          ? 'For websites and email.'
          : draft.size === 1024
            ? 'For presentations and small print.'
            : 'For larger prints. SVG scales to any size.'}{' '}
        Test before using it.
      </p>
      {error && (
        <p role="alert" className={s.error}>
          {error}
        </p>
      )}
      <ToolActions>
        <div className={s.actions}>
          <button className={s.primary} disabled={!output || busy} onClick={exportPng}>
            <Icon name="download" size={17} />
            {busy ? 'Preparing…' : exported ? 'Download again' : 'Download PNG'}
          </button>
          <button
            className={s.secondary}
            disabled={!output || busy}
            onClick={() => {
              if (output) {
                download(new Blob([output.svg], { type: 'image/svg+xml' }), 'markotter-qr.svg');
                notify('SVG download started.');
              }
            }}
          >
            SVG <Icon name="download" size={15} />
          </button>
        </div>
      </ToolActions>
    </div>
  );
}
