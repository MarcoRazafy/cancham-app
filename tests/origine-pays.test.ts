import { describe, expect, it } from "vitest";
import { originePays, partsEntieres } from "@/lib/origine-pays";

describe("originePays", () => {
  it("suit le pays déclaré par le membre", () => {
    expect(originePays("Madagascar", "ca_entreprise")).toBe("madagascar");
    expect(originePays("Canada", "mg_entreprise")).toBe("canada");
    expect(originePays("  canada ", null)).toBe("canada");
  });

  it("range les autres pays déclarés à part", () => {
    expect(originePays("France", "mg_consultant")).toBe("autres");
    expect(originePays("Autre", null)).toBe("autres");
  });

  it("se rabat sur la formule quand le pays manque", () => {
    expect(originePays(null, "mg_consultant")).toBe("madagascar");
    expect(originePays("", "ca_diaspora")).toBe("canada");
    expect(originePays(null, "sur_mesure")).toBe("autres");
    expect(originePays(null, null)).toBe("autres");
  });
});

describe("partsEntieres", () => {
  it("donne des pourcentages entiers qui font toujours 100", () => {
    expect(partsEntieres([1, 1, 1])).toEqual([34, 33, 33]);
    expect(partsEntieres([2, 1])).toEqual([67, 33]);
    expect(partsEntieres([13, 0])).toEqual([100, 0]);
  });

  it("renvoie des zéros quand il n’y a personne", () => {
    expect(partsEntieres([0, 0, 0])).toEqual([0, 0, 0]);
  });
});
