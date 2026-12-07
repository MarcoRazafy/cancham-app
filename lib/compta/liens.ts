// Utilisable côté serveur comme côté client.

/** Lien interne au module qui garde l’exercice choisi */
export function lienCompta(
  chemin: string,
  annee: number,
  extra: Record<string, string | number | null | undefined> = {},
): string {
  const q = new URLSearchParams();
  if (annee !== new Date().getFullYear()) q.set("annee", String(annee));
  for (const [k, v] of Object.entries(extra))
    if (v !== null && v !== undefined && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `${chemin}?${s}` : chemin;
}

/** Adresse de retour d’un formulaire : reste dans le module, sans l’ancien message flash */
export function retourSur(v: unknown, defaut = "/admin/comptabilite"): string {
  const s = String(v ?? "");
  if (!/^\/admin\/comptabilite(\/[a-z-]+)*(\?.*)?$/.test(s)) return defaut;
  const u = new URL(s, "http://x");
  u.searchParams.delete("msg");
  u.searchParams.delete("ton");
  const q = u.searchParams.toString();
  return q ? `${u.pathname}?${q}` : u.pathname;
}
