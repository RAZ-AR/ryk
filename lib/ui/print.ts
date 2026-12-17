/*
 * Фигура карточки (ADR-018): цветная «печенька» из библиотеки форм.
 * Детерминированно: у одной карточки одна и та же картинка навсегда,
 * на сервере и в браузере.
 */

export const PRINT_SHAPES = ["flower", "heart", "halo", "rings", "rays", "wave", "glow"] as const;
export type PrintShape = (typeof PRINT_SHAPES)[number];

/** FNV-1a: короткий стабильный хеш строки. */
export function printHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function pickShape(seed: string): PrintShape {
  return PRINT_SHAPES[(printHash(seed) >>> 8) % PRINT_SHAPES.length];
}

/** Число лепестков и их глубина. */
const PETALS: Record<PrintShape, [number, number]> = {
  flower: [8, 0.26],
  heart: [5, 0.18],
  halo: [3, 0.1],
  rings: [6, 0.13],
  rays: [14, 0.3],
  wave: [4, 0.17],
  glow: [12, 0.07],
};

/** Замкнутый контур r(θ) = 1 + depth·cos(kθ), вписанный в круг радиуса `radius`. */
export function shapePath(shape: PrintShape, radius: number): string {
  const [k, depth] = PETALS[shape];
  const points: string[] = [];
  for (let i = 0; i < 180; i += 1) {
    const a = (i / 180) * 2 * Math.PI;
    const r = (radius * (1 + depth * Math.cos(k * a))) / (1 + depth);
    // Округление: Math.cos в Node и в браузере может разойтись в последнем знаке.
    points.push(`${(r * Math.sin(a)).toFixed(1)} ${(-r * Math.cos(a)).toFixed(1)}`);
  }
  return `M${points.join("L")}Z`;
}
