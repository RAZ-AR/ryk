"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { getInviteVoice } from "@/app/actions/voice";
import { Button } from "@/components/Button";
import styles from "./Voice.module.css";

/*
 * Открытка с голосом: что за событие, видно только после голосового.
 * Нет голоса — содержимое показывается сразу, как раньше.
 */
export function VoiceCard({
  inviteId,
  from,
  children,
}: {
  inviteId: string;
  from: string;
  children: ReactNode;
}) {
  const t = useTranslations("voice");
  const [voiceId, setVoiceId] = useState<string | null | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    void getInviteVoice(inviteId)
      .catch(() => null)
      .then((id) => alive && setVoiceId(id));
    return () => {
      alive = false;
      audio.current?.pause();
      if (url.current) URL.revokeObjectURL(url.current);
    };
  }, [inviteId]);

  if (voiceId === undefined) return null;
  if (voiceId === null || open) return <>{children}</>;

  const play = async () => {
    setPlaying(true);
    try {
      // Целиком в память: Safari требует Range-запросов для <audio src>.
      const res = await fetch(`/api/voice/${voiceId}`);
      if (!res.ok) throw new Error(String(res.status));
      url.current = URL.createObjectURL(await res.blob());
      const a = new Audio(url.current);
      audio.current = a;
      a.onended = () => setOpen(true);
      a.onerror = () => setOpen(true);
      await a.play();
    } catch {
      setOpen(true);
    }
  };

  return (
    <div className={styles.postcard}>
      <p className={styles.postcardTitle}>{t("postcardTitle", { name: from })}</p>
      <button
        type="button"
        className={styles.play}
        data-playing={playing}
        disabled={playing}
        aria-label={t("listen")}
        onClick={play}
      >
        <svg width="54" height="54" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M8 5v14l11-7z" />
        </svg>
      </button>
      <p className={styles.postcardHint}>{t("postcardHint")}</p>
      <Button variant="link" onClick={() => setOpen(true)}>
        {t("postcardSkip")}
      </Button>
    </div>
  );
}
