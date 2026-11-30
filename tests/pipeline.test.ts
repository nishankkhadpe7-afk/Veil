import { beforeEach, describe, expect, it, vi } from "vitest";
import { regexDetect } from "../src/pipeline/regex";
import { merge } from "../src/pipeline/merge";
import { redact } from "../src/pipeline/redact";
import { rehydrate } from "../src/pipeline/rehydrate";
import { nanoDetect } from "../src/pipeline/nano";
import { run, scan } from "../src/pipeline/run";
import { nanoReadImage } from "../src/pipeline/image";
import { infer, readImageOnDevice } from "../src/lib/firebase";
vi.mock("../src/lib/firebase", () => ({
  infer: vi.fn(),
  readImageOnDevice: vi.fn(),
}));
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("navigator", { onLine: true });
});
const opts = {
  steps: [],
  device: false,
  offline: false,
  confirmed: true,
  reduced: true,
};

describe("local detection and masking", () => {
  it.each([
    ["a@example.invalid", "EMAIL"],
    ["+91 98765 43210", "PHONE"],
    ["4111 1111 1111 1111", "CARD"],
    ["1234 5678 9012", "ID_NUMBER"],
    ["ABCDE1234F", "ID_NUMBER"],
    ["TEST0123456", "ACCOUNT"],
    ["sk-test123456", "CREDENTIAL"],
    ["AIzaTest123456789", "CREDENTIAL"],
    ["ghp_Test123456789", "CREDENTIAL"],
    ["192.0.2.9", "IP"],
    ["https://example.invalid/?token=abc", "CREDENTIAL"],
    ["₹1,250.50", "AMOUNT"],
    ["$45", "AMOUNT"],
  ])("detects %s", (value, type) =>
    expect(regexDetect(value)).toContainEqual({
      start: 0,
      end: value.length,
      type,
    }),
  );
  it("rejects invalid card and IPv4 candidates", () =>
    expect(regexDetect("4111111111111112 999.0.0.1")).toEqual([]));
  it("covers both tails of an overlap", () =>
    expect(
      merge([
        { start: 0, end: 4, type: "A" },
        { start: 2, end: 8, type: "B" },
      ]),
    ).toEqual([{ start: 0, end: 8, type: "B" }]));
  it("reuses tokens, avoids literal token collisions and restores once", () => {
    const raw = "⟦EMAIL_1⟧ a@b.co and a@b.co";
    const { redacted, vault } = redact(raw, regexDetect(raw));
    expect(redacted).toBe("⟦EMAIL_1⟧ ⟦EMAIL_2⟧ and ⟦EMAIL_2⟧");
    expect(rehydrate(redacted, vault).text).toBe(raw);
    expect(rehydrate("⟦OTHER_7⟧", vault)).toMatchObject({
      missing: ["⟦EMAIL_2⟧"],
      unmatched: ["⟦OTHER_7⟧"],
    });
  });
      it("rejects invalid redaction spans", () => {
    const invalidSpans = [
      { start: -1, end: 4, type: "EMAIL" },
      { start: 0, end: 0, type: "EMAIL" },
      { start: 0, end: 10, type: "EMAIL" },
      { start: 0.5, end: 4, type: "EMAIL" },
      { start: 0, end: 4.5, type: "EMAIL" },
      { start: 0, end: 4, type: "" },
    ];

    for (const span of invalidSpans) {
      expect(() => redact("test", [span])).toThrow(
        "Invalid redaction span",
      );
    }
  });

  it("accepts valid spans at the text boundaries", () => {
    const result = redact("test", [
      { start: 0, end: 4, type: "EMAIL" },
    ]);

    expect(result.redacted).toBe("⟦EMAIL_1⟧");
    expect(result.vault.get("⟦EMAIL_1⟧")).toBe("test");
  });

  it("rejects invalid spans before making a cloud request", async () => {
    await expect(
      run("private", [{ start: -1, end: 4, type: "EMAIL" }], "Reply", opts),
    ).rejects.toThrow("Invalid redaction span");

    expect(infer).not.toHaveBeenCalled();
  });
  it("finds repeated names across overlapping chunks", async () => {
    const text = "x".repeat(1998) + "Mira Mira";
    const result = await nanoDetect(
      text,
      async (p) => ({
        source: "on-device",
        text: JSON.stringify({
          entities: p.includes("Mira")
            ? [{ text: "Mira", type: "PERSON" }]
            : [],
        }),
      }),
      () => {},
    );
    expect(merge(result).map((s) => s.start)).toEqual([1998, 2003]);
  });
});
describe("routing with mocked inference", () => {
  it("records the exact cloud prompt and restores locally", async () => {
    vi.mocked(infer).mockResolvedValue({
      source: "in_cloud",
      text: "Write to ⟦EMAIL_1⟧",
    });
    const raw = "a@b.co",
      r = await run(raw, regexDetect(raw), "Reply", opts);
    expect(infer).toHaveBeenCalledWith("cloud", r.receipt.payload);
    expect(JSON.stringify(r.receipt)).not.toContain(raw);
    expect(r.answer).toBe("Write to a@b.co");
  });
  it("requires reduced-protection consent", async () => {
    await expect(
      run("Mira", [], "Explain", { ...opts, confirmed: false }),
    ).rejects.toThrow("Confirm");
    expect(infer).not.toHaveBeenCalled();
  });
  it("blocks an exposed duplicate before any cloud call", async () => {
    await expect(
      run("Mira Mira", [{ start: 0, end: 4, type: "PERSON" }], "Reply", opts),
    ).rejects.toThrow("blocked");
    expect(infer).not.toHaveBeenCalled();
  });
  it("forces raw input to the device in offline mode", async () => {
    vi.mocked(infer).mockResolvedValue({ source: "device", text: "Done" });
    const r = await run("private", [], "Explain", {
      ...opts,
      device: true,
      offline: true,
      confirmed: false,
    });
    expect(infer).toHaveBeenCalledTimes(1);
    expect(infer).toHaveBeenCalledWith(
      "lite",
      expect.stringContaining("private"),
    );
    expect(r.receipt.payload).toBeNull();
  });
  it("never retries raw text after a failed reviewed request", async () => {
    vi.mocked(infer)
      .mockRejectedValueOnce(Error())
      .mockResolvedValueOnce({ source: "device", text: "local answer" });
    const r = await run("a@b.co", regexDetect("a@b.co"), "Explain", {
      ...opts,
      device: true,
    });
    expect(r.failure).toBeTruthy();
    expect(infer).toHaveBeenCalledTimes(1);
    expect(r.receipt.payload).toContain("⟦EMAIL_1⟧");
    expect(
      r.receipt.steps.find((s) => s.name === "Cloud request failed")?.ok,
    ).toBe(false);
  });
  it("requires review again when a device scan fails", async () => {
    vi.mocked(infer).mockResolvedValue({ text: "{}", source: "device" });
    expect(await scan("a@b.co", true)).toMatchObject({
      reduced: true,
      spans: [{ type: "EMAIL" }],
    });
  });
});

