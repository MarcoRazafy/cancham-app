import "server-only";

import { creerRappel, modifierRappel, basculerRappelFait, supprimerRappel as supprimerRappelAgenda } from "@/lib/actions/agenda";
import { creerDossier, deleteNews, deleteOffer, deleteResource, enregistrerOffre, enregistrerRessource, modifierDossier, ouvrirAccesRessources, publierActualiteEquipe, retirerAccesRessource, supprimerCommentaire, supprimerDossier } from "@/lib/actions/content";
import { enregistrerCourrielBillet } from "@/lib/actions/courriel-billet";
import { modifierDateReglement } from "@/lib/actions/factures";
import { ajouterBesoin, ajouterService, createMember, modifierDateAdhesion, modifierFormule, modifierService, reconsidererCandidature, removeContact, renvoyerInvitation, retirerVideoPresentation, supprimerNoteMembre, supprimerService, updateContact } from "@/lib/actions/members";
import { ajouterParticipants, creerGroupe, modifierMessage, supprimerMessage, transfererMessage } from "@/lib/actions/messages";
import { annulerProgrammation, dupliquerLettre, enregistrerLettre, supprimerLettre } from "@/lib/actions/newsletter";
import { annulerRendezvous, confirmerRendezvous, enregistrerPersonneRdv, enregistrerTypeRendezvous } from "@/lib/actions/rendezvous";
import { ajouterRegleTag, basculerRegleTag, supprimerRegleTag } from "@/lib/actions/tags-auto";
import { creerTag, renommerEtiquette, supprimerEtiquette } from "@/lib/actions/tags";
import { billetParDefaut } from "@/lib/billet-modele";
import { RESEAUX_BILLET } from "@/lib/billet-courriel";
import { prisma } from "@/lib/db";
import { lireDoc, type DocLettre } from "@/lib/lettre-blocs";
import { FORMULES, libelleFormule } from "@/lib/membership";
import { destinataires, lireAudience } from "@/lib/newsletter";
import { getCurrentUser } from "@/lib/session";
import { SITUATIONS_REGLE } from "@/lib/tags";
import { appeler, chaine, choix, enumeration, extrait, ids, jour, liste, n, nombre, nomsMembres, objet, t, textes, type Entree, type Outil, type ResultatAction } from "@/lib/agent/outils-commun";

/* Outils de l’assistant pour la gestion courante : adhésions, contacts, fiches, tags, newsletter,
   messagerie, offres, actualités, ressources, rendez-vous B2B et agenda. Chaque action passe par
   l’action du back-office, avec ses contrôles et son journal. */

const fiche = (memberId: string) => `/admin/membres/${memberId}`;
const oui = (v: unknown) => v === true;
const nomMembre = async (id: unknown) => (await nomsMembres([t(id)])).get(t(id)) ?? "membre introuvable";
const lignes = (l: (string | false | null | undefined | 0)[]) => l.filter((x): x is string => Boolean(x)).map((x) => `- ${x}`).join("\n");
type IdFormule = keyof typeof FORMULES;
const formuleConnue = (v: unknown): v is IdFormule => typeof v === "string" && v in FORMULES;

/** Remplace les blocs de texte d’une lettre par de nouveaux paragraphes, en gardant la mise en page. */
function avecTexte(doc: DocLettre, texte: string): DocLettre {
  const paragraphes = texte.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  if (!paragraphes.length) return doc;
  const nouveaux = paragraphes.map((p) => ({ type: "texte", texte: p }));
  let place = false;
  const sections = doc.sections.flatMap((s): unknown[] => {
    if (s.type !== "texte") return [s];
    if (place) return [];
    place = true;
    return nouveaux;
  });
  return { ...doc, sections: (place ? sections : [...sections, ...nouveaux]) as DocLettre["sections"] };
}

/* ── Adhésion, fiche et contacts ── */

