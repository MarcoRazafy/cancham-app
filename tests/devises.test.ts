import { describe, expect, it } from "vitest";
import { equivalentCad, montantCad, suffixeCad } from "@/lib/devises";
import { resumePrixCad } from "@/lib/billets-evenement";

const sans = (s: string | null) => s?.replace(/[\u00a0\u202f]/g, " ");

describe("équivalent en dollars canadiens", () => {
  it("arrondit au dollar au-delà de 10 $ CA", () => {
    expect(sans(equivalentCad(500_000, 3240))).toBe("≈ 154 $ CA");
    expect(sans(montantCad(4_500_000, 3240))).toBe("1 389 $ CA");
  });

  it("garde les centimes sous 10 $ CA", () => {
    expect(sans(equivalentCad(5_000, 3240))).toBe("≈ 1,54 $ CA");
  });

  it("n'affiche rien sans taux ou pour un montant nul", () => {
    expect(equivalentCad(500_000, null)).toBeNull();
    expect(equivalentCad(500_000, 0)).toBeNull();
    expect(equivalentCad(0, 3240)).toBeNull();
    expect(suffixeCad(500_000, null)).toBe("");
    expect(sans(suffixeCad(500_000, 3240))).toBe(" (≈ 154 $ CA)");
  });

  it("résume les billets comme le prix en ariary", () => {
    expect(sans(resumePrixCad([{ prix: 50_000 }], 0, 3240))).toBe("≈ 15 $ CA");
    expect(
      sans(resumePrixCad([{ prix: 50_000 }, { prix: 100_000 }], 0, 3240)),
    ).toBe("≈ dès 15 $ CA");
    expect(sans(resumePrixCad([{ prix: 0 }, { prix: 100_000 }], 0, 3240))).toBe(
      "≈ dès 31 $ CA",
    );
    expect(resumePrixCad([{ prix: 0 }], 0, 3240)).toBeNull();
    expect(sans(resumePrixCad([], 20_000, 3240))).toBe("≈ 6,17 $ CA");
  });
});
