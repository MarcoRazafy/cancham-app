"use client";

import { X } from "lucide-react";
import { useId, useRef } from "react";
import { COORDONNEES, chiffres } from "@/lib/coordonnees";
import { EVENEMENT, LIENS } from "@/lib/traversee";

const MESSAGE = `Bonjour, je souhaite réserver une table de ${EVENEMENT.placesTable} personnes pour ${EVENEMENT.nom}.`;

// Un message part sur WhatsApp quand la Chambre a un numéro WhatsApp, sinon par SMS.
const LIEN_MESSAGE = COORDONNEES.whatsapp
  ? `https://wa.me/${chiffres(COORDONNEES.whatsapp)}?text=${encodeURIComponent(MESSAGE)}`
  : `sms:+${chiffres(COORDONNEES.telephone)}?body=${encodeURIComponent(MESSAGE)}`;

/* Logos des applications, dessinés comme sur un téléphone */
function LogoTelephone() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden>
      <defs>
        <linearGradient id="logo-tel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5df777" />
          <stop offset="1" stopColor="#0bbd2a" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="11" fill="url(#logo-tel)" />
      <path
        transform="translate(10 10) scale(1.17)"
        fill="#fff"
        d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2Z"
      />
    </svg>
  );
}

function LogoWhatsApp() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden>
      <rect width="48" height="48" rx="11" fill="#25d366" />
      <path
        transform="translate(10 10) scale(1.17)"
        fill="#fff"
        d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.47-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.42.25-.69.25-1.29.18-1.41-.08-.13-.28-.2-.57-.35Zm-5.42 7.4h-.01a9.87 9.87 0 0 1-5.03-1.37l-.36-.22-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88Zm8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.17-3.48-8.42Z"
      />
    </svg>
  );
}

function LogoMail() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden>
      <defs>
        <linearGradient id="logo-mail" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1ad6ff" />
          <stop offset="1" stopColor="#1e5bef" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="11" fill="url(#logo-mail)" />
      <rect x="9" y="14" width="30" height="21" rx="3" fill="#fff" />
      <path d="M10 16.2 24 26.5l14-10.3" fill="none" stroke="#1e7bf3" strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
}

const CHOIX = [
  { logo: LogoTelephone, titre: "Appeler", detail: COORDONNEES.telephone, href: `tel:+${chiffres(COORDONNEES.telephone)}` },
  {
    logo: LogoWhatsApp,
    titre: "Envoyer un message",
    detail: COORDONNEES.whatsapp ? "Sur WhatsApp, message déjà rédigé" : "Par SMS, message déjà rédigé",
    href: LIEN_MESSAGE,
    externe: Boolean(COORDONNEES.whatsapp),
  },
  { logo: LogoMail, titre: "Envoyer un e-mail", detail: COORDONNEES.email, href: LIENS.table },
];

/** « Contactez-nous » pour réserver une table : une fenêtre pour appeler, écrire un message ou un e-mail. */
export function ContactTable() {
  const fenetre = useRef<HTMLDialogElement>(null);
  const titre = useId();
  const fermer = () => fenetre.current?.close();

  return (
    <>
      <button type="button" className="btn btn-nuit" aria-haspopup="dialog" onClick={() => fenetre.current?.showModal()}>
        Contactez-nous · {COORDONNEES.telephone.replace(/ /g, "\u00a0")}
      </button>
      <dialog
        ref={fenetre}
        className="contact-fenetre"
        aria-labelledby={titre}
        onClick={(e) => {
          // Un clic sur le fond (hors de la boîte) ferme la fenêtre
          if (e.target === e.currentTarget) fermer();
        }}
      >
        <div className="contact-boite">
          <button type="button" className="contact-fermer" aria-label="Fermer" onClick={fermer}>
            <X size={20} aria-hidden />
          </button>
          <p className="contact-sur">Table de {EVENEMENT.placesTable} personnes</p>
          <h3 id={titre}>Réservons votre table</h3>
          <p className="contact-intro">Choisissez comment joindre l’équipe de la CanCham.</p>
          <div className="contact-choix">
            {CHOIX.map(({ logo: Logo, titre: t, detail, href, externe }) => (
              <a key={t} href={href} className="contact-ligne" onClick={fermer} {...(externe ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                <span className="contact-logo">
                  <Logo />
                </span>
                <span className="contact-texte">
                  <strong>{t}</strong>
                  <small>{detail}</small>
                </span>
              </a>
            ))}
          </div>
        </div>
      </dialog>
    </>
  );
}
