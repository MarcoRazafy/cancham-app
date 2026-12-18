"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import type { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/db";
import type { MemberStatus } from "@/lib/types";
import { EVENT_FORMAT_DB, toISODate } from "@/lib/enums";
import { estHeure, estJourISO } from "@/lib/agenda";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { LONGUEUR_MAX, nettoyerTexteEnrichi } from "@/lib/texte-enrichi";
import { fmtDate, fmtMoney, jourBase } from "@/lib/format";
import { envoyerCourriel, urlPublique } from "@/lib/courriel";
import { minutes, origineAppelante, tentative } from "@/lib/limite";
import {
  envoyerBillets,
  envoyerBilletsInscription,
  lignesDe,
  quandEvenement,
  type EvenementCourriel,
} from "@/lib/billets";
import { courrielReprisePaiement } from "@/lib/modeles-courriels";
import {
  regrouperEnAttente,
  saisieIdentique,
} from "@/lib/inscriptions-en-attente";
import {
  inscriptionDuNavigateur,
  retenirInscription,
} from "@/lib/inscriptions-navigateur";
import {
  choisirBillet,
  lireBilletsSaisis,
  lirePersonnes,
  PLACES_PRISES,
  repartirPrix,
  prixLePlusBas,
  selectionBillets,
  versBillet,
  type BilletSaisi,
  REPRESENTANTS_MAX,
} from "@/lib/billets-evenement";
import { modesPublics } from "@/lib/reglements";
import {
  codeInscription,
  codeRepresentant,
  extraireCode,
} from "@/lib/codes-accueil";
import { estTermine } from "@/lib/presences";
import { telephoneValide } from "@/lib/accueil";
import { exigerEquipe } from "@/lib/autorisations";
import { getCurrentUser } from "@/lib/session";
import { enregistrerImage, ImageRefusee } from "@/lib/uploads";
import { INTERVENANTS_MAX, lireIntervenants } from "@/lib/intervenants";
import { poserTags } from "@/lib/poser-tags";
import { lireTags } from "@/lib/tags";
import type { EventFormat } from "@/lib/types";
import { notifierEquipe, notifierTousLesMembres } from "@/lib/push";

const texte = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const revalideTout = () => revalidatePath("/", "layout");

const ALPHABET_CODE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

async function codeAcces(eventId: string): Promise<string> {
  for (;;) {
    const tirage = Array.from(
      { length: 6 },
      () => ALPHABET_CODE[randomInt(ALPHABET_CODE.length)],
    ).join("");
    const code = `CC-${eventId.slice(-4).toUpperCase()}-${tirage}`;
    const [inscription, ligne] = await Promise.all([
      prisma.registration.findUnique({ where: { code }, select: { id: true } }),
      prisma.attendee.findFirst({
        where: lignesDe(code),
        select: { id: true },
      }),
    ]);
    if (!inscription && !ligne) return code;
  }
}

const PAIEMENT_EN_COURS =
  "Un paiement est en cours de confirmation pour cette inscription : attendez quelques minutes avant de recommencer.";

// Une tentative de paiement récente (moins de 15 minutes) : on ne remplace pas son inscription,
// sinon le paiement confirmé ensuite ne retrouverait plus ses billets.
async function paiementEnCours(
  cible: { memberId: string; eventId: string } | { code: string },
): Promise<boolean> {
  const recent = new Date(Date.now() - 15 * 60 * 1000);
  const n = await prisma.paiement.count({
    where: {
      statut: "en_cours",
      updatedAt: { gte: recent },
      ...("code" in cible
        ? { detail: { path: ["inscription"], equals: cible.code } }
        : {
            memberId: cible.memberId,
            AND: [
              { detail: { path: ["achat"], equals: "inscription" } },
              { detail: { path: ["cible"], equals: cible.eventId } },
            ],
          }),
    },
  });
  return n > 0;
}

const PAIEMENT_INDISPONIBLE =
  "Le paiement en ligne est momentanément indisponible : les inscriptions à ce billet rouvriront dès qu’il sera rétabli.";

const ADRESSE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function coordonneesSaisies(
  formData: FormData,
  retour: string,
): { email: string; telephone: string } {
  const email = texte(formData, "email").toLowerCase().slice(0, 120);
  const telephone = texte(formData, "telephone").replace(/\s+/g, " ");
  if (!ADRESSE.test(email)) {
    redirectWithErreur(retour, "Indiquez une adresse e-mail valide.");
  }
  if (!telephoneValide(telephone)) {
    redirectWithErreur(
      retour,
      telephone
        ? `« ${telephone} » n’est pas un numéro de téléphone valide.`
        : "Indiquez un numéro de téléphone.",
    );
  }
  return { email, telephone };
}

