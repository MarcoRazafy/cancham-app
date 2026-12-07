// Données d’exemple du module de comptabilité, pour la base LOCALE seulement.
//   npm run compta:demo             ajoute les exemples (une seule fois)
//   npm run compta:demo -- --effacer  retire uniquement les exemples
// Tiers et opérations fictifs, repris du fichier d’origine CanCham Compta.

import { prisma } from "../lib/db";
import { CATEGORIES } from "../lib/compta/reference";

const ANNEE = 2026;
const MARQUE = "Démo";
const PREFIXE = "demo:";

function exigerBaseLocale(): void {
  if (process.env.NODE_ENV === "production") {
    console.error("  Refusé : NODE_ENV=production. Les exemples restent en local.");
    process.exit(1);
  }
  let hote = "";
  try {
    hote = new URL(process.env.DATABASE_URL ?? "").hostname;
  } catch {
    console.error("  Refusé : DATABASE_URL absente ou illisible.");
    process.exit(1);
  }
  if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(hote)) {
    console.error(
      `  Refusé : la base « ${hote} » n’est pas locale. Les exemples ne vont jamais en production.`,
    );
    process.exit(1);
  }
}

type Type = "membre" | "client" | "prestataire" | "bailleur";
const TIERS: [cle: string, nom: string, type: Type, nif?: string, stat?: string][] = [
  ["m1", "Société Vanille Est SARL", "membre", "5001234567", "4631111201900001"],
  ["m2", "Atelier Ravinala", "membre"],
  ["m3", "Madacomm Services", "membre", "4009876543"],
  ["m4", "Cabinet Tsara Conseil", "membre"],
  ["m5", "Rakoto Hery (indépendant)", "membre"],
  ["m6", "Agro Export Sud SA", "membre", "3000456789", "1011111201500022"],
  ["b1", "Bailleur partenaire (exemple)", "bailleur"],
  ["p1", "Imprimerie Lohavohitra", "prestataire", "2000111222"],
  ["p2", "Hôtel Ivato Events", "prestataire", "4000222333", "5510111202000045"],
  ["p3", "Agence Voyages Soa", "prestataire"],
  ["p4", "Nettoyage Pro Tana", "prestataire"],
  ["p5", "BMOI", "prestataire"],
  ["p6", "Opérateur MVola", "prestataire"],
  ["p7", "Propriétaire du siège", "prestataire"],
  ["p8", "Consultante chargée de projet", "prestataire"],
];

const OUVERTURES = { BQ: 118500000, TF: 42300000, MV: 0, CA: 1650000, CD: 0 };

interface Demo {
  date: string;
  tr: string;
  sens: "entree" | "sortie";
  cat: string;
  montant: number;
  tiers: string;
  act: string;
  libelle: string;
  frais?: number;
  statut?: "brouillon" | "validee";
  piece?: boolean;
  question?: string;
  compte?: string;
}

const O = (
  date: string,
  tr: string,
  s: "in" | "out",
  cat: string,
  montant: number,
  tiers: string,
  act: string,
  libelle: string,
  extra: Partial<Demo> = {},
): Demo => ({
  date,
  tr,
  sens: s === "in" ? "entree" : "sortie",
  cat,
  montant,
  tiers,
  act,
  libelle,
  ...extra,
});

