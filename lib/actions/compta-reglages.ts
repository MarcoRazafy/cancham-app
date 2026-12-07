"use server";

import { revalidatePath } from "next/cache";
import { soldeAu } from "@/lib/compta/calculs";
import {
  chargerEtat,
  dateDe,
  ouverturesDe,
} from "@/lib/compta/donnees";
import { lireNombre, normaliser } from "@/lib/compta/format";
import {
  exigerComptable,
  exigerValidation,
} from "@/lib/compta/garde";
import {
  ClasseurIllisible,
  JOURNAUX,
  cleDoublon,
  groupeActivite,
  lireClasseur,
  type IdJournal,
} from "@/lib/compta/import";
import { retourSur } from "@/lib/compta/liens";
import { prisma } from "@/lib/db";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";

const texte = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const REGLAGES = "/admin/comptabilite/reglages";
/** Un classeur de plusieurs années tient largement dans 20 Mo */
const PLAFOND_CLASSEUR_MO = 20;

async function journal(
  action: string,
  entiteId: string,
  acteur: string,
  detail: string,
) {
  await prisma.auditLog.create({
    data: { action, entite: "Comptabilite", entiteId, acteur, detail },
  });
}

function anneeSaisie(fd: FormData): number {
  const a = Number(texte(fd, "annee"));
  return Number.isInteger(a) && a >= 2000 && a <= 2100 ? a : 0;
}

/** Soldes d’ouverture au 1er janvier et taux $CA → ariary (profil Comptable) */
export async function enregistrerParametres(formData: FormData) {
  const retour = retourSur(formData.get("retour"), REGLAGES);
  const user = await exigerComptable(retour);
  const annee = anneeSaisie(formData);
  const exercice = annee
    ? await prisma.exerciceCompta.findUnique({ where: { annee } })
    : null;
  if (!exercice) redirectWithErreur(retour, "Exercice introuvable.");

  const tauxCad = lireNombre(formData.get("tauxCad"));
  if (!(tauxCad > 0) || tauxCad > 100000) {
    redirectWithErreur(retour, "Le taux $CA → ariary doit être un nombre positif.");
  }
  const tresoreries = await prisma.tresorerieCompta.findMany({
    select: { id: true, nom: true },
  });
  const ouvertures: Record<string, number> = ouverturesDe(exercice.ouvertures);
  for (const t of tresoreries) {
    const brut = texte(formData, `ouverture_${t.id}`);
    const v = lireNombre(brut);
    if (brut && !Number.isFinite(v)) {
      redirectWithErreur(retour, `Solde d’ouverture de ${t.nom} illisible.`);
    }
    ouvertures[t.id] = Math.round(v * 100) / 100;
  }

  await prisma.exerciceCompta.update({
    where: { annee },
    data: { tauxCad, ouvertures },
  });
  // Les opérations reprises d’un classeur suivent le taux de l’exercice
  await prisma.operationCompta.updateMany({
    where: {
      importee: true,
      tresorerie: { devise: "CAD" },
      date: { gte: dateDe(`${annee}-01-01`), lte: dateDe(`${annee}-12-31`) },
    },
    data: { taux: tauxCad },
  });
  await journal(
    "compta_parametres",
    String(annee),
    user.nom,
    `Exercice ${annee} : taux ${tauxCad} Ar/$CA, soldes d’ouverture ${tresoreries
      .map((t) => `${t.id} ${ouvertures[t.id] ?? 0}`)
      .join(", ")}.`,
  );
  revalidatePath("/admin/comptabilite", "layout");
  redirectWithFlash(retour, `Paramètres de l’exercice ${annee} enregistrés`);
}

