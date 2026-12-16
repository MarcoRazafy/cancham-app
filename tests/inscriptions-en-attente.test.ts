import { describe, expect, it } from "vitest";
import {
  quandInscrit,
  regrouperEnAttente,
  saisieIdentique,
  type LigneEnAttente,
} from "@/lib/inscriptions-en-attente";

const ligne = (
  code: string | null,
  nom: string,
  autres: Partial<LigneEnAttente> = {},
): LigneEnAttente => ({
  code,
  nom,
  entreprise: "Essai SARL",
  email: "essai@example.com",
  telephone: "+261 34 00 000 00",
  billetNom: "Billet individuel",
  montant: 500_000,
  createdAt: new Date("2026-12-16T11:05:00Z"),
  ...autres,
});

describe("inscriptions en attente de paiement", () => {
  it("regroupe les participants d'une même inscription, dans l'ordre de leurs codes", () => {
    const [a, ...reste] = regrouperEnAttente(
      [
        ligne("CC-RSEE-AB12CD-3", "Troisième"),
        ligne("CC-RSEE-AB12CD", "Premier"),
        ligne("CC-RSEE-AB12CD-2", "Deuxième"),
      ],
      new Set(),
    );
    expect(reste).toEqual([]);
    expect(a.code).toBe("CC-RSEE-AB12CD");
    expect(a.noms).toEqual(["Premier", "Deuxième", "Troisième"]);
    expect(a.montant).toBe(1_500_000);
    expect(a.billets).toEqual(["Billet individuel"]);
    expect(a.origine).toBe("public");
  });

  it("distingue l'espace membre, ignore les lignes sans code et met les plus récentes en tête", () => {
    const liste = regrouperEnAttente(
      [
        ligne("CC-RSEE-ANCIEN", "Ancien", {
          createdAt: new Date("2026-12-10T08:00:00Z"),
        }),
        ligne(null, "Ajouté par l'équipe"),
        ligne("CC-RSEE-MEMBRE", "Membre", {
          billetNom: "VIP",
          montant: 800_000,
        }),
        ligne("CC-RSEE-MEMBRE-2", "Collègue"),
      ],
      new Set(["CC-RSEE-MEMBRE"]),
    );
    expect(liste.map((a) => a.code)).toEqual([
      "CC-RSEE-MEMBRE",
      "CC-RSEE-ANCIEN",
    ]);
    expect(liste[0].origine).toBe("membre");
    expect(liste[0].billets).toEqual(["VIP", "Billet individuel"]);
    expect(liste[0].montant).toBe(1_300_000);
  });

  it("reconnaît la même saisie malgré l'ordre, la casse et les espaces", () => {
    const anciennes = [
      ligne("CC-RSEE-AB12CD", "Personne Essai"),
      ligne("CC-RSEE-AB12CD-2", "Seconde Essai"),
    ];
    expect(
      saisieIdentique(anciennes, {
        noms: ["seconde  essai", "Personne Essai"],
        entreprise: "ESSAI SARL",
        telephone: "+261 34 00 000 00",
      }),
    ).toBe(true);
    expect(
      saisieIdentique(anciennes, {
        noms: ["Personne Essai"],
        entreprise: "Essai SARL",
        telephone: "+261 34 00 000 00",
      }),
    ).toBe(false);
    expect(
      saisieIdentique(anciennes, {
        noms: ["Personne Essai", "Seconde Essai"],
        entreprise: "Essai SARL",
        telephone: "+261 33 11 111 11",
      }),
    ).toBe(false);
    expect(
      saisieIdentique([], {
        noms: ["Personne Essai"],
        entreprise: "Essai SARL",
        telephone: "",
      }),
    ).toBe(false);
  });

  it("date l'inscription à l'heure de Madagascar", () => {
    expect(quandInscrit("2026-12-16T11:05:00.000Z")).toBe("16 déc. à 14:05");
  });
});
