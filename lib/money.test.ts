import { describe, expect, it } from "vitest";
import {
  budgetCurrency,
  convert,
  currentCity,
  displayCurrency,
  formatMoney,
  roundNice,
  seasonHere,
  type Place,
} from "./money";

const place = (over: Partial<Place> = {}): Place => ({
  city: "Белград",
  currency: null,
  awayCity: null,
  awayUntil: null,
  ...over,
});
const now = new Date("2026-12-17T12:00:00Z");
const nextWeek = new Date("2026-12-21T00:00:00Z");

describe("пересчёт", () => {
  it("та же валюта и незнакомая — без изменений", () => {
    expect(convert(2200, "RSD", "RSD")).toBe(2200);
    expect(convert(2200, "XYZ", "AMD")).toBe(2200);
  });

  it("динары в драмы и обратно сходятся", () => {
    const amd = convert(2200, "RSD", "AMD");
    expect(roundNice(amd)).toBe(8100);
    expect(Math.round(convert(amd, "AMD", "RSD"))).toBe(2200);
  });

  it("округляет до двух значащих цифр", () => {
    expect(roundNice(7934.18)).toBe(7900);
    expect(roundNice(456)).toBe(460);
    expect(roundNice(18.8)).toBe(19);
    expect(roundNice(0.2)).toBe(1);
  });
});

describe("где человек и в какой валюте", () => {
  it("по умолчанию — валюта домашнего города", () => {
    expect(displayCurrency(place())).toBe("RSD");
    expect(displayCurrency(place({ city: "Ереван" }))).toBe("AMD");
    expect(displayCurrency(place({ city: "Тбилиси" }))).toBe("EUR");
  });

  it("на неделе в другом городе — его валюта, но бюджет в своей", () => {
    const away = place({ awayCity: "Ереван", awayUntil: nextWeek });
    expect(currentCity(away, now)).toBe("Ереван");
    expect(displayCurrency(away, now)).toBe("AMD");
    expect(budgetCurrency(away)).toBe("RSD");
  });

  it("неделя кончилась — снова дома", () => {
    const away = place({ awayCity: "Ереван", awayUntil: new Date("2026-12-14T00:00:00Z") });
    expect(currentCity(away, now)).toBe("Белград");
  });

  it("выбранная руками валюта сильнее города", () => {
    const p = place({ currency: "EUR", awayCity: "Ереван", awayUntil: nextWeek });
    expect(displayCurrency(p, now)).toBe("EUR");
    expect(budgetCurrency(p)).toBe("EUR");
  });

  it("сезон по местной дате", () => {
    expect(seasonHere("Белград", now)).toBe("winter");
    expect(seasonHere("Ереван", new Date("2026-05-31T21:30:00Z"))).toBe("summer");
  });
});

describe("formatMoney — для бота и открытки", () => {
  it("подпись валюты и разряды по языку", () => {
    expect(formatMoney(2200, "RSD", "RU")).toBe("2\u00a0200 дин");
    expect(formatMoney(2200, "RSD", "en")).toBe("2,200 RSD");
    expect(formatMoney(0, "AMD", "es")).toBe("gratis");
    expect(formatMoney(5, "XYZ", "en")).toBe("5 XYZ");
  });
});
