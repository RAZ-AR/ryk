"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { reactToExperience } from "@/app/actions/discover";
import { getRadio, reactToVoice, type RadioItem } from "@/app/actions/voice";
import { Button } from "@/components/Button";
import { PrintArt } from "@/components/PrintArt";
import { SvcLabel } from "@/components/SvcLabel";
import styles from "./Voice.module.css";

/*
 * Радио: рассказы друзей один за другим. Эфир конечный — когда голоса
 * кончились, экран предлагает пожить самому.
 */
export function RadioSection({ onLive }: { onLive: () => void }) {
  const t = useTranslations("voice");
  const [items, setItems] = useState<RadioItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [wanted, setWanted] = useState<ReadonlySet<string>>(new Set());
  const audio = useRef<HTMLAudioElement | null>(null);
  const loaded = useRef<{ id: string; url: string } | null>(null);

  useEffect(() => {
    let alive = true;
    getRadio().then(
      (list) => alive && setItems(list),
      () => alive && setFailed(true),
    );
    const a = new Audio();
    audio.current = a;
    a.onplay = () => setPlaying(true);
    a.onpause = () => setPlaying(false);
    return () => {
      alive = false;
      a.pause();
      if (loaded.current) URL.revokeObjectURL(loaded.current.url);
    };
  }, []);

  const playAt = async (list: RadioItem[], i: number) => {
    const a = audio.current;
    if (!a) return;
    a.pause();
    setIndex(i);
    const item = list[i];
    if (!item) return;
    setFailed(false);
    try {
      if (loaded.current?.id !== item.id) {
        const res = await fetch(`/api/voice/${item.id}`);
        if (!res.ok) throw new Error(String(res.status));
        if (loaded.current) URL.revokeObjectURL(loaded.current.url);
        loaded.current = { id: item.id, url: URL.createObjectURL(await res.blob()) };
        a.src = loaded.current.url;
      } else {
        a.currentTime = 0;
      }
      a.onended = () => void playAt(list, i + 1);
      await a.play();
    } catch {
      setFailed(true);
    }
  };

  if (!items)
    return <p className={styles.radioNote}>{failed ? t("radioError") : t("radioLoading")}</p>;

  if (items.length === 0 || index >= items.length) {
    return (
      <div className={styles.radio}>
        <SvcLabel tone="muted">{t("onAir")}</SvcLabel>
        <h1 className={styles.radioEnd}>{items.length === 0 ? t("emptyTitle") : t("endTitle")}</h1>
        <p className={styles.radioLead}>{items.length === 0 ? t("emptyLead") : t("endLead")}</p>
        <Button onClick={onLive}>{t("endAction")}</Button>
        {items.length > 0 ? (
          <Button variant="secondary" onClick={() => void playAt(items, 0)}>
            {t("again")}
          </Button>
        ) : null}
      </div>
    );
  }

  const item = items[index];
  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (playing) a.pause();
    else if (loaded.current?.id === item.id && !a.ended) void a.play();
    else void playAt(items, index);
  };

  const react = async (emoji: string, on: boolean) => {
    const patch = (value: boolean) =>
      setItems(
        (list) =>
          list &&
          list.map((x) =>
            x.id !== item.id
              ? x
              : {
                  ...x,
                  reactions: x.reactions.map((r) =>
                    r.emoji === emoji
                      ? { ...r, mine: value, count: r.count + (value ? 1 : -1) }
                      : r,
                  ),
                },
          ),
      );
    patch(on);
    const res = await reactToVoice(item.id, emoji, on).catch(() => ({ ok: false }));
    if (!res.ok) patch(!on);
  };

  const want = async () => {
    if (!item.experienceId) return;
    setWanted((s) => new Set(s).add(item.id));
    const res = await reactToExperience(item.experienceId, true).catch(() => ({ ok: false }));
    if (!res.ok) {
      setWanted((s) => {
        const next = new Set(s);
        next.delete(item.id);
        return next;
      });
    }
  };

  return (
    <div className={styles.radio}>
      <div className={styles.radioHead}>
        <SvcLabel tone="muted">{t("onAir")}</SvcLabel>
        <SvcLabel tone="muted">
          {index + 1} / {items.length}
        </SvcLabel>
      </div>
      <div className={styles.radioArt} data-playing={playing}>
        <PrintArt seed={item.id} ratio={1} />
      </div>
      <div>
        <SvcLabel tone="muted">{item.mine ? t("you") : (item.who ?? t("friend"))}</SvcLabel>
        <h1 className={styles.radioTitle}>{item.episode ?? item.title ?? t("untitled")}</h1>
        {item.episode && item.title ? <p className={styles.radioLead}>{item.title}</p> : null}
      </div>

      <div className={styles.reactions}>
        {item.reactions.map((r) => (
          <button
            key={r.emoji}
            type="button"
            aria-pressed={r.mine}
            className={styles.reaction}
            onClick={() => void react(r.emoji, !r.mine)}
          >
            {r.emoji} {r.count}
          </button>
        ))}
      </div>

      <div className={styles.player}>
        <button
          type="button"
          aria-label={t("prev")}
          disabled={index === 0}
          onClick={() => void playAt(items, index - 1)}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M6 5h2v14H6zM20 5v14L9 12z" />
          </svg>
        </button>
        <button
          type="button"
          className={styles.playerMain}
          aria-label={playing ? t("pause") : t("listen")}
          onClick={toggle}
        >
          <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d={playing ? "M6 5h4v14H6zM14 5h4v14h-4z" : "M8 5v14l11-7z"} />
          </svg>
        </button>
        <button type="button" aria-label={t("next")} onClick={() => void playAt(items, index + 1)}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M16 5h2v14h-2zM4 5v14l11-7z" />
          </svg>
        </button>
      </div>

      {failed ? (
        <p className={styles.radioLead} role="alert">
          {t("radioError")}
        </p>
      ) : null}

      {!item.mine && item.experienceId ? (
        <Button variant="secondary" disabled={wanted.has(item.id)} onClick={() => void want()}>
          {wanted.has(item.id) ? t("wanted") : t("want")}
        </Button>
      ) : null}
    </div>
  );
}
