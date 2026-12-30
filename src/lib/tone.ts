// The visitor picks a gray from 0 to 255. Every other color on the page is worked out from it.
export const LIGHT = 233;
export const DARK = 24;

export const hex = (g: number) => '#' + Math.round(g).toString(16).padStart(2, '0').repeat(3);
const lum = (g: number) => { const c = g / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
export const contrast = (a: number, b: number) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const isDark = (g: number) => contrast(g, 0) < contrast(g, 255);

/**
 * Paints the page, using the saved gray when none is given, and returns the gray used.
 * Base.astro also inlines this function's source in <head> so the page never flashes the
 * wrong color, so it must not use anything from outside itself.
 */
export function paint(gray?: number): number {
  let bg = gray as number;
  if (gray === undefined) {
    bg = 233;
    try { const g = parseInt(localStorage.getItem('tone') || '', 10); if (g >= 0 && g <= 255) bg = g; } catch { /* storage is blocked */ }
  }
  const hx = (g: number) => '#' + Math.round(g).toString(16).padStart(2, '0').repeat(3);
  const lum = (g: number) => { const c = g / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const con = (a: number, b: number) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const dark = con(bg, 0) < con(bg, 255), fg = dark ? 255 : 0, dir = dark ? -1 : 1;
  // the faintest gray that still reads at this contrast
  const tone = (min: number) => { let g = fg; while (g + dir >= 0 && g + dir <= 255 && con(g + dir, bg) >= min) g += dir; return g; };
  const mix = (k: number) => bg + (fg - bg) * k;
  const root = document.documentElement;
  const vars: Record<string, string> = { bg: hx(bg), fg: hx(fg), soft: hx(tone(5.2)), mute: hx(tone(3.2)), line: hx(mix(0.16)), panel: hx(mix(0.08)) };
  for (const k in vars) root.style.setProperty('--' + k, vars[k]);
  root.dataset.mode = dark ? 'dark' : 'light';
  return bg;
}

export function setTone(gray: number) {
  paint(gray);
  try { localStorage.setItem('tone', String(gray)); } catch { /* storage is blocked */ }
  window.dispatchEvent(new CustomEvent('tone', { detail: gray }));
}
