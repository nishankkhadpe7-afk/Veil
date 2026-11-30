export type ShieldPreset = "Finance" | "Health" | "Legal" | "Career";

export type ShieldProfile = {
  name: ShieldPreset;
  description: string;
  protectedTypes: string[];
};

export const SHIELD_PROFILES: Record<ShieldPreset, ShieldProfile> = {
  Finance: {
    name: "Finance",
    description: "Prioritises detected financial and payment information.",
    protectedTypes: [
      "PERSON", "EMAIL", "PHONE", "AMOUNT", "ID_NUMBER",
      "ACCOUNT", "CARD", "UPI", "TXN_REF", "CREDENTIAL",
    ],
  },

  Health: {
    name: "Health",
    description: "Prioritises detected personal and identifying information.",
    protectedTypes: [
      "PERSON", "EMAIL", "PHONE", "DATE", "ID_NUMBER",
    ],
  },

  Legal: {
    name: "Legal",
    description: "Prioritises detected identifying details, dates and amounts.",
    protectedTypes: [
      "PERSON", "EMAIL", "PHONE", "DATE", "AMOUNT", "ID_NUMBER",
    ],
  },

  Career: {
    name: "Career",
    description: "Prioritises detected personal and employment-related information.",
    protectedTypes: [
      "PERSON", "EMAIL", "PHONE", "DATE", "ID_NUMBER",
      "ACCOUNT", "CREDENTIAL", "AMOUNT",
    ],
  },
};

export function getShieldRecommendations(
  preset: ShieldPreset,
  detectedTypes: string[],
) {
  const profile = SHIELD_PROFILES[preset];

  return {
    ...profile,
    recommendedTypes: profile.protectedTypes.filter((type) =>
      detectedTypes.includes(type),
    ),
  };
}