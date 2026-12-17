"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { DEFAULT_LOCALE, isAppLocale } from "@/lib/i18n/locale";
import { localizeCity } from "@/lib/i18n/city";
import { CITIES } from "@/lib/cities";
import { CURRENCIES, convert, roundNice } from "@/lib/money";
import { Select } from "@/components/Select";
import { useMoney } from "@/components/money/usePrice";
import { printHash } from "@/lib/ui/print";
import { addWish, analyzeWish, realizeWish } from "@/app/actions/wishes";
import type { LifeCategory, WishStatus } from "@/generated/prisma/enums";
import type { StructuredWish } from "@/lib/ai/structureWish";
import { Button } from "@/components/Button";
import { HandNote } from "@/components/HandNote";
import { EmptyMark } from "@/components/EmptyMark";
import { SvcLabel } from "@/components/SvcLabel";
import { WishSchedule } from "./WishSchedule";
import styles from "./Wishlist.module.css";

export type WishView = {
  id: string;
  text: string;
  category: LifeCategory | null;
  budget: number | null;
  /** Валюта бюджета; null у старых желаний — динары. */
  currency: string | null;
  /** Где хочется прожить; null — где угодно. */
  city: string | null;
  status: WishStatus;
  /** Стало историей этой недели — тогда «сделано» идёт через чек-ин. */
  isWeekStory: boolean;
  /** Назначенный день `YYYY-MM-DD`, если он выбран. */
  plannedFor: string | null;
};

type Timing = "SOON" | "THIS_MONTH" | "SOMEDAY";

