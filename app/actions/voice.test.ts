import { beforeEach, describe, expect, it, vi } from "vitest";

const findUnique = vi.fn();
const $transaction = vi.fn();
vi.mock("@/lib/prisma", () => ({
  prisma: {
    weeklyStory: { findUnique: (...a: unknown[]) => findUnique(...a) },
    voice: { deleteMany: vi.fn(), upsert: vi.fn() },
    $transaction: (...a: unknown[]) => $transaction(...a),
  },
}));
vi.mock("@/lib/auth/session", () => ({ getSession: async () => ({ userId: "u1" }) }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "ru" }));

const form = (type: string, bytes: number, duration: string, kind = "STORY") => {
  const f = new FormData();
  f.set("kind", kind);
  f.set("duration", duration);
  f.set("audio", new File([new Uint8Array(bytes)], "voice", { type }));
  return f;
};

describe("saveVoice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findUnique.mockResolvedValue({ id: "s1" });
  });

  it.each([
    ["не звук", form("text/html", 100, "5"), "bad_type"],
    ["пустой файл", form("audio/mp4", 0, "5"), "bad_size"],
    ["слишком большой", form("audio/mp4", 1024 * 1024, "5"), "bad_size"],
    ["длиннее 15 секунд", form("audio/webm", 100, "40"), "bad_duration"],
    ["длительность не число", form("audio/webm", 100, "abc"), "bad_duration"],
    ["незнакомый вид", form("audio/webm", 100, "5", "PUBLIC"), "bad_request"],
  ])("отклоняет: %s", async (_name, data, reason) => {
    const { saveVoice } = await import("./voice");
    expect(await saveVoice(data)).toEqual({ ok: false, reason });
    expect($transaction).not.toHaveBeenCalled();
  });

  it("без истории этой недели не сохраняет", async () => {
    findUnique.mockResolvedValue(null);
    const { saveVoice } = await import("./voice");
    expect(await saveVoice(form("audio/mp4", 100, "5"))).toEqual({ ok: false, reason: "no_story" });
  });

  it("сохраняет нормальное голосовое", async () => {
    const { saveVoice } = await import("./voice");
    expect(await saveVoice(form("audio/mp4", 100, "5"))).toEqual({ ok: true });
    expect($transaction).toHaveBeenCalledOnce();
  });
});
