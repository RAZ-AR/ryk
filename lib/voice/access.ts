import type { Prisma } from "@/generated/prisma/client";

/*
 * Кто какое голосовое слышит. Одно место на плеер, радио, открытку и реакции:
 * разойдись эти проверки, и чужой голос окажется слышен по прямой ссылке.
 *
 *  - своё — всегда;
 *  - INVITE — тот, кому пришло приглашение на эту историю;
 *  - STORY — те, с кем есть принятое приглашение, в любую сторону.
 */
export function audibleTo(userId: string): Prisma.VoiceWhereInput {
  return {
    OR: [
      { userId },
      { kind: "INVITE", weeklyStory: { invites: { some: { recipientId: userId } } } },
      {
        kind: "STORY",
        user: {
          deletedAt: null,
          OR: [
            { sentInvites: { some: { recipientId: userId, status: "ACCEPTED" } } },
            { receivedInvites: { some: { inviterId: userId, status: "ACCEPTED" } } },
          ],
        },
      },
    ],
  };
}
