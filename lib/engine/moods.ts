import type { ExperienceKind, LifeCategory } from "@/generated/prisma/enums";

/*
 * «Кем будешь на этой неделе?» — вход в выбор истории (ADR-018).
 * Настроение не меняет оценку впечатлений, только сужает, из чего выбирать:
 * порядок внутри остаётся тем, что посчитал движок.
 */

export const MOODS = ["vanish", "gather", "dare"] as const;
export type Mood = (typeof MOODS)[number];

const CATEGORIES: Record<Mood, readonly LifeCategory[]> = {
  vanish: ["NATURE", "REST", "DISCOVERY"],
  gather: ["CONNECTION", "JOY", "CULTURE", "CONTRIBUTION"],
  dare: ["CHALLENGE", "MOVEMENT"],
};

/**
 * До `count` впечатлений под настроение из уже отсортированного списка.
 * Не больше одного события (как в обычном выборе недели), пока есть чем заменить.
 */
export function pickForMood<T extends { category: LifeCategory; kind: ExperienceKind }>(
  ranked: readonly T[],
  mood: Mood,
  count = 3,
): T[] {
  const pool = ranked.filter((e) => CATEGORIES[mood].includes(e.category));
  const firstEvent = pool.find((e) => e.kind === "EVENT");
  const calm = pool.filter((e) => e.kind !== "EVENT" || e === firstEvent).slice(0, count);
  const rest = pool.filter((e) => !calm.includes(e));
  return [...calm, ...rest].slice(0, count);
}