/** Nouveau sous-compte du plan comptable (profil Comptable) */
export async function ajouterSousCompte(formData: FormData) {
  const retour = retourSur(formData.get("retour"), REGLAGES);
  const user = await exigerComptable(retour);
  const numero = texte(formData, "numero").replace(/\s+/g, "");
  const libelle = texte(formData, "libelle").replace(/\s+/g, " ").slice(0, 120);

  if (!/^[1-7]\d{5}$/.test(numero)) {
    redirectWithErreur(
      retour,
      "Le numéro de compte doit avoir six chiffres et commencer par sa classe (1 à 7).",
    );
  }
  if (!libelle) redirectWithErreur(retour, "Indiquez l’intitulé du compte.");
  const existe = await prisma.compteCompta.findUnique({ where: { numero } });
  if (existe) {
    redirectWithErreur(
      retour,
      `Le compte ${numero} existe déjà : ${existe.libelle}.`,
    );
  }
  // Rattaché à un compte existant de la même classe (au moins la même racine à deux chiffres)
  const parent = await prisma.compteCompta.findFirst({
    where: { numero: { startsWith: numero.slice(0, 2) } },
    select: { numero: true },
  });
  if (!parent) {
    redirectWithErreur(
      retour,
      `Aucun compte du plan ne commence par ${numero.slice(0, 2)}. Le nouveau compte doit être le sous-compte d’un compte existant.`,
    );
  }

  await prisma.compteCompta.create({ data: { numero, libelle } });
  await journal("compta_compte_ajoute", numero, user.nom, `${numero} · ${libelle}`);
  revalidatePath("/admin/comptabilite", "layout");
  redirectWithFlash(retour, `Compte ${numero} ajouté au plan comptable`);
}

/** Ouvre l’exercice suivant : soldes d’ouverture = soldes de clôture (profil Comptable) */
export async function ouvrirExerciceSuivant(formData: FormData) {
  const retour = retourSur(formData.get("retour"), REGLAGES);
  const user = await exigerComptable(retour);
  const annee = anneeSaisie(formData);
  if (!annee) redirectWithErreur(retour, "Exercice introuvable.");
  const suivant = annee + 1;
  if (await prisma.exerciceCompta.findUnique({ where: { annee: suivant } })) {
    redirectWithErreur(retour, `L’exercice ${suivant} est déjà ouvert.`);
  }
  const etat = await chargerEtat(annee);
  const ouvertures = Object.fromEntries(
    etat.tresoreries.map((t) => [
      t.id,
      Math.round(soldeAu(etat, t.id) * 100) / 100,
    ]),
  );
  try {
    await prisma.exerciceCompta.create({
      data: { annee: suivant, tauxCad: etat.tauxCad, ouvertures },
    });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") {
      redirectWithErreur(retour, `L’exercice ${suivant} est déjà ouvert.`);
    }
    throw e;
  }
  await journal(
    "compta_exercice_ouvert",
    String(suivant),
    user.nom,
    `Exercice ${suivant} ouvert, soldes repris du 31/12/${annee} : ${Object.entries(
      ouvertures,
    )
      .map(([k, v]) => `${k} ${v}`)
      .join(", ")}.`,
  );
  revalidatePath("/admin/comptabilite", "layout");
  redirectWithFlash(
    `${REGLAGES}?annee=${suivant}`,
    `Exercice ${suivant} ouvert avec les soldes au 31/12/${annee}`,
  );
}

const MAX_DETAILS = 25;

/**
 * Reprise du classeur Excel. Ajoute sans rien effacer : les lignes déjà
 * présentes (même trésorerie, date, montant et libellé) et celles des mois
 * remis au comptable sont ignorées. Réservé aux profils qui valident, car les
 * lignes complètes du classeur arrivent validées.
 */
