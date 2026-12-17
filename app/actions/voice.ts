"use server";

import { getLocale } from "next-intl/server";
import type { VoiceKind } from "@/generated/prisma/enums";
import { getSession } from "@/lib/auth/session";
import { weekStartUTC } from "@/lib/engine/weekly";
import { localizeExperience } from "@/lib/i18n/experience";
import { prisma } from "@/lib/prisma";
import { audibleTo } from "@/lib/voice/access";
import { MAX_VOICE_BYTES, MAX_VOICE_SECONDS, VOICE_REACTIONS } from "@/lib/voice/limits";

export type VoiceResult = { ok: true } | { ok: false; reason: string };

const KINDS: readonly VoiceKind[] = ["INVITE", "STORY"];

/** Сохранить голосовое к истории текущей недели. Повторная запись заменяет прежнюю. */
export async function saveVoice(formData: FormData): Promise<VoiceResult> {
  const session = await getSession();
  if (!session) return { ok: false, reason: "no_session" };

  const file = formData.get("audio");
  const kind = formData.get("kind") as VoiceKind;
  const durationSec = Math.round(Number(formData.get("duration")));
  if (!(file instanceof File) || !KINDS.includes(kind)) return { ok: false, reason: "bad_request" };
  if (!/^audio\/(webm|mp4|ogg)\b/.test(file.type)) return { ok: false, reason: "bad_type" };
  if (file.size === 0 || file.size > MAX_VOICE_BYTES) return { ok: false, reason: "bad_size" };
  if (!(durationSec >= 1 && durationSec <= MAX_VOICE_SECONDS)) {
    return { ok: false, reason: "bad_duration" };
  }

  try {
    const story = await prisma.weeklyStory.findUnique({
      where: { userId_weekStart: { userId: session.userId, weekStart: weekStartUTC() } },
      select: { id: true },
    });
    if (!story) return { ok: false, reason: "no_story" };

    const data = new Uint8Array(await file.arrayBuffer());
    const where = { weeklyStoryId_kind: { weeklyStoryId: story.id, kind } };
    // Удаление, а не update: у нового голоса не должно быть реакций на старый.
    await prisma.$transaction([
      prisma.voice.deleteMany({ where: { weeklyStoryId: story.id, kind } }),
      prisma.voice.upsert({
        where,
        update: {},
        create: {
          userId: session.userId,
          weeklyStoryId: story.id,
          kind,
          mime: file.type,
          data,
          durationSec,
        },
      }),
    ]);
  } catch {
    return { ok: false, reason: "db_error" };
  }
  return { ok: true };
}

/** Моё голосовое текущей недели — чтобы показать «записано» и дать удалить. */
export async function getMyVoice(kind: VoiceKind): Promise<string | null> {
  const session = await getSession();
  if (!session) return null;
  const voice = await prisma.voice.findFirst({
    where: { userId: session.userId, kind, weeklyStory: { weekStart: weekStartUTC() } },
    select: { id: true },
  });
  return voice?.id ?? null;
}

export async function deleteVoice(id: string): Promise<VoiceResult> {
  const session = await getSession();
  if (!session) return { ok: false, reason: "no_session" };
  try {
    await prisma.voice.deleteMany({ where: { id, userId: session.userId } });
  } catch {
    return { ok: false, reason: "db_error" };
  }
  return { ok: true };
}

/** Голос на открытке приглашения, если позвавший его записал. */
export async function getInviteVoice(inviteId: string): Promise<string | null> {
  const session = await getSession();
  if (!session) return null;
  const invite = await prisma.invite.findFirst({
    where: { id: inviteId, recipientId: session.userId },
    select: { weeklyStoryId: true },
  });
  if (!invite) return null;
  const voice = await prisma.voice.findFirst({
    where: { weeklyStoryId: invite.weeklyStoryId, kind: "INVITE" },
    select: { id: true },
  });
  return voice?.id ?? null;
}

export type RadioItem = {
  id: string;
  who: string | null;
  mine: boolean;
  title: string | null;
  episode: string | null;
  experienceId: string | null;
  reactions: { emoji: string; count: number; mine: boolean }[];
};

/** Эфир: свои и дружеские рассказы, свежие сверху. Конечный намеренно. */
export async function getRadio(): Promise<RadioItem[]> {
  const session = await getSession();
  if (!session) return [];
  const locale = await getLocale();

  const voices = await prisma.voice.findMany({
    where: { kind: "STORY", ...audibleTo(session.userId) },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      userId: true,
      user: { select: { displayName: true, firstName: true } },
      reactions: { select: { emoji: true, userId: true } },
      weeklyStory: {
        select: {
          experience: true,
          wish: { select: { text: true } },
          memory: { select: { note: true } },
        },
      },
    },
  });

  return voices.map((v) => {
    const e = v.weeklyStory.experience;
    return {
      id: v.id,
      who: v.user.displayName ?? v.user.firstName,
      mine: v.userId === session.userId,
      title: e ? localizeExperience(e, locale).title : (v.weeklyStory.wish?.text ?? null),
      episode: v.weeklyStory.memory?.note ?? null,
      experienceId: e?.id ?? null,
      reactions: VOICE_REACTIONS.map((emoji) => {
        const of = v.reactions.filter((r) => r.emoji === emoji);
        return { emoji, count: of.length, mine: of.some((r) => r.userId === session.userId) };
      }),
    };
  });
}

export async function reactToVoice(id: string, emoji: string, on: boolean): Promise<VoiceResult> {
  const session = await getSession();
  if (!session) return { ok: false, reason: "no_session" };
  if (!(VOICE_REACTIONS as readonly string[]).includes(emoji))
    return { ok: false, reason: "bad_emoji" };

  try {
    const voice = await prisma.voice.findFirst({
      where: { id, ...audibleTo(session.userId) },
      select: { id: true },
    });
    if (!voice) return { ok: false, reason: "not_found" };

    const key = { voiceId: id, userId: session.userId, emoji };
    if (on) {
      await prisma.voiceReaction.upsert({
        where: { voiceId_userId_emoji: key },
        update: {},
        create: key,
      });
    } else {
      await prisma.voiceReaction.deleteMany({ where: key });
    }
  } catch {
    return { ok: false, reason: "db_error" };
  }
  return { ok: true };
}
