"use client";

// Fenêtre ouverte par l’adresse (?op=, ?nouvelle=1, ?rapprocher=) : la
// fermer revient à l’adresse sans ce paramètre, et une action réussie
// redirige vers cette même adresse, ce qui la referme d’elle-même.

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, type ReactNode } from "react";
import { Modal } from "@/components/Modal";

const Fermer = createContext<() => void>(() => {});

/** Ferme la fenêtre courante (bouton Annuler, Fermer…) */
export const useFermerFenetre = () => useContext(Fermer);

export function FenetreUrl({
  titre,
  fermerVers,
  wide = false,
  largeur,
  children,
}: {
  titre: string;
  fermerVers: string;
  wide?: boolean;
  largeur?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const fermer = useCallback(
    () => router.replace(fermerVers, { scroll: false }),
    [router, fermerVers],
  );
  return (
    <Modal title={titre} ouvert onFermer={fermer} wide={wide} largeur={largeur}>
      {() => <Fermer.Provider value={fermer}>{children}</Fermer.Provider>}
    </Modal>
  );
}
