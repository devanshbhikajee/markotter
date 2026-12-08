export const UTM_FIELDS = ['source', 'medium', 'campaign', 'term', 'content'] as const;
export type UtmField = (typeof UTM_FIELDS)[number];
export type Campaign = Record<UtmField, string>;
export const EMPTY_CAMPAIGN: Campaign = {
  source: '',
  medium: '',
  campaign: '',
  term: '',
  content: '',
};
export type UtmDraft = { destination: string; fields: Campaign };
export type Preset = { id: string; name: string; fields: Campaign };

export const STARTER_PRESETS: Preset[] = [
  {
    id: 'linkedin-organic',
    name: 'LinkedIn organic',
    fields: { ...EMPTY_CAMPAIGN, source: 'linkedin', medium: 'social' },
  },
  {
    id: 'linkedin-paid',
    name: 'LinkedIn paid',
    fields: { ...EMPTY_CAMPAIGN, source: 'linkedin', medium: 'paid_social' },
  },
  {
    id: 'newsletter',
    name: 'Newsletter',
    fields: { ...EMPTY_CAMPAIGN, source: 'newsletter', medium: 'email' },
  },
  {
    id: 'email',
    name: 'Email campaign',
    fields: { ...EMPTY_CAMPAIGN, source: 'email', medium: 'email' },
  },
  { id: 'event', name: 'Event', fields: { ...EMPTY_CAMPAIGN, source: 'event', medium: 'offline' } },
];

export function destinationUrl(value: string): URL {
  const input = value.trim();
  if (input.length > 8192) throw new Error('Use a destination URL shorter than 8,192 characters.');
  if (!/^https?:\/\//i.test(input))
    throw new Error('Enter a full URL starting with https:// or http://.');
  if (/[\p{Cc}\s]/u.test(input))
    throw new Error('Remove spaces or control characters from the URL.');
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new Error('This URL does not look complete. Check the address.');
  }
  if (!url.hostname || url.username || url.password)
    throw new Error('Use a web URL without embedded login details.');
  return url;
}

function decodeKey(part: string): string {
  try {
    return decodeURIComponent(part.split('=')[0]!.replace(/\+/g, ' ')).toLowerCase();
  } catch {
    return '';
  }
}

export function existingCampaign(destination: string): {
  fields: Campaign;
  keys: UtmField[];
  duplicate: boolean;
} {
  const url = destinationUrl(destination);
  const fields = { ...EMPTY_CAMPAIGN };
  const keys: UtmField[] = [];
  let duplicate = false;
  for (const [key, value] of url.searchParams) {
    const field = key.toLowerCase().replace(/^utm_/, '') as UtmField;
    if (!key.toLowerCase().startsWith('utm_') || !UTM_FIELDS.includes(field)) continue;
    if (keys.includes(field)) duplicate = true;
    else {
      keys.push(field);
      fields[field] = value;
    }
  }
  return { fields, keys, duplicate };
}

export function buildCampaignUrl(draft: UtmDraft): {
  url: string;
  replacesExisting: boolean;
  signed: boolean;
} {
  const url = destinationUrl(draft.destination);
  const fields = Object.fromEntries(UTM_FIELDS.map((f) => [f, draft.fields[f].trim()])) as Campaign;
  for (const field of UTM_FIELDS) {
    if (['source', 'medium', 'campaign'].includes(field) && !fields[field])
      throw new Error(`Add a ${field} to build your link.`);
    if (fields[field].length > 200 || /\p{Cc}/u.test(fields[field]))
      throw new Error(`Keep ${field} under 201 characters, without line breaks.`);
  }
  const existing = existingCampaign(draft.destination);
  const replacesExisting =
    existing.duplicate || existing.keys.some((key) => existing.fields[key] !== fields[key]);
  // Preserve the exact bytes of unrelated parameters, including +, %20, repeats, and bare keys.
  const unrelated = url.search
    .slice(1)
    .split('&')
    .filter((part) => !UTM_FIELDS.some((f) => decodeKey(part) === `utm_${f}`));
  const campaign = UTM_FIELDS.filter((f) => fields[f]).map(
    (f) => `utm_${f}=${encodeURIComponent(fields[f])}`,
  );
  const query = [...(url.search ? unrelated : []), ...campaign].join('&');
  const base = url.href.split('#')[0]!.split('?')[0]!;
  const signed = [...url.searchParams.keys()].some((key) =>
    /signature|^sig$|^token$|^access_token$|^auth$|^x-amz-/i.test(key),
  );
  return { url: `${base}?${query}${url.hash}`, replacesExisting, signed };
}

export function isCampaign(value: unknown): value is Campaign {
  return (
    typeof value === 'object' &&
    value !== null &&
    UTM_FIELDS.every((field) => {
      const v = (value as Record<string, unknown>)[field];
      return typeof v === 'string' && v.length <= 200 && !/\p{Cc}/u.test(v);
    })
  );
}

export function isUtmDraft(value: unknown): value is UtmDraft {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.destination === 'string' && v.destination.length <= 8192 && isCampaign(v.fields);
}

export function isPresets(value: unknown): value is Preset[] {
  return (
    Array.isArray(value) &&
    value.length <= 30 &&
    value.every((v: unknown) => {
      if (typeof v !== 'object' || v === null) return false;
      const p = v as Record<string, unknown>;
      return (
        typeof p.id === 'string' &&
        /^[a-zA-Z0-9-]{1,50}$/.test(p.id) &&
        typeof p.name === 'string' &&
        p.name.trim().length > 0 &&
        p.name.length <= 40 &&
        isCampaign(p.fields)
      );
    }) &&
    new Set(value.map((p: Preset) => p.id)).size === value.length
  );
}
