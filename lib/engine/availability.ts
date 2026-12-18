import type { ExperienceKind } from "@/generated/prisma/enums";
import type { Season } from "@/lib/engine/dailyJoy";
import { sameCity } from "@/lib/cities";

/*
 * Можно ли прожить впечатление здесь и сейчас (ADR-020). Одно правило на
 * ленту, выбор недели и спасение недели: разойдись они, и спасательный
 * вариант предложил бы каяк в декабре или афишу чужого города.
 *
 *  - событие чужого города — нет: туда не попасть на этой неделе;
 *  - не тот сезон — нет. Вызовы и ритуалы к городу не привязаны.
 */
export function availableHere(
  e: { kind: ExperienceKind; city: string | null; seasons: readonly string[] },
  here: string | null,
  season: Season,
): boolean {
  if (e.kind === "EVENT" && e.city && here && !sameCity(e.city, here)) return false;
  return e.seasons.length === 0 || e.seasons.includes(season);
}
