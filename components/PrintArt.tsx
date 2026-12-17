import { pickShape, printHash, shapePath, type PrintShape } from "@/lib/ui/print";
import styles from "./PrintArt.module.css";

/**
 * Картинка карточки, листа дня, недели и обложки (ADR-018): две цветные
 * фигуры одна в другой. Форма и цвета — от seed, рендерится на сервере.
 */

const PAIRS = [
  ["var(--ryk-fill-ink)", "var(--ryk-lime)"],
  ["var(--ryk-night)", "var(--ryk-coral)"],
  ["var(--ryk-coral)", "var(--ryk-night)"],
  ["var(--ryk-lime)", "var(--ryk-fill-ink)"],
  ["var(--ryk-orchid)", "var(--ryk-night)"],
];

type Props = {
  seed: string;
  shape?: PrintShape;
  /** Высота / ширина. */
  ratio?: number;
  /** Бледная картинка — для пустых состояний. */
  faint?: boolean;
  className?: string;
};

export function PrintArt({ seed, shape, ratio = 0.75, faint = false, className }: Props) {
  const h = printHash(seed);
  const fig = shape ?? pickShape(seed);
  const [outer, inner] = PAIRS[(h >>> 16) % PAIRS.length];
  const height = Math.round(240 * ratio);
  const radius = Math.min(height / 2 - 6, 104);

  return (
    <svg
      className={[styles.print, faint && styles.faint, className].filter(Boolean).join(" ")}
      viewBox={`-120 ${-height / 2} 240 ${height}`}
      aria-hidden="true"
      focusable="false"
    >
      <g className={styles.outer}>
        <path d={shapePath(fig, radius)} style={{ fill: outer }} />
      </g>
      <g className={styles.inner}>
        <path
          d={shapePath(fig === "glow" ? "flower" : "glow", radius * 0.46)}
          style={{ fill: inner }}
        />
      </g>
    </svg>
  );
}
