import { it, expect } from "vitest";
import { prepareRequest, authorizeRequest } from "../src/pipeline/request";
it("measures protected values across the task, policy, and document", () => {
  const raw = "Preserve Reply Mira Mira";
  const r = prepareRequest(
    raw,
    [
      { start: 0, end: 8, type: "OTHER" },
      { start: 15, end: 19, type: "PERSON" },
    ],
    "Reply",
  );
  expect(r.maskedValuesInRequest).toBe(2);
  expect(() => authorizeRequest(r, false, true)).toThrow("blocked");
});
import { maskedSpans } from "../src/pipeline/request";
it("keeps only explicitly selected types and can mask them again", () => {
  const raw = "Mira $20",
    spans = [
      { start: 0, end: 4, type: "PERSON" },
      { start: 5, end: 8, type: "AMOUNT" },
    ];
  for (const [kept, expected] of [
    [[], false],
    [["AMOUNT"], true],
    [[], false],
  ] as const) {
    const r = prepareRequest(
      raw,
      maskedSpans(spans, new Set(kept)),
      "Risk check",
    );
    expect(r.prompt.includes("$20")).toBe(expected);
    expect(r.prompt).not.toContain("Mira");
  }
});