export async function registerForEvent(formData: FormData) {
  const eventId = texte(formData, "eventId");
  const fiche = `/membre/evenements/${eventId}`;
  const user = await getCurrentUser("membre");
  if (!user.memberId) {
    redirectWithErreur(fiche, "Aucun membre rattaché à ce compte.");
  }

  const [event, membre] = await Promise.all([
    prisma.event.findUnique({
      where: { id: eventId },
      include: {
        _count: PLACES_PRISES,
        billets: selectionBillets(false),
      },
    }),
    prisma.member.findUnique({
      where: { id: user.memberId },
      select: { nom: true },
    }),
  ]);
  if (!event || !membre) {
    redirectWithErreur("/membre/evenements", "Événement introuvable.");
  }

  const deja = await prisma.registration.findUnique({
    where: { eventId_memberId: { eventId, memberId: user.memberId } },
    select: { id: true, code: true },
  });
  if (deja) {
    // Une inscription non payée n'existe pas : la nouvelle tentative la remplace
    const reglees = await prisma.attendee.count({
      where: { eventId, statut: { not: "a_valider" }, ...lignesDe(deja.code) },
    });
    if (reglees) {
      redirectWithErreur(fiche, "Vous êtes déjà inscrit à cet événement.");
    }
    if (await paiementEnCours({ memberId: user.memberId, eventId })) {
      redirectWithErreur(fiche, PAIEMENT_EN_COURS);
    }
    await prisma.$transaction([
      prisma.attendee.deleteMany({
        where: { eventId, ...lignesDe(deja.code) },
      }),
      prisma.registration.delete({ where: { id: deja.id } }),
    ]);
  }

  const { email, telephone } = coordonneesSaisies(formData, fiche);

  const choisis = [...new Set(formData.getAll("representant").map(String))];
  const representants = await prisma.user.findMany({
    where: { id: { in: choisis }, memberId: user.memberId },
    orderBy: [{ contactPrincipal: "desc" }, { createdAt: "asc" }],
    select: { nom: true, email: true, fonction: true },
  });
  if (!representants.length) {
    redirectWithErreur(fiche, "Choisissez au moins un représentant.");
  }
  if (representants.length > REPRESENTANTS_MAX) {
    redirectWithErreur(
      fiche,
      `${REPRESENTANTS_MAX} représentants au plus par entreprise.`,
    );
  }

  const restantes = event.cap - event._count.participants;
  if (representants.length > restantes) {
    redirectWithErreur(
      fiche,
      restantes > 0
        ? `Il ne reste que ${restantes} place${restantes > 1 ? "s" : ""} : choisissez moins de représentants.`
        : "Cet événement est complet.",
    );
  }

  const n = representants.length;
  const billet = choisirBillet(
    event.billets.map(versBillet),
    texte(formData, "billet"),
    n,
  );
  if (typeof billet === "string") redirectWithErreur(fiche, billet);
  // Prix figé à l'inscription : celui du billet choisi, par représentant
  const payant = billet.prix > 0;
  // Un billet payant se règle uniquement en ligne
  if (payant && !(await modesPublics(billet.prix)).length) {
    redirectWithErreur(fiche, PAIEMENT_INDISPONIBLE);
  }
  const nomBillet = event.billets.length > 1 ? ` · ${billet.nom}` : "";

  const code = await codeAcces(eventId);

  await prisma.$transaction([
    prisma.registration.create({
      data: { eventId, memberId: user.memberId, code },
    }),
    prisma.attendee.createMany({
      data: representants.map((r, i) => ({
        eventId,
        nom: r.nom,
        fonction: r.fonction || null,
        entreprise: membre.nom,
        email,
        telephone,
        statut: payant ? ("a_valider" as const) : ("confirme" as const),
        code: codeRepresentant(code, i),
        billetId: billet.id,
        billetNom: billet.nom,
        montant: billet.prix,
      })),
    }),
  ]);

  // Billet payant : rien n'est confirmé, ni facturé, ni annoncé avant le paiement.
  // La facture (réglée) et les billets naissent à la confirmation (conclureAchat).
  if (payant) {
    revalideTout();
    redirect(`${fiche}?payer=1`);
  }

  // L'entreprise inscrite reçoit les tags de l'événement
  await poserTags([user.memberId], event.etiquettes);
  const participants = representants.map((r, i) => ({
    nom: r.nom,
    code: codeRepresentant(code, i),
  }));
  envoyerBillets(event, participants, email, await urlPublique(fiche));
  after(() =>
    notifierEquipe({
      titre: `Inscription : ${event.titre}`,
      corps: `${membre.nom} · ${n} représentant${n > 1 ? "s" : ""}${nomBillet}`,
      url: `/admin/evenements/${eventId}`,
    }),
  );

  revalideTout();

  redirectWithFlash(
    fiche,
    `Inscription confirmée · ${n} représentant${n > 1 ? "s" : ""} · billets envoyés à ${email}`,
  );
}

const INSCRIPTIONS_PUBLIQUES_PAR_HEURE = 10;

// Pages publiques qui proposent l'inscription en plus de la fiche de l'événement :
// les erreurs y ramènent le visiteur.
const PAGES_INSCRIPTION = new Set(["/la-traversee"]);

// Un paiement est ouvert pour l'inscription en attente : on la reprend au lieu de la remplacer,
// sinon ce paiement, confirmé ensuite, ne retrouverait plus ses billets.
async function reprendrePaiement(
  event: EvenementCourriel,
  base: string,
  lignes: Parameters<typeof regrouperEnAttente>[0],
  fiche: string,
  saisie: { noms: string[]; entreprise: string; telephone: string },
): Promise<never> {
  const page = `/evenements/${event.id}/billet?${new URLSearchParams({ code: base })}`;
  // Même navigateur : droit à la page de paiement
  if (await inscriptionDuNavigateur(base)) {
    redirectWithFlash(
      page,
      saisieIdentique(lignes, saisie)
        ? "Un paiement est déjà ouvert pour votre inscription : reprenez-le ci-dessous."
        : "Un paiement est déjà ouvert pour votre première inscription : reprenez-le ci-dessous. Pour la modifier, recommencez dans 15 minutes.",
    );
  }
  // Autre appareil : le lien part à l'adresse de l'inscription (une fois par quart d'heure au plus),
  // jamais à l'écran de celui qui a tapé l'adresse
  const [attente] = regrouperEnAttente(lignes, new Set());
  if (!tentative(`reprise-paiement:${base}`, 1, 15 * 60 * 1000)) {
    const lien = await urlPublique(page);
    after(async () =>
      envoyerCourriel(
        courrielReprisePaiement(attente.email, {
          evenement: event.titre,
          quand: quandEvenement(event),
          lieu: event.lieu,
          noms: attente.noms,
          montant: fmtMoney(attente.montant),
          lien,
        }),
      ),
    );
    redirectWithFlash(
      fiche,
      `Une inscription à cette adresse attend déjà son paiement : le lien pour la régler vient de partir à ${attente.email}.`,
    );
  }
  redirectWithFlash(
    fiche,
    `Une inscription à cette adresse attend déjà son paiement : le lien pour la régler a été envoyé à ${attente.email} il y a quelques minutes.`,
  );
}

