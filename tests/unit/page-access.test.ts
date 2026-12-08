import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  INSPECTION_RELOAD_MESSAGE,
  pageAccessError,
  requireInspectionApi,
} from '../../src/lib/page-access';

afterEach(() => vi.unstubAllGlobals());
describe('inspection setup errors', () => {
  it('identifies old loaded permissions even when files contain the new UI', () => {
    vi.stubGlobal('chrome', {
      runtime: { getManifest: () => ({ permissions: ['activeTab', 'storage'] }) },
    });
    expect(() => requireInspectionApi('scripting')).toThrow(INSPECTION_RELOAD_MESSAGE);
    expect(() => requireInspectionApi('sidePanel')).toThrow(INSPECTION_RELOAD_MESSAGE);
    expect(pageAccessError(new Error(INSPECTION_RELOAD_MESSAGE))).toBe(INSPECTION_RELOAD_MESSAGE);
  });
  it('accepts the updated setup and distinguishes Chrome page-access denial', () => {
    vi.stubGlobal('chrome', {
      runtime: { getManifest: () => ({ permissions: ['scripting', 'sidePanel'] }) },
      scripting: {},
      sidePanel: {},
    });
    expect(() => requireInspectionApi('scripting')).not.toThrow();
    expect(() => requireInspectionApi('sidePanel')).not.toThrow();
    expect(pageAccessError(new Error('Cannot access contents of url'))).toContain(
      'not granted access',
    );
    expect(pageAccessError(new Error('Unexpected result'))).not.toContain('cannot be inspected');
  });
});
