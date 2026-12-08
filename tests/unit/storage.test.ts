import { describe, expect, it } from 'vitest';
import { SESSION_TTL, unwrapSession } from '../../src/lib/storage';

const isString = (v: unknown): v is string => typeof v === 'string';
describe('session boundaries', () => {
  it('restores a valid draft and rejects expired or corrupt envelopes', () => {
    const now = 10000;
    const valid = { version: 1, value: 'draft', expiresAt: now + SESSION_TTL };
    expect(unwrapSession(valid, isString, now)).toBe('draft');
    expect(unwrapSession(valid, isString, valid.expiresAt)).toBeUndefined();
    for (const value of [
      null,
      [],
      {},
      { ...valid, version: 2 },
      { ...valid, value: 2 },
      { ...valid, expiresAt: Infinity },
      { ...valid, expiresAt: now + SESSION_TTL + 1 },
    ])
      expect(unwrapSession(value, isString, now)).toBeUndefined();
  });
});
