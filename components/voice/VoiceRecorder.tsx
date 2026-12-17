"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { deleteVoice, getMyVoice, saveVoice } from "@/app/actions/voice";
import { MAX_VOICE_SECONDS } from "@/lib/voice/limits";
import styles from "./Voice.module.css";

/*
 * Запись голосового до 15 секунд: нажал — говоришь, нажал ещё раз — сохранилось.
 * Используется дважды: на открытку приглашения и в радио после события.
 */

type State = "idle" | "recording" | "saving" | "error" | "denied";

const MIMES = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"];

export function VoiceRecorder({ kind }: { kind: "INVITE" | "STORY" }) {
  const t = useTranslations("voice");
  const [state, setState] = useState<State>("idle");
  const [seconds, setSeconds] = useState(0);
  const [voiceId, setVoiceId] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    void getMyVoice(kind).then(setVoiceId);
    return () => {
      if (timer.current) clearInterval(timer.current);
      // Ушли с экрана посреди записи — не сохраняем и отпускаем микрофон.
      const r = recorder.current;
      if (r && r.state !== "inactive") {
        r.onstop = null;
        r.stop();
      }
      r?.stream.getTracks().forEach((track) => track.stop());
    };
  }, [kind]);

  const stop = () => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  };

  const start = async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setState("denied");
      return;
    }

    const mimeType = MIMES.find((m) => MediaRecorder.isTypeSupported(m));
    const r = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32_000 });
    const chunks: Blob[] = [];
    const startedAt = Date.now();
    r.ondataavailable = (e) => chunks.push(e.data);
    r.onstop = async () => {
      if (timer.current) clearInterval(timer.current);
      stream.getTracks().forEach((track) => track.stop());
      setState("saving");

      const type = r.mimeType.split(";")[0];
      const form = new FormData();
      form.set("kind", kind);
      form.set(
        "duration",
        String(Math.min(MAX_VOICE_SECONDS, Math.max(1, (Date.now() - startedAt) / 1000))),
      );
      form.set("audio", new File(chunks, "voice", { type }));

      const res = await saveVoice(form).catch(() => ({ ok: false as const }));
      if (!res.ok) return setState("error");
      setVoiceId(await getMyVoice(kind));
      setState("idle");
    };

    recorder.current = r;
    r.start();
    setSeconds(0);
    setState("recording");
    timer.current = setInterval(() => {
      const s = Math.floor((Date.now() - startedAt) / 1000);
      setSeconds(s);
      if (s >= MAX_VOICE_SECONDS) stop();
    }, 250);
  };

  const remove = async () => {
    if (!voiceId) return;
    const res = await deleteVoice(voiceId);
    if (res.ok) setVoiceId(null);
    else setState("error");
  };

  const recording = state === "recording";
  const title = recording
    ? t("listening")
    : state === "saving"
      ? t("saving")
      : voiceId
        ? t("saved")
        : t(`${kind}.title`);
  const hint = recording
    ? `0:${String(seconds).padStart(2, "0")} / 0:${MAX_VOICE_SECONDS}`
    : state === "denied"
      ? t("denied")
      : state === "error"
        ? t("error")
        : t(`${kind}.hint`);

  return (
    <div className={styles.recorder}>
      <button
        type="button"
        className={styles.mic}
        data-on={recording}
        disabled={state === "saving"}
        aria-label={recording ? t("stop") : t("record")}
        onClick={recording ? stop : start}
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          {recording ? (
            <rect x="6" y="6" width="12" height="12" rx="3" />
          ) : (
            <path d="M12 15a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v5a4 4 0 0 0 4 4Zm7-4h-2a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1a7 7 0 0 0 6-6.9Z" />
          )}
        </svg>
      </button>
      <div className={styles.recorderText} aria-live="polite">
        <b>{title}</b>
        <small>{hint}</small>
        {voiceId && !recording && state !== "saving" ? (
          <button type="button" className={styles.remove} onClick={remove}>
            {t("remove")}
          </button>
        ) : null}
      </div>
    </div>
  );
}
