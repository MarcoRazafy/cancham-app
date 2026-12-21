import { ORDRE_FORMULES, type FormuleId } from "@/lib/membership";
import type { Member, MemberStatus } from "@/lib/types";
import { plat } from "@/lib/texte";
import { aujourdhuiISO, jourBase } from "@/lib/format";

export const PERIODES = [
  { cle: "7j", libelle: "7 derniers jours", jours: 7 },
  { cle: "30j", libelle: "30 derniers jours", jours: 30 },
  { cle: "90j", libelle: "3 derniers mois", jours: 90 },
  { cle: "365j", libelle: "12 derniers mois", jours: 365 },
] as const;

export type PeriodeId = (typeof PERIODES)[number]["cle"];
export type OrdreDemandes = "recentes" | "anciennes";

// Jour de réception de chaque demande (ISO), par identifiant de membre
export type DatesDemande = Record<string, string>;

export const STATUTS_FILTRE: { cle: MemberStatus | "tous"; libelle: string }[] =
  [
    { cle: "tous", libelle: "Tous" },
    { cle: "a_jour", libelle: "À jour" },
    { cle: "en_retard", libelle: "En retard" },
    { cle: "en_attente", libelle: "Paiement attendu" },
    { cle: "candidature", libelle: "Demandes" },
    { cle: "refusee", libelle: "Refusées" },
  ];

export interface FiltresMembres {
  statut: MemberStatus | "tous";
  recherche: string;
  formule: FormuleId | null;
  periode: PeriodeId | null;
  ordre: OrdreDemandes;
}

export function lireFiltres(params: {
  statut?: string;
  tab?: string;
  q?: string;
  formule?: string;
  periode?: string;
  tri?: string;
}): FiltresMembres {
  const demande = params.statut ?? params.tab ?? "tous";
  return {
    statut: (STATUTS_FILTRE.some((s) => s.cle === demande)
      ? demande
      : "tous") as FiltresMembres["statut"],
    recherche: params.q?.trim() ?? "",
    formule: (ORDRE_FORMULES as string[]).includes(params.formule ?? "")
      ? (params.formule as FormuleId)
      : null,
    periode: PERIODES.find((p) => p.cle === params.periode)?.cle ?? null,
    ordre: params.tri === "anciennes" ? "anciennes" : "recentes",
  };
}

// Nom, e-mail, téléphone et fonction des contacts de chaque membre, en un seul texte par identifiant de membre
export type TextesContacts = Record<string, string>;

const chiffres = (s: string) => s.replace(/\D/g, "");

// Chaque mot saisi doit se retrouver dans la fiche (nom, secteur, ville, pays, site, activité) ou chez un de ses
// contacts (nom, e-mail, téléphone, fonction) ; un numéro se compare sans espaces ni tirets.
export function correspondRecherche(
  m: Member,
  recherche: string,
  contacts: string,
): boolean {
  const mots = plat(recherche).split(/\s+/).filter(Boolean);
  if (!mots.length) return true;
  const texte = plat(
    `${m.nom} ${m.secteur} ${m.ville} ${m.pays ?? ""} ${m.siteweb ?? ""} ${m.activite ?? ""} ${contacts}`,
  );
  const numeros = chiffres(contacts);
  return mots.every(
    (mot) =>
      texte.includes(mot) ||
      (/^[\d+().-]{4,}$/.test(mot) && numeros.includes(chiffres(mot))),
  );
}

function premierJour(periode: PeriodeId, aujourdhui: string): string {
  const jours = PERIODES.find((p) => p.cle === periode)!.jours;
  const d = jourBase(aujourdhui);
  d.setUTCDate(d.getUTCDate() - jours);
  return d.toISOString().slice(0, 10);
}

// Une demande est datée par son jour de réception : un membre ajouté par l'équipe n'en a pas et sort d'un filtre par période
export function filtrerHorsStatut(
  membres: Member[],
  f: FiltresMembres,
  dates: DatesDemande = {},
  aujourdhui: string = aujourdhuiISO(),
  contacts: TextesContacts = {},
) {
  const debut = f.periode ? premierJour(f.periode, aujourdhui) : null;
  return membres.filter(
    (m) =>
      (!debut || (dates[m.id] !== undefined && dates[m.id] >= debut)) &&
      (!f.formule || m.formule === f.formule) &&
      correspondRecherche(m, f.recherche, contacts[m.id] ?? ""),
  );
}

// Les demandes datées d'abord, selon l'ordre choisi ; les membres sans demande restent à la fin, dans leur ordre d'origine
export function trierParDemande(
  membres: Member[],
  dates: DatesDemande,
  ordre: OrdreDemandes,
): Member[] {
  const sens = ordre === "anciennes" ? 1 : -1;
  return [...membres].sort((a, b) => {
    const da = dates[a.id];
    const db = dates[b.id];
    if (da === undefined || db === undefined) {
      return da === db ? 0 : da === undefined ? 1 : -1;
    }
    return da < db ? -sens : da > db ? sens : 0;
  });
}

export function filtrerMembres(
  membres: Member[],
  f: FiltresMembres,
  dates: DatesDemande = {},
  contacts: TextesContacts = {},
) {
  return trierParDemande(
    filtrerHorsStatut(membres, f, dates, undefined, contacts).filter(
      (m) => f.statut === "tous" || m.statut === f.statut,
    ),
    dates,
    f.ordre,
  );
}

export function parametresFiltres(
  f: FiltresMembres,
  changes: Partial<
    Record<"statut" | "q" | "formule" | "periode" | "tri", string | null>
  > = {},
): string {
  const p = new URLSearchParams();
  const tout = {
    statut: f.statut === "tous" ? null : f.statut,
    q: f.recherche || null,
    formule: f.formule,
    periode: f.periode,
    tri: f.ordre === "anciennes" ? "anciennes" : null,
    ...changes,
  };
  for (const [k, v] of Object.entries(tout)) if (v && v !== "tous") p.set(k, v);
  const qs = p.toString();
  return qs ? `?${qs}` : "";
}