export async function inscriptionPublique(formData: FormData) {
  const eventId = texte(formData, "eventId");
  const depuis = texte(formData, "retour");
  const fiche = PAGES_INSCRIPTION.has(depuis)
    ? depuis
    : `/evenements/${eventId}`;

  const attente = tentative(
    `inscription-publique:${await origineAppelante()}`,
    INSCRIPTIONS_PUBLIQUES_PAR_HEURE,
    60 * 60 * 1000,
  );
  if (attente) {
    redirectWithErreur(
      fiche,
      `Trop d’inscriptions depuis cet appareil. Réessayez dans ${minutes(attente)} minute${minutes(attente) > 1 ? "s" : ""}.`,
    );
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: {
      _count: PLACES_PRISES,
      billets: selectionBillets(true),
    },
  });
  if (!event?.public) {
    redirectWithErreur("/", "Événement introuvable.");
  }
  if (estTermine(event)) {
    redirectWithErreur(fiche, "Cet événement est terminé.");
  }

  const entreprise = texte(formData, "entreprise")
    .replace(/\s+/g, " ")
    .slice(0, 120);
  if (!entreprise) {
    redirectWithErreur(
      fiche,
      "Indiquez le nom de l’entreprise (ou N/A si vous venez à titre personnel).",
    );
  }
  // Une personne par billet, ou toutes celles d'un billet de groupe (table de 10…)
  const personnes = lirePersonnes(formData);
  if (typeof personnes === "string") redirectWithErreur(fiche, personnes);
  const noms = personnes.map((p) => p.nom);
  const { email, telephone } = coordonneesSaisies(formData, fiche);

  const restantes = event.cap - event._count.participants;
  if (noms.length > restantes) {
    redirectWithErreur(
      fiche,
      restantes > 0
        ? `Il ne reste que ${restantes} place${restantes > 1 ? "s" : ""} pour cet événement.`
        : "Cet événement est complet.",
    );
  }

  const anciennes = await prisma.attendee.findMany({
    where: {
      eventId,
      email: { equals: email, mode: "insensitive" },
      code: { not: null },
    },
    select: { code: true, statut: true },
  });
  if (anciennes.some((a) => a.statut !== "a_valider")) {
    redirectWithErreur(
      fiche,
      `${email} est déjà inscrite à cet événement : l’e-mail de confirmation contient vos billets.`,
    );
  }
  // Une inscription non payée n'existe pas : la nouvelle tentative la remplace
  // (sauf celles d'un espace membre, qui se remplacent depuis cet espace). Seules celles
  // achetées à cette adresse : figurer dans le groupe d'un autre ne remplace pas ce groupe.
  const candidates = [
    ...new Set(
      anciennes.flatMap((a) =>
        a.code && codeInscription(a.code) === a.code ? [a.code] : [],
      ),
    ),
  ];
  const deMembres = new Set(
    (
      await prisma.registration.findMany({
        where: { code: { in: candidates } },
        select: { code: true },
      })
    ).map((r) => r.code),
  );
  const abandonnees = candidates.filter((c) => !deMembres.has(c));
  for (const base of abandonnees) {
    if (await paiementEnCours({ code: base })) {
      const lignes = await prisma.attendee.findMany({
        where: { eventId, ...lignesDe(base) },
        select: {
          code: true,
          nom: true,
          entreprise: true,
          email: true,
          telephone: true,
          billetNom: true,
          montant: true,
          createdAt: true,
        },
      });
      await reprendrePaiement(event, base, lignes, fiche, {
        noms,
        entreprise,
        telephone,
      });
    }
  }
  if (abandonnees.length) {
    await prisma.attendee.deleteMany({
      where: {
        eventId,
        statut: "a_valider",
        OR: abandonnees.flatMap((base) => lignesDe(base).OR),
      },
    });
  }

  const n = noms.length;
  const billet = choisirBillet(
    event.billets.map(versBillet),
    texte(formData, "billet"),
    n,
  );
  if (typeof billet === "string") redirectWithErreur(fiche, billet);
  if (n !== billet.personnes) {
    redirectWithErreur(
      fiche,
      billet.personnes > 1
        ? `Le billet « ${billet.nom} » vaut ${billet.personnes} personnes : indiquez le nom de chacune.`
        : "Une personne par billet : chacun s’inscrit à son tour.",
    );
  }
  // Un billet payant se règle uniquement en ligne
  if (billet.prix > 0 && !(await modesPublics(billet.prix)).length) {
    redirectWithErreur(fiche, PAIEMENT_INDISPONIBLE);
  }
  // Le prix est celui du billet, réparti entre ses personnes (la somme fait le prix)
  const montants = repartirPrix(billet.prix, n);
  const aRegler = billet.prix > 0 ? fmtMoney(billet.prix) : null;
  const nomBillet = event.billets.length > 1 ? ` · billet ${billet.nom}` : "";

  const code = await codeAcces(eventId);
  await prisma.$transaction([
    prisma.attendee.createMany({
      // Sans adresse ni téléphone propres, ceux de l'acheteur
      data: personnes.map((p, i) => ({
        eventId,
        nom: p.nom,
        fonction: p.fonction,
        entreprise,
        email: p.email ?? email,
        telephone: p.telephone ?? telephone,
        statut: aRegler ? ("a_valider" as const) : ("confirme" as const),
        code: codeRepresentant(code, i),
        billetId: billet.id,
        billetNom: billet.nom,
        montant: montants[i],
      })),
    }),
    // Billet payant : rien n'est journalisé avant le paiement (delivrerBilletsPublics)
    ...(aRegler
      ? []
      : [
          prisma.auditLog.create({
            data: {
              action: "inscription_publique",
              entite: "Event",
              entiteId: eventId,
              acteur: noms[0],
              detail: `« ${event.titre} » · ${entreprise} · ${n} personne${n > 1 ? "s" : ""}${nomBillet} · ${email} · ${telephone}.`,
            },
          }),
        ]),
  ]);

  // Ce navigateur pourra revenir directement au paiement s'il n'aboutit pas
  if (aRegler) await retenirInscription(code);

  // Billet payant : pas d'e-mail ni d'annonce avant le paiement, on passe directement au paiement.
  // Les billets partent à la confirmation (delivrerBilletsPublics).
  if (!aRegler) {
    const participants = personnes.map((p, i) => ({
      nom: p.nom,
      code: codeRepresentant(code, i),
      email: p.email ?? email,
    }));
    envoyerBilletsInscription(
      event,
      participants,
      email,
      await urlPublique(
        `/evenements/${eventId}/billet?${new URLSearchParams({ code })}`,
      ),
    );
    after(() =>
      notifierEquipe({
        titre: `Inscription publique : ${event.titre}`,
        corps: `${entreprise} · ${n} personne${n > 1 ? "s" : ""}${nomBillet}`,
        url: `/admin/evenements/${eventId}`,
      }),
    );
  }

  revalideTout();
  redirect(`/evenements/${eventId}/billet?${new URLSearchParams({ code })}`);
}

