
import { describe, expect, it } from "vitest";
import {
  evaluatePrivatePlan,
  type ComputePlan,
} from "../src/veil-core/compute";

describe("Private Compute", () => {
  const vault = new Map<string, string>([
    ["⟦AMOUNT_1⟧", "₹50,000"],
    ["⟦AMOUNT_2⟧", "₹25,000"],
    ["⟦AMOUNT_3⟧", "2 lakh"],
    ["⟦AMOUNT_4⟧", "1.5 crore"],
    ["⟦DATE_OF_BIRTH_1⟧", "2005"],
  ]);

  it("subtracts private amounts locally", () => {
    const plan: ComputePlan = {
      operations: [
        {
          id: "remaining",
          op: "SUBTRACT",
          left: "⟦AMOUNT_1⟧",
          right: "⟦AMOUNT_2⟧",
        },
      ],
      answer: "Remaining amount: ₹{{remaining}}",
    };

    expect(evaluatePrivatePlan(plan, vault)).toBe(
      "Remaining amount: ₹25,000",
    );
  });

  it("supports lakh and crore amounts", () => {
    const plan: ComputePlan = {
      operations: [
        {
          id: "total",
          op: "ADD",
          left: "⟦AMOUNT_3⟧",
          right: "⟦AMOUNT_4⟧",
        },
      ],
      answer: "Total: ₹{{total}}",
    };

    expect(evaluatePrivatePlan(plan, vault)).toBe(
      "Total: ₹1,52,00,000",
    );
  });

  it("supports multiplication and division", () => {
    const plan: ComputePlan = {
      operations: [
        {
          id: "monthly",
          op: "DIVIDE",
          left: "⟦AMOUNT_1⟧",
          right: "⟦AMOUNT_2⟧",
        },
        {
          id: "doubled",
          op: "MULTIPLY",
          left: "monthly",
          right: "⟦AMOUNT_2⟧",
        },
      ],
      answer: "Calculated result: ₹{{doubled}}",
    };

    expect(evaluatePrivatePlan(plan, vault)).toBe(
      "Calculated result: ₹50,000",
    );
  });

  it("rejects unknown private tokens", () => {
    const plan: ComputePlan = {
      operations: [
        {
          id: "result",
          op: "ADD",
          left: "⟦UNKNOWN_1⟧",
          right: "⟦AMOUNT_2⟧",
        },
      ],
      answer: "Result: {{result}}",
    };

    expect(() => evaluatePrivatePlan(plan, vault)).toThrow();
  });

  it("rejects unsupported operations", () => {
    const plan = {
      operations: [
        {
          id: "result",
          op: "EXECUTE",
          left: "⟦AMOUNT_1⟧",
          right: "⟦AMOUNT_2⟧",
        },
      ],
      answer: "Result: {{result}}",
    } as unknown as ComputePlan;

    expect(() => evaluatePrivatePlan(plan, vault)).toThrow(
      "Unsupported calculation operation.",
    );
  });

  it("rejects division by zero", () => {
    const zeroVault = new Map(vault);
    zeroVault.set("⟦AMOUNT_5⟧", "0");

    const plan: ComputePlan = {
      operations: [
        {
          id: "result",
          op: "DIVIDE",
          left: "⟦AMOUNT_1⟧",
          right: "⟦AMOUNT_5⟧",
        },
      ],
      answer: "Result: {{result}}",
    };

    expect(() => evaluatePrivatePlan(plan, zeroVault)).toThrow(
      "Division by zero is not allowed.",
    );
  });

  it("rejects plans with more than 50 operations", () => {
    const operations = Array.from({ length: 51 }, (_, index) => ({
      id: `step${index + 1}`,
      op: "ADD" as const,
      left: index === 0 ? "⟦AMOUNT_1⟧" : `step${index}`,
      right: "⟦AMOUNT_2⟧",
    }));

    const plan: ComputePlan = {
      operations,
      answer: "Result: {{step51}}",
    };

    expect(() => evaluatePrivatePlan(plan, vault)).toThrow(
      "The calculation plan exceeds the 50-operation limit.",
    );
  });

  it("supports token types containing underscores", () => {
    const plan: ComputePlan = {
      operations: [
        {
          id: "year",
          op: "ADD",
          left: "⟦DATE_OF_BIRTH_1⟧",
          right: "⟦AMOUNT_2⟧",
        },
      ],
      answer: "Result: {{year}}",
    };

    expect(evaluatePrivatePlan(plan, vault)).toBe("Result: 27,005");
  });
});
