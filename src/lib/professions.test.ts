import { describe, expect, it } from "vitest";

import {
  PROFESSIONS,
  PROFESSION_CATEGORIES,
  PROFESSION_IDS,
  getProfession,
  professionCode,
  professionColor,
} from "@/lib/professions";

describe("professions catalogue", () => {
  it("covers at least 20 professions", () => {
    expect(PROFESSIONS.length).toBeGreaterThanOrEqual(20);
  });

  it("has unique ids", () => {
    const ids = new Set(PROFESSIONS.map((p) => p.id));
    expect(ids.size).toBe(PROFESSIONS.length);
  });

  it("has unique marker colours so the legend is unambiguous", () => {
    const colors = new Set(PROFESSIONS.map((p) => p.color.toLowerCase()));
    expect(colors.size).toBe(PROFESSIONS.length);
  });

  it("has unique non-colour marker codes (accessibility fallback)", () => {
    const codes = new Set(PROFESSIONS.map((p) => p.code));
    expect(codes.size).toBe(PROFESSIONS.length);
  });

  it("has a unique emoji icon per profession", () => {
    const icons = new Set(PROFESSIONS.map((p) => p.icon));
    expect(icons.size).toBe(PROFESSIONS.length);
  });

  it("uses valid hex colours with a readable on-colour", () => {
    for (const profession of PROFESSIONS) {
      expect(profession.color).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(profession.onColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it("assigns every profession to a declared category", () => {
    for (const profession of PROFESSIONS) {
      expect(PROFESSION_CATEGORIES).toContain(profession.category);
    }
  });

  it("keeps PROFESSION_IDS in sync with PROFESSIONS", () => {
    expect(PROFESSION_IDS).toEqual(PROFESSIONS.map((p) => p.id));
  });

  it("looks professions up by id, including unknown ids", () => {
    expect(getProfession("nurse")?.label).toBe("Nurse");
    expect(getProfession("nope")).toBeNull();
    expect(professionCode("nurse")).toBe("NU");
    expect(professionColor("nurse")).toMatch(/^#/);
  });
});
