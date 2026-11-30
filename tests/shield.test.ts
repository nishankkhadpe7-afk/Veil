
import { describe, expect, it } from "vitest";
import {
  SHIELD_PROFILES,
  getShieldRecommendations,
} from "../src/veil-core/shield";

describe("Shield presets", () => {
  it("defines all four presets", () => {
    expect(Object.keys(SHIELD_PROFILES)).toEqual([
      "Finance",
      "Health",
      "Legal",
      "Career",
    ]);
  });

  it("recommends financial fields detected in a document", () => {
    const result = getShieldRecommendations("Finance", [
      "PERSON",
      "AMOUNT",
      "EMAIL",
      "DATE",
    ]);

    expect(result.recommendedTypes).toEqual([
      "PERSON",
      "EMAIL",
      "AMOUNT",
    ]);
  });

  it("recommends detected personal fields", () => {
  const result = getShieldRecommendations("Health", [
    "PERSON",
    "PHONE",
    "AMOUNT",
  ]);

  expect(result.recommendedTypes).toEqual([
    "PERSON",
    "PHONE",
  ]);
});

  it("recommends legal document fields", () => {
  const result = getShieldRecommendations("Legal", [
    "PERSON",
    "PHONE",
    "DATE",
    "AMOUNT",
    "EMAIL",
  ]);

  expect(result.recommendedTypes).toEqual([
    "PERSON",
    "EMAIL",
    "PHONE",
    "DATE",
    "AMOUNT",
  ]);
});

  it("recommends career-related personal fields", () => {
  const result = getShieldRecommendations("Career", [
    "PERSON",
    "EMAIL",
    "PHONE",
    "AMOUNT",
    "DATE",
  ]);

  expect(result.recommendedTypes).toEqual([
    "PERSON",
    "EMAIL",
    "PHONE",
    "DATE",
    "AMOUNT",
  ]);
});

  it("does not recommend fields that were not detected", () => {
    const result = getShieldRecommendations("Finance", []);

    expect(result.recommendedTypes).toEqual([]);
  });
});
