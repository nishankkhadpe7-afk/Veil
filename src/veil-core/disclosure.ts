
export type DisclosureIntent =
  | "EXPLAIN"
  | "REPLY"
  | "RISK_CHECK"
  | "PRIVATE_COMPUTE";

export type DisclosureSuggestion = {
  intent: DisclosureIntent;
  recommendedTypes: string[];
  reason: string;
};

const RULES: Record<
  DisclosureIntent,
  { keywords: string[]; recommendedTypes: string[]; reason: string }
> = {
  EXPLAIN: {
    keywords: ["explain", "understand", "summarize", "summary", "meaning"],
    recommendedTypes: [],
    reason: "General explanations usually need no private details.",
  },
  REPLY: {
    keywords: ["reply", "respond", "response", "draft", "write back"],
    recommendedTypes: ["DATE"],
    reason: "A relevant deadline may help draft a reply.",
  },
  RISK_CHECK: {
    keywords: ["risk", "obligation", "deadline", "penalty", "legal"],
    recommendedTypes: ["DATE", "AMOUNT"],
    reason: "Dates and amounts may be relevant to identifying risks.",
  },
  PRIVATE_COMPUTE: {
    keywords: [
  "private compute",
  "calculate",
  "calculation",
  "salary",
  "rent",
  "budget",
  "afford",
],
    recommendedTypes: ["AMOUNT"],
    reason: "Amounts are needed for the requested calculation.",
  },
};

export function classifyDisclosureIntent(
  task: string,
): DisclosureSuggestion {
  const normalized = task.toLowerCase();

  let intent: DisclosureIntent = "EXPLAIN";
  let highestScore = 0;

  for (const [candidate, rule] of Object.entries(RULES) as [
    DisclosureIntent,
    (typeof RULES)[DisclosureIntent],
  ][]) {
    const score = rule.keywords.reduce(
      (total, keyword) => total + (normalized.includes(keyword) ? 1 : 0),
      0,
    );

    if (score > highestScore) {
      highestScore = score;
      intent = candidate;
    }
  }

  const rule = RULES[intent];

  return {
    intent,
    recommendedTypes: [...rule.recommendedTypes],
    reason: rule.reason,
  };
}

export function getDisclosureRecommendations(
  task: string,
  detectedTypes: string[],
): DisclosureSuggestion {
  const suggestion = classifyDisclosureIntent(task);

  return {
    ...suggestion,
    recommendedTypes: suggestion.recommendedTypes.filter((type) =>
      detectedTypes.includes(type),
    ),
  };
}
