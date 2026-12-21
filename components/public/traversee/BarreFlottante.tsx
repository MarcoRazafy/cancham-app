"use client";

import { useEffect, useState } from "react";
import { fmtMoney } from "@/lib/format";
import { EVENEMENT } from "@/lib/traversee";

// Barre « Réserver » : elle apparaît une fois le héros passé et s'efface devant la section Billet et l'appel final,
// qui portent déjà leur propre bouton.
export function BarreFlottante({ prixPass }: { prixPass: number }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let image = 0;
    const evaluer = () => {
      image = 0;
      const hauteur = window.innerHeight;
      const devant = (sel: string) => {
        const el = document.querySelector(sel);
        if (!el) return false;
        const b = el.getBoundingClientRect();
        return b.top < hauteur && b.bottom > 0;
      };
      setVisible(
        window.scrollY > hauteur * 0.8 &&
          !devant("#billet") &&
          !devant(".page-traversee .final"),
      );
    };
    const planifier = () => {
      if (!image) image = requestAnimationFrame(evaluer);
    };
    evaluer();
    window.addEventListener("scroll", planifier, { passive: true });
    window.addEventListener("resize", planifier);
    return () => {
      cancelAnimationFrame(image);
      window.removeEventListener("scroll", planifier);
      window.removeEventListener("resize", planifier);
    };
  }, []);

  return (
    <div
      className={`flottante${visible ? " visible" : ""}`}
      aria-hidden={!visible}
    >
      <div className="texte">
        <b>
          {EVENEMENT.nom} · {EVENEMENT.dateCourte} · {EVENEMENT.lieuCourt}
        </b>
        <small>Un billet pour toute la journée · places limitées</small>
      </div>
      <a
        className="btn btn-rouge"
        href="#reserver"
        data-reserver
        tabIndex={visible ? 0 : -1}
      >
        Réserver · {fmtMoney(prixPass)}
      </a>
    </div>
  );
}
