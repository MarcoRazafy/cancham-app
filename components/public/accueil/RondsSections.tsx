"use client";

import { useEffect, useState } from "react";

const SECTIONS = [
  { id: "accueil", nom: "Accueil" },
  { id: "a-propos", nom: "Qui sommes-nous" },
  { id: "valeurs", nom: "Nos valeurs" },
  { id: "profils", nom: "Votre place chez nous" },
  { id: "avantages", nom: "Avantages membres" },
  { id: "services", nom: "De la rencontre à la vente" },
  { id: "adhesion", nom: "Adhésion" },
  { id: "evenements", nom: "Prochains rendez-vous" },
  { id: "actualites", nom: "Actualités" },
  { id: "conseil", nom: "Le Conseil" },
  { id: "newsletter", nom: "Newsletter" },
];

// Hauteur de l'en-tête collant
const ENTETE = 112;

export function RondsSections() {
  const [presentes, setPresentes] = useState(SECTIONS);
  const [visible, setVisible] = useState(false);
  const [actif, setActif] = useState<string | null>(null);

  useEffect(() => {
    let attente = false;
    const actualiser = () => {
      if (attente) return;
      attente = true;
      requestAnimationFrame(() => {
        attente = false;
        // Une section absente de la page (ex. actualités vides) est ignorée
        const trouvees = SECTIONS.filter((s) => document.getElementById(s.id));
        setPresentes((avant) =>
          avant.length === trouvees.length ? avant : trouvees,
        );
        const ids = trouvees.map((s) => s.id);
        if (!ids.length) return;
        setVisible(window.scrollY > window.innerHeight * 0.35);
        const repere = ENTETE + (window.innerHeight - ENTETE) * 0.4;
        let courant = ids[0];
        for (const id of ids) {
          const haut = document.getElementById(id)?.getBoundingClientRect().top;
          if (haut !== undefined && haut <= repere) courant = id;
        }
        const finDePage =
          window.innerHeight + window.scrollY >=
          document.documentElement.scrollHeight - 4;
        setActif(finDePage ? ids[ids.length - 1] : courant);
      });
    };
    actualiser();
    window.addEventListener("scroll", actualiser, { passive: true });
    window.addEventListener("resize", actualiser);
    return () => {
      window.removeEventListener("scroll", actualiser);
      window.removeEventListener("resize", actualiser);
    };
  }, []);

  const aller = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    const cible = document.getElementById(id);
    if (!cible) return;
    const reduit = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    window.scrollTo({
      top: cible.getBoundingClientRect().top + window.scrollY - ENTETE,
      behavior: reduit ? "auto" : "smooth",
    });
  };

  return (
    <nav
      className={`cc-ronds${visible ? " cc-visible" : ""}`}
      aria-label="Aller à une section"
    >
      {presentes.map((s) => (
        <a
          key={s.id}
          href={`#${s.id}`}
          data-nom={s.nom}
          aria-label={s.nom}
          aria-current={actif === s.id ? "true" : undefined}
          className={actif === s.id ? "cc-actif" : undefined}
          onClick={(e) => aller(e, s.id)}
        />
      ))}
    </nav>
  );
}