export async function cancelRegistration(formData: FormData) {
  const eventId = texte(formData, "eventId");
  const user = await getCurrentUser("membre");
  if (!user.memberId)
    redirectWithErreur("/membre/evenements", "Aucun membre rattaché.");

  const membre = await prisma.member.findUnique({
    where: { id: user.memberId },
    select: { nom: true },
  });

  const inscription = await prisma.registration.findUnique({
    where: { eventId_memberId: { eventId, memberId: user.memberId } },
    select: { code: true },
  });
  await prisma.registration.deleteMany({
    where: { eventId, memberId: user.memberId },
  });
  await prisma.attendee.deleteMany({
    where: {
      eventId,
      OR: [
        ...(inscription ? [lignesDe(inscription.code)] : []),
        { entreprise: membre?.nom, statut: "confirme", code: null },
      ],
    },
  });

  revalideTout();
  redirectWithFlash(`/membre/evenements/${eventId}`, "Inscription annulée");
}

async function acteurEquipe(): Promise<string> {
  return (await getCurrentUser("admin")).nom;
}

const pageEvenement = (id: string) => `/admin/evenements/${id}`;

function retourListe(fd: FormData, eventId: string, onglet?: string): string {
  const base = pageEvenement(eventId);
  const r = texte(fd, "retour");
  if (r === base || r.startsWith(`${base}?`)) return r;
  const q = new URLSearchParams({ vue: "inscrits" });
  if (onglet && onglet !== "tous") q.set("onglet", onglet);
  return `${base}?${q}`;
}

// Billets d'une liste : ceux gardés sont mis à jour, les nouveaux créés, les autres supprimés
// (leurs inscrits gardent le nom et le prix figés à l'inscription).
async function synchroniserBillets(
  tx: Prisma.TransactionClient,
  eventId: string,
  estPublic: boolean,
  saisis: BilletSaisi[],
) {
  const existants = new Set(
    (
      await tx.billetEvenement.findMany({
        where: { eventId, public: estPublic },
        select: { id: true },
      })
    ).map((b) => b.id),
  );
  const gardes = saisis.flatMap((b) =>
    b.id && existants.has(b.id) ? [b.id] : [],
  );
  await tx.billetEvenement.deleteMany({
    where: { eventId, public: estPublic, id: { notIn: gardes } },
  });
  for (const b of saisis) {
    const data = {
      nom: b.nom,
      prix: b.prix,
      places: b.places,
      personnes: b.personnes,
      ordre: b.ordre,
    };
    if (b.id && existants.has(b.id)) {
      await tx.billetEvenement.update({ where: { id: b.id }, data });
    } else {
      await tx.billetEvenement.create({
        data: { ...data, eventId, public: estPublic },
      });
    }
  }
}

