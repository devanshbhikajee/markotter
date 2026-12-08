export const isColor = (value: unknown): value is string =>
  typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
export const isColorHistory = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length <= 12 && value.every(isColor);
export function colorFormats(hex: string) {
  if (!isColor(hex)) throw new Error('Invalid HEX color.');
  const [r, g, b] = [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16));
  const values = [r!, g!, b!].map((n) => n / 255);
  const max = Math.max(...values),
    min = Math.min(...values),
    delta = max - min;
  const light = (max + min) / 2;
  let hue = 0;
  if (delta) {
    if (max === values[0]) hue = ((values[1]! - values[2]!) / delta) % 6;
    else if (max === values[1]) hue = (values[2]! - values[0]!) / delta + 2;
    else hue = (values[0]! - values[1]!) / delta + 4;
    hue = (hue * 60 + 360) % 360;
  }
  const saturation = delta ? delta / (1 - Math.abs(2 * light - 1)) : 0;
  return {
    HEX: hex.toUpperCase(),
    RGB: `rgb(${r}, ${g}, ${b})`,
    HSL: `hsl(${Math.round(hue)}, ${Math.round(saturation * 100)}%, ${Math.round(light * 100)}%)`,
  };
}
