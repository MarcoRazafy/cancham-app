import { codeInscription } from "@/lib/codes-accueil";

// Inscription payante dont le paiement n'est pas encore confirmé, vue par l'équipe :
// une entrée par inscription (tous ses participants), pour pouvoir relancer la personne.
export interface InscriptionEnAttente {
  code: string;
  noms: string[];
  entreprise: string;
  email: string;
  telephone: string | null;
  /** Billets choisis, sans doublon */
  billets: string[];
  /** Total à régler en Ar */
  montant: number;
  /** Date ISO de l'inscription */
  depuis: string;
  origine: "membre" | "public";
}

export type LigneEnAttente = {
  code: string | null;
  nom: string;
  entreprise: string;
  email: string;
  telephone: string | null;
  billetNom: string | null;
  montant: number;
  createdAt: Date;
};

// Rang du participant dans son inscription : CC-XXXX-ABCDEF = 1, CC-XXXX-ABCDEF-2 = 2…
const rang = (code: string) => Number(/-(\d{1,2})$/.exec(code)?.[1] ?? 1);

export function regrouperEnAttente(
  lignes: LigneEnAttente[],
  codesMembres: Set<string>,
): InscriptionEnAttente[] {
  const parCode = new Map<string, InscriptionEnAttente>();
  const ordonnees = lignes
    .filter((l): l is LigneEnAttente & { code: string } => !!l.code)
    .sort((a, b) => rang(a.code) - rang(b.code));
  for (const l of ordonnees) {
    const code = codeInscription(l.code);
    const depuis = l.createdAt.toISOString();
    const deja = parCode.get(code);
    if (deja) {
      deja.noms.push(l.nom);
      deja.montant += l.montant;
      if (l.billetNom && !deja.billets.includes(l.billetNom)) {
        deja.billets.push(l.billetNom);
      }
      if (depuis < deja.depuis) deja.depuis = depuis;
      continue;
    }
    parCode.set(code, {
      code,
      noms: [l.nom],
      entreprise: l.entreprise,
      email: l.email,
      telephone: l.telephone,
      billets: l.billetNom ? [l.billetNom] : [],
      montant: l.montant,
      depuis,
      origine: codesMembres.has(code) ? "membre" : "public",
    });
  }
  // Les plus récentes d'abord : ce sont celles qu'on relance en premier
  return [...parCode.values()].sort((a, b) => b.depuis.localeCompare(a.depuis));
}

const net = (v: string | null | undefined) =>
  (v ?? "").replace(/\s+/g, " ").trim().toLocaleLowerCase("fr");

// La nouvelle saisie reprend-elle exactement l'inscription en attente ?
export function saisieIdentique(
  anciennes: { nom: string; entreprise: string; telephone: string | null }[],
  nouvelle: { noms: string[]; entreprise: string; telephone: string },
): boolean {
  if (!anciennes.length) return false;
  const noms = (l: string[]) => l.map(net).sort().join("\n");
  return (
    noms(anciennes.map((a) => a.nom)) === noms(nouvelle.noms) &&
    net(anciennes[0].entreprise) === net(nouvelle.entreprise) &&
    net(anciennes[0].telephone) === net(nouvelle.telephone)
  );
}

// « 16 déc. à 14:05 », à l'heure de Madagascar
export function quandInscrit(iso: string): string {
  const d = new Date(iso);
  const fuseau = { timeZone: "Indian/Antananarivo" } as const;
  const jour = d.toLocaleDateString("fr-FR", {
    ...fuseau,
    day: "numeric",
    month: "short",
  });
  const heure = d.toLocaleTimeString("fr-FR", {
    ...fuseau,
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${jour} à ${heure}`;
}