const MEMBRES: Outil[] = [
  {
    nom: "gerer_adhesion",
    description: "Change la formule ou la date d’adhésion d’un membre, corrige la date de son dernier règlement de cotisation, ou remet à l’examen une candidature refusée.",
    schema: objet({
      membreId: chaine("Identifiant du membre"),
      action: choix(["changer_formule", "changer_date_adhesion", "changer_date_reglement", "reconsiderer_candidature"]),
      formule: chaine("Identifiant de la formule (listes_utiles) pour changer_formule, sinon vide"),
      date: chaine("Date AAAA-MM-JJ pour les changements de date, sinon vide"),
    }),
    resumer: async (e) => {
      const nom = await nomMembre(e.membreId);
      if (e.action === "changer_formule") return `Changer la formule de ${nom}\n- ${formuleConnue(t(e.formule)) ? libelleFormule(t(e.formule) as IdFormule) : "formule inconnue"}`;
      if (e.action === "changer_date_adhesion") return `Changer la date d’adhésion de ${nom}\n- ${t(e.date)}`;
      if (e.action === "changer_date_reglement") return `Corriger la date du dernier règlement de cotisation de ${nom}\n- ${t(e.date)} (le renouvellement suit)`;
      return `Remettre à l’examen la candidature refusée de ${nom}`;
    },
    executer: (e) => {
      const id = t(e.membreId);
      if (e.action === "changer_formule") return appeler(modifierFormule, [["memberId", id], ["formule", t(e.formule)]]);
      if (e.action === "changer_date_adhesion") return appeler(modifierDateAdhesion, [["memberId", id], ["adhesion", t(e.date)]]);
      if (e.action === "changer_date_reglement") return appeler(modifierDateReglement, [["memberId", id], ["date", t(e.date)]]);
      return appeler(reconsidererCandidature, [["memberId", id]]);
    },
  },
  {
    nom: "creer_membre",
    description: "Ajoute un membre à la main, avec son contact principal (à qui partira son accès). Courriel obligatoire.",
    schema: objet({
      independant: { type: "boolean", description: "true pour une personne physique (indépendant), false pour une entreprise" },
      nom: chaine("Nom de l’entreprise (ou de l’indépendant)"),
      secteur: chaine("Secteur, ou vide"),
      ville: chaine("Ville, ou vide (Antananarivo)"),
      presentation: chaine("Présentation courte, ou vide"),
      formule: chaine("Identifiant de la formule, ou vide"),
      statut: choix(["en_attente", "a_jour", "en_retard"], "Situation de la cotisation (en_attente par défaut)"),
      contactNom: chaine("Nom du contact principal"),
      contactFonction: chaine("Fonction du contact, ou vide"),
      email: chaine("Courriel du contact"),
      telephone: chaine("Téléphone, ou vide"),
    }),
    resumer: async (e) =>
      `Ajouter le membre « ${t(e.nom)} »${oui(e.independant) ? " (indépendant)" : ""}\n${lignes([
        [t(e.secteur), t(e.ville)].filter(Boolean).join(" · "),
        formuleConnue(t(e.formule)) && `Formule : ${libelleFormule(t(e.formule) as IdFormule)}`,
        `Contact : ${[t(e.contactNom), t(e.contactFonction), t(e.email), t(e.telephone)].filter(Boolean).join(", ")}`,
      ])}`,
    executer: (e) =>
      appeler(createMember, [
        ["type", oui(e.independant) ? "physique" : "morale"], ["nom", t(e.nom)], ["secteur", t(e.secteur)], ["ville", t(e.ville)], ["desc", t(e.presentation)],
        ["formule", t(e.formule)], ["statut", t(e.statut) || "en_attente"], ["rep", t(e.contactNom)], ["repTitre", t(e.contactFonction)], ["email", t(e.email)], ["tel", t(e.telephone)],
      ]),
  },
  {
    nom: "gerer_contact",
    description: "Modifie une personne contact d’un membre, la retire de la fiche, ou lui renvoie son invitation de connexion. Les identifiants de contact viennent de details_membre ou de rechercher (contacts).",
    schema: objet({
      contactId: chaine("Identifiant du contact"),
      action: choix(["modifier", "retirer", "renvoyer_invitation"]),
      nom: chaine("Nouveau nom, ou vide"),
      fonction: chaine("Nouvelle fonction, ou vide"),
      email: chaine("Nouveau courriel, ou vide"),
      telephone: chaine("Nouveau téléphone, ou vide"),
      principal: { type: "boolean", description: "true pour en faire le contact principal" },
    }),
    resumer: async (e) => {
      const c = await prisma.user.findUnique({ where: { id: t(e.contactId) }, select: { nom: true, email: true, member: { select: { nom: true } } } });
      const qui = c ? `${c.nom} (${c.member?.nom ?? "sans entreprise"})` : "contact introuvable";
      if (e.action === "retirer") return `Retirer ${qui} des contacts`;
      if (e.action === "renvoyer_invitation") return `Renvoyer l’invitation de connexion à ${qui}\n- ${c?.email ?? ""}`;
      return `Modifier le contact ${qui}\n${lignes([t(e.nom) && `Nom : ${t(e.nom)}`, t(e.fonction) && `Fonction : ${t(e.fonction)}`, t(e.email) && `Courriel : ${t(e.email)}`, t(e.telephone) && `Téléphone : ${t(e.telephone)}`, oui(e.principal) && "Devient le contact principal"]) || "- Aucun changement indiqué"}`;
    },
    executer: async (e) => {
      const c = await prisma.user.findUnique({ where: { id: t(e.contactId) }, select: { id: true, nom: true, fonction: true, email: true, tel: true, memberId: true, role: true } });
      if (!c || c.role !== "membre" || !c.memberId) return { ok: false, message: "Contact introuvable." };
      const retour = fiche(c.memberId);
      if (e.action === "retirer") return appeler(removeContact, [["contactId", c.id], ["retour", retour]]);
      if (e.action === "renvoyer_invitation") return appeler(renvoyerInvitation, [["contactId", c.id], ["retour", retour]]);
      return appeler(updateContact, [
        ["contactId", c.id], ["retour", retour], ["nom", t(e.nom) || c.nom], ["fonction", t(e.fonction) || c.fonction || ""], ["email", t(e.email) || c.email], ["tel", t(e.telephone) || c.tel || ""],
        ...(oui(e.principal) ? ([["principal", "on"]] as [string, string][]) : []),
      ]);
    },
  },
  {
    nom: "completer_fiche",
    description: "Sur la fiche d’un membre : ajoute un besoin, ajoute, modifie ou retire un produit ou service, retire la vidéo de présentation, ou retire un commentaire interne.",
    schema: objet({
      membreId: chaine("Identifiant du membre"),
      action: choix(["ajouter_besoin", "ajouter_produit", "modifier_produit", "retirer_produit", "retirer_video", "retirer_commentaire"]),
      texte: chaine("Le besoin à ajouter, sinon vide"),
      produitId: chaine("Identifiant du produit pour modifier ou retirer, sinon vide"),
      titre: chaine("Titre du produit ou service, sinon vide"),
      typeProduit: choix(["produit", "service"]),
      description: chaine("Description du produit, ou vide"),
      prix: chaine("Prix affiché, ex. 25 000 Ar le lot ; ou vide"),
      commentaireId: chaine("Identifiant du commentaire interne à retirer, sinon vide"),
    }),
    resumer: async (e) => {
      const nom = await nomMembre(e.membreId);
      const produit = t(e.produitId) ? await prisma.produit.findUnique({ where: { id: t(e.produitId) }, select: { label: true } }) : null;
      switch (e.action) {
        case "ajouter_besoin":
          return `Ajouter un besoin à la fiche de ${nom}\n- ${t(e.texte)}`;
        case "ajouter_produit":
          return `Ajouter un ${t(e.typeProduit) || "service"} à ${nom}\n${lignes([t(e.titre), t(e.prix), t(e.description) && extrait(t(e.description), 160)])}`;
        case "modifier_produit":
          return `Modifier « ${produit?.label ?? "produit introuvable"} » (${nom})\n${lignes([t(e.titre) && `Titre : ${t(e.titre)}`, t(e.prix) && `Prix : ${t(e.prix)}`, t(e.description) && `Description : ${extrait(t(e.description), 160)}`]) || "- Aucun changement indiqué"}`;
        case "retirer_produit":
          return `Retirer « ${produit?.label ?? "produit introuvable"} » de la fiche de ${nom}`;
        case "retirer_video":
          return `Retirer la vidéo de présentation de ${nom}`;
        default: {
          const note = await prisma.noteMembre.findUnique({ where: { id: t(e.commentaireId) }, select: { texte: true } });
          return `Retirer le commentaire interne de ${nom}\n- « ${extrait(note?.texte ?? "introuvable", 160)} »`;
        }
      }
    },
    executer: async (e) => {
      const id = t(e.membreId);
      const retour = fiche(id);
      switch (e.action) {
        case "ajouter_besoin":
          return appeler(ajouterBesoin, [["memberId", id], ["besoin", t(e.texte)], ["retour", retour]]);
        case "ajouter_produit":
          return appeler(ajouterService, [["memberId", id], ["label", t(e.titre)], ["type", t(e.typeProduit) || "service"], ["description", t(e.description)], ["prix", t(e.prix)], ["retour", retour]]);
        case "modifier_produit": {
          const p = await prisma.produit.findUnique({ where: { id: t(e.produitId) }, select: { id: true, label: true, type: true, description: true, prix: true, memberId: true } });
          if (!p || p.memberId !== id) return { ok: false, message: "Produit introuvable sur cette fiche." };
          return appeler(modifierService, [["produitId", p.id], ["label", t(e.titre) || p.label], ["type", t(e.typeProduit) || p.type], ["description", t(e.description) || p.description || ""], ["prix", t(e.prix) || p.prix || ""], ["retour", retour]]);
        }
        case "retirer_produit":
          return appeler(supprimerService, [["produitId", t(e.produitId)], ["retour", retour]]);
        case "retirer_video":
          return appeler(retirerVideoPresentation, [["memberId", id], ["retour", retour]]);
        default:
          return appeler(supprimerNoteMembre, [["noteId", t(e.commentaireId)]]);
      }
    },
  },
  {
    nom: "gerer_tags",
    description: "Crée, renomme ou supprime un tag de la Chambre, ou gère les tags automatiques (posés selon la situation du membre : à jour, paiement attendu, en retard…). Lis regles_tags pour les identifiants des règles.",
    schema: objet({
      action: choix(["creer", "renommer", "supprimer", "ajouter_regle", "activer_ou_desactiver_regle", "supprimer_regle"]),
      nom: chaine("Le tag visé (ou à poser par la règle)"),
      nouveauNom: chaine("Nouveau nom pour renommer, sinon vide"),
      situation: choix(SITUATIONS_REGLE.map(([s]) => s), "Situation du membre pour une nouvelle règle"),
      regleId: chaine("Identifiant de la règle, sinon vide"),
    }),
    resumer: async (e) => {
      const regle = t(e.regleId) ? await prisma.regleTag.findUnique({ where: { id: t(e.regleId) }, select: { tag: true, statut: true, actif: true } }) : null;
      const situation = (s: unknown) => SITUATIONS_REGLE.find(([k]) => k === s)?.[1] ?? String(s);
      switch (e.action) {
        case "creer":
          return `Créer le tag « ${t(e.nom)} »`;
        case "renommer":
          return `Renommer le tag « ${t(e.nom)} » en « ${t(e.nouveauNom)} » (sur toutes les fiches)`;
        case "supprimer":
          return `Supprimer le tag « ${t(e.nom)} » (il est retiré de toutes les fiches)`;
        case "ajouter_regle":
          return `Poser automatiquement le tag « ${t(e.nom)} » sur les membres « ${situation(e.situation)} »`;
        case "activer_ou_desactiver_regle":
          return regle ? `${regle.actif ? "Mettre en pause" : "Réactiver"} le tag automatique « ${regle.tag} » (${situation(regle.statut)})` : "Règle introuvable";
        default:
          return regle ? `Supprimer le tag automatique « ${regle.tag} » (${situation(regle.statut)})` : "Règle introuvable";
      }
    },
    executer: (e) => {
      switch (e.action) {
        case "creer":
          return appeler(creerTag, [["nom", t(e.nom)]]);
        case "renommer":
          return appeler(renommerEtiquette, [["ancien", t(e.nom)], ["nouveau", t(e.nouveauNom)]]);
        case "supprimer":
          return appeler(supprimerEtiquette, [["nom", t(e.nom)]]);
        case "ajouter_regle":
          return appeler(ajouterRegleTag, [["statut", t(e.situation)], ["tag", t(e.nom)]]);
        case "activer_ou_desactiver_regle":
          return appeler(basculerRegleTag, [["id", t(e.regleId)]]);
        default:
          return appeler(supprimerRegleTag, [["id", t(e.regleId)]]);
      }
    },
  },
];

