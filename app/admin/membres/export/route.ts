import { exigerEquipe } from "@/lib/autorisations";
import { reponseCsv, versCsv } from "@/lib/csv";
import { getTextesContacts } from "@/lib/contacts-recherche";
import { prisma } from "@/lib/db";
import { getDatesDemande } from "@/lib/demandes-adhesion";
import { lireFiltres, filtrerMembres } from "@/lib/filtres-membres";
import { statusLabel } from "@/lib/format";
import { fmtCotisation, joursDeRetard, libelleFormule } from "@/lib/membership";
import { getMembers } from "@/lib/queries";

export async function GET(requete: Request) {
  await exigerEquipe();
  const params = Object.fromEntries(new URL(requete.url).searchParams);
  const tous = await getMembers();
  const demandes = await getDatesDemande(tous.map((m) => m.id));
  const membres = filtrerMembres(
    tous,
    lireFiltres(params),
    demandes,
    await getTextesContacts(),
  );

  const referents = new Map(
    (
      await prisma.user.findMany({
        where: {
          memberId: { in: membres.map((m) => m.id) },
          contactPrincipal: true,
        },
        select: { memberId: true, nom: true, email: true, tel: true },
      })
    ).map((u) => [u.memberId, u]),
  );

  const csv = versCsv(
    [
      "Membre",
      "Type",
      "Secteur",
      "Ville",
      "Pays",
      "Formule",
      "Cotisation annuelle",
      "Statut",
      "Jours de retard",
      "Demande reçue le",
      "Membre depuis",
      "Contact principal",
      "E-mail",
      "Téléphone",
      "Site web",
    ],
    membres.map((m) => {
      const r = referents.get(m.id);
      return [
        m.nom,
        m.type === "physique" ? "Indépendant" : "Entreprise",
        m.secteur,
        m.ville,
        m.pays,
        libelleFormule(m.formule),
        fmtCotisation(m.formule),
        statusLabel(m.statut),
        m.statut === "en_retard" ? joursDeRetard(m) : "",
        demandes[m.id],
        m.adhesion,
        r?.nom,
        r?.email,
        r?.tel,
        m.siteweb,
      ];
    }),
  );

  return reponseCsv("membres-cancham", csv);
}
