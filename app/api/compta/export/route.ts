import { anneesDisponibles, chargerEtat } from "@/lib/compta/donnees";
import { dossierComptable, periodeDossier } from "@/lib/compta/export";
import { getCurrentUser } from "@/lib/session";

/** Dossier pour le comptable : ?mois=AAAA-MM (dossier du mois) ou ?annee=AAAA (dossier annuel) */
export async function GET(requete: Request) {
  const user = await getCurrentUser("admin");
  if (!user.profilCompta) {
    return new Response("Réservé aux profils comptables.", { status: 403 });
  }

  const url = new URL(requete.url);
  const moisDemande = url.searchParams.get("mois") ?? "";
  const mois = /^\d{4}-(0[1-9]|1[0-2])$/.test(moisDemande) ? moisDemande : null;
  const annees = await anneesDisponibles();
  const annee = mois
    ? Number(mois.slice(0, 4))
    : Number(url.searchParams.get("annee") ?? new Date().getFullYear());
  if (!annees.includes(annee)) {
    return new Response("Exercice introuvable.", { status: 404 });
  }

  const periode = periodeDossier(annee, mois);
  const etat = await chargerEtat(annee);
  const zip = await dossierComptable(etat, periode);

  return new Response(zip as Uint8Array<ArrayBuffer>, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="CanCham-compta-${periode.tag}.zip"`,
      "Content-Length": String(zip.byteLength),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
