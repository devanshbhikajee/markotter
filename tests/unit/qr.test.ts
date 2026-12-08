import { describe, expect, it } from 'vitest';
import jsQR from 'jsqr';
import { isQrDraft, qrMatrix, qrPixels, renderQr } from '../../src/lib/qr';

describe('QR generation', () => {
  it.each([
    'https://example.com/?utm_campaign=autumn%20launch#top',
    'Bonjour, 世界 🌿',
    '<svg onload="alert(1)">',
  ])('round-trips its exact payload through an independent decoder: %s', (text) => {
    const matrix = qrMatrix(text);
    const pixels = qrPixels(matrix, '#242622', '#ffffff', 8);
    const decoded = jsQR(pixels, matrix.length * 8, matrix.length * 8);
    expect(decoded?.data).toBe(text);
  });
  it('protects a four-module quiet zone and exports integer module sizes', () => {
    const matrix = qrMatrix('hello');
    expect(
      matrix
        .slice(0, 4)
        .flat()
        .every((v) => !v),
    ).toBe(true);
    expect(
      matrix
        .slice(-4)
        .flat()
        .every((v) => !v),
    ).toBe(true);
    expect(matrix.every((row) => [...row.slice(0, 4), ...row.slice(-4)].every((v) => !v))).toBe(
      true,
    );
    const rendered = renderQr(matrix, '#000000', '#ffffff', 512);
    expect(rendered.size % matrix.length).toBe(0);
    expect(rendered.size).toBeGreaterThanOrEqual(512);
  });
  it('prevents input injection into SVG and rejects invalid colors', () => {
    const matrix = qrMatrix('<svg onload="alert(1)">');
    expect(renderQr(matrix, '#000000', '#ffffff', 512).svg).not.toContain('onload');
    expect(() => renderQr(matrix, 'red" onload="x', '#ffffff', 512)).toThrow();
  });
  it('rejects low contrast, inverted colors, and excess content', () => {
    const matrix = qrMatrix('test');
    expect(() => renderQr(matrix, '#cccccc', '#ffffff', 512)).toThrow();
    expect(() => renderQr(matrix, '#ffffff', '#000000', 512)).toThrow();
    expect(() => qrMatrix('')).toThrow();
    expect(() => qrMatrix('界'.repeat(601))).toThrow();
    expect(isQrDraft({ text: 42 })).toBe(false);
  });
});
