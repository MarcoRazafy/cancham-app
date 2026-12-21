import { describe, expect, it } from "vitest";
import {
  filtrerHorsStatut,
  filtrerMembres,
  lireFiltres,
  parametresFiltres,
  trierParDemande,
} from "@/lib/filtres-membres";
import type { Member } from "@/lib/types";

const membre = (id: string) =>
  ({
    id,
    nom: id,
    secteur: "x",
    ville: "x",
    pays: "x",
    formule: "essentielle",
    statut: "candidature",
  }) as unknown as Member;

const A = membre("a");
const B = membre("b");
const C = membre("c");
const D = membre("d");
const dates = { a: "2026-12-01", b: "2026-12-15", c: "2026-11-20" };
const ids = (l: Member[]) => l.map((m) => m.id);

describe("liste des membres : tri et période de la demande", () => {
  it("trie par défaut la demande la plus récente en premier, sans demande à la fin", () => {
    const f = lireFiltres({});
    expect(f.ordre).toBe("recentes");
    expect(ids(trierParDemande([D, A, C, B], dates, f.ordre))).toEqual([
      "b",
      "a",
      "c",
      "d",
    ]);
  });

  it("inverse l'ordre sur demande, les membres sans demande restent à la fin", () => {
    const f = lireFiltres({ tri: "anciennes" });
    expect(ids(trierParDemande([D, A, C, B], dates, f.ordre))).toEqual([
      "c",
      "a",
      "b",
      "d",
    ]);
  });

  it("filtre par période à partir du jour donné et écarte les membres sans demande", () => {
    const f = lireFiltres({ periode: "30j" });
    expect(
      ids(filtrerHorsStatut([A, B, C, D], f, dates, "2026-12-21")),
    ).toEqual(["a", "b"]);
    const sept = lireFiltres({ periode: "7j" });
    expect(
      ids(filtrerHorsStatut([A, B, C, D], sept, dates, "2026-12-21")),
    ).toEqual(["b"]);
  });

  it("sans période, tout le monde reste, et une période inconnue est ignorée", () => {
    expect(lireFiltres({ periode: "pirate" }).periode).toBeNull();
    expect(ids(filtrerHorsStatut([A, D], lireFiltres({}), dates))).toEqual([
      "a",
      "d",
    ]);
  });

  it("l'export applique le même ordre et le même filtre", () => {
    expect(
      ids(filtrerMembres([A, B, C, D], lireFiltres({ periode: "90j" }), dates)),
    ).not.toContain("d");
  });

  it("retrouve un membre par l'e-mail, le nom, la fonction ou le numéro de ses contacts", () => {
    const contacts = {
      a: "James Rabe jamesrabe323@gmail.com 034 12 345 67 Directeur général",
      b: "Fabio Mamonjy fabio.mamonjy@teknay.com +261 32 00 111 22 Comptable",
    };
    const cherche = (q: string) =>
      ids(
        filtrerHorsStatut(
          [A, B, C],
          lireFiltres({ q }),
          dates,
          undefined,
          contacts,
        ),
      );
    expect(cherche("jamesrabe323@gmail.com")).toEqual(["a"]);
    expect(cherche("TEKNAY")).toEqual(["b"]);
    expect(cherche("directeur rabe")).toEqual(["a"]);
    expect(cherche("0341234567")).toEqual(["a"]);
    expect(cherche("+261 32 00")).toEqual(["b"]);
    expect(cherche("inconnu@exemple.com")).toEqual([]);
  });

  it("garde période et ordre dans les liens, mais pas l'ordre par défaut", () => {
    expect(parametresFiltres(lireFiltres({}))).toBe("");
    expect(
      parametresFiltres(lireFiltres({ periode: "7j", tri: "anciennes" })),
    ).toBe("?periode=7j&tri=anciennes");
  });
});
