import Image from "next/image";
import { CalendarDays, Gift, MapPin, Ticket } from "lucide-react";
import { Compte } from "@/components/public/traversee/Compte";
import { fmtMoney } from "@/lib/format";
import {
  EVENEMENT,
  type Decompte,
  BOUTON_FERME,
  type EtatBilletterie,
} from "@/lib/traversee";

const FONDS = ["accueil", "pitch", "reseau", "musique"] as const;

const APPUIS = [
  {
    titre: "Sous le parrainage de",
    organismes: [
      { nom: "Président de la HCC", suite: "Haute Cour Constitutionnelle" },
      { nom: "Ministère du Commerce", suite: "et de la Consommation" },
      { nom: "Ministère du Tourisme", suite: "et de l’Artisanat" },
    ],
  },
  {
    titre: "Avec le soutien de",
    organismes: [
      { nom: "Haut-Commissariat du Canada", suite: "en Afrique du Sud" },
      { nom: "Projet PIC3", suite: "Croissance inclusive" },
    ],
  },
];

export function Hero({
  prixPass,
  decompte,
  etat,
}: {
  prixPass: number;
  decompte: Decompte;
  etat: EtatBilletterie;
}) {
  return (
    <section className="hero" id="hero">
      <div className="fonds" data-fonds aria-hidden="true">
        {FONDS.map((nom, i) => (
          <Image
            key={nom}
            src={`/traversee/${nom}.jpg`}
            alt=""
            fill
            sizes="100vw"
            priority={i === 0}
            className={i === 0 ? "actif" : undefined}
          />
        ))}
      </div>
      <i className="lueur a" />
      <i className="lueur b" />

      <div className="wrap hp">
        <div className="hp-card">
          <p className="hp-label">Sous le haut patronage de</p>
          <p className="hp-nom">
            la Présidence de la Refondation{" "}
            <span>de la République de Madagascar</span>
          </p>
        </div>
      </div>

      <div className="main">
        <div className="wrap">
          <div className="grid">
            <div>
              <p className="eyebrow">Gala des 10 ans · {EVENEMENT.nom}</p>
              <h1>
                Une journée pour <br />
                voir plus grand.{" "}
                <span className="l2">
                  <span className="g">Une nuit pour</span>{" "}
                  <span className="r">fêter</span>
                  <Image
                    className="dix"
                    src="/marque/10-ans-or.png"
                    alt=" 10 ans"
                    width={2115}
                    height={744}
                    quality={90}
                    sizes="220px"
                    priority
                  />
                </span>
              </h1>
              <p className="lead">
                <b>Forum, financement, Cap sur le Canada.</b> Une journée avec
                dirigeants, entrepreneurs, institutions et bailleurs, puis le
                Gala des 10 ans.
              </p>
              <div className="meta">
                <span>
                  <CalendarDays aria-hidden="true" />
                  {EVENEMENT.dateLisible}
                </span>
                <span>
                  <MapPin aria-hidden="true" />
                  {EVENEMENT.lieu}
                </span>
                <span>
                  <Ticket aria-hidden="true" />
                  Places limitées
                </span>
              </div>
              <div className="cta-row">
                <a className="btn" href="#billet">
                  {etat === "ouvert"
                    ? `Réserver mon billet · ${fmtMoney(prixPass)} →`
                    : `${BOUTON_FERME[etat]} →`}
                </a>
                <Compte
                  className="count"
                  decompte={decompte}
                  libelle="Temps restant avant le Gala"
                />
              </div>
            </div>
            <aside className="prize" aria-label="À gagner">
              <p className="etiq">
                <Gift aria-hidden="true" />
                <span>À gagner</span>
              </p>
              <div className="lots">
                <div className="lot">
                  <span className="n">01</span>
                  <div>
                    <div className="lot-titre">
                      <em>Un mois au Canada</em>, tout inclus
                    </div>
                    <p>pour le lauréat du Pitch MECC 2027</p>
                  </div>
                </div>
                <div className="lot">
                  <span className="n">02</span>
                  <div>
                    <div className="lot-titre">
                      <em>{fmtMoney(EVENEMENT.lotTombola)}</em> à la tombola
                    </div>
                    <p>l’équivalent de 1 000 CAD</p>
                  </div>
                </div>
              </div>
              <a className="voir-defis" href="#defis">
                Voir les défis →
              </a>
            </aside>
          </div>
        </div>
      </div>

      <div className="honneur">
        <div className="wrap">
          {APPUIS.map((a) => (
            <div className="tier" key={a.titre}>
              <p className="tier-titre">{a.titre}</p>
              <div className="orgs">
                {a.organismes.map((o) => (
                  <p className="org" key={o.nom}>
                    <b>{o.nom}</b> <span>{o.suite}</span>
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
