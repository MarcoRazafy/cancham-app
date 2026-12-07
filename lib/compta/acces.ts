// Droits du module de comptabilité. Toute l’équipe du back-office y a accès ;
// le profil de chacun se choisit dans Équipe & accès, sinon il dépend du rôle :
// Comptable pour un super admin, Saisie pour un admin.

import type { ProfilCompta } from "@/lib/compta/types";
import type { NiveauEquipe } from "@/lib/types";

export const PROFILS_COMPTA: readonly ProfilCompta[] = [
  "saisie",
  "direction",
  "comptable",
  "lecture",
];

export const PROFIL_COMPTA_LABEL: Record<ProfilCompta, string> = {
  saisie: "Saisie",
  direction: "Validation (direction)",
  comptable: "Comptable",
  lecture: "Consultation",
};

export const PROFIL_COMPTA_DROITS: Record<ProfilCompta, string> = {
  saisie:
    "Saisit les opérations et joint les pièces. Tout reste en brouillon jusqu’à la validation.",
  direction:
    "Saisit et valide les opérations, fixe les budgets et remet chaque mois au comptable.",
  comptable:
    "A tous les droits. Gère aussi le plan comptable, répond aux questions, reclasse les opérations, rouvre un mois remis et règle l’exercice.",
  lecture:
    "Consulte les tableaux et les rapports et télécharge les dossiers, sans rien pouvoir modifier.",
};

/** Profil appliqué quand aucun n’a été choisi pour la personne */
export function profilParDefaut(niveau: NiveauEquipe | null): ProfilCompta {
  return niveau === "administrateur" ? "comptable" : "saisie";
}

/** Profil effectif d’un membre de l’équipe */
export function profilEffectif(
  choisi: ProfilCompta | null,
  niveau: NiveauEquipe | null,
): ProfilCompta {
  return choisi ?? profilParDefaut(niveau);
}

export function estProfilCompta(v: unknown): v is ProfilCompta {
  return (PROFILS_COMPTA as readonly unknown[]).includes(v);
}

type Avec = { profilCompta: ProfilCompta | null };

export const aAccesCompta = (u: Avec) => u.profilCompta !== null;

/** Saisir, joindre une pièce, poser une question */
export const peutSaisir = (u: Avec) =>
  u.profilCompta !== null && u.profilCompta !== "lecture";

/** Valider, remettre un mois, ajuster les budgets */
export const peutValider = (u: Avec) =>
  u.profilCompta === "direction" || u.profilCompta === "comptable";

/** Comptes PCG, réponses, reclassements, réouverture, réglages */
export const estComptable = (u: Avec) => u.profilCompta === "comptable";
