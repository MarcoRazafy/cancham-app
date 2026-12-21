export type EtatCourriel =
  "rebond" | "echec" | "non_envoye" | "ouvert" | "livre" | "envoye";

export const ETATS_COURRIEL: {
  cle: EtatCourriel;
  libelle: string;
  ton: "ok" | "warn" | "bad" | "muted" | "info";
}[] = [
  { cle: "rebond", libelle: "Rebond ou refus", ton: "bad" },
  { cle: "echec", libelle: "Échec d’envoi", ton: "bad" },
  { cle: "non_envoye", libelle: "Non envoyé", ton: "warn" },
  { cle: "ouvert", libelle: "Ouvert", ton: "ok" },
  { cle: "livre", libelle: "Livré", ton: "ok" },
  { cle: "envoye", libelle: "Envoyé", ton: "info" },
];

export interface LigneCourriel {
  statut: string;
  livreLe: Date | null;
  ouvertLe: Date | null;
  erreurLe: Date | null;
}

// Sort d'un courriel : un rebond l'emporte sur tout, puis la plus avancée des étapes connues.
// « Envoyé » veut dire accepté par Resend ; livraison et ouverture ne remontent que si le webhook Resend est configuré.
export function etatCourriel(c: LigneCourriel): EtatCourriel {
  if (c.erreurLe) return "rebond";
  if (c.statut === "echec") return "echec";
  if (c.statut === "non_envoye") return "non_envoye";
  if (c.ouvertLe) return "ouvert";
  if (c.livreLe) return "livre";
  return "envoye";
}

export const PAR_PAGE_COURRIELS = 50;