export function Wishlist({
  wishes,
  onOpenWeek,
  onGather,
}: {
  onGather: () => void;
  wishes: WishView[];
  /** Желание уже стало историей недели — «сделано» ведёт в чек-ин туда. */
  onOpenWeek: () => void;
}) {
  const t = useTranslations("wishes");
  const tCat = useTranslations("categories");
  // Разделитель разрядов свой у каждого языка: 2 200 / 2,200 / 2.200.
  const locale = useLocale();
  const appLocale = isAppLocale(locale) ? locale : DEFAULT_LOCALE;
  const money = useMoney();

  const [mode, setMode] = useState<"list" | "add">("list");
  /** Открытая шторка «Когда» — id желания. */
  const [scheduling, setScheduling] = useState<WishView | null>(null);
  /** Желание, у которого сейчас играет отрыв корешка. */
  const [tearing, setTearing] = useState<string | null>(null);
  const [realizing, startRealize] = useTransition();
  const [text, setText] = useState("");
  const [structured, setStructured] = useState<StructuredWish | null>(null);
  const [wishCurrency, setWishCurrency] = useState<string>(money.display);
  const [wishCity, setWishCity] = useState("");
  const [analyzing, startAnalyze] = useTransition();
  const [saving, startSave] = useTransition();

  const timingLabel = (timing: Timing) =>
    timing === "SOON"
      ? t("timingSOON")
      : timing === "THIS_MONTH"
        ? t("timingTHIS_MONTH")
        : t("timingSOMEDAY");

  /** Назначенный день на билетный лад: «ср · 12». */
  const dayLabel = (iso: string) => {
    const d = new Date(`${iso}T12:00:00.000Z`);
    const weekday = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
    return `${t(`weekday.${weekday}`)} · ${d.getUTCDate()}`;
  };

  // Бюджет желания — число человека: показываем его как есть, а рядом «≈» в валюте показа.
  const budgetLabel = (budget: number | null, currency: string | null) =>
    budget ? money.price(budget, currency ?? "RSD", true) : t("budgetUnknown");

  /*
   * «Случилось». Отрыв корешка играется до запроса, а не после: ждать
   * сервер, глядя в неподвижную строку, незачем — тот же приём, что при
   * свайпе в колоде. Свежий список приносит ответ действия (revalidatePath);
   * если запрос упадёт, строка просто вернётся на место — это честнее,
   * чем блокировать интерфейс на время сети.
   */
  const runRealize = (wishId: string) => {
    setTearing(wishId);
    startRealize(async () => {
      await new Promise((r) => setTimeout(r, 320));
      await realizeWish(wishId);
      setTearing(null);
    });
  };

  const resetAdd = () => {
    setMode("list");
    setText("");
    setStructured(null);
  };

  const runAnalyze = () =>
    startAnalyze(async () => {
      const res = await analyzeWish(text);
      if (res.ok) {
        setStructured(res.structured);
        setWishCurrency(res.currency);
        setWishCity("");
      }
    });

  const runSave = () =>
    startSave(async () => {
      if (!structured) return;
      const res = await addWish(text, structured, {
        currency: wishCurrency,
        cityId: wishCity || null,
      });
      if (res.ok) resetAdd();
    });

  // ─────────────── Add view ───────────────
  if (mode === "add") {
    return (
      <div className={styles.wrap}>
        <SvcLabel tone="pink">{t("title")}</SvcLabel>
        <h1 className={styles.addTitle}>{t("addTitle")}</h1>

        <textarea
          className={styles.textarea}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setStructured(null);
          }}
          placeholder={t("placeholder")}
          maxLength={500}
        />

        {structured ? (
          <div className={styles.understood}>
            <SvcLabel tone="muted">{t("understood")}</SvcLabel>
            <div className={styles.rows}>
              <div className={styles.understoodRow}>
                <SvcLabel tone="muted">{t("categoryLabel")}</SvcLabel>
                <span className={styles.valuePink}>{tCat(structured.category)}</span>
              </div>
              <div className={styles.understoodRow}>
                <SvcLabel tone="muted">{t("budgetLabel")}</SvcLabel>
                <span className={styles.value}>{budgetLabel(structured.budget, wishCurrency)}</span>
              </div>
              <div className={styles.understoodRow}>
                <SvcLabel tone="muted">{t("currencyLabel")}</SvcLabel>
                <Select
                  className={styles.inlineSelect}
                  value={wishCurrency}
                  onChange={(e) => {
                    const next = e.target.value;
                    // Сумма та же по смыслу — пересчитываем, а не переименовываем.
                    setStructured((s) =>
                      s && s.budget
                        ? { ...s, budget: roundNice(convert(s.budget, wishCurrency, next)) }
                        : s,
                    );
                    setWishCurrency(next);
                  }}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <div className={styles.understoodRow}>
                <SvcLabel tone="muted">{t("whereLabel")}</SvcLabel>
                <Select
                  className={styles.inlineSelect}
                  value={wishCity}
                  onChange={(e) => setWishCity(e.target.value)}
                >
                  <option value="">{t("whereAny")}</option>
                  {CITIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.names[appLocale]}
                    </option>
                  ))}
                </Select>
              </div>
              <div className={styles.understoodRow}>
                <SvcLabel tone="muted">{t("whenLabel")}</SvcLabel>
                <span className={styles.value}>{timingLabel(structured.timing)}</span>
              </div>
            </div>
            <div style={{ marginTop: 14 }}>
              <HandNote>{t("goodMomentNote")}</HandNote>
            </div>
          </div>
        ) : null}

        <div className={styles.actions}>
          {structured ? (
            <Button variant="primary" disabled={saving} onClick={runSave}>
              {saving ? t("saving") : t("save")}
            </Button>
          ) : (
            <Button
              variant="grey"
              disabled={analyzing || text.trim().length < 3}
              onClick={runAnalyze}
            >
              {analyzing ? t("analyzing") : t("analyze")}
            </Button>
          )}
          <Button variant="ghost" onClick={resetAdd}>
            {t("cancel")}
          </Button>
        </div>
      </div>
    );
  }

  // ─────────────── List view ───────────────
  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <div>
          <SvcLabel tone="pink">{t("title")}</SvcLabel>
          <div className={styles.heading}>{t("heading")}</div>
        </div>
        <span className={styles.count}>{wishes.length}</span>
      </div>

      {wishes.length === 0 ? (
        <div className={styles.empty}>
          <EmptyMark />
          <p>{t("empty")}</p>
        </div>
      ) : (
        <div className={styles.list}>
          {wishes.map((w) => {
            const done = w.status === "REALIZED";
            return (
              <div
                key={w.id}
                data-tint={printHash(w.text) % 4}
                className={[
                  styles.row,
                  done && styles.rowDone,
                  tearing === w.id && styles.rowTearing,
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {/*
                 * Зона нажатия — накладкой, а не обёрткой: внутри строки
                 * лежит кнопка «Сделано», и <button> вокруг неё дал бы
                 * кнопку внутри кнопки (тот же урок, что на билете).
                 * Прожитому сроки уже не назначают — накладки у него нет.
                 */}
                {!done && (
                  <button
                    type="button"
                    className={styles.rowOverlay}
                    onClick={() => setScheduling(w)}
                  >
                    <span className={styles.srOnly}>{t("whenAria", { wish: w.text })}</span>
                  </button>
                )}

                <div className={styles.rowTop}>
                  <span className={styles.rowTitle}>{w.text}</span>
                  <SvcLabel tone="muted" className={styles.tag}>
                    {w.plannedFor
                      ? dayLabel(w.plannedFor)
                      : timingLabel(
                          w.status === "THIS_MONTH" || w.status === "SOON" ? w.status : "SOMEDAY",
                        )}
                  </SvcLabel>
                </div>

                <div className={styles.rowMeta}>
                  <span className={styles.meta}>
                    {w.category ? tCat(w.category) : "—"}
                    {w.budget ? ` · ${budgetLabel(w.budget, w.currency)}` : ""}
                    {w.city ? ` · ${localizeCity(w.city, locale)}` : ""}
                  </span>

                  {done ? (
                    <HandNote>{t("happened")}</HandNote>
                  ) : (
                    <button
                      type="button"
                      className={styles.doneBtn}
                      disabled={realizing}
                      onClick={() => (w.isWeekStory ? onOpenWeek() : runRealize(w.id))}
                    >
                      {t("markDone")}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className={styles.addBtn}>
        <Button variant="primary" onClick={() => setMode("add")}>
          {t("add")}
        </Button>
        <Button variant="secondary" onClick={onGather}>
          {t("gather")}
        </Button>
      </div>

      {scheduling && (
        <div className={styles.sheetLayer}>
          <WishSchedule
            wishId={scheduling.id}
            wishText={scheduling.text}
            onClose={() => setScheduling(null)}
          />
        </div>
      )}
    </div>
  );
}
