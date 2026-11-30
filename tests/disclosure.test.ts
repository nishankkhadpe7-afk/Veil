
import { describe, expect, it } from "vitest";
import {
  classifyDisclosureIntent,
  getDisclosureRecommendations,
} from "../src/veil-core/disclosure";

describe("Local disclosure intent classification", () => {
  it("classifies explanation tasks", () => {
    expect(classifyDisclosureIntent("Explain this document").intent)
      .toBe("EXPLAIN");
  });

  it("classifies reply tasks", () => {
    expect(classifyDisclosureIntent("Draft a reply").intent)
      .toBe("REPLY");
  });

  it("classifies risk checks", () => {
    expect(classifyDisclosureIntent("Identify risks and deadlines").intent)
      .toBe("RISK_CHECK");
  });

  it("classifies private calculations", () => {
    expect(classifyDisclosureIntent("Calculate whether I can afford rent").intent)
      .toBe("PRIVATE_COMPUTE");
  });

  it("only recommends types that were detected", () => {
    const result = getDisclosureRecommendations(
      "Identify risks and deadlines",
      ["DATE", "EMAIL"],
    );

    expect(result.recommendedTypes).toEqual(["DATE"]);
  });

  it("does not recommend disclosure for unrelated text", () => {
    const result = getDisclosureRecommendations(
      "Explain this document",
      ["NAME", "EMAIL", "AMOUNT"],
    );

    expect(result.recommendedTypes).toEqual([]);
  });
});
