import { DEFAULT_CITY, findCity, localDate } from "@/lib/cities";
import { seasonOf, type Season } from "@/lib/engine/dailyJoy";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import ru from "@/messages/ru.json";

/*
 * Деньги и место человека (ADR-020).
 *
 * Две валюты, и их нельзя путать:
 *  - валюта бюджета — в ней человек назвал свой бюджет; меняется только им;
 *  - валюта показа — в ней он видит цены; по умолчанию валюта города,
 *    где он сейчас, в том числе на неделе в другом городе.
 * Цены каталога хранятся в своей валюте и пересчитываются при показе
 * и при сравнении с бюджетом.
 */

export const CURRENCIES = ["RSD", "AMD", "EUR", "USD", "RUB", "GEL"] as const;
export type Currency = (typeof CURRENCIES)[number];

/** Сколько единиц валюты в одном евро. */
// shortcut: курсы зашиты руками и показываются как «≈»; подключить источник курсов, когда валют станет больше или точность станет важна.
const PER_EUR: Record<Currency, number> = {
  EUR: 1,
  RSD: 117,
  AMD: 430,
  USD: 1.15,
  RUB: 95,
  GEL: 3.1,
};

export function asCurrency(value: unknown): Currency | null {
  return typeof value === "string" && (CURRENCIES as readonly string[]).includes(value)
    ? (value as Currency)
    : null;
}

/** Незнакомую валюту не пересчитываем — возвращаем как есть. */
export function convert(amount: number, from: string, to: string): number {
  const a = asCurrency(from);
  const b = asCurrency(to);
  if (!a || !b || a === b) return amount;
  return (amount / PER_EUR[a]) * PER_EUR[b];
}

/** Две значащие цифры для пересчитанного: «≈ 7 900», а не «≈ 7 934,18». */
export function roundNice(n: number): number {
  if (n < 100) return Math.max(1, Math.round(n));
  const step = 10 ** (Math.floor(Math.log10(n)) - 1);
  return Math.round(n / step) * step;
}

export type Place = {
  city: string | null;
  currency: string | null;
  awayCity: string | null;
  awayUntil: Date | null;
};

/** Город, где человек сейчас: временный — до конца недели, иначе домашний. */
export function currentCity(p: Place, now: Date = new Date()): string | null {
  return p.awayCity && p.awayUntil && p.awayUntil > now ? p.awayCity : p.city;
}

/** Без города валюта неизвестна: берём евро, понятное в любой стране. */
function cityCurrency(city: string | null): Currency {
  return findCity(city)?.country.currency ?? "EUR";
}

/** В чём назван бюджет: выбор человека или валюта домашнего города. */
export function budgetCurrency(p: Place): Currency {
  return asCurrency(p.currency) ?? cityCurrency(p.city);
}

/** В чём показывать цены: выбор человека или валюта города, где он сейчас. */
export function displayCurrency(p: Place, now: Date = new Date()): Currency {
  return asCurrency(p.currency) ?? cityCurrency(currentCity(p, now));
}

/** Сезон в городе, где человек сейчас (пилот — северное полушарие). */
export function seasonHere(city: string | null, now: Date = new Date()): Season {
  return seasonOf(localDate(findCity(city) ?? DEFAULT_CITY, now).iso);
}

const LABELS: Record<string, Record<string, string>> = { ru: ru.money, en: en.money, es: es.money };
const TAGS: Record<string, string> = { ru: "ru-RU", en: "en-US", es: "es-ES" };

/**
 * Сумма для текстов вне интерфейса (бот, открытка): «2 200 дин», «2,200 RSD».
 * Подписи валют — те же, что в messages/*.json, чтобы бот и экран не спорили.
 */
export function formatMoney(amount: number, currency: string, locale: string): string {
  const l = locale.toLowerCase();
  const labels = LABELS[l] ?? LABELS.ru;
  if (amount === 0) return labels.free;
  const n = new Intl.NumberFormat(TAGS[l] ?? TAGS.ru).format(amount);
  return `${n} ${asCurrency(currency) ? labels[currency] : currency}`;
}
