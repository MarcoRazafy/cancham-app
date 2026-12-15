// Équivalent indicatif en dollars canadiens d'un montant en ariary, au taux Ar/$CA saisi en comptabilité.
// Le paiement reste en ariary : Papi n'encaisse que le MGA.
export function montantCad(
  ariary: number,
  taux: number | null | undefined,
): string | null {
  if (!taux || !(taux > 0) || !(ariary > 0)) return null;
  const cad = ariary / taux;
  const nombre = cad.toLocaleString(
    "fr-FR",
    cad < 10
      ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      : { maximumFractionDigits: 0 },
  );
  return `${nombre}\u00a0$\u00a0CA`;
}

/** « ≈ 154 $ CA », ou null sans taux ni montant */
export function equivalentCad(
  ariary: number,
  taux: number | null | undefined,
): string | null {
  const m = montantCad(ariary, taux);
  return m ? `≈\u00a0${m}` : null;
}

/** « (≈ 154 $ CA) » à placer après un montant en ariary, ou une chaîne vide */
export function suffixeCad(
  ariary: number,
  taux: number | null | undefined,
): string {
  const e = equivalentCad(ariary, taux);
  return e ? ` (${e})` : "";
}
