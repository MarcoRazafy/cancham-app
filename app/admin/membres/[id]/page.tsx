import { redirect } from "next/navigation";

// La fiche d’un membre vit désormais dans l’annuaire (/admin/annuaire/[id]) ;
// les anciens liens y mènent, en gardant le mode gestion s’il était demandé.
export default async function AncienneFicheMembre({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ gerer?: string }>;
}) {
  const [{ id }, { gerer }] = await Promise.all([params, searchParams]);
  redirect(`/admin/annuaire/${id}${gerer === "1" ? "?gerer=1" : ""}`);
}
