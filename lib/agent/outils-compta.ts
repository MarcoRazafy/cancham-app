import "server-only";

import { contrePasserOperation, creerOperation, enregistrerRapprochement, poserQuestion, reclasserOperation, repondreQuestion, supprimerOperation, validerOperation } from "@/lib/actions/compta-operations";
import { remettreMois, rouvrirMois } from "@/lib/actions/compta-rapports";
import { enregistrerTiers, supprimerTiers } from "@/lib/actions/compta-tiers";
import { fmtCompta, fmtMois } from "@/lib/compta/format";
import { CATEGORIES } from "@/lib/compta/reference";
import { prisma } from "@/lib/db";
import { appeler, chaine, choix, extrait, jour, objet, t, type Outil } from "@/lib/agent/outils-commun";

/* Outils de l’assistant pour la comptabilité. Les droits (saisie, validation, comptable) sont
   contrôlés par chaque action : l’assistant ne peut rien faire que la personne connectée ne puisse faire. */

const OPERATIONS = "/admin/comptabilite/operations";
const somme = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 100) / 100 : 0);
const devise = (d: string | undefined) => (d === "CAD" ? "CAD" : "MGA");

const operation = (id: unknown) =>
  prisma.operationCompta.findUnique({
    where: { id: t(id) },
    select: { id: true, ref: true, date: true, sens: true, montant: true, libelle: true, compte: true, statut: true, activiteId: true, question: true, tresorerie: { select: { devise: true } } },
  });

const decrire = (o: NonNullable<Awaited<ReturnType<typeof operation>>>) =>
  `${o.ref} · ${jour(o.date)} · ${o.sens === "entree" ? "entrée" : "sortie"} ${fmtCompta(Number(o.montant), devise(o.tresorerie.devise))} · ${o.libelle}`;

export const LECTURES_COMPTA: Outil[] = [
  {
    nom: "compta_reference",
    description: "Comptabilité : comptes de trésorerie, activités, catégories courantes (compte du plan comptable) et recherche d’un compte ou d’une fiche tiers.",
    schema: objet({ texte: chaine("Mot cherché dans le plan comptable et les fiches tiers, ou vide") }),
    lire: async (e) => {
      const mot = t(e.texte);
      const [tresoreries, activites, comptes, tiers] = await Promise.all([
        prisma.tresorerieCompta.findMany({ orderBy: { ordre: "asc" }, select: { id: true, nom: true, devise: true } }),
        prisma.activiteCompta.findMany({ orderBy: { ordre: "asc" }, select: { id: true, nom: true, groupe: true } }),
        mot ? prisma.compteCompta.findMany({ where: { OR: [{ numero: { startsWith: mot } }, { libelle: { contains: mot, mode: "insensitive" } }] }, take: 20, select: { numero: true, libelle: true } }) : [],
        mot ? prisma.tiersCompta.findMany({ where: { nom: { contains: mot, mode: "insensitive" } }, take: 15, select: { id: true, nom: true, type: true, nif: true, stat: true, memberId: true } }) : [],
      ]);
      return { tresoreries, activites, categories: CATEGORIES.map((c) => ({ libelle: c.libelle, sens: c.sens, compte: c.compte })), comptes, tiers };
    },
  },
  {
    nom: "compta_operations",
    description: "Opérations comptables, filtrées par statut, mois ou mot (libellé, référence, tiers). Donne aussi les questions posées au comptable.",
    schema: objet({
      statut: choix(["toutes", "brouillon", "validee", "avec_question"]),
      mois: chaine("Mois AAAA-MM, ou vide"),
      texte: chaine("Mot cherché, ou vide"),
    }),
    lire: async (e) => {
      const mois = t(e.mois);
      const debut = /^\d{4}-\d{2}$/.test(mois) ? new Date(`${mois}-01`) : null;
      const fin = debut ? new Date(Date.UTC(debut.getUTCFullYear(), debut.getUTCMonth() + 1, 1)) : null;
      const mot = t(e.texte);
      const l = await prisma.operationCompta.findMany({
        where: {
          ...(e.statut === "brouillon" || e.statut === "validee" ? { statut: e.statut } : {}),
          ...(e.statut === "avec_question" ? { question: { not: "" }, questionTraitee: false } : {}),
          ...(debut && fin ? { date: { gte: debut, lt: fin } } : {}),
          ...(mot ? { OR: [{ libelle: { contains: mot, mode: "insensitive" } }, { ref: { contains: mot, mode: "insensitive" } }, { tiers: { nom: { contains: mot, mode: "insensitive" } } }] } : {}),
        },
        orderBy: { date: "desc" },
        take: 40,
        select: { id: true, ref: true, date: true, sens: true, montant: true, libelle: true, compte: true, statut: true, question: true, reponse: true, tiers: { select: { nom: true } }, activite: { select: { nom: true } }, tresorerie: { select: { nom: true, devise: true } } },
      });
      return l.map((o) => ({
        id: o.id, ref: o.ref, date: jour(o.date), sens: o.sens, montant: fmtCompta(Number(o.montant), devise(o.tresorerie.devise)), tresorerie: o.tresorerie.nom,
        libelle: o.libelle, compte: o.compte, tiers: o.tiers?.nom ?? null, activite: o.activite?.nom ?? null, statut: o.statut,
        question: o.question ? extrait(o.question, 200) : null, reponse: o.reponse ? extrait(o.reponse, 200) : null,
      }));
    },
  },
];

