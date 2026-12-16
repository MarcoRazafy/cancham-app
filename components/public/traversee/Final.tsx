import Image from "next/image";
import { Compte } from "@/components/public/traversee/Compte";
import { COORDONNEES } from "@/lib/coordonnees";
import { fmtMoney } from "@/lib/format";
import {
  BOUTON_FERME,
  EVENEMENT,
  type Decompte,
  type EtatBilletterie,
} from "@/lib/traversee";

export function Final({
  prixPass,
  decompte,
  etat,
}: {
  prixPass: number;
  decompte: Decompte;
  etat: EtatBilletterie;
}) {
  return (
    <section className="plein final nuit">
      <Image src="/traversee/public.jpg" alt="" fill sizes="100vw" />
      <div className="wrap">
        <p className="ou">
          {EVENEMENT.dateLisible} · {EVENEMENT.lieuCourt} · Places limitées
        </p>
        <h2>
          Le {EVENEMENT.dateCourte}, <em>traversez avec nous.</em>
        </h2>
        <p className="rappel">
          Une journée pour faire affaire, une nuit pour célébrer 10 ans de pont
          entre le Canada et Madagascar.
        </p>
        <Compte decompte={decompte} />
        <div className="actions">
          {etat === "ouvert" ? (
            <a className="btn btn-rouge" href="#reserver" data-reserver>
              Réserver mon billet · {fmtMoney(prixPass)} →
            </a>
          ) : (
            <span className="btn btn-ferme">{BOUTON_FERME[etat]}</span>
          )}
        </div>
        <p className="joindre">
          {COORDONNEES.email} · {COORDONNEES.telephone}
        </p>
      </div>
    </section>
  );
}
