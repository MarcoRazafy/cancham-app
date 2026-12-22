import "server-only";

import { changerBillet, renvoyerBillet, retirerParticipant, toggleAttendance } from "@/lib/actions/events";
import { confirmerReglement, refuserReglement } from "@/lib/actions/reglements";
import { enregistrerRappel, supprimerRappel } from "@/lib/actions/rappels";
import { achatDe } from "@/lib/achat";
import { prisma } from "@/lib/db";
import { fmtMontant } from "@/lib/membership";
import { MODES } from "@/lib/modes-reglement";
import { inscriptionPublique } from "@/lib/paiements";
import { lireDoc, sansBalise } from "@/lib/lettre-blocs";
import { rappelParDefaut, versSaisie } from "@/lib/rappels";
import { COORDONNEES } from "@/lib/coordonnees";
import { appeler, chaine, choix, enumeration, extrait, ids, liste, objet, t, textes, type Outil, type ResultatAction } from "@/lib/agent/outils-commun";

/* Outils de l’assistant pour le jour J d’un événement : inscrits, présences, règlements et rappels. */

const PARTICIPANTS = liste({ type: "string" }, "Identifiants des participants (details_evenement), 50 au plus");
const pageInscrits = (eventId: string) => `/admin/evenements/${eventId}?vue=inscrits`;

async function participants(eventId: unknown, v: unknown) {
  const l = ids(v);
  return l.length ? prisma.attendee.findMany({ where: { id: { in: l }, eventId: t(eventId) }, select: { id: true, nom: true, entreprise: true, statut: true, email: true, billetNom: true } }) : [];
}

const titreEvenement = async (id: unknown) => (await prisma.event.findUnique({ where: { id: t(id) }, select: { titre: true } }))?.titre ?? "événement introuvable";

/** Une action par participant ; le bilan dit qui n’a pas pu être traité. */
async function parParticipant(eventId: string, liste: { id: string; nom: string }[], faire: (id: string) => Promise<ResultatAction>): Promise<ResultatAction> {
  if (!liste.length) return { ok: false, message: "Aucun participant de cet événement dans la demande." };
  const echecs: string[] = [];
  for (const p of liste) {
    const r = await faire(p.id);
    if (!r.ok) echecs.push(`${p.nom} (${r.message})`);
  }
  const faits = liste.length - echecs.length;
  return { ok: faits > 0, message: `${faits} sur ${liste.length} : fait.${echecs.length ? ` Non fait : ${extrait(echecs.join(" ; "), 400)}` : ""}`, lien: pageInscrits(eventId) };
}

/** L’événement visé par un règlement : facture liée, inscription publique ou achat d’inscription d’un membre. */
function evenementDu(p: { detail: unknown; invoice: { eventId: string | null } | null }): string | null {
  if (p.invoice?.eventId) return p.invoice.eventId;
  const publique = inscriptionPublique(p.detail);
  if (publique) return publique.eventId;
  const achat = achatDe(p.detail);
  return achat?.type === "inscription" ? achat.id : null;
}

const payeur = (p: { member: { nom: string } | null; detail: unknown }) => {
  const d = (p.detail ?? {}) as { titulaire?: unknown; nom?: unknown };
  return p.member?.nom ?? (typeof d.titulaire === "string" && d.titulaire ? d.titulaire : typeof d.nom === "string" ? d.nom : "—");
};

async function reglement(id: unknown) {
  return prisma.paiement.findUnique({
    where: { id: t(id) },
    select: { id: true, reference: true, montant: true, devise: true, mode: true, statut: true, detail: true, member: { select: { nom: true } }, invoice: { select: { numero: true, objet: true, eventId: true } } },
  });
}
const decrireReglement = (p: NonNullable<Awaited<ReturnType<typeof reglement>>>) =>
  `${fmtMontant(p.montant, p.devise)} par ${MODES[p.mode].titre.toLowerCase()} · ${payeur(p)} · réf. ${p.reference}${p.invoice ? ` · ${p.invoice.numero} ${p.invoice.objet}` : ""}`;

/** Le texte d’un rappel, sans sa mise en page. */
const texteRappel = (message: string | null) =>
  (lireDoc(message ?? "")?.sections ?? [])
    .map((s) => ("texte" in s && typeof s.texte === "string" ? sansBalise(s.texte) : ""))
    .filter(Boolean)
    .join("\n\n");