/* ── Courriel de billet d’un événement ── */

const COURRIEL_BILLET: Outil[] = [
  {
    nom: "modifier_courriel_billet",
    description: "Modifie le courriel de confirmation envoyé avec le billet à chaque inscrit d’un événement (objet et texte). Variables possibles : {prénom}, {événement}, {date}, {lieu}.",
    schema: objet({ evenementId: chaine("Identifiant de l’événement"), objet: chaine("Nouvel objet, ou vide"), texte: chaine("Nouveau texte complet, paragraphes séparés par une ligne vide, ou vide") }),
    resumer: async (e) => {
      const ev = await prisma.event.findUnique({ where: { id: t(e.evenementId) }, select: { titre: true } });
      return `Modifier le courriel de billet de « ${ev?.titre ?? "événement introuvable"} »\n${lignes([t(e.objet) && `Objet : ${t(e.objet)}`, t(e.texte) && `Texte : ${extrait(t(e.texte), 220)}`]) || "- Aucun changement indiqué"}`;
    },
    executer: async (e) => {
      const ev = await prisma.event.findUnique({ where: { id: t(e.evenementId) }, select: { id: true, confirmationSujet: true, confirmationContenu: true } });
      if (!ev) return { ok: false, message: "Événement introuvable." };
      const doc = avecTexte(lireDoc(ev.confirmationContenu ?? "") ?? billetParDefaut(RESEAUX_BILLET), t(e.texte));
      const sujet = t(e.objet) || ev.confirmationSujet || "Votre billet pour {événement}";
      return appeler(enregistrerCourrielBillet, [["eventId", ev.id], ["sujet", sujet], ["contenu", JSON.stringify(doc)], ["intention", "enregistrer"]]);
    },
  },
];

/* ── Newsletter ── */

