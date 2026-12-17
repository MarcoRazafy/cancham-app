import { telephoneValide } from "@/lib/accueil";
import { montantCad } from "@/lib/devises";
import { fmtMoney } from "@/lib/format";
import { MONTANT_MINIMUM_EN_LIGNE } from "@/lib/modes-reglement";

// Une inscription payante pas encore réglée n'existe pas pour l'équipe : elle n'occupe
// aucune place et n'apparaît dans aucune liste tant que le paiement n'est pas confirmé.
export const INSCRIPTION_COMPTEE = { statut: { not: "a_valider" } } as const;
export const PLACES_PRISES = {
  select: { participants: { where: INSCRIPTION_COMPTEE } },
} as const;

// Types de billets d'un événement (Standard, VIP…) : une liste pour les membres, une pour le public.
export type Billet = {
  id: string;
  nom: string;
  prix: number;
  places: number | null;
  restantes: number | null;
  /** Personnes inscrites par un achat : 1, ou 10 pour une table de 10 (billet de groupe) */
  personnes: number;
};
export type BilletSaisi = {
  id: string | null;
  nom: string;
  prix: number;
  places: number | null;
  personnes: number;
  ordre: number;
};
export type ListeBillets = "membres" | "public";

export const BILLETS_MAX = 10;
// Représentants inscrits en une fois par une entreprise membre (le public : un billet,
// ou les personnes d'un billet de groupe)
export const REPRESENTANTS_MAX = 10;
export const PRIX_BILLET_MAX = 100_000_000;
// Billet de groupe (table…) : réservé aux billets du public, le membre choisissant ses
// représentants parmi les comptes de son entreprise
export const PERSONNES_PAR_BILLET_MAX = 20;

export const prixBillet = (prix: number) =>
  prix > 0 ? fmtMoney(prix) : "Gratuit";

// « 50 000 » ou « 50 000 Ar » saisis à la main : on retire les espaces et l'unité.
const nombre = (v: string) => v.replace(/[\s  ]|ar$/gi, "");

export function lireBilletsSaisis(
  formData: FormData,
  liste: ListeBillets,
): BilletSaisi[] | string {
  const ids = formData.getAll(`billetId-${liste}`).map((v) => String(v).trim());
  const noms = formData
    .getAll(`billetNom-${liste}`)
    .map((v) => String(v).replace(/\s+/g, " ").trim().slice(0, 60));
  const prix = formData
    .getAll(`billetPrix-${liste}`)
    .map((v) => nombre(String(v)));
  const places = formData
    .getAll(`billetPlaces-${liste}`)
    .map((v) => nombre(String(v)));
  const personnes = formData
    .getAll(`billetPersonnes-${liste}`)
    .map((v) => nombre(String(v)));
  const qui = liste === "membres" ? "des membres" : "du public";
  const billets: BilletSaisi[] = [];
  for (let i = 0; i < noms.length; i++) {
    const nom = noms[i];
    if (!nom)
      return `Donnez un nom à chaque billet ${qui} (ex. Standard, VIP).`;
    const montant =
      prix[i] === "" || prix[i] === undefined ? 0 : Number(prix[i]);
    if (!Number.isInteger(montant) || montant < 0 || montant > PRIX_BILLET_MAX)
      return `Le prix du billet « ${nom} » doit être un nombre entier d’ariary (0 si c’est gratuit).`;
    // Un billet payant se règle en ligne, qui demande un montant minimum
    if (montant > 0 && montant < MONTANT_MINIMUM_EN_LIGNE)
      return `Le billet « ${nom} » doit coûter au moins ${fmtMoney(MONTANT_MINIMUM_EN_LIGNE)}, le minimum du paiement en ligne (ou 0 s’il est gratuit).`;
    const brut = places[i] ?? "";
    const limite = brut === "" ? null : Number(brut);
    if (limite !== null && (!Number.isInteger(limite) || limite < 1))
      return `Le nombre de places du billet « ${nom} » doit être un nombre entier, ou rester vide.`;
    const saisi = liste === "public" ? (personnes[i] ?? "") : "";
    const groupe = saisi === "" ? 1 : Number(saisi);
    if (
      !Number.isInteger(groupe) ||
      groupe < 1 ||
      groupe > PERSONNES_PAR_BILLET_MAX
    )
      return `Le billet « ${nom} » vaut de 1 à ${PERSONNES_PAR_BILLET_MAX} personnes.`;
    if (limite !== null && limite < groupe)
      return `Le billet « ${nom} » vaut ${groupe} personnes : prévoyez au moins ${groupe} places, ou laissez vide.`;
    billets.push({
      id: ids[i] || null,
      nom,
      prix: montant,
      places: limite,
      personnes: groupe,
      ordre: billets.length,
    });
  }
  if (!billets.length) return `Ajoutez au moins un billet ${qui}.`;
  if (billets.length > BILLETS_MAX)
    return `${BILLETS_MAX} billets au plus ${qui}.`;
  if (new Set(billets.map((b) => b.nom.toLowerCase())).size !== billets.length)
    return `Deux billets ${qui} portent le même nom.`;
  return billets;
}

