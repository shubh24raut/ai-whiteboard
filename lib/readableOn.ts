/** How bright a colour looks, from 0 (black) to 1 (white). */
function brightness(hex: string) {
  const digits = hex.trim().replace("#", "");
  const full = digits.length < 6 ? digits.replace(/./g, "$&$&") : digits;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const part = parseInt(full.slice(i, i + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const MIN_CONTRAST = 3;

/** `color`, or black or white when that can't be read on `background`. */
export function readableOn(color: string, background: string) {
  const behind = brightness(background);
  const contrast = (of: number) =>
    (Math.max(of, behind) + 0.05) / (Math.min(of, behind) + 0.05);
  if (color && contrast(brightness(color)) >= MIN_CONTRAST) return color;
  return contrast(1) > contrast(brightness("#1e1e1e")) ? "#ffffff" : "#1e1e1e";
}
