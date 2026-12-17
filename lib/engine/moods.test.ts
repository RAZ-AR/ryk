import { describe, expect, it } from "vitest";
import { pickForMood } from "./moods";

const e = (id: string, category: "NATURE" | "CHALLENGE" | "REST", kind: "EVENT" | "RITUAL") => ({
  id,
  category,
  kind,
});

describe("pickForMood", () => {
  const ranked = [
    e("a", "CHALLENGE", "RITUAL"),
    e("b", "NATURE", "EVENT"),
    e("c", "NATURE", "EVENT"),
    e("d", "REST", "RITUAL"),
    e("f", "NATURE", "RITUAL"),
  ];

  it("берёт только категории настроения, в порядке движка, с одним событием", () => {
    expect(pickForMood(ranked, "vanish").map((x) => x.id)).toEqual(["b", "d", "f"]);
  });

  it("если кроме событий ничего нет — добирает событиями", () => {
    expect(pickForMood(ranked.slice(1, 3), "vanish").map((x) => x.id)).toEqual(["b", "c"]);
  });

  it("нет подходящего — пустой список", () => {
    expect(pickForMood(ranked, "gather")).toEqual([]);
  });
});