export function placesRestantes(
  b: { places: number | null },
  pris: number,
): number | null {
  return b.places === null ? null : Math.max(0, b.places - pris);
}

export const prixLePlusBas = (billets: { prix: number }[]) =>
  billets.length ? Math.min(...billets.map((b) => b.prix)) : 0;

// Prix le plus bas parmi les billets payants : sert à savoir si le paiement en ligne est possible.
export const prixPayantLePlusBas = (billets: { prix: number }[]) =>
  prixLePlusBas(billets.filter((b) => b.prix > 0));

// Résumé « 25 000 Ar », « Gratuit » ou « Dès 25 000 Ar » quand les prix diffèrent.
export function resumePrix(billets: { prix: number }[], defaut = 0): string {
  if (!billets.length) return prixBillet(defaut);
  const bas = prixLePlusBas(billets);
  const haut = Math.max(...billets.map((b) => b.prix));
  if (bas === haut) return prixBillet(bas);
  return bas === 0
    ? `Gratuit ou dès ${fmtMoney(prixPayantLePlusBas(billets))}`
    : `Dès ${fmtMoney(bas)}`;
}

// Équivalent en $ CA du résumé : « ≈ 154 $ CA », « ≈ dès 8 $ CA », ou null (gratuit, pas de taux).
export function resumePrixCad(
  billets: { prix: number }[],
  defaut = 0,
  taux?: number | null,
): string | null {
  if (!billets.length) {
    const m = montantCad(defaut, taux);
    return m ? `≈\u00a0${m}` : null;
  }
  const bas = prixLePlusBas(billets);
  const haut = Math.max(...billets.map((b) => b.prix));
  const m = montantCad(bas === 0 ? prixPayantLePlusBas(billets) : bas, taux);
  if (!m) return null;
  return bas === haut ? `≈\u00a0${m}` : `≈ dès\u00a0${m}`;
}

type BilletVendu = {
  id: string;
  nom: string;
  prix: number;
  places: number | null;
  personnes: number;
  _count: { participants: number };
};

export const versBillet = (b: BilletVendu): Billet => ({
  id: b.id,
  nom: b.nom,
  prix: b.prix,
  places: b.places,
  restantes: placesRestantes(b, b._count.participants),
  personnes: b.personnes,
});

// Complet quand il ne reste plus de quoi inscrire toutes les personnes d'un achat
export const billetComplet = (b: {
  restantes: number | null;
  personnes: number;
}) => b.restantes !== null && b.restantes < b.personnes;

// Prix d'un billet de groupe réparti entre ses personnes (le reste sur la première) :
// la somme des inscrits fait le prix du billet, que le paiement additionne.
export function repartirPrix(prix: number, n: number): number[] {
  const part = Math.floor(prix / n);
  return Array.from({ length: n }, (_, i) =>
    i === 0 ? prix - part * (n - 1) : part,
  );
}

// Requête Prisma commune : les billets d'une liste, dans l'ordre, avec le nombre de places prises.
export const selectionBillets = (estPublic: boolean) => ({
  where: { public: estPublic },
  orderBy: { ordre: "asc" as const },
  select: {
    id: true,
    nom: true,
    prix: true,
    places: true,
    personnes: true,
    _count: PLACES_PRISES,
  },
});

