import { encodeQR } from 'qr';

export type QrDraft = { text: string; foreground: string; background: string; size: number };
export const EMPTY_QR: QrDraft = {
  text: '',
  foreground: '#242622',
  background: '#ffffff',
  size: 512,
};
export const isHex = (value: unknown): value is string =>
  typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);

export function rgb(hex: string): [number, number, number] {
  if (!isHex(hex)) throw new Error('Choose a six-digit HEX color.');
  return [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16)) as [number, number, number];
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex)
    .map((v) => v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return r! * 0.2126 + g! * 0.7152 + b! * 0.0722;
}

export function qrMatrix(text: string): boolean[][] {
  if (!text.trim()) throw new Error('Add a URL or text to create a QR code.');
  if (new TextEncoder().encode(text).length > 1800)
    throw new Error('This content is too long. Use less than 1,801 UTF-8 bytes.');
  return encodeQR(text, 'raw', { ecc: 'medium', border: 4, scale: 1 });
}

export function renderQr(
  matrix: boolean[][],
  foreground: string,
  background: string,
  requestedSize: number,
) {
  const fg = luminance(foreground);
  const bg = luminance(background);
  if (fg >= bg || (bg + 0.05) / (fg + 0.05) < 7)
    throw new Error('Choose a darker code and a lighter background for reliable scanning.');
  if (![512, 1024, 2048].includes(requestedSize))
    throw new Error('Choose one of the available export sizes.');
  const modules = matrix.length;
  const scale = Math.ceil(requestedSize / modules);
  const size = scale * modules;
  const path = matrix
    .flatMap((row, y) => row.flatMap((on, x) => (on ? [`M${x},${y}h1v1h-1z`] : [])))
    .join('');
  // Only validated colors and matrix-derived numbers enter SVG. Never embed the input text.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${modules} ${modules}" shape-rendering="crispEdges"><rect width="${modules}" height="${modules}" fill="${background}"/><path d="${path}" fill="${foreground}"/></svg>`;
  return { svg, size, scale, modules, path };
}

export function qrPixels(
  matrix: boolean[][],
  foreground: string,
  background: string,
  scale: number,
): Uint8ClampedArray<ArrayBuffer> {
  const width = matrix.length * scale;
  const data = new Uint8ClampedArray(width * width * 4);
  const dark = rgb(foreground),
    light = rgb(background);
  for (let y = 0; y < width; y++)
    for (let x = 0; x < width; x++) {
      const color = matrix[Math.floor(y / scale)]![Math.floor(x / scale)] ? dark : light;
      const index = (y * width + x) * 4;
      data[index] = color[0];
      data[index + 1] = color[1];
      data[index + 2] = color[2];
      data[index + 3] = 255;
    }
  return data;
}

export function qrPng(
  matrix: boolean[][],
  foreground: string,
  background: string,
  scale: number,
): Promise<Blob> {
  const size = matrix.length * scale;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return Promise.reject(new Error('Your browser could not create the PNG. Try SVG.'));
  // Paint integer-aligned module runs directly. Building a full RGBA array for
  // print sizes allocates ~17 MB and loops over millions of pixels on the UI thread.
  rgb(foreground);
  rgb(background);
  context.fillStyle = background;
  context.fillRect(0, 0, size, size);
  context.fillStyle = foreground;
  for (let y = 0; y < matrix.length; y++) {
    const row = matrix[y]!;
    for (let x = 0; x < row.length; x++) {
      if (!row[x]) continue;
      const start = x;
      while (x + 1 < row.length && row[x + 1]) x++;
      context.fillRect(start * scale, y * scale, (x - start + 1) * scale, scale);
    }
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('PNG export failed. Try SVG.'))),
      'image/png',
    ),
  );
}

export function isQrDraft(value: unknown): value is QrDraft {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.text === 'string' &&
    v.text.length <= 8192 &&
    isHex(v.foreground) &&
    isHex(v.background) &&
    [512, 1024, 2048].includes(v.size as number)
  );
}
