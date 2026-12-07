// Lecture du classeur Excel tenu jusqu’ici par l’équipe (reprise de l’existant).
// Onglets lus : Banque, MVola, Caisse, Banque TFO, Caisse Canada, PC (plan
// comptable), CLIENTS et PRESTATAIRES. DRAFT, ETAT et les autres sont ignorés.
// Fonction pure : elle ne touche pas à la base, l’action d’import décide
// ensuite quoi ajouter (doublons, mois remis au comptable…).

import * as XLSX from "xlsx";
import { COMPTES_SANS_ACTIVITE } from "@/lib/compta/calculs";
import { lireNombre, normaliser } from "@/lib/compta/format";
import { CATEGORIES } from "@/lib/compta/reference";
import type { SensOp, TypeTiers } from "@/lib/compta/types";

export type IdJournal = "BQ" | "TF" | "MV" | "CA" | "CD";
type Feuille = IdJournal | "PC" | "CL" | "PR";

export const JOURNAUX: readonly IdJournal[] = ["BQ", "TF", "MV", "CA", "CD"];

export interface TiersLu {
  nom: string;
  type: TypeTiers;
  adresse: string;
  nif: string;
  stat: string;
  rcs: string;
  cin: string;
}

export interface OperationLue {
  feuille: string;
  /** Numéro de ligne dans l’onglet (1 = première ligne) */
  ligne: number;
  tresorerie: IdJournal;
  refExterne: string;
  date: string;
  dateAbsente: boolean;
  sens: SensOp;
  compte: string;
  categorie: string;
  montant: number;
  frais: number;
  compteFrais: string | null;
  tiers: { nom: string; type: TypeTiers } | null;
  activite: string;
  libelle: string;
  question: string;
  statut: "brouillon" | "validee";
}

export interface RapprochementLu {
  tresorerie: IdJournal;
  date: string;
  soldeReel: number;
}

export interface FeuilleLue {
  nom: string;
  tresorerie: IdJournal;
  operations: number;
}

export interface ClasseurLu {
  comptes: { numero: string; libelle: string }[];
  tiers: TiersLu[];
  operations: OperationLue[];
  rapprochements: RapprochementLu[];
  ouvertures: Partial<Record<IdJournal, number>>;
  feuilles: FeuilleLue[];
  /** Lignes de frais rattachées à l’opération qu’elles accompagnent */
  frais: number;
  /** Lignes de total en bas d’onglet, ignorées */
  totaux: number;
  /** Onglets dont les colonnes montant/solde étaient décalées d’un cran */
  decalees: string[];
}

export class ClasseurIllisible extends Error {}

/** Nature d’un onglet d’après son nom */
export function natureFeuille(nom: string): Feuille | null {
  const n = normaliser(nom);
  if (/^banque tfo/.test(n)) return "TF";
  if (/^banque/.test(n)) return "BQ";
  if (/mvola/.test(n)) return "MV";
  if (/caisse canada/.test(n)) return "CD";
  if (/^caisse/.test(n)) return "CA";
  if (/^pc\b/.test(n) || /plan comptable/.test(n)) return "PC";
  if (/^clients?$/.test(n)) return "CL";
  if (/^prestataires?$/.test(n)) return "PR";
  return null;
}

/** Date Excel (objet Date, numéro de série ou JJ/MM/AAAA) → AAAA-MM-JJ, sinon "" */
export function enJour(v: unknown): string {
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    return new Date(Math.round(v.getTime() / 864e5) * 864e5)
      .toISOString()
      .slice(0, 10);
  }
  if (typeof v === "number" && v > 20000 && v < 80000) {
    return new Date(Math.round((v - 25569) * 864e5))
      .toISOString()
      .slice(0, 10);
  }
  if (typeof v === "string") {
    const m = v.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return "";
}

const GROUPE_FONCTIONNEMENT = [
  "Administration",
  "Communication",
  "Honoraires",
  "Loyer siège",
  "Cotisations",
  "Frais bancaires",
];

