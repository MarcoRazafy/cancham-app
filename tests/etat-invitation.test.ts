import { describe, expect, it } from "vitest";
import { etatInvitation } from "@/lib/acces-membres";

const jour = (n: number) => new Date(Date.UTC(2026, 11, n, 8, 0, 0));

describe("état de la dernière invitation d'un membre", () => {
  it("sans invitation : rien à afficher", () => {
    expect(etatInvitation(undefined, jour(21))).toEqual({
      inviteLe: null,
      lienExpire: false,
    });
  });

  it("lien envoyé le 19, valable 7 jours : encore valide le 21", () => {
    expect(etatInvitation({ createdAt: jour(19), expire: jour(26) }, jour(21))).toEqual({
      inviteLe: "2026-12-19",
      lienExpire: false,
    });
  });

  it("lien non utilisé après 7 jours : périmé, mais la date d'envoi reste", () => {
    expect(etatInvitation({ createdAt: jour(10), expire: jour(17) }, jour(21))).toEqual({
      inviteLe: "2026-12-10",
      lienExpire: true,
    });
  });
});
