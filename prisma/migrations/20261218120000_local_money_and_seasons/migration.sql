-- Город, валюта и сезон (ADR-020). Только добавляет столбцы и заполняет их.

ALTER TABLE "users" ADD COLUMN "currency" TEXT;
ALTER TABLE "users" ADD COLUMN "awayCity" TEXT;
ALTER TABLE "users" ADD COLUMN "awayUntil" TIMESTAMP(3);

-- До валют бюджет человека без пилотного города считался в динарах:
-- закрепляем это явно, иначе он стал бы считаться в евро.
UPDATE "users" SET "currency" = 'RSD'
WHERE "city" IS NULL OR "city" NOT IN ('Белград', 'Нови-Сад', 'Ереван');

ALTER TABLE "wishes" ADD COLUMN "currency" TEXT;
ALTER TABLE "wishes" ADD COLUMN "city" TEXT;
-- Бюджеты прежних желаний — в динарах: так их считал разбор и лента.
UPDATE "wishes" SET "currency" = 'RSD' WHERE "budget" IS NOT NULL;

ALTER TABLE "experiences" ADD COLUMN "seasons" TEXT[] DEFAULT ARRAY[]::TEXT[];
UPDATE "experiences" SET "seasons" = ARRAY['spring', 'summer', 'autumn']
WHERE "metadata"->>'slug' IN (
  'bg-ada-sunrise-kayak', 'ns-danube-cycling', 'ns-fruska-gora-hike', 'bg-skydive-tandem',
  'ch-solo-overnight', 'ch-fifty-km', 'ch-hitchhike', 'ch-paraglide',
  'ch-clean-favorite-place', 'ri-plant-something'
);
UPDATE "experiences" SET "seasons" = ARRAY['summer'] WHERE "metadata"->>'slug' = 'bg-open-air-cinema';