const NEWSLETTER: Outil[] = [
  {
    nom: "gerer_newsletter",
    description: "Envoie maintenant ou programme une newsletter (à son audience enregistrée), annule une programmation, duplique une lettre, ou supprime un brouillon.",
    schema: objet({
      lettreId: chaine("Identifiant de la newsletter"),
      action: choix(["envoyer_maintenant", "programmer", "annuler_programmation", "dupliquer", "supprimer_brouillon"]),
      date: chaine("Pour programmer : AAAA-MM-JJTHH:MM (heure de Madagascar), sinon vide"),
    }),
    resumer: async (e) => {
      const l = await prisma.lettre.findUnique({ where: { id: t(e.lettreId) }, select: { sujet: true, audience: true } });
      if (!l) return "Newsletter introuvable";
      const titre = `« ${l.sujet} »`;
      if (e.action === "envoyer_maintenant" || e.action === "programmer") {
        const nombreDest = (await destinataires(lireAudience(l.audience))).length;
        return `${e.action === "programmer" ? `Programmer l’envoi de ${titre} le ${t(e.date).replace("T", " à ")}` : `Envoyer ${titre} maintenant`}\n- ${nombreDest} destinataire${nombreDest > 1 ? "s" : ""}`;
      }
      if (e.action === "annuler_programmation") return `Annuler l’envoi programmé de ${titre} (elle redevient un brouillon)`;
      if (e.action === "dupliquer") return `Dupliquer ${titre} en nouveau brouillon`;
      return `Supprimer le brouillon ${titre}`;
    },
    executer: async (e) => {
      const id = t(e.lettreId);
      if (e.action === "annuler_programmation") return appeler(annulerProgrammation, [["id", id], ["retour", "lettre"]]);
      if (e.action === "dupliquer") return appeler(dupliquerLettre, [["id", id]]);
      if (e.action === "supprimer_brouillon") return appeler(supprimerLettre, [["id", id]]);
      const l = await prisma.lettre.findUnique({ where: { id }, select: { sujet: true, contenu: true, audience: true } });
      if (!l) return { ok: false, message: "Newsletter introuvable." };
      const a = lireAudience(l.audience);
      return appeler(enregistrerLettre, [
        ["id", id], ["sujet", l.sujet], ["contenu", l.contenu], ["intention", e.action === "programmer" ? "programmer" : "envoyer"], ["programmeeLe", t(e.date)],
        ["contacts", a.contacts], ...a.etiquettes.map((x): [string, string] => ["etiquettes", x]), ...a.exclus.map((x): [string, string] => ["exclus", x]),
        ...(a.evenement ? ([["evenement", a.evenement], ...(a.presences ?? []).map((p) => ["presences", p])] as [string, string][]) : []),
      ]);
    },
  },
];

/* ── Messagerie ── */

const MESSAGERIE: Outil[] = [
  {
    nom: "gerer_messagerie",
    description: "Crée un groupe de discussion, y ajoute des personnes, modifie ou supprime un message envoyé par l’équipe, ou transfère un message vers d’autres conversations. Les personnes sont des identifiants de contacts (rechercher contacts) ; les messages viennent de lire_conversation.",
    schema: objet({
      action: choix(["creer_groupe", "ajouter_au_groupe", "modifier_message", "supprimer_message", "transferer_message"]),
      conversationId: chaine("Conversation du groupe (ajouter_au_groupe), sinon vide"),
      messageId: chaine("Message visé, sinon vide"),
      nom: chaine("Nom du groupe à créer, sinon vide"),
      texte: chaine("Nouveau texte du message, sinon vide"),
      personnes: liste({ type: "string" }, "Identifiants des personnes (groupe, transfert), ou liste vide"),
      conversations: liste({ type: "string" }, "Conversations où transférer le message, ou liste vide"),
    }),
    resumer: async (e) => {
      const gens = ids(e.personnes).length ? await prisma.user.findMany({ where: { id: { in: ids(e.personnes) } }, select: { nom: true, member: { select: { nom: true } } } }) : [];
      const noms = gens.map((g) => `${g.nom}${g.member ? ` (${g.member.nom})` : ""}`);
      const message = t(e.messageId) ? await prisma.message.findUnique({ where: { id: t(e.messageId) }, select: { texte: true } }) : null;
      switch (e.action) {
        case "creer_groupe":
          return `Créer le groupe « ${t(e.nom)} »\n${enumeration(noms)}`;
        case "ajouter_au_groupe":
          return `Ajouter au groupe\n${enumeration(noms)}`;
        case "modifier_message":
          return `Modifier le message\n- Avant : « ${extrait(message?.texte ?? "introuvable", 140)} »\n- Après : « ${extrait(t(e.texte), 140)} »`;
        case "supprimer_message":
          return `Supprimer le message « ${extrait(message?.texte ?? "introuvable", 160)} »`;
        default:
          return `Transférer le message « ${extrait(message?.texte ?? "introuvable", 120)} »\n${enumeration([...noms, ...textes(e.conversations).map(() => "une conversation existante")])}`;
      }
    },
    executer: (e) => {
      const personnes = ids(e.personnes).map((p): [string, string] => ["participant", p]);
      switch (e.action) {
        case "creer_groupe":
          return appeler(creerGroupe, [["space", "admin"], ["nom", t(e.nom)], ...personnes]);
        case "ajouter_au_groupe":
          return appeler(ajouterParticipants, [["space", "admin"], ["threadId", t(e.conversationId)], ...personnes]);
        case "modifier_message":
          return appeler(modifierMessage, [["space", "admin"], ["messageId", t(e.messageId)], ["texte", t(e.texte)]]);
        case "supprimer_message":
          return appeler(supprimerMessage, [["space", "admin"], ["messageId", t(e.messageId)]]);
        default:
          return appeler(transfererMessage, [
            ["space", "admin"], ["messageId", t(e.messageId)],
            ...ids(e.conversations).map((c): [string, string] => ["cible", `fil:${c}`]), ...ids(e.personnes).map((p): [string, string] => ["cible", `personne:${p}`]),
          ]);
      }
    },
  },
];

/* ── Offres et actualités ── */

