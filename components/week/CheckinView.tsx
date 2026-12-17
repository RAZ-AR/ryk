"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { completeStory, deferStory } from "@/app/actions/completion";
import type { Emotion } from "@/generated/prisma/enums";
import type { SelectedStory } from "@/lib/engine/weekly";
import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { Input } from "@/components/Input";
import { PrintArt } from "@/components/PrintArt";
import { SvcLabel } from "@/components/SvcLabel";
import styles from "./WeekSection.module.css";

/*
 * Титры (Flow G, ADR-018): чем кончилась серия. Человек дописывает
 * «Та, где…» и сразу видит обложку. Название сохраняется в Memory.note —
 * оно же потом стоит на полке. Кнопка «Перенесено» равноправна с «Сделано»:
 * перенос — нормальный исход, а не провал.
 */

const EMOTIONS: readonly Emotion[] = ["DELIGHT", "CALM", "PRIDE", "CLOSENESS"];

export function CheckinView({ story }: { story: SelectedStory }) {
  const t = useTranslations("week");

  const [done, setDone] = useState<boolean | null>(null);
  const [emotion, setEmotion] = useState<Emotion | null>(null);
  const [ending, setEnding] = useState("");
  const [failed, setFailed] = useState(false);
  const [saving, startSave] = useTransition();
  const [moving, startMove] = useTransition();

  const title = ending.trim() ? t("episodeTitle", { ending: ending.trim() }) : null;

  const save = () =>
    startSave(async () => {
      setFailed(false);
      // Свежую неделю приносит ответ действия (revalidatePath).
      const res = await completeStory({ emotion, note: title });
      if (!res.ok) setFailed(true);
    });

  const move = () =>
    startMove(async () => {
      setFailed(false);
      const res = await deferStory();
      if (!res.ok) setFailed(true);
    });

  return (
    <div className={styles.wrap}>
      <SvcLabel tone="pink">{t("checkinKicker")}</SvcLabel>
      <h1 className={styles.moodTitle}>{t("checkinTitle")}</h1>
      <div className={styles.storyName}>{t("checkinQuestion", { story: story.title })}</div>

      <div className={styles.actions}>
        <Button
          variant={done === true ? "grey" : "secondary"}
          className={styles.grow}
          aria-pressed={done === true}
          onClick={() => setDone(true)}
        >
          {t("done")}
        </Button>
        <Button variant="secondary" className={styles.grow} disabled={moving} onClick={move}>
          {t("moved")}
        </Button>
      </div>

      {done ? (
        <>
          <label className={styles.endingField}>
            <SvcLabel tone="muted">{t("endingLabel")}</SvcLabel>
            <Input
              value={ending}
              onChange={(ev) => setEnding(ev.target.value)}
              placeholder={t("endingPlaceholder")}
              maxLength={200}
            />
          </label>

          <div className={styles.cover}>
            <SvcLabel tone="muted">{t("episodeLabel")}</SvcLabel>
            <p className={styles.coverTitle} aria-live="polite">
              {title ?? t("episodeTitle", { ending: t("endingPlaceholder") })}
            </p>
            <div className={styles.coverArt}>
              <PrintArt seed={story.title} shape="flower" ratio={1} />
            </div>
          </div>

          <div className={styles.emotions}>
            <SvcLabel tone="muted">{t("emotionQuestion")}</SvcLabel>
            <div className={styles.chips}>
              {EMOTIONS.map((e) => (
                <Chip key={e} tone="pink" selected={emotion === e} onClick={() => setEmotion(e)}>
                  {t(`emotion.${e}`)}
                </Chip>
              ))}
            </div>
          </div>

          <div className={styles.footerCol}>
            <Button variant="primary" disabled={saving} onClick={save}>
              {saving ? t("savingMemory") : t("saveMemory")}
            </Button>
          </div>
        </>
      ) : null}

      {failed ? (
        <p className={styles.hint} role="alert">
          {t("saveFailed")}
        </p>
      ) : null}
    </div>
  );
}
