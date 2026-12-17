"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { MemoryView } from "@/lib/engine/weekly";
import type { YearView } from "@/lib/engine/year";
import { EmptyMark } from "@/components/EmptyMark";
import { SvcLabel } from "@/components/SvcLabel";
import { YearSummary } from "@/components/year/YearSummary";
import { FilmFrame } from "./FilmFrame";
import styles from "./MemorySection.module.css";

/*
 * «Было» — всё прожитое: архив впечатлений (PRD 5.9) и сводка года над ним.
 *
 * Архив — полка серий (ADR-018): каждая неделя — цветная обложка с номером
 * и названием. Пустых ячеек нет: полка заканчивается там, где закончились
 * серии. Нажатие на обложку раскрывает кадр с фото и заметкой.
 *
 * Перенесённая неделя — тоже серия, без вины.
 */

export function MemorySection({
  memories,
  year,
  canAttachPhoto,
}: {
  memories: MemoryView[];
  year: YearView;
  canAttachPhoto: boolean;
}) {
  const t = useTranslations("memory");
  const tWeek = useTranslations("week");

  const lived = memories.filter((m) => !m.deferred).length;
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <div>
          <SvcLabel tone="pink">{t("kicker")}</SvcLabel>
          <div className={styles.heading}>{t("title")}</div>
        </div>
        <span className={styles.count}>{lived}</span>
      </div>
      <p className={styles.subtitle}>{t("subtitle")}</p>

      <YearSummary year={year} />

      {memories.length === 0 ? (
        <div className={styles.empty}>
          <EmptyMark />
          <p>{t("empty")}</p>
        </div>
      ) : (
        <ul className={styles.shelf}>
          {memories.map((m, i) => {
            // Неделя как «26.07» — год в кадре лишний шум.
            const d = new Date(`${m.weekLabel}T12:00:00.000Z`);
            const week = `${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
            const name = m.deferred ? t("deferredCard") : (m.note ?? m.title);
            const open = openId === m.id;

            return (
              <li key={m.id} className={open ? styles.openItem : undefined}>
                <button
                  type="button"
                  className={styles.episode}
                  data-tint={(memories.length - i) % 4}
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : m.id)}
                >
                  <span className={styles.episodeNo}>
                    {t("episode", { n: memories.length - i })} · {week}
                  </span>
                  <span className={styles.episodeName}>{name}</span>
                </button>
                {open && (
                  <FilmFrame
                    id={m.id}
                    date={week}
                    title={m.deferred ? t("deferredCard") : m.title}
                    note={m.note}
                    footnote={
                      m.deferred
                        ? t("willReturn")
                        : (m.companion ?? (m.emotion ? tWeek(`emotion.${m.emotion}`) : t("alone")))
                    }
                    category={m.category}
                    photo={m.photo}
                    deferred={m.deferred}
                    canAttachPhoto={canAttachPhoto}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