const OPERATIONS: Demo[] = [
  O("2026-01-12", "BQ", "out", "honor", 1250000, "p8", "Honoraires", "Honoraires janvier 2026, chargée de projet", { frais: 360 }),
  O("2026-01-25", "BQ", "out", "sejour", 16478029, "p3", "MECC/SIAL 2026", "Avance hébergement délégation MECC 2026"),
  O("2026-01-29", "MV", "in", "cotis", 250000, "m3", "Cotisations", "Cotisation 2026, entreprise catégorie 1"),
  O("2026-01-30", "CA", "out", "impr", 60000, "p1", "Administration", "Impression cartes de visite"),
  O("2026-02-03", "CA", "out", "salle", 500000, "p2", "Formations et ateliers", "Location salle de conférence, atelier export"),
  O("2026-02-05", "BQ", "out", "loyer", 900000, "p7", "Loyer siège", "Loyer février 2026"),
  O("2026-02-11", "BQ", "in", "cotis", 250000, "m1", "Cotisations", "Cotisation 2026, entreprise catégorie 1"),
  O("2026-02-11", "BQ", "in", "cotis", 200000, "m5", "Cotisations", "Cotisation 2026, membre individuel"),
  O("2026-02-13", "BQ", "in", "particip", 8111600, "m6", "MECC/SIAL 2026", "Frais de participation MECC 2026 (2 500 $CA)"),
  O("2026-02-14", "BQ", "in", "particip", 3239840, "m6", "MECC/SIAL 2026", "Personne supplémentaire MECC 2026 (1 000 $CA)"),
  O("2026-02-20", "MV", "out", "recep", 58500, "", "AGO", "Déjeuner CA et staff avec partenaire", { frais: 1900 }),
  O("2026-02-24", "CA", "out", "menage", 60000, "p4", "Administration", "Ménage du bureau, février"),
  O("2026-03-02", "BQ", "out", "loyer", 900000, "p7", "Loyer siège", "Loyer mars 2026"),
  O("2026-03-05", "BQ", "in", "subv", 45000000, "b1", "MECC/SIAL 2026", "Première tranche appui MECC 8"),
  O("2026-03-10", "MV", "out", "internet", 20000, "p6", "Communication", "Forfait internet mobile", { frais: 500 }),
  O("2026-03-13", "CA", "out", "fraisca", 19490, "", "Administration", "Collation réunion CA et staff"),
  O("2026-03-18", "BQ", "in", "cotis", 250000, "m2", "Cotisations", "Cotisation 2026, entreprise catégorie 1"),
  O("2026-03-28", "TF", "out", "honor", 1250000, "p8", "Projet TFO : consultation", "Honoraires consultation projet TFO"),
  O("2026-04-02", "BQ", "out", "loyer", 900000, "p7", "Loyer siège", "Loyer avril 2026"),
  O("2026-04-08", "BQ", "out", "avion", 12640000, "p3", "MECC/SIAL 2026", "Billets d’avion délégation MECC 2026"),
  O("2026-04-15", "MV", "in", "presta", 150000, "m4", "Webinaires et réseautage", "Participation webinaire entrepreneuriat"),
  O("2026-04-22", "CA", "out", "fourn", 93000, "p1", "Administration", "Fournitures : PVC et œillets"),
  O("2026-05-06", "BQ", "out", "loyer", 900000, "p7", "Loyer siège", "Loyer mai 2026"),
  O("2026-05-08", "CD", "in", "cotis", 75, "m4", "Cotisations", "Cotisation membre au Canada"),
  O("2026-05-15", "BQ", "out", "inscrip", 18500000, "", "MECC/SIAL 2026", "Stand SIAL Canada 2026"),
  O("2026-05-20", "MV", "out", "transpadm", 120000, "", "Administration", "Transport administratif, dépôt de dossiers", { frais: 1900 }),
  O("2026-06-03", "BQ", "out", "loyer", 900000, "p7", "Loyer siège", "Loyer juin 2026"),
  O("2026-06-12", "BQ", "in", "cotis", 250000, "m6", "Cotisations", "Cotisation 2026, entreprise catégorie 1"),
  O("2026-06-18", "TF", "out", "autreact", 650000, "p1", "Projet TFO : tirage et communication", "Tirage supports projet TFO"),
  O("2026-06-25", "CA", "out", "recep", 350000, "p2", "Doing Business au Canada", "Pause-café atelier DBC"),
  O("2026-07-02", "BQ", "out", "loyer", 900000, "p7", "Loyer siège", "Loyer juillet 2026"),
  O("2026-07-10", "BQ", "in", "particip", 1600000, "m3", "Formations et ateliers", "Inscriptions atelier Entrée express"),
  O("2026-07-22", "MV", "out", "credit", 15000, "p6", "Administration", "Crédit téléphonique CanCham"),
  O("2026-08-04", "BQ", "out", "loyer", 900000, "p7", "Loyer siège", "Loyer août 2026"),
  O("2026-08-13", "CA", "out", "menage", 60000, "p4", "Administration", "Ménage du bureau, août"),
  O("2026-09-02", "BQ", "out", "loyer", 900000, "p7", "Loyer siège", "Loyer septembre 2026"),
  // À compléter : montrent la file « À traiter »
  O("2026-09-15", "CA", "out", "fourn", 70000, "p1", "", "Sonnerie sans fil pour le bureau", { statut: "brouillon", piece: false }),
  O("2026-09-19", "MV", "out", "recep", 63933, "", "Gala des 10 ans", "Petit-déjeuner réunion comité Gala", {
    statut: "brouillon",
    piece: false,
    frais: 1000,
    question: "Doit-on imputer ce repas au Gala ou à l’Administration ?",
  }),
  O("2026-09-22", "BQ", "in", "", 500000, "", "", "Virement reçu sans libellé (à identifier)", { statut: "brouillon", piece: false, compte: "" }),
];

