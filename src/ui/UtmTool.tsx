import { useEffect, useMemo, useState } from 'react';
import {
  buildCampaignUrl,
  existingCampaign,
  isCampaign,
  UTM_FIELDS,
  type Campaign,
  type Preset,
  type UtmDraft,
} from '../lib/utm';
import { currentPageUrl, readSession, writeSession } from '../lib/storage';
import { Picker } from './Picker';
import { Icon } from './Icons';
import { ToolActions } from './ToolActions';
import s from './App.module.css';

const examples = {
  source: 'e.g. linkedin',
  medium: 'e.g. social',
  campaign: 'e.g. autumn-launch',
  term: 'e.g. marketing-tools',
  content: 'e.g. hero-button',
};

export function UtmTool({
  draft,
  onChange,
  presets,
  onPresetsChange,
  notify,
}: {
  draft: UtmDraft;
  onChange: (value: UtmDraft) => void;
  presets: Preset[];
  onPresetsChange: (value: Preset[]) => Promise<void>;
  notify: (value: string) => void;
}) {
  const [pageUrl, setPageUrl] = useState<string>();
  useEffect(() => {
    void currentPageUrl()
      .then(setPageUrl)
      .catch(() => undefined);
  }, []);
  const [confirmation, setConfirmation] = useState('');
  const [selected, setSelected] = useState('');
  const [saving, setSaving] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState<Campaign[]>([]);
  useEffect(() => {
    let mounted = true;
    void readSession(
      'recent-campaigns',
      (v): v is Campaign[] => Array.isArray(v) && v.length <= 10 && v.every(isCampaign),
    )
      .then((value) => {
        if (mounted && value) setRecent(value);
      })
      .catch(() => {
        if (mounted) setError('Recent campaign values could not be loaded.');
      });
    return () => {
      mounted = false;
    };
  }, []);
  const [showOptional, setShowOptional] = useState(!!(draft.fields.term || draft.fields.content));
  const fingerprint = JSON.stringify(draft);
  const result = useMemo(() => {
    try {
      return { output: buildCampaignUrl(draft) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [draft]);
  const existing = useMemo(() => {
    try {
      return existingCampaign(draft.destination);
    } catch {
      return undefined;
    }
  }, [draft.destination]);
  const blocked =
    !result.output || (result.output.replacesExisting && confirmation !== fingerprint);
  const change = (value: UtmDraft) => {
    setCopied(false);
    setError('');
    onChange(value);
  };
  const savePreset = async (replace: boolean) => {
    const name = presetName.trim();
    if (!name) {
      setError('Give your preset a name first.');
      return;
    }
    if (!replace && presets.length >= 30) {
      setError('You have 30 presets. Remove one before adding another.');
      return;
    }
    setBusy(true);
    const preset = {
      id: replace ? selected : crypto.randomUUID(),
      name,
      fields: { ...draft.fields },
    };
    try {
      await onPresetsChange(
        replace ? presets.map((p) => (p.id === selected ? preset : p)) : [...presets, preset],
      );
      setSelected(preset.id);
      setSaving(false);
      notify(replace ? 'Preset updated.' : 'Preset saved on this device.');
    } catch {
      setError('The preset could not be saved. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={s.tool}>
      <div>
        <div className={s.labelRow}>
          <label className={s.label} htmlFor="destination">
            Destination URL
          </label>
        </div>
        <input
          id="destination"
          type="url"
          value={draft.destination}
          maxLength={8192}
          placeholder="https://your-site.com/something-good"
          aria-describedby="destination-context"
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => change({ ...draft, destination: e.target.value })}
        />
        <p id="destination-context" className={s.destinationHint}>
          {pageUrl && draft.destination === pageUrl
            ? '(current page, editable)'
            : 'Edit this address or paste another URL.'}
        </p>
      </div>
      {existing && existing.keys.length > 0 && (
        <div className={s.warning}>
          <p>
            This URL already has campaign tags{existing.duplicate ? ', including duplicates' : ''}.
          </p>
          <button
            className={s.textButton}
            onClick={() => {
              if (
                existing.keys.some(
                  (k) => existing.fields[k].length > 200 || /\p{Cc}/u.test(existing.fields[k]),
                )
              ) {
                setError(
                  'An existing tag is too long or contains control characters. Enter replacement values below.',
                );
                return;
              }
              change({
                ...draft,
                fields: {
                  ...draft.fields,
                  ...Object.fromEntries(existing.keys.map((k) => [k, existing.fields[k]])),
                },
              });
              notify('Existing tags loaded. Review them before copying.');
            }}
          >
            Load existing tags
          </button>
        </div>
      )}
      <div>
        <div className={s.labelRow}>
          <label className={s.label} htmlFor="preset">
            Preset
          </label>
          <button
            className={s.textButton}
            onClick={() => {
              setPresetName(presets.find((p) => p.id === selected)?.name ?? '');
              setSaving(!saving);
            }}
          >
            Save / edit
          </button>
        </div>
        <Picker
          id="preset"
          label="Preset"
          value={selected}
          options={[
            { value: '', label: 'Custom campaign', detail: 'Enter your own campaign details' },
            ...presets.map((p) => ({
              value: p.id,
              label: p.name,
              detail:
                p.fields.medium === 'offline'
                  ? 'Offline · custom GA4 channel needed'
                  : [p.fields.source, p.fields.medium].filter(Boolean).join(' · '),
            })),
          ]}
          onChange={(value) => {
            setSelected(value);
            const preset = presets.find((p) => p.id === value);
            if (preset)
              change({
                ...draft,
                fields: {
                  ...preset.fields,
                  campaign: preset.fields.campaign || draft.fields.campaign,
                },
              });
          }}
        />
      </div>
      {saving && (
        <div className={s.presetEditor}>
          <label htmlFor="preset-name" className={s.label}>
            Preset name
          </label>
          <input
            id="preset-name"
            maxLength={40}
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="My campaign preset"
          />
          <p className={s.hint}>
            Saves these campaign fields on this device. The destination URL is never included.
          </p>
          <div className={s.actions}>
            <button className={s.secondary} disabled={busy} onClick={() => void savePreset(false)}>
              Save as new
            </button>
            {selected && (
              <>
                <button
                  className={s.secondary}
                  disabled={busy}
                  onClick={() => void savePreset(true)}
                >
                  Update selected
                </button>
                <button
                  className={s.textButton}
                  disabled={busy}
                  onClick={() => {
                    setBusy(true);
                    void onPresetsChange(presets.filter((p) => p.id !== selected))
                      .then(() => {
                        setSelected('');
                        setSaving(false);
                        notify('Preset removed.');
                      })
                      .catch(() => setError('Could not remove this preset.'))
                      .finally(() => setBusy(false));
                  }}
                >
                  Remove
                </button>
              </>
            )}
          </div>
        </div>
      )}
      <div className={`${s.fields} ${s.campaignFields}`}>
        {UTM_FIELDS.filter((field) => showOptional || !['term', 'content'].includes(field)).map(
          (field) => (
            <div key={field} className={field === 'campaign' ? s.wideField : ''}>
              <label className={s.label} htmlFor={`utm-${field}`}>
                {field === 'term'
                  ? 'Paid keyword'
                  : field === 'content'
                    ? 'Link or ad variant'
                    : field.charAt(0).toUpperCase() + field.slice(1)}
                {['term', 'content'].includes(field) && <span>Optional</span>}
              </label>
              <input
                id={`utm-${field}`}
                value={draft.fields[field]}
                maxLength={200}
                list={`recent-${field}`}
                placeholder={examples[field]}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) =>
                  change({ ...draft, fields: { ...draft.fields, [field]: e.target.value } })
                }
              />
              <datalist id={`recent-${field}`}>
                {[...new Set(recent.map((entry) => entry[field]).filter(Boolean))].map((value) => (
                  <option key={value} value={value} />
                ))}
              </datalist>
            </div>
          ),
        )}
      </div>
      <button
        className={s.optionalToggle}
        aria-expanded={showOptional}
        onClick={() => setShowOptional(!showOptional)}
      >
        {showOptional ? '−' : '+'} Advanced tracking <span>Optional</span>
      </button>
      {result.output?.signed && (
        <p className={s.warning}>
          This looks like a signed or private link. Adding campaign tags can break it or expose
          access details. Use a public destination instead.
        </p>
      )}
      {result.output?.replacesExisting && (
        <label className={s.checkbox}>
          <input
            type="checkbox"
            checked={confirmation === fingerprint}
            onChange={(e) => setConfirmation(e.target.checked ? fingerprint : '')}
          />
          Replace the existing campaign tags with these values.
        </label>
      )}
      <div className={s.linkResult}>
        <div className={s.resultHeader}>
          <span className={s.outputLabel}>
            <Icon name="link" size={14} />
            Your campaign link
          </span>
        </div>
        {result.output ? (
          <p className={s.urlPreview} aria-label="Campaign link output">
            {result.output.url}
          </p>
        ) : (
          <p className={s.emptyPreview}>
            {draft.destination && !/^https?:\/\//i.test(draft.destination)
              ? result.error
              : 'Add source, medium, and campaign to build your link.'}
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className={s.error}>
          {error}
        </p>
      )}
      <ToolActions>
        <div className={s.actions}>
          <button
            className={s.primary}
            disabled={blocked}
            onClick={() => {
              if (!result.output || blocked) return;
              void navigator.clipboard
                .writeText(result.output.url)
                .then(() => {
                  setCopied(true);
                  notify('Link copied');
                  const next = [
                    { ...draft.fields },
                    ...recent.filter(
                      (entry) => JSON.stringify(entry) !== JSON.stringify(draft.fields),
                    ),
                  ].slice(0, 10);
                  setRecent(next);
                  void writeSession('recent-campaigns', next).catch(() =>
                    setError('The link was copied, but recent field values could not be saved.'),
                  );
                })
                .catch(() =>
                  setError(
                    'Chrome could not copy the link. Select the preview and copy it manually.',
                  ),
                );
            }}
          >
            <Icon name={copied ? 'check' : 'copy'} size={17} />
            {copied ? 'Copied' : 'Copy link'}
          </button>
        </div>
      </ToolActions>
    </div>
  );
}
