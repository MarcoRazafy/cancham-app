import { COORDONNEES } from "@/lib/coordonnees";

export const EVENEMENT = {
  nom: "La Traversée",
  dateGala: "2027-02-19T19:00:00+03:00",
  dateLisible: "Vendredi 19 février 2027",
  dateSansJour: "19 février 2027",
  dateCourte: "19 février",
  lieu: "Hôtel Carlton, Antananarivo",
  lieuCourt: "Hôtel Carlton",
  prixPass: 500_000,
  prixTable: 4_500_000,
  placesTable: 10,
  lotTombola: 3_000_000,
} as const;

export const LIENS = {
  table: `mailto:${COORDONNEES.email}?subject=${encodeURIComponent(
    `La Traversée : réservation d’une table de ${EVENEMENT.placesTable} personnes`,
  )}&body=${encodeURIComponent(
    "Bonjour,\r\n\r\nJe souhaite réserver une table pour La Traversée.\r\n\r\nEntreprise :\r\nNom et prénom :\r\nTéléphone :\r\n",
  )}`,
} as const;

export function offreTable(prixPass: number) {
  const { prixTable: prix, placesTable: places } = EVENEMENT;
  return {
    prix,
    places,
    parPersonne: Math.round(prix / places),
    economie: Math.max(0, prixPass * places - prix),
  };
}

export type EtatBilletterie = "ouvert" | "complet" | "termine" | "bientot";

// État de la billetterie d'après l'événement du back-office (null : pas encore créé)
export function etatBilletterie(
  e: {
    restantes: number;
    termine: boolean;
    billets: { restantes: number | null }[];
  } | null,
): EtatBilletterie {
  if (!e || !e.billets.length) return "bientot";
  if (e.termine) return "termine";
  if (e.restantes <= 0 || e.billets.every((b) => b.restantes === 0))
    return "complet";
  return "ouvert";
}

export const BOUTON_FERME: Record<
  Exclude<EtatBilletterie, "ouvert">,
  string
> = {
  complet: "Complet",
  termine: "Billetterie fermée",
  bientot: "Billetterie bientôt ouverte",
};

// Au-delà, le nombre de places restantes n'est pas annoncé
const PLACES_A_ANNONCER = 30;

// Phrase sous « La salle du Carlton fixe la limite. » ; sans le nombre de places si
// l'événement ne l'affiche pas sur la page publique
export function phrasePlaces(
  etat: EtatBilletterie,
  restantes: number,
  afficherPlaces = true,
): string {
  if (etat === "complet")
    return "La salle est pleine : la billetterie est fermée.";
  if (etat === "termine") return "La billetterie est fermée.";
  if (etat === "bientot") return "La billetterie ouvre bientôt.";
  if (afficherPlaces && restantes <= PLACES_A_ANNONCER)
    return `Plus que ${restantes} place${restantes > 1 ? "s" : ""}. Quand la salle est pleine, la billetterie ferme.`;
  return "Quand elle est pleine, la billetterie ferme.";
}

export interface Decompte {
  j: number;
  h: number;
  m: number;
  s: number;
}

export function decompte(maintenant = Date.now()): Decompte {
  const reste = Math.max(
    0,
    Math.floor((new Date(EVENEMENT.dateGala).getTime() - maintenant) / 1000),
  );
  return {
    j: Math.floor(reste / 86400),
    h: Math.floor((reste % 86400) / 3600),
    m: Math.floor((reste % 3600) / 60),
    s: reste % 60,
  };
}
