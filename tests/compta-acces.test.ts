import { describe, expect, it } from "vitest";
import {
  aAccesCompta,
  estComptable,
  estProfilCompta,
  peutSaisir,
  profilEffectif,
  profilParDefaut,
  peutValider,
} from "@/lib/compta/acces";
import { lienCompta, retourSur } from "@/lib/compta/liens";
import type { ProfilCompta } from "@/lib/compta/types";

const u = (profilCompta: ProfilCompta | null) => ({ profilCompta });

describe("droits par profil comptable", () => {
  it("sans profil : aucun accès", () => {
    expect(aAccesCompta(u(null))).toBe(false);
    expect(peutSaisir(u(null))).toBe(false);
    expect(peutValider(u(null))).toBe(false);
  });

  it("saisie : saisit sans valider", () => {
    expect(peutSaisir(u("saisie"))).toBe(true);
    expect(peutValider(u("saisie"))).toBe(false);
    expect(estComptable(u("saisie"))).toBe(false);
  });

  it("direction : saisit et valide", () => {
    expect(peutSaisir(u("direction"))).toBe(true);
    expect(peutValider(u("direction"))).toBe(true);
    expect(estComptable(u("direction"))).toBe(false);
  });

  it("comptable : tout", () => {
    expect(peutSaisir(u("comptable"))).toBe(true);
    expect(peutValider(u("comptable"))).toBe(true);
    expect(estComptable(u("comptable"))).toBe(true);
  });

  it("consultation : lecture seule", () => {
    expect(aAccesCompta(u("lecture"))).toBe(true);
    expect(peutSaisir(u("lecture"))).toBe(false);
    expect(peutValider(u("lecture"))).toBe(false);
  });

  it("toute l’équipe a un profil : par défaut selon le rôle", () => {
    expect(profilParDefaut("administrateur")).toBe("comptable");
    expect(profilParDefaut("manager")).toBe("saisie");
    expect(profilEffectif(null, "manager")).toBe("saisie");
    expect(profilEffectif("lecture", "administrateur")).toBe("lecture");
  });

  it("reconnaît les seuls profils prévus", () => {
    expect(estProfilCompta("comptable")).toBe(true);
    expect(estProfilCompta("administrateur")).toBe(false);
    expect(estProfilCompta("")).toBe(false);
  });
});

describe("adresses du module", () => {
  it("le retour reste dans la comptabilité", () => {
    expect(retourSur("/admin/comptabilite/operations?tr=BQ")).toBe(
      "/admin/comptabilite/operations?tr=BQ",
    );
    expect(retourSur("https://exemple.com/admin/comptabilite")).toBe(
      "/admin/comptabilite",
    );
    expect(retourSur("//exemple.com")).toBe("/admin/comptabilite");
    expect(retourSur("/admin/membres")).toBe("/admin/comptabilite");
    expect(retourSur(null, "/admin/comptabilite/tiers")).toBe(
      "/admin/comptabilite/tiers",
    );
  });

  it("le retour oublie l’ancien message flash", () => {
    expect(
      retourSur("/admin/comptabilite/operations?tr=BQ&msg=Ok&ton=erreur"),
    ).toBe("/admin/comptabilite/operations?tr=BQ");
  });

  it("les liens gardent l’exercice quand ce n’est pas l’année en cours", () => {
    const courante = new Date().getFullYear();
    expect(lienCompta("/admin/comptabilite", courante)).toBe(
      "/admin/comptabilite",
    );
    expect(
      lienCompta("/admin/comptabilite/operations", courante - 1, {
        tr: "BQ",
        etat: "",
      }),
    ).toBe(`/admin/comptabilite/operations?annee=${courante - 1}&tr=BQ`);
  });
});