const CONTENUS: Outil[] = [
  {
    nom: "gerer_offre",
    description: "Modifie une offre ou promotion publiée (titre, description, prix, lien), ou la retire.",
    schema: objet({
      offreId: chaine("Identifiant de l’offre (rechercher offres)"),
      action: choix(["modifier", "retirer"]),
      titre: chaine("Nouveau titre, ou vide"),
      description: chaine("Nouvelle description, ou vide"),
      prix: chaine("Nouveau prix ou avantage, ou vide"),
      lien: chaine("Nouveau lien « En profiter », ou vide"),
    }),
    resumer: async (e) => {
      const o = await prisma.offer.findUnique({ where: { id: t(e.offreId) }, select: { titre: true } });
      if (e.action === "retirer") return `Retirer l’offre « ${o?.titre ?? "introuvable"} »`;
      return `Modifier l’offre « ${o?.titre ?? "introuvable"} »\n${lignes([t(e.titre) && `Titre : ${t(e.titre)}`, t(e.prix) && `Prix : ${t(e.prix)}`, t(e.lien) && `Lien : ${t(e.lien)}`, t(e.description) && `Description : ${extrait(t(e.description), 160)}`]) || "- Aucun changement indiqué"}`;
    },
    executer: async (e) => {
      if (e.action === "retirer") return appeler(deleteOffer, [["offerId", t(e.offreId)]]);
      const o = await prisma.offer.findUnique({ where: { id: t(e.offreId) } });
      if (!o) return { ok: false, message: "Offre introuvable." };
      return appeler(enregistrerOffre, [
        ["offerId", o.id], ["titre", t(e.titre) || o.titre], ["desc", t(e.description) || o.desc], ["prix", t(e.prix) || o.prix || ""], ["lien", t(e.lien) || o.lien || ""],
        ["memberId", o.memberId ?? "cancham"], ["emplacement", o.emplacement],
      ]);
    },
  },
  {
    nom: "gerer_actualite",
    description: "Publie une actualité de la Chambre (texte seul) sur la plateforme, et sur la page publique si demandé ; supprime une actualité ; ou retire un commentaire. Lis actualites pour les identifiants.",
    schema: objet({
      action: choix(["publier", "supprimer", "retirer_commentaire"]),
      texte: chaine("Texte de l’actualité à publier, sinon vide"),
      publique: { type: "boolean", description: "true pour la montrer aussi sur la page publique" },
      actualiteId: chaine("Actualité à supprimer, sinon vide"),
      commentaireId: chaine("Commentaire à retirer, sinon vide"),
    }),
    resumer: async (e) => {
      if (e.action === "publier") return `Publier une actualité (${oui(e.publique) ? "plateforme et page publique" : "plateforme seulement"}) ; les membres sont notifiés\n- ${extrait(t(e.texte), 260)}`;
      if (e.action === "supprimer") {
        const a = await prisma.news.findUnique({ where: { id: t(e.actualiteId) }, select: { titre: true, _count: { select: { commentaires: true } } } });
        return a ? `Supprimer l’actualité « ${a.titre} » et ses ${a._count.commentaires} commentaire(s)` : "Actualité introuvable";
      }
      const c = await prisma.comment.findUnique({ where: { id: t(e.commentaireId) }, select: { auteur: true, texte: true } });
      return c ? `Retirer le commentaire de ${c.auteur}\n- « ${extrait(c.texte, 160)} »` : "Commentaire introuvable";
    },
    executer: async (e) => {
      if (e.action === "supprimer") return appeler(deleteNews, [["newsId", t(e.actualiteId)]]);
      if (e.action === "retirer_commentaire") return appeler(supprimerCommentaire, [["commentId", t(e.commentaireId)], ["space", "admin"], ["retour", "/admin/actualites"]]);
      const fd = new FormData();
      fd.append("texte", t(e.texte));
      fd.append("diffusion", oui(e.publique) ? "public" : "plateforme");
      const r = await publierActualiteEquipe({ etape: "saisie" }, fd);
      return r.etape === "publiee" ? { ok: true, message: "Actualité publiée.", lien: `/admin/actualites/${r.id}` } : { ok: false, message: r.etape === "erreur" ? r.erreur : "Publication impossible." };
    },
  },
];

/* ── Ressources ── */

const CATEGORIE_RESSOURCE: Record<string, string> = { guide: "Guide", modele: "Modèle", formation: "Formation", rapport: "Rapport" };

const RESSOURCES: Outil[] = [
  {
    nom: "gerer_ressource",
    description: "Bibliothèque de ressources : modifie une ressource (titre, description, catégorie, prix, dossier) ou la supprime ; crée, renomme ou supprime un dossier ; ouvre ou retire l’accès d’entreprises à une ressource payante. Le fichier lui-même se change dans le back-office. Lis ressources pour les identifiants.",
    schema: objet({
      action: choix(["modifier", "supprimer", "creer_dossier", "renommer_dossier", "supprimer_dossier", "ouvrir_acces", "retirer_acces"]),
      ressourceId: chaine("Ressource visée, sinon vide"),
      dossierId: chaine("Dossier visé ; pour modifier ou créer : dossier de destination ou parent ; vide = racine ou inchangé"),
      titre: chaine("Nouveau titre de la ressource ou nom du dossier, sinon vide"),
      description: chaine("Nouvelle description, ou vide"),
      categorie: choix(["inchangée", "Guide", "Modèle", "Formation", "Rapport"]),
      prix: nombre("Prix en ariary pour la rendre payante, 0 = inchangé"),
      gratuite: { type: "boolean", description: "true pour la rendre gratuite (incluse dans l’adhésion)" },
      membres: liste({ type: "string" }, "Entreprises pour ouvrir ou retirer l’accès, ou liste vide"),
    }),
    resumer: async (e) => {
      const r = t(e.ressourceId) ? await prisma.resource.findUnique({ where: { id: t(e.ressourceId) }, select: { titre: true } }) : null;
      const d = t(e.dossierId) ? await prisma.dossierRessource.findUnique({ where: { id: t(e.dossierId) }, select: { nom: true, _count: { select: { ressources: true, enfants: true } } } }) : null;
      const membres = [...(await nomsMembres(ids(e.membres))).values()];
      switch (e.action) {
        case "modifier":
          return `Modifier la ressource « ${r?.titre ?? "introuvable"} »\n${lignes([t(e.titre) && `Titre : ${t(e.titre)}`, t(e.categorie) !== "inchangée" && `Catégorie : ${t(e.categorie)}`, n(e.prix) > 0 && `Payante : ${n(e.prix).toLocaleString("fr-FR")} Ar`, oui(e.gratuite) && "Gratuite (incluse dans l’adhésion)", d && `Dossier : ${d.nom}`, t(e.description) && `Description : ${extrait(t(e.description), 160)}`]) || "- Aucun changement indiqué"}`;
        case "supprimer":
          return `Supprimer la ressource « ${r?.titre ?? "introuvable"} »`;
        case "creer_dossier":
          return `Créer le dossier « ${t(e.titre)} »${d ? ` dans « ${d.nom} »` : ""}`;
        case "renommer_dossier":
          return `Renommer le dossier « ${d?.nom ?? "introuvable"} » en « ${t(e.titre)} »`;
        case "supprimer_dossier":
          return `Supprimer le dossier « ${d?.nom ?? "introuvable"} »${d ? ` (${d._count.ressources} ressource(s), ${d._count.enfants} sous-dossier(s))` : ""}`;
        case "ouvrir_acces":
          return `Ouvrir l’accès à « ${r?.titre ?? "introuvable"} »\n${enumeration(membres)}`;
        default:
          return `Retirer l’accès à « ${r?.titre ?? "introuvable"} »\n${enumeration(membres)}`;
      }
    },
    executer: async (e) => {
      const rid = t(e.ressourceId);
      switch (e.action) {
        case "modifier": {
          const r = await prisma.resource.findUnique({ where: { id: rid }, select: { id: true, titre: true, description: true, cat: true, type: true, prix: true, dossierId: true } });
          if (!r) return { ok: false, message: "Ressource introuvable." };
          const payant = oui(e.gratuite) ? false : n(e.prix) > 0 ? true : r.type === "payant";
          return appeler(enregistrerRessource, [
            ["resourceId", r.id], ["titre", t(e.titre) || r.titre], ["description", t(e.description) || r.description || ""],
            ["cat", t(e.categorie) && t(e.categorie) !== "inchangée" ? t(e.categorie) : CATEGORIE_RESSOURCE[r.cat]], ["type", payant ? "payant" : "gratuit"],
            ["prix", String(n(e.prix) > 0 ? n(e.prix) : r.prix)], ["dossier", t(e.dossierId) || r.dossierId || ""],
          ]);
        }
        case "supprimer":
          return appeler(deleteResource, [["resourceId", rid]]);
        case "creer_dossier":
          return appeler(creerDossier, [["nom", t(e.titre)], ["parent", t(e.dossierId)]]);
        case "renommer_dossier": {
          const d = await prisma.dossierRessource.findUnique({ where: { id: t(e.dossierId) }, select: { id: true, auteurNom: true, auteurRole: true, auteurBio: true } });
          if (!d) return { ok: false, message: "Dossier introuvable." };
          // L’auteur du dossier est renvoyé tel quel : l’action le réécrit à chaque enregistrement.
          return appeler(modifierDossier, [["dossierId", d.id], ["nom", t(e.titre)], ["auteurNom", d.auteurNom ?? ""], ["auteurRole", d.auteurRole ?? ""], ["auteurBio", d.auteurBio ?? ""]]);
        }
        case "supprimer_dossier":
          return appeler(supprimerDossier, [["dossierId", t(e.dossierId)]]);
        case "ouvrir_acces":
          return appeler(ouvrirAccesRessources, [["ressource", rid], ...ids(e.membres).map((m): [string, string] => ["membre", m])]);
        default: {
          const membres = ids(e.membres);
          if (!membres.length) return { ok: false, message: "Aucune entreprise indiquée." };
          for (const m of membres) {
            const r = await appeler(retirerAccesRessource, [["resourceId", rid], ["membreId", m]]);
            if (!r.ok) return r;
          }
          return { ok: true, message: `Accès retiré à ${membres.length} entreprise(s).`, lien: "/admin/ressources" };
        }
      }
    },
  },
];

