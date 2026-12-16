"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Plus, X } from "lucide-react";
import {
  ChoixBillet,
  premierBilletLibre,
} from "@/components/forms/ChoixBillet";
import { inscriptionPublique } from "@/lib/actions/events";
import { REPRESENTANTS_MAX, type Billet } from "@/lib/billets-evenement";
import { COORDONNEES } from "@/lib/coordonnees";
import { suffixeCad } from "@/lib/devises";
import { fmtMoney } from "@/lib/format";
import { EVENEMENT } from "@/lib/traversee";

const ANCRE = "#reserver";
// Attribut pattern (drapeau v) : 6 à 30 caractères parmi + chiffres espaces ( ) . -, dont 6 chiffres
const MOTIF_TELEPHONE = String.raw`(?=(?:[^0-9]*[0-9]){6})[+0-9\s\(\)\.\-]{6,30}`;

export interface Billetterie {
  id: string;
  billets: Billet[];
  /** Places encore libres dans l'événement */
  restantes: number;
  /** Billets payants réglables en ligne (montant suffisant, moyen de paiement actif) */
  enLigne: string[];
}

function Envoi({ payant, bloque }: { payant: boolean; bloque: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className="btn btn-rouge reservation-envoi"
      disabled={pending || bloque}
    >
      {pending
        ? "Un instant…"
        : payant
          ? "Continuer vers le paiement →"
          : "Confirmer mon inscription →"}
    </button>
  );
}