/** Nom d’activité du classeur → nom harmonisé avec les activités du module */
export function activiteHarmonisee(v: unknown): string {
  const s = String(v ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (!s) return "";
  const n = normaliser(s);
  if (n.startsWith("administration")) return "Administration";
  if (n.startsWith("communication")) return "Communication";
  if (n.startsWith("produits des activites annexes"))
    return "Participations (formations, missions, événements)";
  if (n.startsWith("loyer")) return "Loyer siège";
  if (n.startsWith("honoraire")) return "Honoraires";
  if (n.startsWith("cotisation")) return "Cotisations";
  if (n.startsWith("frais bancaire")) return "Frais bancaires";
  return s;
}

/** Groupe d’une activité créée à l’import */
export function groupeActivite(nom: string): string {
  if (/tfo/i.test(nom)) return "Projet TFO";
  return GROUPE_FONCTIONNEMENT.includes(nom) ? "Fonctionnement" : "Événements";
}

const texte = (v: unknown) =>
  v == null
    ? ""
    : String(v)
        .replace(/\s+/g, " ")
        .trim();

type Cellule = unknown;

/** Lignes d’un onglet en partant toujours de A1, pour garder la position des colonnes */
function lignes(ws: XLSX.WorkSheet | undefined, brut = true): Cellule[][] {
  if (!ws || !ws["!ref"]) return [];
  const r = XLSX.utils.decode_range(ws["!ref"]);
  r.s.c = 0;
  r.s.r = 0;
  return XLSX.utils.sheet_to_json<Cellule[]>(ws, {
    header: 1,
    raw: brut,
    defval: null,
    range: r,
  });
}

const numeroCompte = (v: unknown): string => {
  const n = lireNombre(v);
  return n >= 100000 && n < 800000 ? String(Math.round(n)) : "";
};

/**
 * Lit le classeur. `annee` sert de date par défaut quand la première ligne
 * d’un journal n’a pas de date.
 */
export function lireClasseur(
  octets: ArrayBuffer | Uint8Array,
  annee: number,
): ClasseurLu {
  let wb: XLSX.WorkBook;
  try {
    wb = XLSX.read(octets, { type: "array", cellDates: true });
  } catch {
    throw new ClasseurIllisible(
      "Le fichier n’a pas pu être lu : enregistrez-le au format .xlsx et réessayez.",
    );
  }

  const out: ClasseurLu = {
    comptes: [],
    tiers: [],
    operations: [],
    rapprochements: [],
    ouvertures: {},
    feuilles: [],
    frais: 0,
    totaux: 0,
    decalees: [],
  };

  // 1. Plan comptable : numéro + intitulé, sur quatre blocs de colonnes
  const vus = new Map<string, string>();
  for (const nom of wb.SheetNames) {
    if (natureFeuille(nom) !== "PC") continue;
    for (const r of lignes(wb.Sheets[nom]))
      for (const c of [0, 4, 8, 12]) {
        const numero = numeroCompte(r[c]);
        const libelle = texte(r[c + 1]);
        if (numero && libelle) vus.set(numero, libelle);
      }
  }

  // 2. Répertoires CLIENTS (membres) et PRESTATAIRES
  const tiers = new Map<string, TiersLu>();
  const tiersDe = (nom: unknown, type: TypeTiers): TiersLu | null => {
    const n = texte(nom);
    if (!n) return null;
    const k = normaliser(n);
    let t = tiers.get(k);
    if (!t) {
      t = { nom: n, type, adresse: "", nif: "", stat: "", rcs: "", cin: "" };
      tiers.set(k, t);
    }
    return t;
  };
  for (const nom of wb.SheetNames) {
    const k = natureFeuille(nom);
    if (k !== "CL" && k !== "PR") continue;
    for (const r of lignes(wb.Sheets[nom], false).slice(1)) {
      const t = tiersDe(r[0], k === "CL" ? "membre" : "prestataire");
      if (!t) continue;
      t.adresse = texte(r[1]);
      t.nif = texte(r[2]);
      t.stat = texte(r[3]);
      if (k === "CL") {
        t.rcs = texte(r[4]);
        t.cin = texte(r[5]);
      } else {
        t.cin = texte(r[4]);
      }
    }
  }

  // 3. Journaux de trésorerie
  // Colonnes : A date, B réf., C libellé, D compte, E intitulé, F membre/client,
  // G prestataire, H activité, I entrée, J sortie, K solde, L note, N observation
  for (const nom of wb.SheetNames) {
    const tr = natureFeuille(nom);
    if (!tr || !(JOURNAUX as readonly string[]).includes(tr)) continue;
    const journal = tr as IdJournal;
    const ws = wb.Sheets[nom];
    const rows = lignes(ws);

    // Onglet décalé (montant en I, solde en J) : J suit I ligne après ligne
    let decale = 0;
    let verifiees = 0;
    for (let i = 2; i < rows.length; i++) {
      const r = rows[i];
      const p = rows[i - 1];
      if (!r || !p) continue;
      if (
        typeof r[8] === "number" &&
        typeof r[9] === "number" &&
        typeof p[9] === "number"
      ) {
        verifiees++;
        if (Math.abs(p[9] - r[8] - r[9]) < 1) decale++;
      }
    }
    const estDecale = verifiees >= 3 && decale / verifiees > 0.6;
    if (estDecale) out.decalees.push(nom);

    let derniereDate = `${annee}-01-01`;
    let precedente: OperationLue | null = null;
    let compteur = 0;
    let ouverte = false;

    for (let i = 1; i < rows.length; i++) {
      const r0 = rows[i];
      if (!r0) continue;
      const r = estDecale
        ? [...r0.slice(0, 8), null, r0[8], r0[9], ...r0.slice(11)]
        : r0;
      const entree = lireNombre(r[8]);
      const sortie = lireNombre(r[9]);
      if (!(entree > 0) && !(sortie > 0)) {
        if (!ouverte && typeof r[10] === "number" && i <= 2) {
          out.ouvertures[journal] = r[10];
          ouverte = true;
        }
        continue;
      }
      // Ligne de total en bas d’onglet
      if (
        !r[0] &&
        !r[2] &&
        !r[3] &&
        !r[5] &&
        !r[6] &&
        !(typeof r[11] === "string" && r[11].trim())
      ) {
        out.totaux++;
        continue;
      }

      const ref = r[1] == null ? "" : String(r[1]).trim();
      const compte = numeroCompte(r[3]);
      if (compte && !vus.has(compte))
        vus.set(compte, texte(r[4]) || "Compte repris du classeur");

      // Frais MVola ou bancaires sur une ligne à part : rattachés à l’opération d’origine
      if (
        sortie > 0 &&
        /^627/.test(compte) &&
        precedente &&
        ref &&
        precedente.refExterne === ref &&
        precedente.sens === "sortie"
      ) {
        precedente.frais += sortie;
        precedente.compteFrais = compte;
        out.frais++;
        continue;
      }

      let date = enJour(r[0]);
      const dateAbsente = !date;
      if (dateAbsente) date = derniereDate;
      else derniereDate = date;

      const note = typeof r[11] === "string" ? r[11].trim() : "";
      const libelle =
        String(r[2] ?? "")
          .replace(/\s*\n\s*/g, " · ")
          .replace(/\s+/g, " ")
          .trim() ||
        (note
          ? `Opération sans libellé (${note.toLowerCase()})`
          : "(sans libellé)");
      const sens: SensOp = entree > 0 ? "entree" : "sortie";
      const t = r[5]
        ? tiersDe(r[5], "membre")
        : r[6]
          ? tiersDe(r[6], "prestataire")
          : null;
      const observation = [r[11], r[13]].find(
        (v): v is string =>
          typeof v === "string" &&
          v.trim().length > 3 &&
          !/^compte/i.test(v.trim()),
      );

      const op: OperationLue = {
        feuille: nom,
        ligne: i + 1,
        tresorerie: journal,
        refExterne: ref,
        date,
        dateAbsente,
        sens,
        compte,
        categorie:
          CATEGORIES.find((c) => c.compte === compte && c.sens === sens)
            ?.cle ?? "",
        montant: sens === "entree" ? entree : sortie,
        frais: 0,
        compteFrais: null,
        tiers: t ? { nom: t.nom, type: t.type } : null,
        activite: activiteHarmonisee(r[7]),
        libelle: libelle.slice(0, 200),
        question: dateAbsente
          ? "Date absente dans le classeur : à vérifier sur le relevé."
          : (observation?.trim() ?? ""),
        statut: compte && !dateAbsente ? "validee" : "brouillon",
      };
      out.operations.push(op);
      precedente = op;
      compteur++;

      // Colonne « Solde réel dans MVola » : point de rapprochement
      if (journal === "MV" && typeof r[11] === "number" && r[11] > 0)
        out.rapprochements.push({ tresorerie: journal, date, soldeReel: r[11] });
      // Solde tapé à la main (sans formule) dans la colonne Solde : point de contrôle
      const cellule = ws[XLSX.utils.encode_cell({ r: i, c: 10 })] as
        | XLSX.CellObject
        | undefined;
      if (
        !estDecale &&
        cellule &&
        cellule.t === "n" &&
        !cellule.f &&
        i > 2
      )
        out.rapprochements.push({
          tresorerie: journal,
          date,
          soldeReel: Number(cellule.v),
        });
    }
    out.feuilles.push({ nom, tresorerie: journal, operations: compteur });
  }

  // Un solde réel porte sur la fin d’une journée : le dernier de chaque jour
  const parJour = new Map<string, RapprochementLu>();
  for (const r of out.rapprochements) parJour.set(`${r.tresorerie}|${r.date}`, r);
  out.rapprochements = [...parJour.values()];

  out.comptes = [...vus.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([numero, libelle]) => ({ numero, libelle }));
  out.tiers = [...tiers.values()];
  return out;
}

/** L’opération devrait-elle porter une activité ? */
export const activiteAttendue = (op: Pick<OperationLue, "compte">) =>
  Boolean(op.compte) &&
  !(COMPTES_SANS_ACTIVITE as readonly string[]).includes(op.compte);

/** Clé de doublon : même trésorerie, même date, même montant, même libellé */
export function cleDoublon(o: {
  tresorerie: string;
  date: string;
  montant: number;
  libelle: string;
}): string {
  return [
    o.tresorerie,
    o.date,
    Math.round(o.montant * 100),
    normaliser(o.libelle),
  ].join("|");
}
