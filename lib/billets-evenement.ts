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
};
export type BilletSaisi = {
  id: string | null;
  nom: string;
  prix: number;
  places: number | null;
  ordre: number;
};
export type ListeBillets = "membres" | "public";

export const BILLETS_MAX = 10;
// Personnes inscrites en une fois (inscription publique ou entreprise membre)
export const REPRESENTANTS_MAX = 10;
export const PRIX_BILLET_MAX = 100_000_000;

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
    billets.push({
      id: ids[i] || null,
      nom,
      prix: montant,
      places: limite,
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
  _count: { participants: number };
};

export const versBillet = (b: BilletVendu): Billet => ({
  id: b.id,
  nom: b.nom,
  prix: b.prix,
  places: b.places,
  restantes: placesRestantes(b, b._count.participants),
});

// Requête Prisma commune : les billets d'une liste, dans l'ordre, avec le nombre de places prises.
export const selectionBillets = (estPublic: boolean) => ({
  where: { public: estPublic },
  orderBy: { ordre: "asc" as const },
  select: {
    id: true,
    nom: true,
    prix: true,
    places: true,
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
    if (billet.restantes <= 0)
      return `Le billet « ${billet.nom} » est complet : choisissez-en un autre.`;
    if (n > billet.restantes)
      return `Il ne reste que ${billet.restantes} place${billet.restantes > 1 ? "s" : ""} en billet « ${billet.nom} ».`;
  }
  return billet;
}