// Inscription à l'événement du gala dans CanCham Connect : le visiteur passe ensuite
// au paiement, puis reçoit un QR code par participant, comme pour les autres événements.
export function Reservation({
  billetterie,
  tauxCad = null,
}: {
  billetterie: Billetterie;
  tauxCad?: number | null;
}) {
  const fenetre = useRef<HTMLDialogElement>(null);
  const [billet, setBillet] = useState(() =>
    premierBilletLibre(billetterie.billets),
  );
  const [personnes, setPersonnes] = useState<number[]>([0]);
  const prochaine = useRef(1);
  // Participant dont le champ reçoit le focus après un ajout ou un retrait
  const aFocaliser = useRef<number | null>(null);

  useEffect(() => {
    const cle = aFocaliser.current;
    if (cle === null) return;
    aFocaliser.current = null;
    fenetre.current
      ?.querySelector<HTMLInputElement>(`[data-personne="${cle}"] input`)
      ?.focus();
  }, [personnes]);

  const ajouter = () => {
    const cle = prochaine.current++;
    aFocaliser.current = cle;
    setPersonnes((l) => [...l, cle]);
  };

  const retirer = (cle: number) => {
    const i = personnes.indexOf(cle);
    aFocaliser.current = personnes[i - 1] ?? null;
    setPersonnes((l) => l.filter((k) => k !== cle));
  };

  useEffect(() => {
    const ouvrir = () => {
      const d = fenetre.current;
      if (!d || d.open) return;
      d.showModal();
      d.querySelector<HTMLInputElement>("input:not([type=hidden])")?.focus();
    };
    const auClic = (e: MouseEvent) => {
      const cible = e.target instanceof Element ? e.target : null;
      if (!cible?.closest("[data-reserver]")) return;
      e.preventDefault();
      ouvrir();
    };
    document.addEventListener("click", auClic);
    if (window.location.hash === ANCRE) ouvrir();
    return () => document.removeEventListener("click", auClic);
  }, []);

  const fermer = () => fenetre.current?.close();

  const auFermer = () => {
    if (window.location.hash === ANCRE) {
      history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search,
      );
    }
  };

  const prix = billet?.prix ?? 0;
  const payant = prix > 0;
  // Un billet payant se règle uniquement en ligne : sans paiement en ligne, pas d'inscription
  const bloque =
    !billet || (payant && !billetterie.enLigne.includes(billet.id));
  const plafond = Math.max(
    1,
    Math.min(
      REPRESENTANTS_MAX,
      billetterie.restantes,
      billet?.restantes ?? REPRESENTANTS_MAX,
    ),
  );
  const plusieursBillets = billetterie.billets.length > 1;
  const total = prix * personnes.length;

  return (
    <dialog
      ref={fenetre}
      className="reservation"
      aria-labelledby="reservation-titre"
      onClose={auFermer}
      onClick={(e) => {
        if (e.target === e.currentTarget) fermer();
      }}
    >
      <div className="reservation-boite">
        <button
          type="button"
          className="reservation-fermer"
          aria-label="Fermer"
          onClick={fermer}
        >
          <X size={18} aria-hidden />
        </button>
        <p className="reservation-sur">
          {EVENEMENT.nom} · {EVENEMENT.dateCourte} · {EVENEMENT.lieuCourt}
        </p>
        <h2 id="reservation-titre">Réserver mon billet</h2>
        <p className="reservation-intro">
          Vos coordonnées, puis le paiement en ligne.{" "}
          {payant ? (
            <>
              Billet{plusieursBillets && billet ? ` ${billet.nom}` : ""} :{" "}
              {fmtMoney(prix)}
              {suffixeCad(prix, tauxCad)} par personne.
            </>
          ) : (
            "Inscription gratuite."
          )}
        </p>

        <form action={inscriptionPublique}>
          <input type="hidden" name="eventId" value={billetterie.id} />
          <input type="hidden" name="retour" value="/la-traversee" />
          {plusieursBillets ? (
            <div className="reservation-billets">
              <ChoixBillet
                billets={billetterie.billets}
                onChoix={setBillet}
                tauxCad={tauxCad}
              />
            </div>
          ) : (
            <ChoixBillet billets={billetterie.billets} />
          )}

          <div className="reservation-grille">
            <label className="reservation-champ reservation-large">
              <span>Entreprise</span>
              <input
                name="entreprise"
                type="text"
                required
                maxLength={120}
                autoComplete="organization"
                placeholder="Ou N/A à titre personnel"
              />
            </label>
          </div>

          <fieldset className="reservation-personnes">
            <legend>
              Participants <small>un QR code chacun, {plafond} au plus</small>
            </legend>
            {personnes.map((cle, i) => (
              <div
                key={cle}
                className="reservation-personne"
                data-personne={cle}
              >
                <label className="reservation-champ">
                  <span>Participant {i + 1}</span>
                  <input
                    name="representant"
                    type="text"
                    required
                    maxLength={80}
                    autoComplete={i === 0 ? "name" : "off"}
                    placeholder="Prénom et nom"
                  />
                </label>
                {i > 0 ? (
                  <button
                    type="button"
                    className="reservation-retirer"
                    aria-label={`Retirer le participant ${i + 1}`}
                    onClick={() => retirer(cle)}
                  >
                    <X size={16} aria-hidden />
                  </button>
                ) : null}
              </div>
            ))}
            {personnes.length < plafond ? (
              <button
                type="button"
                className="reservation-ajouter"
                onClick={ajouter}
              >
                <Plus size={16} aria-hidden /> Ajouter un participant
              </button>
            ) : null}
          </fieldset>

          <div className="reservation-grille">
            <label className="reservation-champ">
              <span>Adresse e-mail</span>
              <input
                name="email"
                type="email"
                inputMode="email"
                required
                maxLength={120}
                autoComplete="email"
                placeholder="vous@entreprise.mg"
              />
            </label>
            <label className="reservation-champ">
              <span>Téléphone</span>
              <input
                name="telephone"
                type="tel"
                inputMode="tel"
                required
                maxLength={24}
                // Même règle que telephoneValide : au moins 6 chiffres, vérifiée avant l'envoi
                pattern={MOTIF_TELEPHONE}
                title="Au moins 6 chiffres, par exemple +261 34 12 345 67"
                autoComplete="tel"
                placeholder="+261 34 12 345 67"
              />
            </label>
          </div>

          {payant ? (
            <p className="reservation-total">
              <span>
                Total · {personnes.length} billet
                {personnes.length > 1 ? "s" : ""}
              </span>
              <b>
                {fmtMoney(total)}
                <small>{suffixeCad(total, tauxCad)}</small>
              </b>
            </p>
          ) : null}

          {bloque && billet ? (
            <p className="reservation-alerte" role="status">
              Le paiement en ligne est momentanément indisponible. Écrivez-nous
              à <a href={`mailto:${COORDONNEES.email}`}>{COORDONNEES.email}</a>{" "}
              pour réserver.
            </p>
          ) : null}

          <Envoi payant={payant} bloque={bloque} />
          <p className="reservation-mention">
            Les QR codes de chaque participant arrivent à cette adresse
            {payant ? " dès le paiement confirmé" : ""}.
          </p>
        </form>
      </div>
    </dialog>
  );
}