export async function saveEvent(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "eventId");
  const retour = id
    ? `/admin/evenements/${id}/modifier`
    : "/admin/evenements/nouveau";

  const titre = texte(formData, "titre");
  const jour = texte(formData, "date");
  const cap = Math.round(Number(formData.get("cap")));
  const estPublic = texte(formData, "diffusion") !== "plateforme";
  // Billets : membres toujours, public seulement si l'événement est ouvert au public
  // (sinon ses billets publics restent tels quels, prêts si on le rouvre)
  const billetsMembres = lireBilletsSaisis(formData, "membres");
  if (typeof billetsMembres === "string")
    redirectWithErreur(retour, billetsMembres);
  const billetsPublic = estPublic
    ? lireBilletsSaisis(formData, "public")
    : null;
  if (typeof billetsPublic === "string")
    redirectWithErreur(retour, billetsPublic);
  // Résumé gardé sur l'événement (listes, statistiques) : le billet le moins cher
  const prix = prixLePlusBas(billetsMembres);
  const payant = prix > 0;
  const prixPublic = billetsPublic ? prixLePlusBas(billetsPublic) : 0;

  const debut = texte(formData, "debut") || null;
  const fin = texte(formData, "fin") || null;

  if (!titre) redirectWithErreur(retour, "Le titre est obligatoire.");
  const presentation = nettoyerTexteEnrichi(texte(formData, "desc"));
  if (presentation.length > LONGUEUR_MAX)
    redirectWithErreur(retour, "La présentation est trop longue.");
  if (!estJourISO(jour)) {
    redirectWithErreur(retour, "Indiquez la date de l’événement.");
  }
  if ((debut && !estHeure(debut)) || (fin && !estHeure(fin))) {
    redirectWithErreur(retour, "Les heures s’écrivent HH:MM.");
  }
  if (fin && !debut) {
    redirectWithErreur(retour, "Indiquez l’heure de début avant celle de fin.");
  }
  if (debut && fin && fin <= debut) {
    redirectWithErreur(retour, "L’heure de fin doit suivre celle du début.");
  }
  if (!Number.isFinite(cap) || cap < 1) {
    redirectWithErreur(retour, "La capacité doit être d’au moins une place.");
  }

  let photo: string | null = null;
  try {
    photo = await enregistrerImage(formData.get("photo"), {
      prefixe: "evenement",
      largeur: 1600,
    });
  } catch (e) {
    if (e instanceof ImageRefusee) redirectWithErreur(retour, e.message);
    throw e;
  }

  // Intervenants : chaque photo envoyée est enregistrée avant la transaction, comme celle de l'événement
  const noms = formData.getAll("intervenantNom").map(String);
  const nouvelles: (string | null)[] = [];
  let gardes = 0;
  for (let i = 0; i < noms.length; i++) {
    // Pas de photo enregistrée pour une ligne ignorée (sans nom, ou au-delà du maximum)
    if (!noms[i].trim() || gardes >= INTERVENANTS_MAX) {
      nouvelles.push(null);
      continue;
    }
    gardes++;
    try {
      nouvelles.push(
        await enregistrerImage(formData.get(`intervenantPhoto-${i}`), {
          prefixe: "intervenant",
          largeur: 600,
        }),
      );
    } catch (e) {
      if (e instanceof ImageRefusee) {
        redirectWithErreur(retour, `Photo de ${noms[i].trim()} : ${e.message}`);
      }
      throw e;
    }
  }
  const intervenants = lireIntervenants({
    noms,
    fonctions: formData.getAll("intervenantFonction").map(String),
    entreprises: formData.getAll("intervenantEntreprise").map(String),
    bios: formData.getAll("intervenantBio").map(String),
    actuelles: formData.getAll("intervenantPhotoActuelle").map(String),
    nouvelles,
    retirees: noms.map(
      (_, i) => texte(formData, `intervenantRetirer-${i}`) === "1",
    ),
  });

  const heures = formData.getAll("etapeHeure").map(String);
  const titres = formData.getAll("etapeTitre").map(String);
  const details = formData.getAll("etapeDetail").map(String);
  const programme = titres
    .map((t, i) => ({
      heure: (heures[i] ?? "").trim(),
      titre: t.trim(),
      detail: (details[i] ?? "").trim() || null,
    }))
    .filter((e) => e.titre)
    .map((e, ordre) => ({ ...e, ordre }));

  const data = {
    titre,
    date: jourBase(jour),
    debut,
    fin,
    lieu: texte(formData, "lieu") || "Antananarivo",
    format:
      EVENT_FORMAT_DB[
        (texte(formData, "format") || "Présentiel") as EventFormat
      ] ?? "presentiel",
    cap,
    payant,
    prix,
    public: estPublic,
    ...(estPublic
      ? { placesPubliques: texte(formData, "placesPubliques") === "1" }
      : {}),
    prixPublic,
    desc: presentation || "Détails à venir.",
    pourQui: texte(formData, "pourQui") || null,
    etiquettes: lireTags(formData.getAll("etiquettes")),
  };
  const retirerPhoto = texte(formData, "retirerPhoto") === "1";

  const e = await prisma.$transaction(async (tx) => {
    const ev = id
      ? await tx.event.update({
          where: { id },
          data: {
            ...data,
            ...(photo ? { photo } : retirerPhoto ? { photo: null } : {}),
          },
        })
      : await tx.event.create({ data: { ...data, photo } });
    await tx.eventAgenda.deleteMany({ where: { eventId: ev.id } });
    if (programme.length) {
      await tx.eventAgenda.createMany({
        data: programme.map((etape) => ({ ...etape, eventId: ev.id })),
      });
    }
    await tx.eventIntervenant.deleteMany({ where: { eventId: ev.id } });
    if (intervenants.length) {
      await tx.eventIntervenant.createMany({
        data: intervenants.map((p) => ({ ...p, eventId: ev.id })),
      });
    }
    await synchroniserBillets(tx, ev.id, false, billetsMembres);
    if (billetsPublic)
      await synchroniserBillets(tx, ev.id, true, billetsPublic);
    return ev;
  });

  // Les entreprises déjà inscrites reçoivent les tags de l'événement
  const inscrites = data.etiquettes.length
    ? (
        await prisma.registration.findMany({
          where: { eventId: e.id },
          select: { memberId: true },
        })
      ).map((r) => r.memberId)
    : [];
  const taguees = await poserTags(inscrites, data.etiquettes);

  await prisma.auditLog.create({
    data: {
      action: id ? "evenement_modifie" : "evenement_cree",
      entite: "Event",
      entiteId: e.id,
      acteur: await acteurEquipe(),
      detail: `« ${e.titre} » · ${e.date.toLocaleDateString("fr-FR", { timeZone: "UTC" })} · ${e.lieu} · ${e.public ? "plateforme et page publique" : "plateforme uniquement"}.`,
    },
  });

  if (!id) {
    after(() =>
      notifierTousLesMembres({
        titre: "Nouvel événement CanCham",
        corps: `${e.titre} · ${fmtDate(toISODate(e.date), { day: "numeric", month: "long" })} · ${e.lieu}`,
        url: `/membre/evenements/${e.id}`,
      }),
    );
  }

  revalideTout();
  redirectWithFlash(
    pageEvenement(e.id),
    id
      ? `« ${e.titre} » mis à jour${taguees ? ` · tags posés sur ${taguees} entreprise${taguees > 1 ? "s" : ""} inscrite${taguees > 1 ? "s" : ""}` : ""}`
      : `« ${e.titre} » créé · ${e.public ? "publié sur la plateforme et la page publique" : "publié sur la plateforme"}`,
  );
}

