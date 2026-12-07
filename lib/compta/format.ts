import type { DeviseCompta } from "@/lib/compta/types";

const nf = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const MOIS_COURTS = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
] as const;

export const MOIS_LONGS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
] as const;

/** 1 250 000 Ar ou 1 234,56 $CA */
export function fmtCompta(n: number, devise: DeviseCompta = "MGA"): string {
  return devise === "CAD"
    ? `${nf2.format(n || 0)} $CA`
    : `${nf.format(Math.round(n || 0))} Ar`;
}

/** Nombre nu pour les colonnes de tableau ; vide quand il vaut zéro */
export function fmtNombre(n: number): string {
  return n ? nf.format(Math.round(n)) : "";
}

/** Nombre nu, zéro compris (soldes) */
export function fmtEntier(n: number): string {
  return nf.format(Math.round(n || 0));
}

/** Montant dans la devise de la trésorerie, sans unité */
export function fmtDansDevise(n: number, devise: DeviseCompta): string {
  return devise === "CAD" ? nf2.format(n || 0) : nf.format(Math.round(n || 0));
}

/** AAAA-MM-JJ → JJ/MM/AAAA */
export function fmtJour(d: string | null | undefined): string {
  if (!d) return "—";
  const [a, m, j] = d.split("-");
  return `${j}/${m}/${a}`;
}

/** AAAA-MM → « mars 2026 » */
export function fmtMois(m: string): string {
  return `${MOIS_LONGS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
}

/** AAAA-MM → « mars » */
export function nomMois(m: string): string {
  return MOIS_LONGS[Number(m.slice(5, 7)) - 1];
}

/** Valeur saisie (« 1 250 000 », « 12,5 ») → nombre */
export function lireNombre(v: unknown): number {
  if (typeof v === "number") return v;
  if (v == null || v === "") return 0;
  const x = parseFloat(
    String(v)
      .replace(/[\s  ]/g, "")
      .replace(",", "."),
  );
  return Number.isNaN(x) ? 0 : x;
}

/** Texte comparable : sans accents, en minuscules, espaces simplifiés */
export function normaliser(s: unknown): string {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
