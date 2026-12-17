import type { ExperienceKind, LifeCategory } from "@/generated/prisma/enums";
import type { CurrencyCode } from "@/lib/cities";
import { convert, roundNice, type Currency } from "@/lib/money";

/** Порядок категорий в сетке онбординга (совпадает с хендоффом). */
export const ONBOARDING_CATEGORIES: ReadonlyArray<{ id: LifeCategory; num: string }> = [
  { id: "NATURE", num: "I" },
  { id: "CULTURE", num: "II" },
  { id: "DISCOVERY", num: "III" },
  { id: "MOVEMENT", num: "IV" },
  { id: "CONNECTION", num: "V" },
  { id: "JOY", num: "VI" },
  { id: "CHALLENGE", num: "VII" },
  { id: "REST", num: "VIII" },
  // Вклада в сетке не было, хотя в каталоге такие впечатления есть,
  // а completeOnboarding его молча отбрасывал — выбрать было нельзя.
  { id: "CONTRIBUTION", num: "IX" },
];

/**
 * Пробные идеи для свайпа — зонды вкуса, не реальные Experience.
 * Тексты (title/note/meta) берутся из messages по id; meta — только
 * длительность, а цена — здесь, в валюте города: человеку в Ереване
 * «1500 дин» говорит только то, что приложение не про него.
 *
 * Половина проб — вызовы и ритуалы, а не события: с первых экранов должно
 * быть видно, что это не афиша города. Покажем только концерты — человек
 * и ждать потом будет только концертов.
 */
export const ONBOARDING_PROBES: ReadonlyArray<{
  id: string;
  category: LifeCategory;
  kind: ExperienceKind;
  /** 0 — бесплатно. Армянские цены — порядок местных, а не пересчёт по курсу. */
  price: Record<CurrencyCode, number>;
}> = [
  { id: "climb", category: "CHALLENGE", kind: "EVENT", price: { RSD: 1500, AMD: 5000 } },
  { id: "call", category: "CONNECTION", kind: "CHALLENGE", price: { RSD: 0, AMD: 0 } },
  { id: "kayak", category: "NATURE", kind: "EVENT", price: { RSD: 2200, AMD: 8000 } },
  { id: "film", category: "CULTURE", kind: "RITUAL", price: { RSD: 0, AMD: 0 } },
  { id: "organ", category: "CULTURE", kind: "EVENT", price: { RSD: 1800, AMD: 6000 } },
  { id: "alone", category: "CHALLENGE", kind: "CHALLENGE", price: { RSD: 1500, AMD: 5000 } },
  { id: "pottery", category: "JOY", kind: "EVENT", price: { RSD: 3500, AMD: 12000 } },
  { id: "letter", category: "DISCOVERY", kind: "RITUAL", price: { RSD: 0, AMD: 0 } },
  { id: "dinner", category: "CONNECTION", kind: "EVENT", price: { RSD: 2600, AMD: 9000 } },
  { id: "cold", category: "CHALLENGE", kind: "CHALLENGE", price: { RSD: 0, AMD: 0 } },
  { id: "rooftop", category: "DISCOVERY", kind: "EVENT", price: { RSD: 0, AMD: 0 } },
  { id: "help", category: "CONTRIBUTION", kind: "CHALLENGE", price: { RSD: 0, AMD: 0 } },
];

/** Препятствия — порядок в UI. */
export const ONBOARDING_BARRIERS = [
  "NO_TIME",
  "TOO_EXPENSIVE",
  "NO_COMPANY",
  "FEAR",
  "NO_ENERGY",
] as const;

/** Свободные окна — порядок в UI. */
export const ONBOARDING_WINDOWS = [
  "WEEKDAY_MORNING",
  "WEEKDAY_EVENING",
  "WEEKEND_DAY",
  "WEEKEND_EVENING",
] as const;

/** Бюджет на историю: в валюте пилотных стран; в остальных — пересчёт (inCurrency). */
export const ONBOARDING_BUDGET: Record<"low" | "mid", Record<CurrencyCode, number>> = {
  low: { RSD: 1500, AMD: 5000 },
  mid: { RSD: 4000, AMD: 15000 },
};

/** Сумма идеи или бюджета в валюте человека: своя у пилотных стран, иначе пересчёт из динаров. */
export function inCurrency(byCountry: Record<CurrencyCode, number>, currency: Currency): number {
  const own = (byCountry as Record<string, number>)[currency];
  if (own != null) return own;
  return byCountry.RSD === 0 ? 0 : roundNice(convert(byCountry.RSD, "RSD", currency));
}