it("restores tokens after SDK fallback using only the reviewed payload", async () => {
  vi.mocked(infer).mockResolvedValue({
    source: "on_device",
    text: "Hello ⟦EMAIL_1⟧",
  });
  const raw = "a@b.co",
    result = await run(raw, regexDetect(raw), "Reply", opts);
  expect(result.label).toBe("On-device answer (SDK fallback)");
  expect(result.answer).toBe("Hello a@b.co");
  expect(infer).toHaveBeenCalledTimes(1);
});
it("skips malformed entities and preserves original offsets through case and whitespace changes", async () => {
  vi.mocked(infer).mockResolvedValue({
    source: "on_device",
    text: JSON.stringify({
      entities: [null, {}, { text: "Mira Vale", type: "PERSON" }],
    }),
  });
  const raw = "MIRA\t  VALE met mira vale";
  const r = await scan(raw, true);
  expect(r.spans.map((s) => raw.slice(s.start, s.end))).toEqual([
    "MIRA\t  VALE",
    "mira vale",
  ]);
  expect(r.reduced).toBe(false);
});
it("continues after invalid JSON and records both chunk outcomes", async () => {
  vi.mocked(infer)
    .mockResolvedValueOnce({ source: "on_device", text: "invalid" })
    .mockResolvedValueOnce({
      source: "on_device",
      text: '{"entities":[{"text":"Mira","type":"PERSON"}]}',
    });
  const r = await scan("x".repeat(2000) + "Mira", true);
  expect(r.reduced).toBe(true);
  expect(r.steps.slice(1).map((s) => s.ok)).toEqual([false, true]);
  expect(r.spans).toContainEqual({ start: 2000, end: 2004, type: "PERSON" });
});
it("marks all failed chunks as reduced", async () => {
  vi.mocked(infer).mockRejectedValue(Error());
  const r = await scan("x".repeat(2100), true);
  expect(r.reduced).toBe(true);
  expect(r.steps.slice(1).map((s) => s.ok)).toEqual([false, false]);
});
it("requires consent after a failed middle chunk", async () => {
  const ok = { source: "on_device", text: '{"entities":[]}' };
  vi.mocked(infer)
    .mockResolvedValueOnce(ok)
    .mockRejectedValueOnce(Error())
    .mockResolvedValueOnce(ok);
  const raw = "x".repeat(3900),
    review = await scan(raw, true);
  expect(review).toMatchObject({ completed: 2, total: 3, reduced: true });
  await expect(
    run(raw, review.spans, "Reply", { ...opts, ...review, confirmed: false }),
  ).rejects.toThrow("Confirm");
  expect(infer).toHaveBeenCalledTimes(3);
});
it("sends only redacted transcribed text after reading an image", async () => {
  const file = new File(["private image bytes"], "demo.png", {
    type: "image/png",
  });
  vi.mocked(readImageOnDevice).mockResolvedValue({
    source: "on_device",
    text: '{"text":"Patient Mira","entities":[{"text":"Mira","type":"PERSON"}]}',
  });
  vi.mocked(infer).mockResolvedValue({
    source: "in_cloud",
    text: "Hello ⟦PERSON_1⟧",
  });
  const { raw, review } = await nanoReadImage(file);
  const r = await run(raw, review.spans, "Reply", { ...opts, ...review });
  expect(readImageOnDevice).toHaveBeenCalledWith(
    "image/png",
    btoa("private image bytes"),
  );
  const calls = vi.mocked(infer).mock.calls;
  expect(calls).toEqual([["cloud", r.receipt.payload]]);
  expect(r.receipt.payload).toContain("Patient ⟦PERSON_1⟧");
  for (const secret of ["inlineData", btoa("private image bytes"), "Mira"])
    expect(r.receipt.payload).not.toContain(secret);
});
it("marks overlapping labels and unmatched model entities as ambiguous", async () => {
  for (const entity of [
    { type: "PERSON", text: "a@b.co" },
    { type: "PERSON", text: "Absent" },
  ]) {
    vi.mocked(infer).mockResolvedValue({
      source: "on_device",
      text: JSON.stringify({ entities: [entity] }),
    });
    expect(await scan("a@b.co", true)).toMatchObject({
      reduced: false,
      ambiguous: true,
    });
  }
  vi.mocked(infer).mockResolvedValue({
    source: "on_device",
    text: '{"entities":[]}',
  });
  expect(await scan("a@b.co", true)).toMatchObject({
    reduced: false,
    ambiguous: false,
  });
});