const VIREMENT = {
  date: "2026-04-10",
  de: "BQ",
  vers: "CA",
  montant: 1000000,
  libelle: "Approvisionnement caisse",
};

const CLOTURES: [mois: string, remisLe: string][] = [
  ["2026-01", "2026-02-06"],
  ["2026-02", "2026-03-05"],
  ["2026-03", "2026-04-07"],
];

const jour = (j: string) => new Date(`${j}T00:00:00.000Z`);

async function nouvelleRef(tr: string): Promise<string> {
  const cle = `${tr}-${ANNEE}`;
  const c = await prisma.compteurCompta.upsert({
    where: { cle },
    create: { cle, valeur: 1 },
    update: { valeur: { increment: 1 } },
  });
  return `${cle}-${String(c.valeur).padStart(4, "0")}`;
}

async function effacer() {
  const ops = await prisma.operationCompta.deleteMany({
    where: { origine: { startsWith: PREFIXE } },
  });
  const rappros = await prisma.rapprochementCompta.deleteMany({
    where: { creePar: MARQUE },
  });
  const clos = await prisma.clotureCompta.deleteMany({ where: { par: MARQUE } });
  const tiers = await prisma.tiersCompta.deleteMany({
    where: {
      nom: { in: TIERS.map(([, nom]) => nom) },
      memberId: null,
      operations: { none: {} },
    },
  });
  const ex = await prisma.exerciceCompta.findUnique({ where: { annee: ANNEE } });
  const ouv = (ex?.ouvertures ?? {}) as Record<string, number>;
  const memes = Object.entries(OUVERTURES).every(([k, v]) => (ouv[k] ?? 0) === v);
  if (ex && memes) {
    await prisma.exerciceCompta.update({
      where: { annee: ANNEE },
      data: { ouvertures: Object.fromEntries(Object.keys(OUVERTURES).map((k) => [k, 0])) },
    });
  }
  console.log(
    `  Exemples retirés : ${ops.count} opérations, ${tiers.count} fiches, ${rappros.count} rapprochements, ${clos.count} mois remis${memes && ex ? ", soldes d’ouverture remis à zéro" : ""}.`,
  );
}

