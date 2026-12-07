import { prisma } from "@/lib/db";
import { servirFichier } from "@/lib/flux";
import { cheminPieceCompta, mimePieceCompta } from "@/lib/compta/pieces";
import { getCurrentUser } from "@/lib/session";
import { existe } from "@/lib/stockage-ressources";

/** Pièce justificative d’une opération : réservée aux profils comptables */
export async function GET(
  requete: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const user = await getCurrentUser("admin");
  if (!user.profilCompta) {
    return new Response("Réservé aux profils comptables.", { status: 403 });
  }

  const op = await prisma.operationCompta.findUnique({
    where: { id },
    select: { pieceNom: true, pieceFichier: true },
  });
  if (!op?.pieceFichier || !op.pieceNom)
    return new Response("Pièce introuvable.", { status: 404 });

  const chemin = cheminPieceCompta(op.pieceFichier);
  if (!(await existe(chemin)))
    return new Response("Pièce introuvable.", { status: 404 });

  const url = new URL(requete.url);
  const telecharger = url.searchParams.has("telecharger");
  const nom = encodeURIComponent(op.pieceNom);
  return servirFichier(requete, chemin, {
    "Content-Type": mimePieceCompta(op.pieceFichier),
    "Content-Disposition": `${telecharger ? "attachment" : "inline"}; filename*=UTF-8''${nom}`,
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
  });
}
