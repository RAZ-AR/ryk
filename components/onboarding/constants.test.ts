import { describe, expect, it } from "vitest";
import { inCurrency, ONBOARDING_BUDGET } from "./constants";

describe("inCurrency", () => {
  it("пилотная валюта — своё число, остальные — пересчёт из динаров", () => {
    expect(inCurrency(ONBOARDING_BUDGET.low, "AMD")).toBe(5000);
    expect(inCurrency(ONBOARDING_BUDGET.low, "EUR")).toBe(13);
    expect(inCurrency({ RSD: 0, AMD: 0 }, "EUR")).toBe(0);
  });
});
