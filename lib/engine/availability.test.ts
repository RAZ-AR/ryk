import { describe, expect, it } from "vitest";
import { availableHere } from "./availability";

const e = (kind: "EVENT" | "RITUAL", city: string | null, seasons: string[] = []) => ({
  kind,
  city,
  seasons,
});

describe("availableHere", () => {
  it("событие чужого города не показываем, своего — показываем", () => {
    expect(availableHere(e("EVENT", "Белград"), "Ереван", "winter")).toBe(false);
    expect(availableHere(e("EVENT", "Belgrade"), "Белград", "winter")).toBe(true);
  });

  it("ритуал живёт в любом городе", () => {
    expect(availableHere(e("RITUAL", "Белград"), "Ереван", "winter")).toBe(true);
  });

  it("летнее зимой не показываем, круглогодичное — показываем", () => {
    expect(availableHere(e("RITUAL", null, ["summer"]), "Белград", "winter")).toBe(false);
    expect(availableHere(e("RITUAL", null, ["summer"]), "Белград", "summer")).toBe(true);
    expect(availableHere(e("RITUAL", null), "Белград", "winter")).toBe(true);
  });
});
