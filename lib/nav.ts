import type { Space, User } from "@/lib/types";

export interface NavItem {
  href: string;
  label: string;
  icon: string;
  /** Actif seulement sur cette adresse exacte, pas sur ses sous-pages */
  exact?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_MEMBRE: NavGroup[] = [
  {
    label: "Espace membre",
    items: [
      { href: "/membre", label: "Vue d’ensemble", icon: "home" },
      { href: "/membre/annuaire", label: "Annuaire", icon: "users" },
      { href: "/membre/evenements", label: "Événements", icon: "calendar" },
      { href: "/membre/agenda", label: "Agenda", icon: "agenda" },
      {
        href: "/membre/rendez-vous",
        label: "Rendez-vous",
        icon: "rendezvous",
      },
      { href: "/membre/actualites", label: "Actualités", icon: "news" },
      { href: "/membre/messagerie", label: "Messagerie", icon: "chat" },
      { href: "/membre/ressources", label: "Ressources", icon: "folder" },
      {
        href: "/membre/offres-cancham",
        label: "Services CanCham",
        icon: "briefcase",
      },
    ],
  },
  {
    label: "",
    items: [
      { href: "/membre/profil", label: "Mon entreprise", icon: "building" },
      {
        href: "/membre/cotisations",
        label: "Cotisations & factures",
        icon: "card",
      },
    ],
  },
  {
    label: "",
    items: [
      {
        href: "/membre/aide",
        label: "Besoin d’aide ?",
        icon: "help",
      },
      {
        href: "/membre/contact",
        label: "Contacter l’équipe",
        icon: "support",
      },
    ],
  },
];

export const NAV_ADMIN: NavGroup[] = [
  {
    label: "Pilotage",
    items: [
      { href: "/admin", label: "Tableau de bord", icon: "gauge" },
      { href: "/admin/journal", label: "Journal d’activité", icon: "history" },
      { href: "/admin/equipe", label: "Équipe & accès", icon: "shield" },
    ],
  },
  {
    label: "Adhérents",
    items: [
      { href: "/admin/membres", label: "Membres", icon: "users" },
      { href: "/admin/annuaire", label: "Annuaire", icon: "annuaire" },
    ],
  },
  {
    label: "Programme",
    items: [
      { href: "/admin/evenements", label: "Événements", icon: "calendar" },
      { href: "/admin/agenda", label: "Agenda", icon: "agenda" },
      { href: "/admin/rendez-vous", label: "Rendez-vous", icon: "rendezvous" },
      { href: "/admin/actualites", label: "Actualités", icon: "news" },
      { href: "/admin/ressources", label: "Ressources", icon: "folder" },
      {
        href: "/admin/offres-cancham",
        label: "Services CanCham",
        icon: "briefcase",
      },
    ],
  },
  {
    label: "Communication",
    items: [
      { href: "/admin/messagerie", label: "Messagerie", icon: "chat" },
      { href: "/admin/newsletter", label: "Newsletter", icon: "newsletter" },
      {
        href: "/admin/confirmation-inscription",
        label: "Confirmation d’inscription",
        icon: "newsletter",
      },
      { href: "/admin/contacts", label: "Contacts", icon: "contacts" },
      { href: "/admin/etiquettes", label: "Tags", icon: "tag" },
    ],
  },
  {
    label: "Facturation",
    items: [
      { href: "/admin/paiements", label: "Paiements & factures", icon: "card" },
      {
        href: "/admin/reglements",
        label: "Règlements annoncés",
        icon: "card",
      },
    ],
  },
];

/** Module de comptabilité (toute l’équipe ; droits selon le profil comptable) */
export const NAV_COMPTA: NavGroup = {
  label: "Comptabilité",
  items: [
    {
      href: "/admin/comptabilite",
      label: "Tableau de bord",
      icon: "calculator",
      exact: true,
    },
    {
      href: "/admin/comptabilite/operations",
      label: "Opérations",
      icon: "operations",
    },
    {
      href: "/admin/comptabilite/tiers",
      label: "Membres & prestataires",
      icon: "tiers",
    },
    {
      href: "/admin/comptabilite/rapports",
      label: "Rapports & remise",
      icon: "rapports",
    },
    {
      href: "/admin/comptabilite/reglages",
      label: "Réglages",
      icon: "reglages",
    },
  ],
};

/** Menu du back-office : la comptabilité est ouverte à toute l’équipe */
export function navAdminPour(user: Pick<User, "profilCompta">): NavGroup[] {
  return user.profilCompta ? [...NAV_ADMIN, NAV_COMPTA] : NAV_ADMIN;
}

export function navFor(space: Space): NavGroup[] {
  return space === "admin" ? NAV_ADMIN : NAV_MEMBRE;
}

export const TITLES: Record<string, [string, string]> = {
  "/membre": ["Espace membre", "Vue d’ensemble"],
  "/membre/recherche": ["Espace membre", "Recherche"],
  "/membre/profil": ["Espace membre", "Mon entreprise"],
  "/membre/cotisations": ["Espace membre", "Cotisations & factures"],
  "/membre/offres-cancham": ["Espace membre", "Services CanCham"],
  "/membre/annuaire": ["Espace membre", "Annuaire"],
  "/membre/evenements": ["Espace membre", "Événements"],
  "/membre/agenda": ["Espace membre", "Agenda"],
  "/membre/rendez-vous": ["Espace membre", "Rendez-vous"],
  "/membre/actualites": ["Espace membre", "Actualités"],
  "/membre/messagerie": ["Espace membre", "Messagerie"],
  "/membre/ressources": ["Espace membre", "Ressources"],
  "/membre/contact": ["Espace membre", "Contacter l’équipe"],
  "/membre/aide": ["Espace membre", "Besoin d’aide ?"],
  "/admin": ["Back-office", "Tableau de bord"],
  "/admin/recherche": ["Back-office", "Recherche"],
  "/admin/journal": ["Back-office", "Journal d’activité"],
  "/admin/equipe": ["Back-office", "Équipe & accès"],
  "/admin/profil": ["Back-office", "Mon profil"],
  "/admin/membres": ["Back-office", "Membres"],
  "/admin/annuaire": ["Back-office", "Annuaire"],
  "/admin/evenements": ["Back-office", "Événements"],
  "/admin/agenda": ["Back-office", "Agenda"],
  "/admin/rendez-vous": ["Back-office", "Rendez-vous"],
  "/admin/paiements": ["Back-office", "Paiements & factures"],
  "/admin/reglements": ["Back-office", "Règlements annoncés"],
  "/admin/reglements/coordonnees": ["Back-office", "Coordonnées de paiement"],
  "/membre/cotisations/payer": ["Espace membre", "Régler"],
  "/admin/offres-cancham": ["Back-office", "Services CanCham"],
  "/admin/messagerie": ["Back-office", "Messagerie"],
  "/admin/newsletter": ["Back-office", "Newsletter"],
  "/admin/confirmation-inscription": ["Back-office", "Confirmation d’inscription"],
  "/admin/contacts": ["Back-office", "Contacts"],
  "/admin/etiquettes": ["Back-office", "Tags"],
  "/admin/actualites": ["Back-office", "Actualités"],
  "/admin/ressources": ["Back-office", "Ressources"],
  "/admin/comptabilite": ["Comptabilité", "Tableau de bord"],
  "/admin/comptabilite/operations": ["Comptabilité", "Opérations"],
  "/admin/comptabilite/tiers": ["Comptabilité", "Membres & prestataires"],
  "/admin/comptabilite/rapports": ["Comptabilité", "Rapports & remise"],
  "/admin/comptabilite/reglages": ["Comptabilité", "Réglages"],
};

export function titrePour(
  chemin: string,
  defaut: [string, string],
): [string, string] {
  if (TITLES[chemin]) return TITLES[chemin];
  const cle = Object.keys(TITLES)
    .filter((k) => chemin.startsWith(`${k}/`))
    .sort((a, b) => b.length - a.length)[0];
  return cle ? TITLES[cle] : defaut;
}