export async function importerClasseur(formData: FormData) {
  const retour = retourSur(formData.get("retour"), REGLAGES);
  const user = await exigerValidation(retour);
  const annee = anneeSaisie(formData);
  const exercice = annee
    ? await prisma.exerciceCompta.findUnique({ where: { annee } })
    : null;
  if (!exercice) redirectWithErreur(retour, "Exercice introuvable.");

  const fichier = formData.get("classeur");
  if (!(fichier instanceof File) || fichier.size === 0) {
    redirectWithErreur(retour, "Choisissez le classeur Excel à reprendre.");
  }
  if (!/\.(xlsx|xlsm|xls)$/i.test(fichier.name)) {
    redirectWithErreur(retour, "Le classeur doit être un fichier Excel (.xlsx).");
  }
  if (fichier.size > PLAFOND_CLASSEUR_MO * 1024 * 1024) {
    redirectWithErreur(
      retour,
      `Le classeur dépasse ${PLAFOND_CLASSEUR_MO} Mo.`,
    );
  }

  let lu: ReturnType<typeof lireClasseur>;
  try {
    lu = lireClasseur(new Uint8Array(await fichier.arrayBuffer()), annee);
  } catch (e) {
    if (e instanceof ClasseurIllisible) redirectWithErreur(retour, e.message);
    throw e;
  }
  if (!lu.operations.length) {
    redirectWithErreur(
      retour,
      "Aucune opération trouvée. Le classeur doit contenir au moins un onglet Banque, MVola ou Caisse.",
    );
  }

  const [tresoreries, comptes, tiers, activites, clotures, existantes] =
    await Promise.all([
      prisma.tresorerieCompta.findMany(),
      prisma.compteCompta.findMany({ select: { numero: true } }),
      prisma.tiersCompta.findMany({
        select: {
          id: true,
          nom: true,
          nif: true,
          stat: true,
          rcs: true,
          cin: true,
          adresse: true,
        },
      }),
      prisma.activiteCompta.findMany({ select: { id: true, nom: true } }),
      prisma.clotureCompta.findMany({ select: { mois: true } }),
      prisma.operationCompta.findMany({
        where: {
          date: {
            gte: dateDe(`${annee}-01-01`),
            lte: dateDe(`${annee}-12-31`),
          },
        },
        select: {
          tresorerieId: true,
          date: true,
          montant: true,
          libelle: true,
        },
      }),
    ]);
  const tresorerie = new Map(tresoreries.map((t) => [t.id, t]));
  const moisClos = new Set(clotures.map((c) => c.mois));
  const dejaLa = new Set(
    existantes.map((o) =>
      cleDoublon({
        tresorerie: o.tresorerieId,
        date: o.date.toISOString().slice(0, 10),
        montant: Number(o.montant),
        libelle: o.libelle,
      }),
    ),
  );

  // Tri : ce qui entre, ce qui est écarté et pourquoi
  const ecartees: string[] = [];
  let doublons = 0;
  let horsExercice = 0;
  let verrouillees = 0;
  const retenues = lu.operations.filter((o) => {
    const ou = `${o.feuille}, ligne ${o.ligne}`;
    if (!tresorerie.has(o.tresorerie)) {
      ecartees.push(`${ou} : compte de trésorerie ${o.tresorerie} absent`);
      return false;
    }
    if (!o.date.startsWith(String(annee))) {
      horsExercice++;
      ecartees.push(`${ou} : date ${o.date} hors de l’exercice ${annee}`);
      return false;
    }
    if (moisClos.has(o.date.slice(0, 7))) {
      verrouillees++;
      ecartees.push(`${ou} : mois remis au comptable, verrouillé`);
      return false;
    }
    if (dejaLa.has(cleDoublon(o))) {
      doublons++;
      return false;
    }
    return true;
  });

  const nouveauxComptes = lu.comptes.filter(
    (c) => !comptes.some((x) => x.numero === c.numero),
  );
  const tiersParNom = new Map(tiers.map((t) => [normaliser(t.nom), t]));
  const activiteParNom = new Map(activites.map((a) => [normaliser(a.nom), a.id]));
  let tiersCrees = 0;
  let tiersCompletes = 0;
  let activitesCreees = 0;
  let rapprochements = 0;
  const ouverturesReprises: string[] = [];
  const parFeuille = new Map<string, number>();

  await prisma.$transaction(
    async (tx) => {
      if (nouveauxComptes.length)
        await tx.compteCompta.createMany({
          data: nouveauxComptes,
          skipDuplicates: true,
        });

      // Répertoires : complète les fiches existantes sans écraser ce qui est saisi
      const idTiers = async (nom: string, type: (typeof lu.tiers)[number]["type"]) => {
        const k = normaliser(nom);
        const deja = tiersParNom.get(k);
        if (deja) return deja.id;
        const fiche = lu.tiers.find((t) => normaliser(t.nom) === k);
        const t = await tx.tiersCompta.create({
          data: {
            nom,
            type: fiche?.type ?? type,
            nif: fiche?.nif ?? "",
            stat: fiche?.stat ?? "",
            rcs: fiche?.rcs ?? "",
            cin: fiche?.cin ?? "",
            adresse: fiche?.adresse ?? "",
          },
          select: { id: true, nom: true, nif: true, stat: true, rcs: true, cin: true, adresse: true },
        });
        tiersParNom.set(k, t);
        tiersCrees++;
        return t.id;
      };
      for (const f of lu.tiers) {
        const deja = tiersParNom.get(normaliser(f.nom));
        if (!deja) {
          await idTiers(f.nom, f.type);
          continue;
        }
        const complement = {
          ...(!deja.nif && f.nif ? { nif: f.nif } : {}),
          ...(!deja.stat && f.stat ? { stat: f.stat } : {}),
          ...(!deja.rcs && f.rcs ? { rcs: f.rcs } : {}),
          ...(!deja.cin && f.cin ? { cin: f.cin } : {}),
          ...(!deja.adresse && f.adresse ? { adresse: f.adresse } : {}),
        };
        if (Object.keys(complement).length) {
          await tx.tiersCompta.update({ where: { id: deja.id }, data: complement });
          tiersCompletes++;
        }
      }

      const idActivite = async (nom: string) => {
        if (!nom) return null;
        const k = normaliser(nom);
        const deja = activiteParNom.get(k);
        if (deja) return deja;
        const a = await tx.activiteCompta.create({
          data: { nom, groupe: groupeActivite(nom), ordre: 200 },
          select: { id: true },
        });
        activiteParNom.set(k, a.id);
        activitesCreees++;
        return a.id;
      };

      // Numéros de pièce réservés d’un coup par trésorerie
      const prochain = new Map<string, number>();
      for (const id of JOURNAUX) {
        const n = retenues.filter((o) => o.tresorerie === id).length;
        if (!n) continue;
        const cle = `${id}-${annee}`;
        const c = await tx.compteurCompta.upsert({
          where: { cle },
          create: { cle, valeur: n },
          update: { valeur: { increment: n } },
        });
        prochain.set(id, c.valeur - n + 1);
      }

      const lignes = [];
      for (const o of retenues) {
        const t = tresorerie.get(o.tresorerie)!;
        const n = prochain.get(o.tresorerie)!;
        prochain.set(o.tresorerie, n + 1);
        lignes.push({
          ref: `${o.tresorerie}-${annee}-${String(n).padStart(4, "0")}`,
          refExterne: o.refExterne.slice(0, 80),
          date: dateDe(o.date),
          tresorerieId: o.tresorerie,
          sens: o.sens,
          compte: o.compte,
          categorie: o.categorie,
          montant: o.montant,
          frais: o.frais,
          compteFrais: o.compteFrais ?? t.compteFrais,
          taux: t.devise === "CAD" ? exercice.tauxCad : 1,
          tiersId: o.tiers ? await idTiers(o.tiers.nom, o.tiers.type) : null,
          activiteId: await idActivite(o.activite),
          libelle: o.libelle,
          question: o.question,
          statut: o.statut,
          importee: true,
          creePar: user.nom,
        });
        parFeuille.set(o.feuille, (parFeuille.get(o.feuille) ?? 0) + 1);
      }
      if (lignes.length) await tx.operationCompta.createMany({ data: lignes });

      const rappros = lu.rapprochements.filter(
        (r) =>
          tresorerie.has(r.tresorerie) &&
          r.date.startsWith(String(annee)) &&
          !moisClos.has(r.date.slice(0, 7)),
      );
      for (const r of rappros) {
        const deja = await tx.rapprochementCompta.findFirst({
          where: { tresorerieId: r.tresorerie, date: dateDe(r.date) },
          select: { id: true },
        });
        if (deja) continue;
        await tx.rapprochementCompta.create({
          data: {
            tresorerieId: r.tresorerie,
            date: dateDe(r.date),
            soldeReel: r.soldeReel,
            creePar: user.nom,
          },
        });
        rapprochements++;
      }

      // Soldes d’ouverture lus en tête d’onglet : seulement s’ils sont encore à zéro
      const ouvertures = ouverturesDe(exercice.ouvertures);
      let changees = false;
      for (const [id, v] of Object.entries(lu.ouvertures) as [IdJournal, number][]) {
        if (!tresorerie.has(id) || !v || ouvertures[id]) continue;
        ouvertures[id] = v;
        changees = true;
        ouverturesReprises.push(tresorerie.get(id)!.nom);
      }
      if (changees)
        await tx.exerciceCompta.update({ where: { annee }, data: { ouvertures } });
    },
    { timeout: 120_000, maxWait: 10_000 },
  );

  const ajoutees = retenues.length;
  const aCompleter = retenues.filter(
    (o) => o.statut === "brouillon" || !o.compte,
  ).length;
  const rapport = [
    `Classeur « ${fichier.name} » repris dans l’exercice ${annee} : ${ajoutees} opération${ajoutees > 1 ? "s" : ""} ajoutée${ajoutees > 1 ? "s" : ""}.`,
    ...lu.feuilles.map(
      (f) =>
        `Onglet ${f.nom} : ${f.operations} lue${f.operations > 1 ? "s" : ""}, ${parFeuille.get(f.nom) ?? 0} ajoutée${(parFeuille.get(f.nom) ?? 0) > 1 ? "s" : ""}.`,
    ),
    `${lu.frais} ligne(s) de frais rattachée(s) à leur opération, ${lu.totaux} ligne(s) de total ignorée(s).`,
    `${doublons} doublon(s) déjà présent(s), ${verrouillees} ligne(s) de mois verrouillés, ${horsExercice} hors exercice.`,
    `${tiersCrees} fiche(s) membres et prestataires créée(s), ${tiersCompletes} complétée(s) ; ${activitesCreees} activité(s) et ${nouveauxComptes.length} compte(s) ajouté(s) ; ${rapprochements} solde(s) réel(s) repris en rapprochement.`,
    ...(ouverturesReprises.length
      ? [`Soldes d’ouverture repris : ${ouverturesReprises.join(", ")}.`]
      : []),
    ...(lu.decalees.length
      ? [`Colonnes décalées corrigées dans : ${lu.decalees.join(", ")}.`]
      : []),
    `${aCompleter} opération(s) à compléter (compte ou date manquants, en brouillon).`,
    ...ecartees.slice(0, MAX_DETAILS).map((e) => `Écartée · ${e}`),
    ...(ecartees.length > MAX_DETAILS
      ? [`… et ${ecartees.length - MAX_DETAILS} autre(s) ligne(s) écartée(s).`]
      : []),
  ];
  await journal("compta_import", String(annee), user.nom, rapport.join("\n"));
  revalidatePath("/admin/comptabilite", "layout");
  redirectWithFlash(
    retour,
    `Import terminé : ${ajoutees} opération${ajoutees > 1 ? "s" : ""} ajoutée${ajoutees > 1 ? "s" : ""}${doublons ? `, ${doublons} doublon${doublons > 1 ? "s" : ""} ignoré${doublons > 1 ? "s" : ""}` : ""}${ecartees.length ? `, ${ecartees.length} ligne${ecartees.length > 1 ? "s" : ""} écartée${ecartees.length > 1 ? "s" : ""}` : ""} · détail ci-dessous`,
  );
}
