import { equivalentCad } from "@/lib/devises";
import Image from "next/image";
import { COORDONNEES } from "@/lib/coordonnees";
import { fmtMoney } from "@/lib/format";
import {
  EVENEMENT,
  LIENS,
  offreTable,
  BOUTON_FERME,
  phrasePlaces,
  type EtatBilletterie,
} from "@/lib/traversee";

export function Billet({
  prixPass,
  tauxCad = null,
  etat,
  restantes,
  afficherPlaces = true,
}: {
  prixPass: number;
  /** Taux Ar/$CA pour l'équivalent indicatif */
  tauxCad?: number | null;
  etat: EtatBilletterie;
  restantes: number;
  /** Nombre de places affiché sur la page publique (réglage de l'événement) */
  afficherPlaces?: boolean;
}) {
  const table = offreTable(prixPass);
  const cadPass = equivalentCad(prixPass, tauxCad);
  const cadTable = equivalentCad(table.prix, tauxCad);
  return (
    <section className="sec bil" id="billet">
      <div className="wrap">
        <div className="tete">
          <div>
            <div className="sur">Billetterie</div>
            <h2>
              Seul ou en équipe.
              <br />
              <em>Accès à tout.</em>
            </h2>
          </div>
          <p>
            Chaque place donne accès à la journée, au Gala, aux deux défis et à
            la plateforme des participants.
          </p>
        </div>
        <div className="offres">
          <div className="carte offre">
            <div className="tetep">
              <div>
                <small>Billet individuel</small>
                <div className="prix">
                  {prixPass.toLocaleString("fr-FR")}
                  <span>Ar</span>
                </div>
                {cadPass ? <div className="prix-cad">{cadPass}</div> : null}
              </div>
              <p>Par personne</p>
            </div>
            <div className="corpsp">
              <ul>
                <li>
                  <span>
                    <b>Forum</b> entreprises et entrepreneurs
                  </span>
                </li>
                <li>
                  <span>
                    <b>Écosystème</b> de financement
                  </span>
                </li>
                <li>
                  <span>
                    <b>Cap sur le Canada</b>
                  </span>
                </li>
                <li>
                  <span>
                    <b>Gala</b> du 10<sup>e</sup> anniversaire
                  </span>
                </li>
                <li>
                  <span>
                    <b>Les deux défis</b> : MECC 2027 et{" "}
                    {fmtMoney(EVENEMENT.lotTombola)}
                  </span>
                </li>
                <li>
                  <span>
                    <b>La plateforme</b> des participants
                  </span>
                </li>
              </ul>
              {etat === "ouvert" ? (
                <a className="btn" href="#reserver" data-reserver>
                  Réserver mon billet →
                </a>
              ) : (
                <span className="btn btn-ferme">{BOUTON_FERME[etat]}</span>
              )}
            </div>
          </div>
          <div className="carte offre offre-table">
            <div className="tetep">
              <div>
                <small>Table de {table.places} personnes</small>
                <div className="prix">
                  {table.prix.toLocaleString("fr-FR")}
                  <span>Ar</span>
                </div>
                {cadTable ? <div className="prix-cad">{cadTable}</div> : null}
              </div>
              <p>
                {table.economie > 0 ? (
                  <span className="eco">
                    {fmtMoney(table.economie)} d’économie
                  </span>
                ) : null}
                soit {fmtMoney(table.parPersonne)} par personne
              </p>
            </div>
            <div className="corpsp">
              <ul>
                <li>
                  <span>
                    <b>{table.places} places</b> avec accès complet
                  </span>
                </li>
                <li>
                  <span>
                    <b>Une table</b> réunie au Gala
                  </span>
                </li>
                <li>
                  <span>
                    <b>Votre équipe</b>, vos clients, vos partenaires
                  </span>
                </li>
                <li>
                  <span>
                    <b>Les deux défis</b> pour chaque invité
                  </span>
                </li>
              </ul>
              <a className="btn btn-nuit" href={LIENS.table}>
                Réserver une table →
              </a>
            </div>
          </div>
        </div>
        <div className="infos-bil">
          <Image
            src="/traversee/accueil.jpg"
            alt=""
            fill
            sizes="(max-width: 1240px) 100vw, 1160px"
          />
          <div className="lim">
            <small>Places limitées</small>
            <h3>La salle du Carlton fixe la limite.</h3>
            <p>{phrasePlaces(etat, restantes, afficherPlaces)}</p>
          </div>
          <div className="pratique">
            <span>
              Paiement : MVola, Orange Money, Airtel Money, carte bancaire ou
              virement.
            </span>
            <span>
              Questions :{" "}
              <a href={`mailto:${COORDONNEES.email}`}>{COORDONNEES.email}</a> ·{" "}
              {COORDONNEES.telephone}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
