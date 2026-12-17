"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { setAwayCity } from "@/app/actions/profile";
import { Select } from "@/components/Select";
import { CITIES, findCity } from "@/lib/cities";
import { isAppLocale, DEFAULT_LOCALE } from "@/lib/i18n/locale";
import styles from "./AwayPicker.module.css";

/**
 * «На этой неделе я в …» — одна строка и в профиле, и при выборе истории:
 * лента, погода и цены переезжают в этот город до конца недели (ADR-020).
 */
export function AwayPicker({ home, away }: { home: string | null; away: string | null }) {
  const t = useTranslations("profile");
  const raw = useLocale();
  const locale = isAppLocale(raw) ? raw : DEFAULT_LOCALE;
  const [saving, startSave] = useTransition();
  const homeId = findCity(home)?.id;

  return (
    <label className={styles.away}>
      <span className={styles.label}>{t("awayLabel")}</span>
      <Select
        className={styles.select}
        value={findCity(away)?.id ?? ""}
        disabled={saving}
        onChange={(e) => {
          const id = e.target.value || null;
          startSave(async () => {
            await setAwayCity(id);
          });
        }}
      >
        <option value="">{t("awayHome")}</option>
        {CITIES.filter((c) => c.id !== homeId).map((c) => (
          <option key={c.id} value={c.id}>
            {c.names[locale]}
          </option>
        ))}
      </Select>
    </label>
  );
}
