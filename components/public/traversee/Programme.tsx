import Image from "next/image";
import { EVENEMENT } from "@/lib/traversee";

const CARTES = [
  {
    photo: "accueil",
    alt: "Participants à l’accueil d’un événement CanCham",
    etiquette: "Forum",
    ton: "t-rouge",
    titre: "Forum entreprises et entrepreneurs",
    texte: "Optimiser la productivité d’une entreprise à l’ère du numérique.",
  },
  {
    photo: "pitch",
    alt: "Intervenante au micro lors d’une rencontre CanCham",
    etiquette: "Conférence",
    ton: "t-bleu",
    titre: "Écosystème de financement",
    texte: "Subventions, prêt bancaire, investissements.",
  },
  {
    photo: "reseau",
    alt: "Deux participantes échangent lors d’un événement CanCham",
    etiquette: "Canada",
    ton: "t-bleu",
    titre: "Cap sur le Canada",
    texte: "Entreprendre, immigrer, travailler et étudier au Canada.",
  },
];

const TEMPS_FORTS = [
  "Artistes",
  "Moment solidaire",
  "Business Pitch",
  "Tombola",
  "Direct Madagascar–Canada",
];

const TAILLES = "(max-width: 620px) 84px, (max-width: 980px) 50vw, 280px";

export function Programme() {
  return (
    <section className="sec prog" id="programme">
      <div className="wrap">
        <div className="tete">
          <div>
            <div className="sur">Au programme</div>
            <h2>
              Un billet. <em>Toute la journée.</em>
            </h2>
          </div>
          <p>
            Trois sessions en journée, puis le Gala. {EVENEMENT.dateLisible},{" "}
            {EVENEMENT.lieu}. Votre billet les ouvre toutes.
          </p>
        </div>
        <div className="rail" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="cartes">
          {CARTES.map((c) => (
            <article className="carte" key={c.titre}>
              <div className="vue">
                <Image
                  src={`/traversee/${c.photo}.jpg`}
                  alt={c.alt}
                  fill
                  sizes={TAILLES}
                />
                <span className={`tagc ${c.ton}`}>{c.etiquette}</span>
              </div>
              <div className="corps">
                <h3>{c.titre}</h3>
                <p>{c.texte}</p>
              </div>
            </article>
          ))}
          <article className="carte phare">
            <div className="vue">
              <Image
                src="/traversee/musique.jpg"
                alt="Musiciens et chanteuse lors d’une soirée CanCham"
                fill
                sizes={TAILLES}
              />
              <span className="tagc t-rouge">Événement phare</span>
            </div>
            <div className="corps">
              <h3>
                Gala du 10<sup>e</sup> anniversaire
              </h3>
              <div className="puces">
                {TEMPS_FORTS.map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
