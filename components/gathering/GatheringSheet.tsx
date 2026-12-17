"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import {
  createGathering,
  getGathering,
  toggleGatheringItem,
  type GatheringView,
} from "@/app/actions/gatherings";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { SvcLabel } from "@/components/SvcLabel";
import styles from "./GatheringSheet.module.css";

/*
 * «Давай устроим»: придумать своё событие, отправить ссылку в чат,
 * друзья разбирают, кто что несёт. `id === null` — экран создания.
 */
export function GatheringSheet({
  id: initialId,
  onClose,
}: {
  id: string | null;
  onClose: () => void;
}) {
  const t = useTranslations("gathering");
  const [id, setId] = useState(initialId);
  const [view, setView] = useState<GatheringView | null>(null);
  const [missing, setMissing] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const [title, setTitle] = useState("");
  const [place, setPlace] = useState("");
  const [items, setItems] = useState(() => t("defaultItems"));

  const load = useCallback(async (gid: string) => {
    const g = await getGathering(gid).catch(() => null);
    setView(g);
    setMissing(!g);
  }, []);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    void getGathering(id)
      .catch(() => null)
      .then((g) => {
        if (!alive) return;
        setView(g);
        setMissing(!g);
      });
    return () => {
      alive = false;
    };
  }, [id]);

  const create = () =>
    start(async () => {
      setNote(null);
      const res = await createGathering({ title, place, items: items.split("\n") });
      if (res.ok) setId(res.id);
      else setNote(t("failed"));
    });

  const toggle = (itemId: string, take: boolean) =>
    start(async () => {
      setNote(null);
      const res = await toggleGatheringItem(itemId, take);
      if (!res.ok) setNote(t("taken"));
      if (id) await load(id);
    });

  const share = async () => {
    if (!view?.link) return;
    const text = t("shareText", { title: view.title });
    const url = `https://t.me/share/url?url=${encodeURIComponent(view.link)}&text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener");
  };

  return (
    <div className={styles.sheet}>
      <header className={styles.header}>
        <SvcLabel tone="pink">{t("kicker")}</SvcLabel>
        <button type="button" className={styles.close} onClick={onClose}>
          {t("close")}
        </button>
      </header>

      {!id ? (
        <>
          <h1 className={styles.title}>{t("createTitle")}</h1>
          <label className={styles.field}>
            <SvcLabel tone="muted">{t("what")}</SvcLabel>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("whatPlaceholder")}
              maxLength={120}
            />
          </label>
          <label className={styles.field}>
            <SvcLabel tone="muted">{t("where")}</SvcLabel>
            <Input
              value={place}
              onChange={(e) => setPlace(e.target.value)}
              placeholder={t("wherePlaceholder")}
              maxLength={140}
            />
          </label>
          <label className={styles.field}>
            <SvcLabel tone="muted">{t("bring")}</SvcLabel>
            <textarea
              className={styles.textarea}
              value={items}
              onChange={(e) => setItems(e.target.value)}
              rows={5}
            />
          </label>
          <Button disabled={pending || title.trim().length < 2} onClick={create}>
            {t("create")}
          </Button>
        </>
      ) : missing ? (
        <p className={styles.note}>{t("missing")}</p>
      ) : !view ? (
        <p className={styles.note}>{t("loading")}</p>
      ) : (
        <>
          <h1 className={styles.title}>{view.title}</h1>
          {view.place || view.owner ? (
            <p className={styles.meta}>
              {[view.place, view.owner && t("by", { name: view.owner })]
                .filter(Boolean)
                .join(" · ")}
            </p>
          ) : null}
          {view.items.length > 0 ? (
            <ul className={styles.items}>
              {view.items.map((i) => (
                <li key={i.id}>
                  <button
                    type="button"
                    className={styles.item}
                    aria-pressed={i.mine}
                    disabled={pending || (!!i.takenBy && !i.mine)}
                    onClick={() => toggle(i.id, !i.mine)}
                  >
                    <span>{i.label}</span>
                    <small>{i.mine ? t("mine") : (i.takenBy ?? t("free"))}</small>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {view.link ? <Button onClick={share}>{t("share")}</Button> : null}
        </>
      )}

      {note ? (
        <p className={styles.note} role="alert">
          {note}
        </p>
      ) : null}
    </div>
  );
}