export async function deleteEvent(formData: FormData) {
  await exigerEquipe();
  const id = texte(formData, "eventId");
  const e = await prisma.event.findUnique({
    where: { id },
    select: { titre: true, _count: { select: { participants: true } } },
  });
  if (!e) redirectWithErreur("/admin/evenements", "Événement introuvable.");

  await prisma.auditLog.create({
    data: {
      action: "evenement_supprime",
      entite: "Event",
      entiteId: id,
      acteur: await acteurEquipe(),
      detail: `Suppression de « ${e.titre} » et de ses ${e._count.participants} participant${e._count.participants > 1 ? "s" : ""}.`,
    },
  });
  await prisma.event.delete({ where: { id } });
  revalideTout();
  redirectWithFlash("/admin/evenements", `« ${e.titre} » supprimé`);
}

export async function toggleAttendance(formData: FormData) {
  await exigerEquipe();
  const attendeeId = texte(formData, "attendeeId");
  const eventId = texte(formData, "eventId");
  const retour = retourListe(formData, eventId);
  const a = await prisma.attendee.findUnique({ where: { id: attendeeId } });
  if (!a || a.eventId !== eventId) {
    redirectWithErreur(retour, "Participant introuvable.");
  }

  const demande = texte(formData, "statut");
  const statut =
    demande === "present" || demande === "absent"
      ? demande
      : a.statut === "present"
        ? "absent"
        : "present";
  await prisma.attendee.update({
    where: { id: attendeeId },
    data: {
      statut,
      presentLe: statut === "present" ? (a.presentLe ?? new Date()) : null,
    },
  });
  revalideTout();
  redirectWithFlash(
    retour,
    `${a.nom} — ${statut === "present" ? "présent" : "absent"}`,
  );
}

export interface ArriveeAccueil {
  id: string;
  representant: string;
  entreprise: string;
  email: string;
  telephone: string | null;
  code: string | null;
  presentLe: string | null;
  membre: {
    id: string;
    nom: string;
    logo: string | null;
    photo: string | null;
    type: "morale" | "physique";
    statut: MemberStatus;
    secteur: string;
    ville: string;
  } | null;
  inscrits: {
    id: string;
    nom: string;
    statut: "a_valider" | "confirme" | "present" | "absent";
  }[];
}

export type ResultatScan =
  | { etat: "present" | "deja"; code: string; arrivee: ArriveeAccueil }
  | { etat: "erreur"; code: string; message: string };

async function decrireArrivees(
  eventId: string,
  lignes: {
    id: string;
    nom: string;
    entreprise: string;
    email: string;
    telephone: string | null;
    code: string | null;
    presentLe: Date | null;
  }[],
): Promise<ArriveeAccueil[]> {
  const bases = [
    ...new Set(
      lignes.flatMap((l) => (l.code ? [codeInscription(l.code)] : [])),
    ),
  ];
  const [inscriptions, collegues] = bases.length
    ? await Promise.all([
        prisma.registration.findMany({
          where: { code: { in: bases } },
          select: {
            code: true,
            member: {
              select: {
                id: true,
                nom: true,
                logo: true,
                photo: true,
                type: true,
                statut: true,
                secteur: true,
                ville: true,
              },
            },
          },
        }),
        prisma.attendee.findMany({
          where: { eventId, OR: bases.map(lignesDe) },
          orderBy: { code: "asc" },
          select: { id: true, nom: true, statut: true, code: true },
        }),
      ])
    : [[], []];
  const membres = new Map(inscriptions.map((i) => [i.code, i.member]));

  return lignes.map((l) => {
    const base = l.code ? codeInscription(l.code) : null;
    return {
      id: l.id,
      representant: l.nom,
      entreprise: l.entreprise,
      email: l.email,
      telephone: l.telephone,
      code: l.code,
      presentLe: l.presentLe?.toISOString() ?? null,
      membre: (base && membres.get(base)) || null,
      inscrits: base
        ? collegues
            .filter((c) => c.code && codeInscription(c.code) === base)
            .map(({ id, nom, statut }) => ({ id, nom, statut }))
        : [{ id: l.id, nom: l.nom, statut: "present" as const }],
    };
  });
}

