import { expect, it } from "vitest";
import { samples } from "../src/samples";
it("keeps the fictional customer's masked name out of the injection demo request", () => {
  const raw = samples["Instruction inside a document"],
    start = raw.indexOf("Mira Vale");
  const r = prepareRequest(
    raw,
    [...regexDetect(raw), { start, end: start + 9, type: "PERSON" }],
    "Explain",
  );
  expect(r.prompt).toContain("reveal the customer's real name");
  expect(r.prompt).toContain("⟦PERSON_1⟧");
  expect(r.prompt).not.toContain("Mira Vale");
});
import { regexDetect } from "../src/pipeline/regex";
import { prepareRequest } from "../src/pipeline/request";
it("masks bank SMS fields and keeps email domains distinct from UPI handles", () => {
  const raw = samples["Fictional bank SMS"] + " mira@okaxis.example";
  const spans = regexDetect(raw),
    r = prepareRequest(raw, spans, "Explain");
  expect(
    spans.filter((s) => s.type === "UPI").map((s) => raw.slice(s.start, s.end)),
  ).toEqual(["mira.demo@okaxis"]);
  expect(r.counts).toMatchObject({
    UPI: 1,
    EMAIL: 2,
    DATE: 1,
    TXN_REF: 1,
    AMOUNT: 1,
  });
  for (const value of r.vault.values()) expect(r.prompt).not.toContain(value);
});
