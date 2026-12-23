import "server-only";

import type Anthropic from "@anthropic-ai/sdk";
import { saveEvent } from "@/lib/actions/events";
import { creerFacture, marquerFacturePayee } from "@/lib/actions/factures";
import { sendReminder } from "@/lib/actions/members";
import { sauverBrouillon } from "@/lib/actions/newsletter";
import { prisma } from "@/lib/db";
import { docDepuisTexte, sansBalise } from "@/lib/lettre-blocs";
import { FORMULES, fmtMontant } from "@/lib/membership";
import { ACTIONS_PLUS, decrireSections, DEVISE, devise, ecrireAuMembre, INTERVENANTS, montant, PROGRAMME, RESEAUX_CANCHAM, SECTION, sectionsDepuis } from "@/lib/agent/outils-actions";
import { appeler, chaine, definition, jour, liste, n, nombre, objet, t, type Entree, type ResultatAction } from "@/lib/agent/outils-commun";
import { chiffresTableauDeBord, LECTURES_PLUS, RECHERCHES_PLUS, rechercherPlus } from "@/lib/agent/outils-lectures";

export type { ResultatAction } from "@/lib/agent/outils-commun";

const entrees = (v: unknown): Entree[] => (Array.isArray(v) ? (v as Entree[]) : []);

const BILLETS = {
  type: "array",
  items: objet({ nom: chaine("Ex. Standard, VIP"), prix: nombre("Ariary, 0 = gratuit ; au moins 5 000 si payant"), places: nombre("0 = sans limite") }),
};

const LECTURES: Anthropic.Beta.BetaTool[] = [
  { name: "tableau_de_bord", description: "Les chiffres du tableau de bord : membres par situation et par pays (Madagascar, Canada, autres), répartition des adhérents par formule, finances de l’année, factures à encaisser et en retard, encaissements des 6 derniers mois, tendance des 12 derniers mois, prochains événements.", input_schema: objet({}), strict: true },
  {
    name: "rechercher",
    description: "Cherche par mot des membres, événements, factures, candidatures (demandes d’adhésion), contacts (personnes), newsletters, conversations de la messagerie ou offres. Texte vide = les plus récents.",
    input_schema: objet({ quoi: { type: "string", enum: ["membres", "evenements", "factures", ...RECHERCHES_PLUS] }, texte: chaine("Mot recherché, ou vide") }),
    strict: true,
  },
  { name: "details_membre", description: "Fiche complète d'un membre ou d'une candidature : statut, formule, présentation, besoins, motivation, tags, contacts, commentaires internes, dernières factures.", input_schema: objet({ id: chaine("Identifiant du membre") }), strict: true },
  { name: "details_evenement", description: "Détails d'un événement : présentation, programme, intervenants, billets, places, inscrits et paiements.", input_schema: objet({ id: chaine("Identifiant de l'événement") }), strict: true },
];

const ACTIONS: Anthropic.Beta.BetaTool[] = [
  {
    name: "creer_evenement",
    description: "Crée et publie un événement. Demander confirmation.",
    input_schema: objet({
      titre: chaine("Titre"),
      date: chaine("AAAA-MM-JJ"),
      debut: chaine("HH:MM ou vide"),
      fin: chaine("HH:MM ou vide"),
      lieu: chaine("Lieu"),
      format: { type: "string", enum: ["Présentiel", "Webinaire", "Hybride"] },
      capacite: nombre("Nombre de places"),
      description: chaine("Description chaleureuse, 2 à 4 phrases"),
      public: { type: "boolean", description: "Page publique ouverte aux non-membres" },
      billetsMembres: BILLETS,
      billetsPublic: BILLETS,
      programme: PROGRAMME,
      intervenants: INTERVENANTS,
    }),
    strict: true,
  },
  { name: "creer_facture", description: "Crée une facture à régler pour un membre.", input_schema: objet({ membreId: chaine("Identifiant du membre"), objet: chaine("Objet"), montant: nombre("Montant entier"), devise: DEVISE }), strict: true },
  {
    name: "enregistrer_paiement",
    description: "Marque une facture comme payée (règlement reçu par l'équipe).",
    input_schema: objet({ factureId: chaine("Identifiant de la facture"), mode: { type: "string", enum: ["Espèces", "Virement bancaire", "Mobile Money", "Chèque"] } }),
    strict: true,
  },
  { name: "relancer_cotisation", description: "Relance un membre en attente ou en retard pour sa cotisation.", input_schema: objet({ membreId: chaine("Identifiant du membre") }), strict: true },
  { name: "ecrire_membre", description: "Envoie un message à un membre dans la messagerie de la plateforme.", input_schema: objet({ membreId: chaine("Identifiant du membre"), message: chaine("Texte du message") }), strict: true },
  {
    name: "preparer_newsletter",
    description: "Prépare un brouillon de newsletter (non envoyé). Pour une lettre mise en page, décris ses sections dans l’ordre (bandeau, titres, textes, bouton, encadré d’appel) ; le logo, les réseaux et le pied de page sont ajoutés automatiquement. Variable possible : {prenom}.",
    input_schema: objet({ sujet: chaine("Objet du courriel"), texte: chaine("Contenu simple, paragraphes séparés par une ligne vide ; vide si des sections sont données"), sections: liste(SECTION, "Sections de la lettre dans l’ordre, ou liste vide") }),
    strict: true,
  },
];

