
export type ComputeOperation = {
  id: string;
  op: "ADD" | "SUBTRACT" | "MULTIPLY" | "DIVIDE";
  left: string;
  right: string;
};

export type ComputePlan = {
  operations: ComputeOperation[];
  answer: string;
};

const MAX_OPERATIONS = 50;
const MAX_AMOUNT = Number.MAX_SAFE_INTEGER;

const TOKEN_PATTERN = /^⟦[A-Z][A-Z0-9_]*_[1-9]\d*⟧$/;
const OPERATION_ID_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]{0,39}$/;
const ANSWER_SLOT_PATTERN = /\{\{([a-zA-Z][a-zA-Z0-9_]*)\}\}/g;

function parseAmount(value: string): number {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("A private value is not a valid amount.");
  }

  const normalized = value
    .toLowerCase()
    .trim()
    .replace(/^(?:₹|rs\.?|inr)\s*/i, "")
    .replace(/\s*(?:rupees?)$/i, "")
    .replace(/,/g, "");

  const match = normalized.match(
    /^(-?\d+(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|lac|l)?$/,
  );

  if (!match) {
    throw new Error("A private value is not a valid amount.");
  }

  const amount = Number(match[1]);
  const unit = match[2] ?? "";

  const multiplier =
    unit.startsWith("crore") || unit === "cr"
      ? 10000000
      : unit.startsWith("lakh") ||
          unit.startsWith("lac") ||
          unit === "l"
        ? 100000
        : 1;

  const result = amount * multiplier;

  if (!Number.isFinite(result) || Math.abs(result) > MAX_AMOUNT) {
    throw new Error("Invalid or excessively large numeric amount.");
  }

  return result;
}

function validatePlan(plan: ComputePlan, vault: Map<string, string>) {
  if (
    !plan ||
    typeof plan !== "object" ||
    !Array.isArray(plan.operations) ||
    typeof plan.answer !== "string" ||
    plan.answer.length > 2000
  ) {
    throw new Error("Invalid private compute plan.");
  }

  if (plan.operations.length === 0) {
    throw new Error("The calculation plan contains no operations.");
  }

  if (plan.operations.length > MAX_OPERATIONS) {
    throw new Error("The calculation plan exceeds the 50-operation limit.");
  }

  const answerWithoutSlots = plan.answer.replace(ANSWER_SLOT_PATTERN, "");

  if (/\d|⟦|⟧/.test(answerWithoutSlots)) {
    throw new Error("The answer template contains an unverified value.");
  }

  const ids = new Set<string>();
  const previousIds = new Set<string>();

  for (const operation of plan.operations) {
    if (
      !operation ||
      typeof operation !== "object" ||
      typeof operation.id !== "string" ||
      !OPERATION_ID_PATTERN.test(operation.id) ||
      ids.has(operation.id)
    ) {
      throw new Error("Invalid or duplicate operation ID.");
    }

    if (
      !["ADD", "SUBTRACT", "MULTIPLY", "DIVIDE"].includes(operation.op)
    ) {
      throw new Error("Unsupported calculation operation.");
    }

    if (
      typeof operation.left !== "string" ||
      typeof operation.right !== "string"
    ) {
      throw new Error("Invalid calculation input.");
    }

    const validReference = (reference: string) => {
      if (TOKEN_PATTERN.test(reference)) {
        return vault.has(reference);
      }

      return previousIds.has(reference);
    };

    if (
      !validReference(operation.left) ||
      !validReference(operation.right)
    ) {
      throw new Error(
        "Inputs must reference existing private tokens or earlier operations.",
      );
    }

    ids.add(operation.id);
    previousIds.add(operation.id);
  }

  // Every answer placeholder must refer to an actual calculation.
  const placeholders = [...plan.answer.matchAll(ANSWER_SLOT_PATTERN)];

  for (const match of placeholders) {
    if (!ids.has(match[1])) {
      throw new Error("The answer references an unknown calculation.");
    }
  }

  if (placeholders.length === 0) {
    throw new Error("The answer must include a calculated result.");
  }

  return ids;
}

export function evaluatePrivatePlan(
  plan: ComputePlan,
  vault: Map<string, string>,
): string {
  if (!(vault instanceof Map)) {
    throw new Error("Private value vault is unavailable.");
  }

  const ids = validatePlan(plan, vault);

  const operations = new Map(
    plan.operations.map((item) => [item.id, item]),
  );

  const results = new Map<string, number>();
  const visiting = new Set<string>();

  function resolve(reference: string): number {
    if (vault.has(reference)) {
      return parseAmount(vault.get(reference)!);
    }

    if (!ids.has(reference)) {
      throw new Error("The plan references an unknown private value.");
    }

    if (results.has(reference)) {
      return results.get(reference)!;
    }

    if (visiting.has(reference)) {
      throw new Error("Circular calculation dependency detected.");
    }

    const operation = operations.get(reference);

    if (!operation) {
      throw new Error("Calculation operation is missing.");
    }

    visiting.add(reference);

    try {
      const left = resolve(operation.left);
      const right = resolve(operation.right);

      let result: number;

      switch (operation.op) {
        case "ADD":
          result = left + right;
          break;

        case "SUBTRACT":
          result = left - right;
          break;

        case "MULTIPLY":
          result = left * right;
          break;

        case "DIVIDE":
          if (right === 0) {
            throw new Error("Division by zero is not allowed.");
          }
          result = left / right;
          break;

        default:
          throw new Error("Unsupported calculation operation.");
      }

      if (!Number.isFinite(result) || Math.abs(result) > MAX_AMOUNT) {
        throw new Error("Calculation produced an invalid result.");
      }

      results.set(reference, result);
      return result;
    } finally {
      visiting.delete(reference);
    }
  }

  for (const operation of plan.operations) {
    resolve(operation.id);
  }

  return plan.answer.replace(
    ANSWER_SLOT_PATTERN,
    (_, id: string) => {
      const result = results.get(id);

      if (result === undefined) {
        throw new Error("The answer references an unavailable result.");
      }

      return result.toLocaleString("en-IN", {
        maximumFractionDigits: 2,
      });
    },
  );
}
