import Image from "next/image";
import { fmtMoney } from "@/lib/format";
import { EVENEMENT } from "@/lib/traversee";

const LOTS = [
  {
    photo: "pitch",
    alt: "Intervenante au micro lors d’une rencontre CanCham",
    defi: "Défi 1 · Pitch MECC 2027",
    lot: "Un mois au Canada",
    texte:
      "Tous frais payés : vol, hébergement, transport et repas. Finale du Business Pitch au Gala.",
  },
  {
    photo: "reseau",
    alt: "Deux participantes échangent lors d’un événement CanCham",
    defi: "Défi 2 · Tombola « J’y serai »",
    lot: fmtMoney(EVENEMENT.lotTombola),
    texte: "L’équivalent de 1 000 CAD, par tirage au sort pendant le Gala.",
  },
];

const ETAPES = [
  `Inscrivez-vous à ${EVENEMENT.nom}.`,
  "Remplissez votre profil sur la plateforme.",
  "Suivez le guide pour être éligible.",
];

export function Defis() {
  return (
    <section className="sec sombre defis" id="defis">
      <div className="wrap">
        <div className="tete">
          <div>
            <div className="sur">Deux défis</div>
            <h2>
              Venez pour le réseau.
              <br />
              Repartez avec un lot.
            </h2>
          </div>
          <p>
            Deux lots se jouent entre les participants de {EVENEMENT.nom}. Ils
            sont remis pendant le Gala.
          </p>
        </div>
        <div className="lotsc">
          {LOTS.map((l) => (
            <article className="lotc" key={l.defi}>
              <Image
                src={`/traversee/${l.photo}.jpg`}
                alt={l.alt}
                fill
                sizes="(max-width: 620px) 92vw, 570px"
              />
              <span className="pill">{l.defi}</span>
              <h3>{l.lot}</h3>
              <p>{l.texte}</p>
            </article>
          ))}
        </div>
        <div className="pas">
          {ETAPES.map((e, i) => (
            <div key={e}>
              <i>{i + 1}</i>
              {e}
            </div>
          ))}
          <a className="btn" href="#billet">
            Réserver pour participer →
          </a>
        </div>
      </div>
    </section>
  );
}