async function ajouter() {
  const deja = await prisma.operationCompta.count({
    where: { origine: { startsWith: PREFIXE } },
  });
  if (deja) {
    console.log(`  Exemples déjà en place (${deja} opérations) : rien à faire.`);
    return;
  }

  const exercice =
    (await prisma.exerciceCompta.findUnique({ where: { annee: ANNEE } })) ??
    (await prisma.exerciceCompta.create({ data: { annee: ANNEE } }));
  const ouv = (exercice.ouvertures ?? {}) as Record<string, number>;
  const vierges = Object.values(ouv).every((v) => !v);
  if (vierges) {
    await prisma.exerciceCompta.update({
      where: { annee: ANNEE },
      data: { ouvertures: OUVERTURES },
    });
  }

  const tresoreries = new Map(
    (await prisma.tresorerieCompta.findMany()).map((t) => [t.id, t]),
  );

  // Fiches : réutilise une fiche du même nom si elle existe déjà
  const idTiers = new Map<string, string>();
  let tiersCrees = 0;
  for (const [cle, nom, type, nif = "", stat = ""] of TIERS) {
    const t =
      (await prisma.tiersCompta.findFirst({ where: { nom }, select: { id: true } })) ??
      (tiersCrees++,
      await prisma.tiersCompta.create({
        data: { nom, type, nif, stat },
        select: { id: true },
      }));
    idTiers.set(cle, t.id);
  }

  const activites = new Map(
    (await prisma.activiteCompta.findMany({ select: { id: true, nom: true } })).map(
      (a) => [a.nom, a.id],
    ),
  );

  const triees = OPERATIONS.map((o, i) => ({ ...o, n: i + 1 })).sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  let n = 0;
  for (const o of triees) {
    const t = tresoreries.get(o.tr);
    if (!t) continue;
    const cat = CATEGORIES.find((c) => c.cle === o.cat);
    await prisma.operationCompta.create({
      data: {
        ref: await nouvelleRef(o.tr),
        date: jour(o.date),
        tresorerieId: o.tr,
        sens: o.sens,
        compte: o.compte ?? cat?.compte ?? "",
        categorie: o.compte === "" ? "" : (cat?.cle ?? ""),
        montant: o.montant,
        frais: o.frais ?? 0,
        compteFrais: t.compteFrais,
        taux: t.devise === "CAD" ? exercice.tauxCad : 1,
        tiersId: o.tiers ? (idTiers.get(o.tiers) ?? null) : null,
        activiteId: o.act ? (activites.get(o.act) ?? null) : null,
        libelle: o.libelle,
        pieceNom: o.piece === false ? null : "justificatif.pdf",
        question: o.question ?? "",
        statut: o.statut ?? "validee",
        origine: `${PREFIXE}${o.n}`,
        creePar: MARQUE,
      },
    });
    n++;
  }

  // Virement interne banque → caisse : deux côtés liés
  const v = VIREMENT;
  for (const [tr, sens, contrepartie] of [
    [v.de, "sortie", v.vers],
    [v.vers, "entree", v.de],
  ] as const) {
    const t = tresoreries.get(tr)!;
    await prisma.operationCompta.create({
      data: {
        ref: await nouvelleRef(tr),
        date: jour(v.date),
        tresorerieId: tr,
        sens,
        compte: "581000",
        categorie: "__virement",
        montant: v.montant,
        compteFrais: t.compteFrais,
        libelle: v.libelle,
        statut: "validee",
        virement: "demo-virement-1",
        contrepartie,
        origine: `${PREFIXE}virement-${sens}`,
        creePar: MARQUE,
      },
    });
    n++;
  }

  // Rapprochements : MVola au 31/07, banque concordante au 30/06
  const ouvertureBQ = vierges ? OUVERTURES.BQ : (ouv.BQ ?? 0);
  const mouvementsBQ = await prisma.operationCompta.findMany({
    where: { tresorerieId: "BQ", date: { gte: jour(`${ANNEE}-01-01`), lte: jour("2026-06-30") } },
    select: { sens: true, montant: true, frais: true },
  });
  const soldeBQ = mouvementsBQ.reduce(
    (s, o) =>
      s + (o.sens === "entree" ? Number(o.montant) : -Number(o.montant)) - Number(o.frais),
    ouvertureBQ,
  );
  await prisma.rapprochementCompta.createMany({
    data: [
      { tresorerieId: "MV", date: jour("2026-07-31"), soldeReel: 128000, creePar: MARQUE },
      { tresorerieId: "BQ", date: jour("2026-06-30"), soldeReel: soldeBQ, creePar: MARQUE },
    ],
  });

  // Premier trimestre déjà remis au comptable
  let clos = 0;
  for (const [mois, remisLe] of CLOTURES) {
    if (await prisma.clotureCompta.findUnique({ where: { mois } })) continue;
    await prisma.clotureCompta.create({ data: { mois, remisLe: jour(remisLe), par: MARQUE } });
    clos++;
  }

  console.log(
    `  Exemples ajoutés à l’exercice ${ANNEE} : ${n} opérations (dont 3 à compléter et un virement), ${tiersCrees} fiches, 2 rapprochements, ${clos} mois remis${vierges ? ", soldes d’ouverture renseignés" : ""}.`,
  );
}

async function main() {
  exigerBaseLocale();
  if (process.argv.includes("--effacer")) await effacer();
  else await ajouter();
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
