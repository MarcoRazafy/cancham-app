import type { SensOp, TypeTiers } from "@/lib/compta/reference";

export type { SensOp, TypeTiers };

export type ProfilCompta = "saisie" | "direction" | "comptable" | "lecture";
export type DeviseCompta = "MGA" | "CAD";
export type StatutOp = "brouillon" | "validee";

export interface Tresorerie {
  id: string;
  nom: string;
  compte: string;
  devise: DeviseCompta;
  compteFrais: string;
  ouverture: number;
}

export interface Compte {
  numero: string;
  libelle: string;
}

export interface Activite {
  id: string;
  nom: string;
  groupe: string;
  budgetRecettes: number;
  budgetDepenses: number;
  eventId: string | null;
}

export interface Tiers {
  id: string;
  nom: string;
  type: TypeTiers;
  nif: string;
  stat: string;
  rcs: string;
  cin: string;
  adresse: string;
  memberId: string | null;
}

export interface PieceOp {
  nom: string;
  /** Fichier stocké côté serveur ; null quand la pièce est une référence (facture de la plateforme…) */
  fichier: string | null;
}

export interface Operation {
  id: string;
  ref: string;
  refExterne: string;
  /** AAAA-MM-JJ */
  date: string;
  tresorerie: string;
  sens: SensOp;
  /** Numéro PCG ; vide tant que l’opération n’est pas affectée */
  compte: string;
  categorie: string;
  /** Dans la devise de la trésorerie */
  montant: number;
  frais: number;
  compteFrais: string;
  /** Taux vers l’ariary (1 pour une trésorerie en ariary) */
  taux: number;
  tiersId: string | null;
  activiteId: string | null;
  libelle: string;
  piece: PieceOp | null;
  question: string;
  reponse: string;
  questionTraitee: boolean;
  statut: StatutOp;
  /** Identifiant commun aux deux côtés d’un virement interne */
  virement: string | null;
  /** Trésorerie de l’autre côté du virement */
  contrepartie: string | null;
  importee: boolean;
  origine: string | null;
}

export interface Rapprochement {
  id: string;
  tresorerie: string;
  /** AAAA-MM-JJ */
  date: string;
  soldeReel: number;
}

/** Tout ce qu’il faut pour calculer les états d’un exercice */
export interface EtatCompta {
  annee: number;
  tauxCad: number;
  tresoreries: Tresorerie[];
  comptes: Compte[];
  activites: Activite[];
  tiers: Tiers[];
  /** Opérations de l’exercice */
  operations: Operation[];
  rapprochements: Rapprochement[];
  /** Mois remis au comptable, donc verrouillés : « AAAA-MM » → date de remise « AAAA-MM-JJ » */
  clotures: Record<string, string>;
}