export const LECTURES_EVENEMENTS: Outil[] = [
  {
    nom: "rappels_evenement",
    description: "Courriels de rappel programmés pour les inscrits d’un événement : identifiant, nom, objet, dates d’envoi (heure de Madagascar) et texte.",
    schema: objet({ evenementId: chaine("Identifiant de l’événement") }),
    lire: async (e) => {
      const l = await prisma.rappelEvenement.findMany({ where: { eventId: t(e.evenementId) }, orderBy: { createdAt: "asc" }, select: { id: true, titre: true, sujet: true, dates: true, message: true } });
      return l.map((r) => ({ id: r.id, titre: r.titre, objet: r.sujet, dates: r.dates.map((d) => versSaisie(d.getTime()).replace("T", " à ")), texte: extrait(texteRappel(r.message), 1500) }));
    },
  },
  {
    nom: "reglements_en_attente",
    description: "Règlements annoncés (virement, mobile money, espèces…) qui attendent la confirmation de l’équipe. Avec un identifiant d’événement : seulement ceux de ses inscriptions ; vide : tous.",
    schema: objet({ evenementId: chaine("Identifiant de l’événement, ou vide pour tous") }),
    lire: async (e) => {
      const l = await prisma.paiement.findMany({
        where: { statut: "annonce" },
        orderBy: { annonceLe: "asc" },
        take: 200,
        select: { id: true, reference: true, montant: true, devise: true, mode: true, annonceLe: true, detail: true, member: { select: { nom: true } }, invoice: { select: { numero: true, objet: true, eventId: true } } },
      });
      const visee = t(e.evenementId);
      return l
        .filter((p) => !visee || evenementDu(p) === visee)
        .map((p) => ({ id: p.id, reference: p.reference, montant: fmtMontant(p.montant, p.devise), moyen: MODES[p.mode].titre, payeur: payeur(p), facture: p.invoice ? `${p.invoice.numero} · ${p.invoice.objet}` : null, evenementId: evenementDu(p), annonce_le: p.annonceLe ? versSaisie(p.annonceLe.getTime()).replace("T", " à ") : null }));
    },
  },
];