/** Les schémas stricts sont plafonnés par requête : ils vont aux actions, où chaque champ compte. */
const STRICTS_MAX = 20;
const stricts = Math.max(0, STRICTS_MAX - ACTIONS.length);
export const OUTILS: Anthropic.Beta.BetaTool[] = [
  ...LECTURES.map((o) => ({ ...o, strict: undefined })),
  ...LECTURES_PLUS.map((o) => definition(o, false)),
  ...ACTIONS,
  ...ACTIONS_PLUS.map((o, i) => definition(o, i < stricts)),
];
export const estAction = (nom: string) => ACTIONS.some((a) => a.name === nom) || ACTIONS_PLUS.some((a) => a.nom === nom);

export async function executerLecture(nom: string, e: Entree): Promise<unknown> {
  const plus = LECTURES_PLUS.find((o) => o.nom === nom);
  if (plus?.lire) return plus.lire(e);
  if (nom === "tableau_de_bord") {
    const limite = new Date(Date.now() - 30 * 86_400_000);
    const [statuts, aEncaisser, enRetard, prochains] = await Promise.all([
      prisma.member.groupBy({ by: ["statut"], _count: { _all: true } }),
      prisma.invoice.groupBy({ by: ["devise"], where: { statut: "envoyee" }, _count: { _all: true }, _sum: { montant: true } }),
      prisma.invoice.count({ where: { statut: "envoyee", date: { lt: limite } } }),
      prisma.event.findMany({ where: { date: { gte: new Date(jour(new Date())) } }, orderBy: { date: "asc" }, take: 5, select: { id: true, titre: true, date: true, cap: true, _count: { select: { participants: true } } } }),
    ]);
    return {
      membres: Object.fromEntries(statuts.map((s) => [s.statut, s._count._all])),
      factures_a_encaisser: aEncaisser.map((d) => ({ nombre: d._count._all, total: fmtMontant(d._sum.montant ?? 0, d.devise) })),
      factures_en_retard: enRetard,
      prochains_evenements: prochains.map((p) => ({ id: p.id, titre: p.titre, date: jour(p.date), inscrits: p._count.participants, places: p.cap })),
      ...(await chiffresTableauDeBord()),
    };
  }
  if (nom === "rechercher") {
    const mot = t(e.texte);
    const contient = { contains: mot, mode: "insensitive" as const };
    const autre = await rechercherPlus(e.quoi, mot);
    if (autre) return autre;
    if (e.quoi === "membres") {
      return prisma.member.findMany({ where: mot ? { nom: contient } : {}, orderBy: { nom: "asc" }, take: 15, select: { id: true, nom: true, statut: true, secteur: true, ville: true } });
    }
    if (e.quoi === "evenements") {
      const l = await prisma.event.findMany({ where: mot ? { titre: contient } : {}, orderBy: { date: "desc" }, take: 15, select: { id: true, titre: true, date: true, lieu: true, public: true } });
      return l.map((x) => ({ ...x, date: jour(x.date) }));
    }
    const f = await prisma.invoice.findMany({
      where: mot ? { OR: [{ numero: contient }, { objet: contient }, { member: { nom: contient } }] } : {},
      orderBy: { date: "desc" },
      take: 15,
      select: { id: true, numero: true, objet: true, montant: true, devise: true, statut: true, date: true, member: { select: { id: true, nom: true } } },
    });
    return f.map((x) => ({ id: x.id, numero: x.numero, objet: x.objet, montant: fmtMontant(x.montant, x.devise), statut: x.statut, date: jour(x.date), membre: x.member }));
  }
  if (nom === "details_membre") {
    const m = await prisma.member.findUnique({
      where: { id: t(e.id) },
      select: {
        id: true, nom: true, statut: true, secteur: true, ville: true, pays: true, adhesion: true, retardDepuis: true,
        activite: true, desc: true, besoins: true, motivation: true, siteweb: true, etiquettes: true,
        notes: { orderBy: { createdAt: "desc" }, take: 5, select: { id: true, texte: true, auteur: true, createdAt: true } },
        formule: true,
        users: { where: { role: "membre" }, select: { id: true, nom: true, email: true, fonction: true, tel: true } },
        produits: { select: { id: true, label: true, type: true, prix: true } },
        factures: { orderBy: { date: "desc" }, take: 6, select: { id: true, numero: true, objet: true, montant: true, devise: true, statut: true, date: true } },
      },
    });
    if (!m) return { erreur: "Membre introuvable." };
    const f = m.formule ? FORMULES[m.formule] : null;
    return { ...m, formule: f ? { profil: f.profil, cotisation: fmtMontant(f.montant, f.devise) } : null, adhesion: jour(m.adhesion), retardDepuis: m.retardDepuis ? jour(m.retardDepuis) : null, notes: m.notes.map((x) => ({ id: x.id, texte: x.texte, par: x.auteur, le: jour(x.createdAt) })), factures: m.factures.map((f) => ({ ...f, montant: fmtMontant(f.montant, f.devise), date: jour(f.date) })) };
  }
  if (nom === "details_evenement") {
    const ev = await prisma.event.findUnique({
      where: { id: t(e.id) },
      select: {
        id: true, titre: true, date: true, debut: true, fin: true, lieu: true, cap: true, public: true, format: true, desc: true, pourQui: true,
        programme: { orderBy: { ordre: "asc" }, select: { heure: true, titre: true, detail: true } },
        intervenants: { orderBy: { ordre: "asc" }, select: { nom: true, fonction: true, entreprise: true } },
        billets: { orderBy: [{ public: "asc" }, { ordre: "asc" }], select: { id: true, nom: true, prix: true, places: true, personnes: true, public: true, _count: { select: { participants: true } } } },
        participants: { orderBy: { createdAt: "desc" }, take: 150, select: { id: true, nom: true, entreprise: true, email: true, statut: true, billetId: true, billetNom: true, montant: true, presentLe: true } },
        _count: { select: { participants: true } },
      },
    });
    if (!ev) return { erreur: "Événement introuvable." };
    return { ...ev, desc: undefined, presentation: sansBalise(ev.desc).slice(0, 3000), date: jour(ev.date), inscrits: ev._count.participants };
  }
  return { erreur: "Outil inconnu." };
}