/* ── Rendez-vous B2B ── */

const JOURS = ["", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

const RENDEZ_VOUS: Outil[] = [
  {
    nom: "gerer_rendez_vous",
    description: "Confirme une demande de rendez-vous B2B (le membre est prévenu) ou annule un rendez-vous (le créneau se libère). Lis rendez_vous pour les identifiants.",
    schema: objet({ rendezvousId: chaine("Identifiant du rendez-vous"), action: choix(["confirmer", "annuler"]) }),
    resumer: async (e) => {
      const r = await prisma.rendezvous.findUnique({ where: { id: t(e.rendezvousId) }, select: { jour: true, debut: true, fin: true, type: { select: { titre: true } }, user: { select: { nom: true } }, member: { select: { nom: true } } } });
      if (!r) return "Rendez-vous introuvable";
      return `${e.action === "annuler" ? "Annuler" : "Confirmer"} le rendez-vous « ${r.type.titre} »\n- ${r.user.nom}${r.member ? ` (${r.member.nom})` : ""} · ${jour(r.jour)}, ${r.debut} – ${r.fin}`;
    },
    executer: (e) =>
      e.action === "annuler"
        ? appeler(annulerRendezvous, [["rendezvousId", t(e.rendezvousId)], ["retour", "/admin/rendez-vous"]])
        : appeler(confirmerRendezvous, [["rendezvousId", t(e.rendezvousId)], ["retour", "/admin/rendez-vous"]]),
  },
  {
    nom: "regler_type_rendez_vous",
    description: "Crée ou modifie un type de rendez-vous proposé aux membres : titre, durée, lieu, prix, heures d’accueil, confirmation par l’équipe, personne qui reçoit. Un champ vide = inchangé (modification).",
    schema: objet({
      typeId: chaine("Type à modifier, ou vide pour en créer un"),
      titre: chaine("Titre, ou vide"),
      detail: chaine("Présentation, ou vide"),
      duree: nombre("Durée en minutes, 0 = inchangée"),
      lieu: choix(["inchangé", "bureau", "visio", "telephone"]),
      prix: chaine("Prix affiché, ex. Gratuit ou 50 000 Ar ; ou vide"),
      aConfirmer: choix(["inchangé", "oui", "non"], "La demande doit-elle être confirmée par l’équipe ?"),
      actif: choix(["inchangé", "oui", "non"], "Proposé aux membres ?"),
      hoteId: chaine("Personne de l’équipe qui reçoit, ou vide = inchangée"),
      plages: liste(objet({ jour: nombre("1 = lundi … 7 = dimanche"), debut: chaine("HH:MM"), fin: chaine("HH:MM") }), "Nouvelles heures d’accueil (remplacent les actuelles), ou liste vide = inchangées"),
    }),
    resumer: async (e) => {
      const ty = t(e.typeId) ? await prisma.typeRendezvous.findUnique({ where: { id: t(e.typeId) }, select: { titre: true } }) : null;
      return `${ty ? `Modifier le type « ${ty.titre} »` : `Créer le type de rendez-vous « ${t(e.titre)} »`}\n${lignes([
        ty && t(e.titre) && `Titre : ${t(e.titre)}`, n(e.duree) > 0 && `Durée : ${n(e.duree)} minutes`, t(e.lieu) !== "inchangé" && `Lieu : ${t(e.lieu)}`, t(e.prix) && `Prix : ${t(e.prix)}`,
        e.aConfirmer === "oui" && "Demandes à confirmer par l’équipe", e.aConfirmer === "non" && "Réservé directement", e.actif === "non" && "Masqué aux membres", e.actif === "oui" && "Proposé aux membres",
        ...(Array.isArray(e.plages) ? (e.plages as Entree[]) : []).map((p) => `Accueil : ${JOURS[n(p.jour)] ?? "?"} ${t(p.debut)}–${t(p.fin)}`),
      ]) || "- Aucun changement indiqué"}`;
    },
    executer: async (e) => {
      const ty = t(e.typeId) ? await prisma.typeRendezvous.findUnique({ where: { id: t(e.typeId) }, include: { plages: true } }) : null;
      if (t(e.typeId) && !ty) return { ok: false, message: "Type de rendez-vous introuvable." };
      const unOuVide = (v: unknown, actuel: boolean | undefined) => (v === "oui" ? "1" : v === "non" ? "" : (actuel ?? true) ? "1" : "");
      const nouvelles = (Array.isArray(e.plages) ? (e.plages as Entree[]) : []).map((p) => ({ jour: n(p.jour), debut: t(p.debut), fin: t(p.fin) }));
      // L’action efface et recrée les heures d’accueil : sans nouvelles heures, les actuelles sont renvoyées.
      const plages = nouvelles.length ? nouvelles : (ty?.plages ?? []).map((p) => ({ jour: p.jour, debut: p.debut, fin: p.fin }));
      return appeler(enregistrerTypeRendezvous, [
        ["typeId", ty?.id ?? ""], ["titre", t(e.titre) || ty?.titre || ""], ["detail", t(e.detail) || ty?.detail || ""], ["duree", String(n(e.duree) || ty?.duree || 30)],
        ["lieu", t(e.lieu) && t(e.lieu) !== "inchangé" ? t(e.lieu) : (ty?.lieu ?? "bureau")], ["couleur", ty?.couleur ?? ""], ["prix", t(e.prix) || ty?.prix || ""],
        ["aConfirmer", unOuVide(e.aConfirmer, ty?.aConfirmer)], ["actif", unOuVide(e.actif, ty?.actif)], ["hoteId", t(e.hoteId) || ty?.hoteId || ""], ["plages", JSON.stringify(plages)],
      ]);
    },
  },
  {
    nom: "regler_personne_rendez_vous",
    description: "Dit si une personne de l’équipe reçoit des rendez-vous B2B, avec sa spécialité et son lien de visio.",
    schema: objet({ personneId: chaine("Identifiant de la personne de l’équipe (rendez_vous)"), recoit: { type: "boolean", description: "Reçoit des rendez-vous ?" }, specialite: chaine("Spécialité, ou vide = inchangée"), lienVisio: chaine("Lien https de visio, ou vide = inchangé") }),
    resumer: async (e) => {
      const u = await prisma.user.findUnique({ where: { id: t(e.personneId) }, select: { nom: true } });
      const details = lignes([t(e.specialite) && `Spécialité : ${t(e.specialite)}`, t(e.lienVisio) && `Visio : ${t(e.lienVisio)}`]);
      return `${u?.nom ?? "Personne introuvable"} ${oui(e.recoit) ? "reçoit" : "ne reçoit plus"} de rendez-vous${details ? `\n${details}` : ""}`;
    },
    executer: async (e) => {
      const u = await prisma.user.findUnique({ where: { id: t(e.personneId) }, select: { id: true, specialite: true, lienVisio: true } });
      if (!u) return { ok: false, message: "Personne introuvable." };
      return appeler(enregistrerPersonneRdv, [["userId", u.id], ["recoit", oui(e.recoit) ? "1" : ""], ["specialite", t(e.specialite) || u.specialite || ""], ["lienVisio", t(e.lienVisio) || u.lienVisio || ""]]);
    },
  },
];

/* ── Agenda (rappels personnels de la personne connectée) ── */

const AGENDA: Outil[] = [
  {
    nom: "gerer_rappel_agenda",
    description: "Ajoute, modifie, coche comme fait ou supprime un rappel dans l’agenda de la personne connectée. Lis agenda pour les identifiants.",
    schema: objet({
      action: choix(["ajouter", "modifier", "basculer_fait", "supprimer"]),
      rappelId: chaine("Rappel visé, sinon vide"),
      titre: chaine("Titre, ou vide = inchangé"),
      note: chaine("Note, ou vide"),
      jour: chaine("Jour AAAA-MM-JJ, ou vide = inchangé"),
      heure: chaine("Heure HH:MM, ou vide = toute la journée / inchangée"),
    }),
    resumer: async (e) => {
      const r = t(e.rappelId) ? await prisma.rappel.findUnique({ where: { id: t(e.rappelId) }, select: { titre: true, fait: true } }) : null;
      if (e.action === "ajouter") return `Ajouter à l’agenda « ${t(e.titre)} »\n- ${t(e.jour)}${t(e.heure) ? ` à ${t(e.heure)}` : " (toute la journée)"}${t(e.note) ? `\n- ${extrait(t(e.note), 160)}` : ""}`;
      if (e.action === "basculer_fait") return `${r?.fait ? "Rouvrir" : "Cocher comme fait"} « ${r?.titre ?? "introuvable"} »`;
      if (e.action === "supprimer") return `Supprimer le rappel « ${r?.titre ?? "introuvable"} »`;
      return `Modifier le rappel « ${r?.titre ?? "introuvable"} »\n${lignes([t(e.titre) && `Titre : ${t(e.titre)}`, t(e.jour) && `Jour : ${t(e.jour)}`, t(e.heure) && `Heure : ${t(e.heure)}`, t(e.note) && `Note : ${extrait(t(e.note), 160)}`]) || "- Aucun changement indiqué"}`;
    },
    executer: async (e): Promise<ResultatAction> => {
      const retour: [string, string] = ["retour", "/admin/agenda"];
      if (e.action === "ajouter") return appeler(creerRappel, [["titre", t(e.titre)], ["note", t(e.note)], ["jour", t(e.jour)], ["heure", t(e.heure)], ["journee", t(e.heure) ? "" : "1"], retour]);
      if (e.action === "basculer_fait") return appeler(basculerRappelFait, [["rappelId", t(e.rappelId)], retour]);
      if (e.action === "supprimer") return appeler(supprimerRappelAgenda, [["rappelId", t(e.rappelId)], retour]);
      const r = await prisma.rappel.findUnique({ where: { id: t(e.rappelId) }, select: { id: true, titre: true, note: true, jour: true, heure: true } });
      if (!r) return { ok: false, message: "Ce rappel n’existe plus." };
      const heure = t(e.heure) || r.heure || "";
      return appeler(modifierRappel, [["rappelId", r.id], ["titre", t(e.titre) || r.titre], ["note", t(e.note) || r.note || ""], ["jour", t(e.jour) || jour(r.jour)], ["heure", heure], ["journee", heure ? "" : "1"], retour]);
    },
  },
];

export const ACTIONS_GESTION: Outil[] = [...MEMBRES, ...COURRIEL_BILLET, ...NEWSLETTER, ...MESSAGERIE, ...CONTENUS, ...RESSOURCES, ...RENDEZ_VOUS, ...AGENDA];

/* ── Lectures ── */

export const LECTURES_GESTION: Outil[] = [
  {
    nom: "regles_tags",
    description: "Tags automatiques : quel tag est posé selon la situation du membre, et s’il est actif.",
    schema: objet({}),
    lire: async () => (await prisma.regleTag.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, statut: true, tag: true, actif: true } })).map((r) => ({ ...r, situation: SITUATIONS_REGLE.find(([k]) => k === r.statut)?.[1] })),
  },
  {
    nom: "actualites",
    description: "Dernières actualités publiées, avec leurs commentaires (identifiants, auteurs, textes).",
    schema: objet({ texte: chaine("Mot cherché dans le titre, ou vide") }),
    lire: async (e) => {
      const l = await prisma.news.findMany({
        where: t(e.texte) ? { titre: { contains: t(e.texte), mode: "insensitive" } } : {},
        orderBy: { date: "desc" },
        take: 15,
        select: { id: true, titre: true, date: true, public: true, member: { select: { nom: true } }, commentaires: { orderBy: { createdAt: "desc" }, take: 10, select: { id: true, auteur: true, texte: true } } },
      });
      return l.map((a) => ({ id: a.id, titre: a.titre, date: jour(a.date), publique: a.public, auteur: a.member?.nom ?? "la Chambre", commentaires: a.commentaires.map((c) => ({ ...c, texte: extrait(c.texte, 200) })) }));
    },
  },
  {
    nom: "ressources",
    description: "Bibliothèque : dossiers et ressources (titre, catégorie, gratuite ou payante, dossier), avec les entreprises qui ont accès aux ressources payantes.",
    schema: objet({ texte: chaine("Mot cherché dans le titre, ou vide") }),
    lire: async (e) => {
      const mot = t(e.texte);
      const [dossiers, ressources] = await Promise.all([
        prisma.dossierRessource.findMany({ orderBy: { nom: "asc" }, take: 100, select: { id: true, nom: true, parentId: true, restreint: true } }),
        prisma.resource.findMany({
          where: mot ? { titre: { contains: mot, mode: "insensitive" } } : {},
          orderBy: { updatedAt: "desc" },
          take: 40,
          select: { id: true, titre: true, cat: true, type: true, prix: true, dossierId: true, acces: { take: 20, select: { member: { select: { id: true, nom: true } } } } },
        }),
      ]);
      return { dossiers, ressources: ressources.map((r) => ({ ...r, acces: r.acces.map((a) => a.member) })) };
    },
  },
  {
    nom: "rendez_vous",
    description: "Rendez-vous B2B à venir (demandes à confirmer en premier), types de rendez-vous et personnes de l’équipe qui reçoivent.",
    schema: objet({}),
    lire: async () => {
      const [rdv, types, equipe] = await Promise.all([
        prisma.rendezvous.findMany({
          where: { annuleLe: null, jour: { gte: new Date(jour(new Date())) } },
          orderBy: [{ jour: "asc" }, { debut: "asc" }],
          take: 40,
          select: { id: true, statut: true, jour: true, debut: true, fin: true, motif: true, lieu: true, type: { select: { titre: true } }, user: { select: { nom: true } }, member: { select: { id: true, nom: true } }, hote: { select: { nom: true } } },
        }),
        prisma.typeRendezvous.findMany({ orderBy: { ordre: "asc" }, select: { id: true, titre: true, duree: true, lieu: true, prix: true, actif: true, aConfirmer: true, hote: { select: { id: true, nom: true } }, plages: { select: { jour: true, debut: true, fin: true } } } }),
        prisma.user.findMany({ where: { role: "admin" }, orderBy: { nom: "asc" }, select: { id: true, nom: true, recoitRdv: true, specialite: true } }),
      ]);
      return {
        rendez_vous: rdv
          .sort((a, b) => Number(b.statut === "a_confirmer") - Number(a.statut === "a_confirmer"))
          .map((r) => ({ id: r.id, statut: r.statut, jour: jour(r.jour), debut: r.debut, fin: r.fin, motif: r.motif, lieu: r.lieu, type: r.type.titre, demandeur: r.user.nom, entreprise: r.member, hote: r.hote?.nom ?? null })),
        types,
        equipe,
      };
    },
  },
  {
    nom: "agenda",
    description: "Agenda de la personne connectée sur une période : ses rappels, les événements et les rendez-vous B2B.",
    schema: objet({ du: chaine("Premier jour AAAA-MM-JJ, ou vide = aujourd’hui"), jours: nombre("Nombre de jours (7 par défaut, 60 au plus)") }),
    lire: async (e) => {
      const user = await getCurrentUser("admin");
      const debut = new Date(t(e.du) || jour(new Date()));
      if (Number.isNaN(debut.getTime())) return { erreur: "Date invalide." };
      const fin = new Date(debut.getTime() + Math.min(Math.max(n(e.jours) || 7, 1), 60) * 86_400_000);
      const periode = { gte: debut, lt: fin };
      const [rappels, evenements, rdv] = await Promise.all([
        prisma.rappel.findMany({ where: { userId: user.id, jour: periode }, orderBy: [{ jour: "asc" }, { heure: "asc" }], select: { id: true, titre: true, note: true, jour: true, heure: true, fait: true } }),
        prisma.event.findMany({ where: { date: periode }, orderBy: { date: "asc" }, select: { id: true, titre: true, date: true, debut: true, lieu: true } }),
        prisma.rendezvous.findMany({ where: { annuleLe: null, jour: periode }, orderBy: [{ jour: "asc" }, { debut: "asc" }], select: { id: true, jour: true, debut: true, statut: true, type: { select: { titre: true } }, user: { select: { nom: true } } } }),
      ]);
      return {
        rappels: rappels.map((r) => ({ ...r, jour: jour(r.jour) })),
        evenements: evenements.map((x) => ({ ...x, date: jour(x.date) })),
        rendez_vous: rdv.map((r) => ({ id: r.id, jour: jour(r.jour), heure: r.debut, statut: r.statut, type: r.type.titre, avec: r.user.nom })),
      };
    },
  },
];
