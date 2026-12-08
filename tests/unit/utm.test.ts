import { describe, expect, it } from 'vitest';
import {
  EMPTY_CAMPAIGN,
  buildCampaignUrl,
  destinationUrl,
  existingCampaign,
  isPresets,
  isUtmDraft,
} from '../../src/lib/utm';

const fields = {
  ...EMPTY_CAMPAIGN,
  source: 'LinkedIn',
  medium: 'paid social',
  campaign: 'été & launch',
};
describe('campaign URLs', () => {
  it('encodes campaign fields and keeps unrelated bytes and fragments unchanged', () => {
    const { url } = buildCampaignUrl({
      destination: 'https://example.com/a?x=one+two&x=one%20two&encoded=%2f&bare#section%20one',
      fields,
    });
    expect(url).toBe(
      'https://example.com/a?x=one+two&x=one%20two&encoded=%2f&bare&utm_source=LinkedIn&utm_medium=paid%20social&utm_campaign=%C3%A9t%C3%A9%20%26%20launch#section%20one',
    );
    expect(new URL(url).searchParams.get('utm_campaign')).toBe('été & launch');
  });
  it('requires explicit replacement for changed or duplicate existing tags', () => {
    expect(
      buildCampaignUrl({ destination: 'https://example.com/?utm_source=old&utm_id=keep', fields })
        .replacesExisting,
    ).toBe(true);
    const result = buildCampaignUrl({
      destination: 'https://example.com/?utm_source=LinkedIn&UTM_SOURCE=LinkedIn',
      fields,
    });
    expect(result.replacesExisting).toBe(true);
    expect(new URL(result.url).searchParams.getAll('utm_source')).toEqual(['LinkedIn']);
  });
  it('keeps unknown UTM parameters and imports known fields without losing casing', () => {
    const destination = 'https://example.com/?utm_source=LinkedIn&utm_id=123';
    expect(existingCampaign(destination).fields.source).toBe('LinkedIn');
    expect(buildCampaignUrl({ destination, fields }).url).toContain('utm_id=123');
    expect(buildCampaignUrl({ destination, fields }).replacesExisting).toBe(false);
  });
  it('detects removing a preexisting optional field as a replacement', () => {
    expect(
      buildCampaignUrl({ destination: 'https://example.com/?utm_term=old', fields })
        .replacesExisting,
    ).toBe(true);
  });
  it('requires the chosen three fields and bounds inputs', () => {
    for (const key of ['source', 'medium', 'campaign'])
      expect(() =>
        buildCampaignUrl({ destination: 'https://example.com', fields: { ...fields, [key]: ' ' } }),
      ).toThrow('Add a');
    expect(() =>
      buildCampaignUrl({
        destination: 'https://example.com',
        fields: { ...fields, source: 'a'.repeat(201) },
      }),
    ).toThrow();
  });
  it('flags recognized signed URLs without changing signatures', () => {
    const output = buildCampaignUrl({ destination: 'https://example.com/?sig=a%2Fb%3D', fields });
    expect(output.signed).toBe(true);
    expect(output.url).toContain('sig=a%2Fb%3D');
  });
  it.each([
    'javascript:alert(1)',
    'data:text/html,test',
    'file:///etc/passwd',
    'chrome://settings',
    'https://name:password@example.com/',
    'https://',
    'https://example.com/\npath',
    'https://example.com/a b',
  ])('rejects unsafe or malformed destination %s', (input) =>
    expect(() => destinationUrl(input)).toThrow(),
  );
  it('rejects invalid stored data', () => {
    expect(isUtmDraft({ destination: [], fields })).toBe(false);
    expect(
      isUtmDraft({ destination: 'https://example.com', fields: { ...fields, source: 42 } }),
    ).toBe(false);
    expect(isPresets([{ id: 'x', name: '<img onerror=alert(1)>', fields }])).toBe(true);
    expect(
      isPresets([
        { id: 'x', name: 'A', fields },
        { id: 'x', name: 'B', fields },
      ]),
    ).toBe(false);
  });
});