export async function historiqueAccueil(
  eventId: string,
): Promise<ArriveeAccueil[]> {
  await getCurrentUser("admin");
  const lignes = await prisma.attendee.findMany({
    where: { eventId, statut: "present" },
    orderBy: [{ presentLe: { sort: "desc", nulls: "last" } }, { nom: "asc" }],
    select: {
      id: true,
      nom: true,
      entreprise: true,
      email: true,
      telephone: true,
      code: true,
      presentLe: true,
    },
  });
  return decrireArrivees(eventId, lignes);
}

export async function pointerParCode(
  eventId: string,
  lu: string,
): Promise<ResultatScan> {
  await getCurrentUser("admin");

  const code = extraireCode(lu);
  if (!code) return { etat: "erreur", code, message: "Aucun code lu." };

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { titre: true, date: true, fin: true },
  });
  if (!event) {
    return { etat: "erreur", code, message: "Événement introuvable." };
  }
  if (estTermine(event)) {
    return {
      etat: "erreur",
      code,
      message:
        "L’événement est terminé : les personnes non pointées ont été marquées absentes.",
    };
  }

  let ligne = await prisma.attendee.findUnique({ where: { code } });

  if (!ligne) {
    const inscription = await prisma.registration.findUnique({
      where: { code },
      select: {
        eventId: true,
        member: {
          select: {
            id: true,
            nom: true,
            users: {
              orderBy: [{ contactPrincipal: "desc" }, { createdAt: "asc" }],
              take: 1,
              select: { nom: true, email: true },
            },
          },
        },
      },
    });
    if (!inscription) {
      return { etat: "erreur", code, message: `Code inconnu : ${code}.` };
    }
    if (inscription.eventId !== eventId) {
      const autre = await prisma.event.findUnique({
        where: { id: inscription.eventId },
        select: { titre: true },
      });
      return {
        etat: "erreur",
        code,
        message: `Ce code est celui d’un autre événement : « ${autre?.titre ?? "?"} ».`,
      };
    }
    const libre = await prisma.attendee.findFirst({
      where: { eventId, entreprise: inscription.member.nom, code: null },
      orderBy: { createdAt: "asc" },
    });
    const contact = inscription.member.users[0];
    ligne = libre
      ? await prisma.attendee.update({
          where: { id: libre.id },
          data: { code },
        })
      : await prisma.attendee.create({
          data: {
            eventId,
            nom: contact?.nom ?? inscription.member.nom,
            entreprise: inscription.member.nom,
            email: contact?.email ?? "—",
            statut: "confirme",
            code,
          },
        });
  }

  if (ligne.eventId !== eventId) {
    const autre = await prisma.event.findUnique({
      where: { id: ligne.eventId },
      select: { titre: true },
    });
    return {
      etat: "erreur",
      code,
      message: `Ce code est celui d’un autre événement : « ${autre?.titre ?? "?"} ».`,
    };
  }

  if (ligne.statut === "a_valider") {
    return {
      etat: "erreur",
      code,
      message: `${ligne.nom} : inscription pas encore payée, ce billet n’est pas valable.`,
    };
  }

  if (ligne.statut === "present") {
    const [arrivee] = await decrireArrivees(eventId, [ligne]);
    return { etat: "deja", code, arrivee };
  }

  const pointee = await prisma.attendee.update({
    where: { id: ligne.id },
    data: { statut: "present", presentLe: new Date() },
  });
  revalideTout();
  const [arrivee] = await decrireArrivees(eventId, [pointee]);
  return { etat: "present", code, arrivee };
}

