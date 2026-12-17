-- Голосовые (открытка, радио) и «Давай устроим». Только новые объекты:
-- существующие таблицы не меняются.
CREATE TYPE "VoiceKind" AS ENUM ('INVITE', 'STORY');

CREATE TABLE "voices" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "weeklyStoryId" TEXT NOT NULL,
    "kind" "VoiceKind" NOT NULL,
    "mime" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "durationSec" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "voices_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "voices_weeklyStoryId_kind_key" ON "voices"("weeklyStoryId", "kind");
CREATE INDEX "voices_userId_idx" ON "voices"("userId");
ALTER TABLE "voices" ADD CONSTRAINT "voices_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "voices" ADD CONSTRAINT "voices_weeklyStoryId_fkey"
    FOREIGN KEY ("weeklyStoryId") REFERENCES "weekly_stories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "voice_reactions" (
    "id" TEXT NOT NULL,
    "voiceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "emoji" TEXT NOT NULL,
    CONSTRAINT "voice_reactions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "voice_reactions_voiceId_userId_emoji_key" ON "voice_reactions"("voiceId", "userId", "emoji");
ALTER TABLE "voice_reactions" ADD CONSTRAINT "voice_reactions_voiceId_fkey"
    FOREIGN KEY ("voiceId") REFERENCES "voices"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "voice_reactions" ADD CONSTRAINT "voice_reactions_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "gatherings" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "place" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "gatherings_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "gatherings_ownerId_idx" ON "gatherings"("ownerId");
ALTER TABLE "gatherings" ADD CONSTRAINT "gatherings_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "gathering_items" (
    "id" TEXT NOT NULL,
    "gatheringId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "takenById" TEXT,
    CONSTRAINT "gathering_items_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "gathering_items_gatheringId_idx" ON "gathering_items"("gatheringId");
ALTER TABLE "gathering_items" ADD CONSTRAINT "gathering_items_gatheringId_fkey"
    FOREIGN KEY ("gatheringId") REFERENCES "gatherings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "gathering_items" ADD CONSTRAINT "gathering_items_takenById_fkey"
    FOREIGN KEY ("takenById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Как у остальных таблиц: доступ только с сервера, публичный REST Supabase закрыт.
ALTER TABLE "public"."voices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."voice_reactions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."gatherings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."gathering_items" ENABLE ROW LEVEL SECURITY;
