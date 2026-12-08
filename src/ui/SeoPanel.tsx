import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collectSeo,
  jumpToHeading,
  headingOutline,
  type HeadingNode,
  type SeoSnapshot,
} from '../lib/seo';
import { pageAccessError, requireInspectionApi } from '../lib/page-access';
import { Icon } from './Icons';
import s from './App.module.css';

export function SeoPanel() {
  const tabId = Number(new URLSearchParams(location.search).get('tab'));
  const [snapshot, setSnapshot] = useState<SeoSnapshot>();
  const [documentId, setDocumentId] = useState('');
  const [inactive, setInactive] = useState(false);
  const [selectedHeading, setSelectedHeading] = useState<number>();
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++generation.current;
    setBusy(true);
    setError('');
    try {
      requireInspectionApi('scripting');
      const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!Number.isInteger(tabId) || tabId <= 0 || active?.id !== tabId)
        throw new Error(
          'Return to the inspected tab. To inspect another page, open Markotter from that tab’s toolbar.',
        );
      const [result] = await chrome.scripting.executeScript({
        target: { tabId },
        func: collectSeo,
      });
      if (request !== generation.current) return;
      if (!result?.result || !result.documentId) throw new Error(pageAccessError());
      setSnapshot(result.result);
      setDocumentId(result.documentId);
      setStale(false);
      setInactive(false);
      setSelectedHeading(undefined);
    } catch (e) {
      if (request === generation.current) {
        setStale(true);
        setError(
          e instanceof Error && e.message.startsWith('Return to') ? e.message : pageAccessError(e),
        );
      }
    } finally {
      if (request === generation.current) setBusy(false);
    }
  }, [tabId]);
  useEffect(() => {
    void refresh();
    const invalidate = () => {
      generation.current++;
      setStale(true);
      setBusy(false);
    };
    const updated = (id: number, change: chrome.tabs.OnUpdatedInfo) => {
      if (id === tabId && (change.status === 'loading' || change.url)) invalidate();
    };
    const removed = (id: number) => {
      if (id === tabId) {
        invalidate();
        setError('The inspected tab has closed. Open Markotter on another webpage.');
      }
    };
    const activated = ({ tabId: activeId }: chrome.tabs.OnActivatedInfo) => {
      setInactive(activeId !== tabId);
      if (activeId !== tabId) {
        generation.current++;
        setBusy(false);
      }
    };
    chrome.tabs.onUpdated.addListener(updated);
    chrome.tabs.onRemoved.addListener(removed);
    chrome.tabs.onActivated.addListener(activated);
    return () => {
      generation.current++;
      chrome.tabs.onUpdated.removeListener(updated);
      chrome.tabs.onRemoved.removeListener(removed);
      chrome.tabs.onActivated.removeListener(activated);
    };
  }, [tabId, refresh]);
  useEffect(() => {
    void chrome.storage.local
      .get('theme')
      .then(({ theme }) => {
        if (typeof theme === 'string' && ['light', 'dark', 'system'].includes(theme))
          document.documentElement.dataset.theme = theme;
      })
      .catch(() => undefined);
  }, []);
  const jump = async (index: number) => {
    if (!snapshot || stale || inactive) return;
    try {
      const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (active?.id !== tabId) throw new Error('Inactive tab');
      const [result] = await chrome.scripting.executeScript({
        target: { tabId, documentIds: [documentId] },
        func: jumpToHeading,
        args: [{ token: snapshot.token, index, url: snapshot.url }],
      });
      if (!result?.result) throw new Error('Stale document');
      setSelectedHeading(index);
    } catch {
      setStale(true);
      setError('The page changed. Refresh the snapshot before navigating headings.');
    }
  };
  const renderOutline = (nodes: HeadingNode[], nested = false) => (
    <ol
      className={nested ? s.headingChildren : s.headingList}
      aria-label={nested ? undefined : 'Heading outline'}
    >
      {nodes.map((h) => (
        <li key={h.index}>
          <button
            disabled={stale || inactive}
            aria-current={selectedHeading === h.index ? 'location' : undefined}
            title={`Go to ${h.text || 'heading'}`}
            onClick={() => void jump(h.index)}
          >
            <span className={s.headingLevel} data-level={h.level}>
              H{h.level}
              {h.skipped.length > 0 && (
                <i
                  className={s.levelWarning}
                  title={`Skipped ${h.skipped.map((level) => `H${level}`).join(', ')}`}
                />
              )}
            </span>
            <span className={s.headingText}>{h.text || '(Empty heading)'}</span>
            <span className={s.headingArrow}>
              <Icon name="arrow" size={13} />
            </span>
          </button>
          {h.children.length > 0 && renderOutline(h.children, true)}
        </li>
      ))}
    </ol>
  );
  return (
    <div className={s.seoPanel}>
      <header className={s.panelHeader}>
        <h1>SEO check</h1>
        <button className={s.secondary} onClick={() => void refresh()} disabled={busy}>
          {busy ? 'Inspecting…' : 'Refresh'}
        </button>
      </header>

      {error && (
        <p className={s.error} role="alert">
          {error}
        </p>
      )}
      {(stale || inactive) && snapshot && (
        <p className={s.warning} role="status">
          {inactive
            ? 'Return to the inspected tab to navigate its headings.'
            : 'Page changed. Refresh to inspect the current document.'}
        </p>
      )}
      {snapshot?.limited && (
        <p className={s.warning} role="status">
          Large page: details cover the first 300 headings, 5,000 images and 10,000 links. Totals
          cover the whole page.
        </p>
      )}
      {snapshot && (
        <>
          <section className={s.seoOverview} aria-label="Page metadata">
            <dl className={s.metadata}>
              <div>
                <dt>Title</dt>
                <dd className={s.metaTitle} title={snapshot.title}>
                  {snapshot.title || 'Missing'}
                </dd>
              </div>
              <div>
                <dt>Description</dt>
                <dd className={s.metaDescription} title={snapshot.description}>
                  {snapshot.description || 'Missing'}
                </dd>
              </div>
            </dl>
            <details className={s.metadataMore}>
              <summary>
                <span className={s.metadataPreview} aria-hidden="true">
                  Canonical · Robots · Language · Open Graph
                </span>
                <span className={s.metadataCue}>
                  More metadata <Icon name="chevron" size={14} />
                </span>
              </summary>
              <dl className={s.metadata}>
                {[
                  ['Canonical', snapshot.canonical],
                  ['Robots', snapshot.robots || 'Not declared'],
                  ['Language', snapshot.language],
                  ['OG title', snapshot.ogTitle],
                  ['OG image', snapshot.ogImage],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value || 'Missing'}</dd>
                  </div>
                ))}
              </dl>
            </details>
          </section>
          <section className={s.seoSection}>
            <h2>
              Headings <span>{snapshot.headings.length}</span>
            </h2>
            <p className={s.jumpHint}>Click a heading to jump to it on the page.</p>
            {snapshot.headings.length ? (
              renderOutline(headingOutline(snapshot.headings))
            ) : (
              <p className={s.hint}>No headings found.</p>
            )}
          </section>
          <section className={s.seoSection}>
            <h2>Images & links</h2>
            <p>
              {snapshot.images.total} images · {snapshot.images.missingAlt} missing alt ·{' '}
              {snapshot.images.emptyAlt} empty alt
            </p>
            <p>
              {snapshot.links.total} links · {snapshot.links.internal} internal ·{' '}
              {snapshot.links.external} external
            </p>
          </section>
        </>
      )}
    </div>
  );
}