export const ACTIONS_COMPTA: Outil[] = [
  {
    nom: "saisir_operation",
    description: "Saisit une recette ou une dépense en brouillon (sans pièce jointe : la pièce s’ajoute dans le back-office). Lis compta_reference pour la trésorerie, le compte et l’activité.",
    schema: objet({
      sens: choix(["entree", "sortie"]),
      date: chaine("Date AAAA-MM-JJ"),
      tresorerieId: chaine("Compte de trésorerie (compta_reference)"),
      montant: { type: "number", description: "Montant, supérieur à zéro" },
      frais: { type: "number", description: "Frais bancaires ou mobile money, 0 sinon" },
      compte: chaine("Numéro du compte du plan comptable, ou vide"),
      activiteId: chaine("Activité, ou vide"),
      tiers: chaine("Nom du payeur ou du fournisseur, ou vide"),
      libelle: chaine("Libellé"),
      question: chaine("Question pour le comptable, ou vide"),
    }),
    resumer: async (e) => {
      const [tr, ac] = await Promise.all([
        prisma.tresorerieCompta.findUnique({ where: { id: t(e.tresorerieId) }, select: { nom: true, devise: true } }),
        t(e.activiteId) ? prisma.activiteCompta.findUnique({ where: { id: t(e.activiteId) }, select: { nom: true } }) : null,
      ]);
      return `Saisir en brouillon : ${e.sens === "entree" ? "recette" : "dépense"} de ${fmtCompta(somme(e.montant), devise(tr?.devise))}\n${[
        `${t(e.date)} · ${tr?.nom ?? "trésorerie introuvable"}`, t(e.libelle), t(e.compte) && `Compte ${t(e.compte)}`, ac && `Activité : ${ac.nom}`, t(e.tiers) && `Tiers : ${t(e.tiers)}`,
        somme(e.frais) > 0 && `Frais : ${fmtCompta(somme(e.frais), devise(tr?.devise))}`, t(e.question) && `Question : ${extrait(t(e.question), 160)}`,
      ].filter(Boolean).map((x) => `- ${x}`).join("\n")}`;
    },
    executer: async (e) => {
      const r = await appeler(creerOperation, [
        ["sens", e.sens === "entree" ? "entree" : "sortie"], ["date", t(e.date)], ["tresorerie", t(e.tresorerieId)], ["montant", String(somme(e.montant))], ["frais", String(somme(e.frais))],
        ["compte", t(e.compte)], ["activite", t(e.activiteId)], ["tiers", t(e.tiers)], ["libelle", t(e.libelle)], ["question", t(e.question)], ["statut", "brouillon"], ["retour", OPERATIONS],
      ]);
      return { ...r, lien: r.lien ?? OPERATIONS };
    },
  },
  {
    nom: "gerer_operation",
    description: "Sur une opération comptable : la valider, la reclasser (compte, activité), poser ou répondre à une question du comptable, la contre-passer (opération validée) ou supprimer un brouillon. Lis compta_operations pour les identifiants.",
    schema: objet({
      operationId: chaine("Identifiant de l’opération"),
      action: choix(["valider", "reclasser", "poser_question", "repondre_question", "contre_passer", "supprimer_brouillon"]),
      compte: chaine("Nouveau compte pour reclasser, ou vide = inchangé"),
      activiteId: chaine("Nouvelle activité pour reclasser, ou vide = inchangée"),
      texte: chaine("Question ou réponse, sinon vide"),
    }),
    resumer: async (e) => {
      const o = await operation(e.operationId);
      if (!o) return "Opération introuvable";
      const ligne = decrire(o);
      switch (e.action) {
        case "valider":
          return `Valider ${ligne}`;
        case "reclasser": {
          const ac = t(e.activiteId) ? await prisma.activiteCompta.findUnique({ where: { id: t(e.activiteId) }, select: { nom: true } }) : null;
          return `Reclasser ${ligne}\n${[t(e.compte) && `Compte : ${o.compte || "aucun"} → ${t(e.compte)}`, ac && `Activité : ${ac.nom}`].filter(Boolean).map((x) => `- ${x}`).join("\n") || "- Aucun changement indiqué"}`;
        }
        case "poser_question":
          return `Poser une question au comptable sur ${ligne}\n- ${extrait(t(e.texte), 200)}`;
        case "repondre_question":
          return `Répondre à la question sur ${ligne}\n- Question : ${extrait(o.question, 160)}\n- Réponse : ${extrait(t(e.texte), 200)}`;
        case "contre_passer":
          return `Contre-passer ${ligne} (une écriture inverse est créée)`;
        default:
          return `Supprimer le brouillon ${ligne}`;
      }
    },
    executer: async (e) => {
      const o = await operation(e.operationId);
      if (!o) return { ok: false, message: "Opération introuvable." };
      const base: [string, string][] = [["id", o.id], ["retour", OPERATIONS]];
      switch (e.action) {
        case "valider":
          return appeler(validerOperation, base);
        case "reclasser":
          // L’action efface l’activité si le champ est vide : l’activité actuelle est renvoyée.
          return appeler(reclasserOperation, [...base, ["compte", t(e.compte) || o.compte], ["activite", t(e.activiteId) || o.activiteId || ""]]);
        case "poser_question":
          return appeler(poserQuestion, [...base, ["question", t(e.texte)]]);
        case "repondre_question":
          return appeler(repondreQuestion, [...base, ["reponse", t(e.texte)]]);
        case "contre_passer":
          return appeler(contrePasserOperation, base);
        default:
          if (o.statut !== "brouillon") return { ok: false, message: `${o.ref} est validée : elle se contre-passe, elle ne se supprime pas.` };
          return appeler(supprimerOperation, base);
      }
    },
  },
  {
    nom: "rapprochement",
    description: "Enregistre le solde réel constaté sur un compte de trésorerie (relevé bancaire, caisse, mobile money) à une date, pour le rapprochement.",
    schema: objet({ tresorerieId: chaine("Compte de trésorerie"), date: chaine("Date AAAA-MM-JJ du solde"), soldeReel: { type: "number", description: "Solde réel constaté" } }),
    resumer: async (e) => {
      const tr = await prisma.tresorerieCompta.findUnique({ where: { id: t(e.tresorerieId) }, select: { nom: true, devise: true } });
      return `Enregistrer le solde réel de ${tr?.nom ?? "trésorerie introuvable"}\n- ${fmtCompta(somme(e.soldeReel), devise(tr?.devise))} au ${t(e.date)}`;
    },
    executer: (e) => appeler(enregistrerRapprochement, [["tresorerie", t(e.tresorerieId)], ["date", t(e.date)], ["soldeReel", String(somme(e.soldeReel))], ["retour", "/admin/comptabilite"]]),
  },
  {
    nom: "cloture_mois",
    description: "Remet un mois au comptable (il est verrouillé) ou rouvre un mois déjà remis.",
    schema: objet({ action: choix(["remettre", "rouvrir"]), mois: chaine("Mois AAAA-MM") }),
    resumer: async (e) => {
      const m = /^\d{4}-\d{2}$/.test(t(e.mois)) ? fmtMois(t(e.mois)) : t(e.mois);
      return e.action === "rouvrir" ? `Rouvrir ${m} (les opérations redeviennent modifiables)` : `Remettre ${m} au comptable (le mois est verrouillé)`;
    },
    executer: (e) => appeler(e.action === "rouvrir" ? rouvrirMois : remettreMois, [["mois", t(e.mois)], ["retour", "/admin/comptabilite/rapports"]]),
  },
  {
    nom: "gerer_tiers",
    description: "Crée ou modifie une fiche tiers comptable (membre, client, prestataire, bailleur) avec ses identifiants fiscaux, ou supprime une fiche sans opération. Un champ vide = inchangé en modification.",
    schema: objet({
      action: choix(["enregistrer", "supprimer"]),
      tiersId: chaine("Fiche à modifier ou supprimer, ou vide pour en créer une"),
      nom: chaine("Nom, ou vide"),
      type: choix(["membre", "client", "prestataire", "bailleur"]),
      nif: chaine("NIF, ou vide"),
      stat: chaine("STAT, ou vide"),
      rcs: chaine("RCS, ou vide"),
      cin: chaine("CIN, ou vide"),
      adresse: chaine("Adresse, ou vide"),
      membreId: chaine("Membre de la plateforme à rattacher, ou vide"),
    }),
    resumer: async (e) => {
      const f = t(e.tiersId) ? await prisma.tiersCompta.findUnique({ where: { id: t(e.tiersId) }, select: { nom: true, _count: { select: { operations: true } } } }) : null;
      if (e.action === "supprimer") return f ? `Supprimer la fiche tiers « ${f.nom} » (${f._count.operations} opération(s))` : "Fiche introuvable";
      const details = [t(e.nom) && f && `Nom : ${t(e.nom)}`, `Type : ${t(e.type)}`, t(e.nif) && `NIF : ${t(e.nif)}`, t(e.stat) && `STAT : ${t(e.stat)}`, t(e.rcs) && `RCS : ${t(e.rcs)}`, t(e.cin) && `CIN : ${t(e.cin)}`, t(e.adresse) && `Adresse : ${t(e.adresse)}`];
      return `${f ? `Modifier la fiche tiers « ${f.nom} »` : `Créer la fiche tiers « ${t(e.nom)} »`}\n${details.filter(Boolean).map((x) => `- ${x}`).join("\n")}`;
    },
    executer: async (e) => {
      const retour: [string, string] = ["retour", "/admin/comptabilite/tiers"];
      if (e.action === "supprimer") return appeler(supprimerTiers, [["id", t(e.tiersId)], retour]);
      const f = t(e.tiersId) ? await prisma.tiersCompta.findUnique({ where: { id: t(e.tiersId) } }) : null;
      if (t(e.tiersId) && !f) return { ok: false, message: "Fiche tiers introuvable." };
      return appeler(enregistrerTiers, [
        ["id", f?.id ?? ""], ["nom", t(e.nom) || f?.nom || ""], ["type", t(e.type) || f?.type || "client"], ["nif", t(e.nif) || f?.nif || ""], ["stat", t(e.stat) || f?.stat || ""],
        ["rcs", t(e.rcs) || f?.rcs || ""], ["cin", t(e.cin) || f?.cin || ""], ["adresse", t(e.adresse) || f?.adresse || ""], ["memberId", t(e.membreId) || f?.memberId || ""], retour,
      ]);
    },
  },
];

