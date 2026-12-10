import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import {
  lireEtatPapi,
  secretPapiConfigure,
  signaturePapiValide,
  statutPapi,
} from "@/lib/papi";
import { conclurePaiement } from "@/lib/paiements";

export async function POST(req: Request) {
  const corps = await req.text();
  const signee = signaturePapiValide(
    corps,
    req.headers.get("x-papi-signature"),
  );
  if (secretPapiConfigure() && !signee) {
    console.error("[papi] notification à signature invalide, rejetée");
    return new Response("signature invalide", { status: 401 });
  }

  let charge: unknown;
  try {
    charge = JSON.parse(corps);
  } catch {
    return new Response("corps illisible", { status: 400 });
  }
  const annonce = lireEtatPapi(charge);
  if (!annonce) {
    console.error("[papi] notification sans référence marchande");
    return new Response("état illisible", { status: 400 });
  }

  // Le jeton remis à l’ouverture du lien doit revenir avec la notification
  const p = await prisma.paiement.findUnique({
    where: { reference: annonce.reference },
    select: { detail: true },
  });
  if (!p) {
    return Response.json(
      { recu: true, issue: "inconnue" },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  const d =
    p.detail && typeof p.detail === "object" && !Array.isArray(p.detail)
      ? (p.detail as Record<string, unknown>)
      : {};
  const recu = (charge as Record<string, unknown>).notificationToken;
  if (typeof d.jetonPapi === "string" && d.jetonPapi !== recu) {
    console.error(
      `[papi] notification au jeton inattendu pour ${annonce.reference}, rejetée`,
    );
    return new Response("jeton inattendu", { status: 401 });
  }

  // Sans signature vérifiable, le corps ne sert que de signal : l’état est redemandé à Papi
  const etat = signee ? annonce : await statutPapi(annonce.reference);
  if (!etat) {
    return new Response("statut Papi indisponible", { status: 503 });
  }

  const issue = await conclurePaiement(etat, signee ? charge : etat, "Papi");
  if (issue === "reglee") revalidatePath("/", "layout");
  return Response.json(
    { recu: true, issue },
    { headers: { "Cache-Control": "no-store" } },
  );
}
