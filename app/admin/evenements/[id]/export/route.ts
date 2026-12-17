import { exigerEquipe } from "@/lib/autorisations";
import { reponseCsv, versCsv } from "@/lib/csv";
import { marquerAbsentsPasses } from "@/lib/presences";
import { getParticipants } from "@/lib/queries-admin";

const STATUTS = {
  a_valider: "À valider",
  confirme: "Inscrit",
  present: "Présent",
  absent: "Absent",
};

const ORIGINES = {
  membre: "Espace membre",
  public: "Page publique",
  equipe: "Ajouté par l’équipe",
} as const;

export async function GET(
  _requete: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await exigerEquipe();
  const { id } = await params;
  await marquerAbsentsPasses(id);
  const participants = await getParticipants(id);
  const csv = versCsv(
    [
      "Nom",
      "Fonction",
      "Entreprise",
      "E-mail",
      "Statut",
      "Origine",
      "Billet",
      "Montant (Ar)",
    ],
    participants.map((p) => [
      p.nom,
      p.fonction ?? "",
      p.entreprise,
      p.email,
      STATUTS[p.statut],
      ORIGINES[p.origine],
      p.billetNom ?? "",
      String(p.montant),
    ]),
  );
  return reponseCsv(`participants-${id}`, csv);
}