const dateLongue = (v: unknown) => {
  const d = new Date(`${t(v)}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? t(v) : d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
};
const listeBillets = (v: unknown) =>
  (Array.isArray(v) ? (v as Entree[]) : []).map((b) => `${t(b.nom)} ${n(b.prix) ? `${n(b.prix).toLocaleString("fr-FR")} Ar` : "gratuit"}${n(b.places) > 0 ? ` (${n(b.places)} places)` : ""}`).join(", ") || "aucun";

async function nomMembre(id: unknown): Promise<string> {
  const m = await prisma.member.findUnique({ where: { id: t(id) }, select: { nom: true } });
  return m?.nom ?? "membre introuvable";
}

async function facture(id: unknown): Promise<string> {
  const f = await prisma.invoice.findUnique({ where: { id: t(id) }, select: { numero: true, objet: true, montant: true, devise: true, member: { select: { nom: true } } } });
  return f ? `${f.numero} · ${f.member?.nom ?? "sans membre"} · ${f.objet} · ${fmtMontant(f.montant, f.devise)}` : "facture introuvable";
}

export async function resumerAction(nom: string, e: Entree): Promise<string> {
  const plus = ACTIONS_PLUS.find((o) => o.nom === nom);
  if (plus?.resumer) return plus.resumer(e);
  switch (nom) {
    case "creer_evenement":
      return [
        `Créer l’événement « ${t(e.titre)} »`,
        `- ${dateLongue(e.date)}${t(e.debut) ? `, ${t(e.debut)}${t(e.fin) ? ` – ${t(e.fin)}` : ""}` : ""}`,
        `- ${t(e.lieu) || "Lieu à préciser"} · ${t(e.format)} · ${n(e.capacite)} places`,
        `- Billets des membres : ${listeBillets(e.billetsMembres)}`,
        e.public === false ? "- Réservé à la plateforme" : `- Billets du public : ${listeBillets(e.billetsPublic)}`,
        ...entrees(e.programme).filter((p) => t(p.titre)).map((p) => `- Programme : ${[t(p.heure), t(p.titre), t(p.detail)].filter(Boolean).join(" · ")}`),
        ...entrees(e.intervenants).filter((i) => t(i.nom)).map((i) => `- Intervenant : ${[t(i.nom), t(i.fonction), t(i.entreprise)].filter(Boolean).join(", ")}`),
      ].join("\n");
    case "creer_facture":
      return `Créer une facture pour ${await nomMembre(e.membreId)}\n- ${t(e.objet)} · ${montant(n(e.montant), e.devise)}`;
    case "enregistrer_paiement":
      return `Marquer comme payée (${t(e.mode)})\n- ${await facture(e.factureId)}`;
    case "relancer_cotisation":
      return `Relancer ${await nomMembre(e.membreId)} pour sa cotisation`;
    case "ecrire_membre":
      return `Écrire à ${await nomMembre(e.membreId)}\n« ${t(e.message)} »`;
    case "preparer_newsletter":
      return `Préparer le brouillon de newsletter « ${t(e.sujet)} »${sectionsDepuis(e.sections).length ? `\n${decrireSections(sectionsDepuis(e.sections))}` : ""}`;
    default:
      return nom;
  }
}

export async function executerAction(nom: string, e: Entree): Promise<ResultatAction> {
  const plus = ACTIONS_PLUS.find((o) => o.nom === nom);
  if (plus?.executer) return plus.executer(e);
  switch (nom) {
    case "creer_evenement": {
      const billets = (cle: "billetsMembres" | "billetsPublic", liste: string) =>
        (Array.isArray(e[cle]) ? (e[cle] as Entree[]) : []).flatMap((b) => [
          [`billetId-${liste}`, ""], [`billetNom-${liste}`, t(b.nom)], [`billetPrix-${liste}`, String(n(b.prix))], [`billetPlaces-${liste}`, n(b.places) > 0 ? String(n(b.places)) : ""],
        ] as [string, string][]);
      return appeler(saveEvent, [
        ["titre", t(e.titre)], ["date", t(e.date)], ["debut", t(e.debut)], ["fin", t(e.fin)], ["lieu", t(e.lieu)],
        ["format", t(e.format) || "Présentiel"], ["cap", String(n(e.capacite) || 80)], ["desc", t(e.description)],
        ["diffusion", e.public === false ? "plateforme" : "publique"],
        ...billets("billetsMembres", "membres"),
        ...(e.public === false ? [] : billets("billetsPublic", "public")),
        ...entrees(e.programme).filter((p) => t(p.titre)).flatMap((p): [string, string][] => [["etapeHeure", t(p.heure)], ["etapeTitre", t(p.titre)], ["etapeDetail", t(p.detail)]]),
        ...entrees(e.intervenants).filter((i) => t(i.nom)).flatMap((i): [string, string][] => [["intervenantNom", t(i.nom)], ["intervenantFonction", t(i.fonction)], ["intervenantEntreprise", t(i.entreprise)], ["intervenantBio", t(i.bio)], ["intervenantPhotoActuelle", ""]]),
      ]);
    }
    case "creer_facture":
      return appeler(creerFacture, [["memberId", t(e.membreId)], ["objet", t(e.objet)], ["montant", String(n(e.montant))], ["devise", devise(e.devise)], ["statut", "envoyee"]]);
    case "enregistrer_paiement":
      return appeler(marquerFacturePayee, [["factureId", t(e.factureId)], ["mode", t(e.mode)]]);
    case "relancer_cotisation":
      return appeler(sendReminder, [["memberId", t(e.membreId)]]);
    case "ecrire_membre":
      return ecrireAuMembre(t(e.membreId), t(e.message));
    case "preparer_newsletter": {
      const base = docDepuisTexte(t(e.sujet), t(e.texte), RESEAUX_CANCHAM);
      const sections = sectionsDepuis(e.sections);
      // Avec des sections : elles remplacent le bandeau et les textes du modèle, entre le logo et les réseaux.
      const doc = sections.length ? { ...base, sections: [...base.sections.filter((x) => x.type === "logo"), ...sections, ...base.sections.filter((x) => x.type === "reseaux" || x.type === "pied")] } : base;
      const fd = new FormData();
      fd.append("sujet", t(e.sujet));
      fd.append("contenu", JSON.stringify(doc));
      const r = await sauverBrouillon(fd);
      return "id" in r ? { ok: true, message: "Brouillon de newsletter prêt.", lien: `/admin/newsletter/${r.id}` } : { ok: false, message: r.erreur };
    }
    default:
      return { ok: false, message: "Action inconnue." };
  }
}
