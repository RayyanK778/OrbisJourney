// Territory colors. Each entity keeps one color in every year, so a state stays
// recognizable as its borders change. Lower confidence mixes the color toward the land,
// so uncertain territories look lighter (blueprint section 5.3).
import type { Confidence } from '../../../shared/schema.ts';

export const LAND = '#ddd2b6';

/** FNV-1a: a small, fast string hash with well-spread bits. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)].map(v => Math.round(v * 255)) as [number, number, number];
}

const hex = (rgb: number[]) => `#${rgb.map(v => v.toString(16).padStart(2, '0')).join('')}`;
const parseHex = (color: string) => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));

/** How far each confidence level is mixed toward the land color. */
const FADE: Record<Confidence, number> = { 1: 0.38, 2: 0.18, 3: 0 };

export function entityColor(entityId: string, confidence: Confidence): string {
  const h = hash(entityId);
  const hue = h % 360;
  const saturation = 0.34 + ((h >>> 9) % 20) / 100; // 0.34–0.53
  const lightness = 0.56 + ((h >>> 17) % 12) / 100; // 0.56–0.67
  const base = hslToRgb(hue, saturation, lightness);
  const land = parseHex(LAND);
  const t = FADE[confidence];
  return hex(base.map((v, i) => Math.round(v + (land[i]! - v) * t)));
}
