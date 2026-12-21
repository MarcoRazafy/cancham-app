import { describe, expect, it } from "vitest";
import { etatCourriel } from "@/lib/journal-courriels";

const D = new Date("2026-12-19T08:00:00Z");
const ligne = (o: Partial<Parameters<typeof etatCourriel>[0]> = {}) => ({
  statut: "envoye",
  livreLe: null,
  ouvertLe: null,
  erreurLe: null,
  ...o,
});

describe("journal des e-mails : état d'un courriel", () => {
  it("accepté par Resend sans autre nouvelle : envoyé", () => {
    expect(etatCourriel(ligne())).toBe("envoye");
  });

  it("prend l'étape la plus avancée connue", () => {
    expect(etatCourriel(ligne({ livreLe: D }))).toBe("livre");
    expect(etatCourriel(ligne({ livreLe: D, ouvertLe: D }))).toBe("ouvert");
  });

  it("un rebond l'emporte sur tout le reste", () => {
    expect(etatCourriel(ligne({ livreLe: D, erreurLe: D }))).toBe("rebond");
  });

  it("distingue l'échec d'envoi des e-mails non configurés", () => {
    expect(etatCourriel(ligne({ statut: "echec" }))).toBe("echec");
    expect(etatCourriel(ligne({ statut: "non_envoye" }))).toBe("non_envoye");
  });
});