export const ACTIONS_EVENEMENTS: Outil[] = [
  {
    nom: "retirer_participants",
    description: "Retire un ou plusieurs inscrits de la liste d’un événement (désinscription). Leur place est libérée.",
    schema: objet({ evenementId: chaine("Identifiant de l’événement"), participantIds: PARTICIPANTS }),
    resumer: async (e) => {
      const l = await participants(e.evenementId, e.participantIds);
      return `Retirer ${l.length} inscrit${l.length > 1 ? "s" : ""} de « ${await titreEvenement(e.evenementId)} »\n${enumeration(l.map((p) => `${p.nom}${p.entreprise && p.entreprise !== "N/A" ? `, ${p.entreprise}` : ""}`))}`;
    },
    executer: async (e) => {
      const eventId = t(e.evenementId);
      return parParticipant(eventId, await participants(eventId, e.participantIds), (id) => appeler(retirerParticipant, [["eventId", eventId], ["attendeeId", id]]));
    },
  },
  {
    nom: "changer_billet_participant",
    description: "Change le billet d’un inscrit (ex. Standard → VIP). Le prix déjà payé n’est pas modifié.",
    schema: objet({ evenementId: chaine("Identifiant de l’événement"), participantId: chaine("Identifiant du participant"), billetId: chaine("Identifiant du nouveau billet (details_evenement)") }),
    resumer: async (e) => {
      const [p] = await participants(e.evenementId, [e.participantId]);
      const b = await prisma.billetEvenement.findUnique({ where: { id: t(e.billetId) }, select: { nom: true } });
      return `Changer le billet de ${p?.nom ?? "participant introuvable"} (« ${await titreEvenement(e.evenementId)} »)\n- ${p?.billetNom ?? "?"} → ${b?.nom ?? "billet introuvable"}`;
    },
    executer: (e) => appeler(changerBillet, [["eventId", t(e.evenementId)], ["attendeeId", t(e.participantId)], ["billet", t(e.billetId)]]),
  },
  {
    nom: "renvoyer_billet",
    description: "Renvoie par courriel le billet (QR code) à un ou plusieurs inscrits confirmés.",
    schema: objet({ evenementId: chaine("Identifiant de l’événement"), participantIds: PARTICIPANTS }),
    resumer: async (e) => {
      const l = await participants(e.evenementId, e.participantIds);
      return `Renvoyer le billet de « ${await titreEvenement(e.evenementId)} » par courriel\n${enumeration(l.map((p) => `${p.nom} · ${p.email ?? "sans courriel"}`))}`;
    },
    executer: async (e) => {
      const eventId = t(e.evenementId);
      return parParticipant(eventId, await participants(eventId, e.participantIds), (id) => appeler(renvoyerBillet, [["eventId", eventId], ["attendeeId", id]]));
    },
  },
  {
    nom: "pointer_presences",
    description: "Marque un ou plusieurs inscrits présents ou absents à un événement.",
    schema: objet({ evenementId: chaine("Identifiant de l’événement"), participantIds: PARTICIPANTS, statut: choix(["present", "absent"]) }),
    resumer: async (e) => {
      const l = await participants(e.evenementId, e.participantIds);
      return `Marquer ${e.statut === "absent" ? "absent" : "présent"}${l.length > 1 ? "s" : ""} à « ${await titreEvenement(e.evenementId)} »\n${enumeration(l.map((p) => p.nom))}`;
    },
    executer: async (e) => {
      const eventId = t(e.evenementId);
      const statut = e.statut === "absent" ? "absent" : "present";
      const l = (await participants(eventId, e.participantIds)).filter((p) => p.statut !== "a_valider");
      return parParticipant(eventId, l, (id) => appeler(toggleAttendance, [["eventId", eventId], ["attendeeId", id], ["statut", statut]]));
    },
  },
  {
    nom: "confirmer_reglement",
    description: "Confirme un règlement annoncé (reglements_en_attente) : la facture passe payée et les billets de l’inscription sont délivrés.",
    schema: objet({ reglementId: chaine("Identifiant du règlement") }),
    resumer: async (e) => {
      const p = await reglement(e.reglementId);
      return p ? `Confirmer le règlement reçu\n- ${decrireReglement(p)}` : "Confirmer un règlement introuvable";
    },
    executer: (e) => appeler(confirmerReglement, [["reglementId", t(e.reglementId)]]),
  },
  {
    nom: "refuser_reglement",
    description: "Refuse un règlement annoncé que l’équipe n’a pas retrouvé : le payeur est prévenu.",
    schema: objet({ reglementId: chaine("Identifiant du règlement") }),
    resumer: async (e) => {
      const p = await reglement(e.reglementId);
      return p ? `Refuser le règlement (paiement non retrouvé)\n- ${decrireReglement(p)}` : "Refuser un règlement introuvable";
    },
    executer: (e) => appeler(refuserReglement, [["reglementId", t(e.reglementId)]]),
  },
  {
    nom: "modifier_rappel_evenement",
    description: "Modifie un courriel de rappel déjà programmé (rappels_evenement). Ne remplis que ce qui change : texte vide ou liste vide = inchangé.",
    schema: objet({
      evenementId: chaine("Identifiant de l’événement"),
      rappelId: chaine("Identifiant du rappel"),
      titre: chaine("Nouveau nom interne, ou vide"),
      objet: chaine("Nouvel objet du courriel, ou vide"),
      message: chaine("Nouveau texte complet, paragraphes séparés par une ligne vide, ou vide"),
      dates: liste({ type: "string" }, "Nouvelles dates d’envoi AAAA-MM-JJTHH:MM (remplacent les actuelles), ou liste vide"),
    }),
    resumer: async (e) => {
      const r = await prisma.rappelEvenement.findFirst({ where: { id: t(e.rappelId), eventId: t(e.evenementId) }, select: { titre: true, sujet: true } });
      if (!r) return "Modifier un rappel introuvable";
      const lignes = [
        t(e.titre) && `Nom : ${t(e.titre)}`,
        t(e.objet) && `Objet : ${t(e.objet)}`,
        textes(e.dates).length && `Envoi : ${textes(e.dates).map((d) => d.replace("T", " à ")).join(", ")}`,
        t(e.message) && `Texte : ${extrait(t(e.message), 220)}`,
      ].filter(Boolean);
      return `Modifier le rappel « ${r.titre ?? r.sujet ?? "sans nom"} » de « ${await titreEvenement(e.evenementId)} »\n${lignes.map((l) => `- ${l}`).join("\n") || "- Aucun changement indiqué"}`;
    },
    executer: async (e) => {
      const eventId = t(e.evenementId);
      const r = await prisma.rappelEvenement.findFirst({ where: { id: t(e.rappelId), eventId }, select: { id: true, titre: true, sujet: true, dates: true, message: true } });
      if (!r) return { ok: false, message: "Rappel introuvable." };
      const doc = lireDoc(r.message ?? "") ?? rappelParDefaut({ facebook: COORDONNEES.reseaux.facebook, linkedin: COORDONNEES.reseaux.linkedin });
      const paragraphes = t(e.message).split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
      // Le nouveau texte prend la place du premier bloc de texte ; les autres blocs de texte s’effacent.
      let place = false;
      const sections = paragraphes.length
        ? doc.sections.flatMap((s): unknown[] => {
            if (s.type !== "texte") return [s];
            if (place) return [];
            place = true;
            return paragraphes.map((p) => ({ type: "texte", texte: p }));
          })
        : doc.sections;
      const dates = textes(e.dates).length ? textes(e.dates) : r.dates.map((d) => versSaisie(d.getTime()));
      return appeler(enregistrerRappel, [
        ["eventId", eventId], ["rappelId", r.id], ["titre", t(e.titre) || r.titre || ""], ["sujet", t(e.objet) || r.sujet || ""],
        ["message", JSON.stringify({ ...doc, sections })], ...dates.map((d): [string, string] => ["dates", d]),
      ]);
    },
  },
  {
    nom: "supprimer_rappel_evenement",
    description: "Supprime un courriel de rappel programmé (il ne partira pas).",
    schema: objet({ evenementId: chaine("Identifiant de l’événement"), rappelId: chaine("Identifiant du rappel") }),
    resumer: async (e) => {
      const r = await prisma.rappelEvenement.findFirst({ where: { id: t(e.rappelId), eventId: t(e.evenementId) }, select: { titre: true, sujet: true } });
      return r ? `Supprimer le rappel « ${r.titre ?? r.sujet ?? "sans nom"} » de « ${await titreEvenement(e.evenementId)} »` : "Supprimer un rappel introuvable";
    },
    executer: (e) => appeler(supprimerRappel, [["eventId", t(e.evenementId)], ["rappelId", t(e.rappelId)]]),
  },
];
