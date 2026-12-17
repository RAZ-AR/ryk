import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { audibleTo } from "@/lib/voice/access";

/** GET /api/voice/:id — байты голосового, только тем, кому его можно слышать. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return new NextResponse(null, { status: 401 });

  const { id } = await params;
  const voice = await prisma.voice.findFirst({
    where: { id, ...audibleTo(session.userId) },
    select: { mime: true, data: true },
  });
  // «Нет такого» и «не тебе» неразличимы намеренно.
  if (!voice) return new NextResponse(null, { status: 404 });

  return new NextResponse(voice.data, {
    headers: {
      "content-type": voice.mime,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