// « Inscrire quelqu'un » depuis le back-office : un invité de l'équipe, inscrit tout de suite
// sans paiement. Il reçoit son QR code par e-mail ; en arrivée directe, il est pointé présent.
export async function addAttendee(formData: FormData) {
  await exigerEquipe();
  const eventId = texte(formData, "eventId");
  const retour = retourListe(formData, eventId);
  const direct = texte(formData, "direct") === "1";

  const nom = texte(formData, "representant").replace(/\s+/g, " ").slice(0, 80);
  const fonction =
    texte(formData, "fonction").replace(/\s+/g, " ").slice(0, 80) || null;
  const entreprise = texte(formData, "entreprise")
    .replace(/\s+/g, " ")
    .slice(0, 120);
  if (!nom) redirectWithErreur(retour, "Indiquez le nom du représentant.");
  if (!direct && !entreprise) {
    redirectWithErreur(
      retour,
      "Indiquez le nom de l’entreprise (ou N/A à titre personnel).",
    );
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: { billets: { select: { id: true, nom: true } } },
  });
  if (!event) redirectWithErreur("/admin/evenements", "Événement introuvable.");
  const choisi = texte(formData, "billet");
  const billet =
    event.billets.find((b) => b.id === choisi) ??
    (event.billets.length === 1 ? event.billets[0] : null);
  if (event.billets.length && !billet) {
    redirectWithErreur(retour, "Choisissez le billet.");
  }

  // En arrivée directe, la personne est là : ses coordonnées sont facultatives
  let email = "—";
  let telephone: string | null = null;
  if (!direct) {
    ({ email, telephone } = coordonneesSaisies(formData, retour));
  } else {
    const saisi = texte(formData, "email").toLowerCase().slice(0, 120);
    if (ADRESSE.test(saisi)) email = saisi;
    const tel = texte(formData, "telephone").replace(/\s+/g, " ");
    if (telephoneValide(tel)) telephone = tel;
  }

  const code = direct ? null : await codeAcces(eventId);
  await prisma.attendee.create({
    data: {
      eventId,
      nom,
      fonction,
      entreprise: entreprise || "Participant individuel",
      email,
      telephone,
      statut: direct ? "present" : "confirme",
      presentLe: direct ? new Date() : null,
      code,
      billetId: billet?.id ?? null,
      billetNom: billet?.nom ?? null,
      montant: 0,
      parEquipe: true,
    },
  });
  if (code) {
    envoyerBillets(
      event,
      [{ nom, code }],
      email,
      await urlPublique(
        `/evenements/${eventId}/billet?${new URLSearchParams({ code })}`,
      ),
    );
  }

  revalideTout();
  redirectWithFlash(
    retourListe(formData, eventId, direct ? "presents" : undefined),
    direct
      ? `${nom} enregistré comme présent (arrivée directe)`
      : `${nom} inscrit · QR code envoyé à ${email}`,
  );
}

export async function retirerParticipant(formData: FormData) {
  await exigerEquipe();
  const attendeeId = texte(formData, "attendeeId");
  const eventId = texte(formData, "eventId");
  const retour = retourListe(formData, eventId);
  const a = await prisma.attendee.findUnique({ where: { id: attendeeId } });
  if (!a || a.eventId !== eventId) {
    redirectWithErreur(retour, "Participant introuvable.");
  }
  await prisma.attendee.delete({ where: { id: attendeeId } });
  revalideTout();
  redirectWithFlash(retour, `${a.nom} retiré de la liste`);
}

// Renvoie son QR code à une personne inscrite. Le lien vers la page des billets ne part qu'à
// l'acheteur (ou à l'espace membre) : il montre toute l'inscription.
export async function renvoyerBillet(formData: FormData) {
  await exigerEquipe();
  const attendeeId = texte(formData, "attendeeId");
  const eventId = texte(formData, "eventId");
  const retour = retourListe(formData, eventId);
  const a = await prisma.attendee.findUnique({
    where: { id: attendeeId },
    include: { event: true },
  });
  if (!a || a.eventId !== eventId || a.statut === "a_valider") {
    redirectWithErreur(retour, "Participant introuvable.");
  }
  if (!a.code) redirectWithErreur(retour, `${a.nom} n’a pas de QR code.`);
  if (!ADRESSE.test(a.email)) {
    redirectWithErreur(retour, `${a.nom} n’a pas d’adresse e-mail.`);
  }

  const base = codeInscription(a.code);
  const membre = await prisma.registration.findFirst({
    where: { eventId, code: base },
    select: { id: true },
  });
  const chemin = membre
    ? `/membre/evenements/${eventId}`
    : a.code === base
      ? `/evenements/${eventId}/billet?${new URLSearchParams({ code: base })}`
      : null;
  envoyerBillets(
    a.event,
    [{ nom: a.nom, code: a.code }],
    a.email,
    chemin ? await urlPublique(chemin) : undefined,
  );
  redirectWithFlash(retour, `QR code renvoyé à ${a.email}`);
}

// Change le type de billet (Standard, VIP…). Le montant enregistré à l'inscription ne bouge
// pas : une différence de prix se règle à part.
export async function changerBillet(formData: FormData) {
  await exigerEquipe();
  const attendeeId = texte(formData, "attendeeId");
  const eventId = texte(formData, "eventId");
  const retour = retourListe(formData, eventId);
  const a = await prisma.attendee.findUnique({
    where: { id: attendeeId },
    include: { event: { select: { titre: true } } },
  });
  if (!a || a.eventId !== eventId || a.statut === "a_valider") {
    redirectWithErreur(retour, "Participant introuvable.");
  }
  const billet = await prisma.billetEvenement.findFirst({
    where: { id: texte(formData, "billet"), eventId },
    select: { id: true, nom: true, places: true, _count: PLACES_PRISES },
  });
  if (!billet) redirectWithErreur(retour, "Choisissez le billet.");
  if (billet.id === a.billetId) redirectWithFlash(retour, "Billet inchangé");
  if (billet.places !== null && billet._count.participants >= billet.places) {
    redirectWithErreur(retour, `Le billet « ${billet.nom} » est complet.`);
  }

  await prisma.$transaction([
    prisma.attendee.update({
      where: { id: a.id },
      data: { billetId: billet.id, billetNom: billet.nom },
    }),
    prisma.auditLog.create({
      data: {
        action: "billet_modifie",
        entite: "Event",
        entiteId: eventId,
        acteur: await acteurEquipe(),
        detail: `« ${a.event.titre} » · ${a.nom} · ${a.billetNom ?? "sans billet"} → ${billet.nom}.`,
      },
    }),
  ]);
  revalideTout();
  redirectWithFlash(retour, `${a.nom} : billet « ${billet.nom} »`);
}