// Choix du billet à l'inscription : celui demandé, ou le seul proposé.
export function choisirBillet(
  billets: Billet[],
  id: string,
  n: number,
): Billet | string {
  if (!billets.length)
    return "Les inscriptions ne sont pas encore ouvertes pour cet événement.";
  const billet = id
    ? billets.find((b) => b.id === id)
    : billets.length === 1
      ? billets[0]
      : undefined;
  if (!billet) return "Choisissez votre billet.";
  if (billet.restantes !== null) {
    if (billetComplet(billet))
      return `Le billet « ${billet.nom} » est complet : choisissez-en un autre.`;
    if (n > billet.restantes)
      return `Il ne reste que ${billet.restantes} place${billet.restantes > 1 ? "s" : ""} en billet « ${billet.nom} ».`;
  }
  return billet;
}

const ADRESSE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ligne = (v: FormDataEntryValue | undefined, max: number) =>
  String(v ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

export type PersonneSaisie = {
  nom: string;
  fonction: string | null;
  /** Adresse et téléphone propres (personnes 2 et suivantes) ; sinon ceux de l'acheteur */
  email: string | null;
  telephone: string | null;
};

// Personnes d'une inscription publique, dans l'ordre du formulaire. La première est l'acheteur :
// nom et fonction ici, e-mail et téléphone dans ses coordonnées (lues à part). Les suivantes
// (billet de groupe) n'ont que le nom obligatoire ; leurs « emailPersonne » / « telephonePersonne »
// suivent l'ordre des personnes à partir de la deuxième.
export function lirePersonnes(formData: FormData): PersonneSaisie[] | string {
  const noms = formData.getAll("representant").map((v) => ligne(v, 80));
  const fonctions = formData.getAll("fonction").map((v) => ligne(v, 80));
  const emails = formData
    .getAll("emailPersonne")
    .map((v) => ligne(v, 120).toLowerCase());
  const telephones = formData
    .getAll("telephonePersonne")
    .map((v) => ligne(v, 30));
  if (!noms.length) return "Indiquez votre nom et votre prénom.";
  if (noms.length > PERSONNES_PAR_BILLET_MAX)
    return `${PERSONNES_PAR_BILLET_MAX} personnes au plus par inscription.`;
  const personnes: PersonneSaisie[] = [];
  for (let i = 0; i < noms.length; i++) {
    const qui = i === 0 ? null : `la personne ${i + 1}`;
    const nom = noms[i];
    if (!nom)
      return qui
        ? `Indiquez le nom et le prénom de ${qui}.`
        : "Indiquez votre nom et votre prénom.";
    const fonction = fonctions[i] || null;
    if (i === 0 && !fonction) return "Indiquez votre fonction.";
    const email = i === 0 ? "" : (emails[i - 1] ?? "");
    if (email && !ADRESSE.test(email))
      return `L’adresse e-mail de ${nom} n’est pas valide (ou laissez-la vide).`;
    const telephone = i === 0 ? "" : (telephones[i - 1] ?? "");
    if (telephone && !telephoneValide(telephone))
      return `« ${telephone} » n’est pas un numéro de téléphone valide (${nom}).`;
    personnes.push({
      nom,
      fonction,
      email: email || null,
      telephone: telephone || null,
    });
  }
  const vus = new Set<string>();
  for (const p of personnes) {
    const cle = p.nom.toLowerCase();
    if (vus.has(cle))
      return `${p.nom} figure deux fois : une ligne par personne.`;
    vus.add(cle);
  }
  return personnes;
}

// Envoi des QR codes d'une inscription : l'acheteur les reçoit tous ; chaque personne qui a
// donné sa propre adresse reçoit en plus le sien (ou les siens).
export function destinatairesBillets<T extends { email: string }>(
  lignes: T[],
  acheteur: string,
): { email: string; lignes: T[] }[] {
  const envois = new Map<string, T[]>([[acheteur.toLowerCase(), lignes]]);
  for (const l of lignes) {
    const a = l.email.toLowerCase();
    if (a === acheteur.toLowerCase() || !ADRESSE.test(a)) continue;
    envois.set(a, [...(envois.get(a) ?? []), l]);
  }
  return [...envois].map(([email, l]) => ({ email, lignes: l }));
}
