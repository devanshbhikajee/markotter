import { describe, expect, it } from 'vitest';
import { colorFormats, isColorHistory } from '../../src/lib/colors';
describe('color formats', () => {
  it('handles primary colors, grayscale, and hue wrapping', () => {
    expect(colorFormats('#ff0000')).toEqual({
      HEX: '#FF0000',
      RGB: 'rgb(255, 0, 0)',
      HSL: 'hsl(0, 100%, 50%)',
    });
    expect(colorFormats('#00ff00').HSL).toBe('hsl(120, 100%, 50%)');
    expect(colorFormats('#0000ff').HSL).toBe('hsl(240, 100%, 50%)');
    expect(colorFormats('#ff00ff').HSL).toBe('hsl(300, 100%, 50%)');
    expect(colorFormats('#ffffff').HSL).toBe('hsl(0, 0%, 100%)');
    expect(colorFormats('#000000').HSL).toBe('hsl(0, 0%, 0%)');
  });
  it('rejects corrupted or excessive history', () => {
    expect(isColorHistory(['#ffffff'])).toBe(true);
    expect(isColorHistory(['red'])).toBe(false);
    expect(isColorHistory(Array(13).fill('#ffffff'))).toBe(false);
    expect(() => colorFormats('url(secret)')).toThrow();
  });
});
