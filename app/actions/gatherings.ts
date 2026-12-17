"use server";

import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { buildInviteLink } from "@/lib/telegram/inviteCard";

export type GatheringView = {
  id: string;
  title: string;
  place: string | null;
  owner: string | null;
  /** Ссылка для чата; null — имя бота не настроено. */
  link: string | null;
  items: { id: string; label: string; takenBy: string | null; mine: boolean }[];
};

/** Id сбора — uuid, ссылка с ним и есть приглашение: открыть может тот, кому её дали. */
export async function getGathering(id: string): Promise<GatheringView | null> {
  const session = await getSession();
  if (!session) return null;

  const g = await prisma.gathering.findFirst({
    where: { id, owner: { deletedAt: null } },
    include: {
      owner: { select: { displayName: true, firstName: true } },
      items: {
        orderBy: { position: "asc" },
        include: { takenBy: { select: { displayName: true, firstName: true } } },
      },
    },
  });
  if (!g) return null;

  const bot = process.env.TELEGRAM_BOT_USERNAME;
  return {
    id: g.id,
    title: g.title,
    place: g.place,
    owner: g.owner.displayName ?? g.owner.firstName,
    link: bot ? buildInviteLink(bot, `g_${g.id}`) : null,
    items: g.items.map((i) => ({
      id: i.id,
      label: i.label,
      takenBy: i.takenBy ? (i.takenBy.displayName ?? i.takenBy.firstName ?? "…") : null,
      mine: i.takenById === session.userId,
    })),
  };
}

export type CreateGatheringResult = { ok: true; id: string } | { ok: false; reason: string };

export async function createGathering(input: {
  title: string;
  place: string;
  items: string[];
}): Promise<CreateGatheringResult> {
  const session = await getSession();
  if (!session) return { ok: false, reason: "no_session" };

  const title = String(input.title ?? "")
    .trim()
    .slice(0, 120);
  const place =
    String(input.place ?? "")
      .trim()
      .slice(0, 140) || null;
  const items = (Array.isArray(input.items) ? input.items : [])
    .map((x) => String(x).trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 12);
  if (title.length < 2) return { ok: false, reason: "no_title" };

  try {
    const g = await prisma.gathering.create({
      data: {
        ownerId: session.userId,
        title,
        place,
        items: { create: items.map((label, position) => ({ label, position })) },
      },
      select: { id: true },
    });
    return { ok: true, id: g.id };
  } catch {
    return { ok: false, reason: "db_error" };
  }
}

/** Взять строчку на себя или отпустить. Чужую занятую забрать нельзя — решает база. */
export async function toggleGatheringItem(itemId: string, take: boolean): Promise<{ ok: boolean }> {
  const session = await getSession();
  if (!session) return { ok: false };

  try {
    const res = await prisma.gatheringItem.updateMany({
      where: { id: itemId, takenById: take ? null : session.userId },
      data: { takenById: take ? session.userId : null },
    });
    return { ok: res.count > 0 };
  } catch {
    return { ok: false };
  }
}
