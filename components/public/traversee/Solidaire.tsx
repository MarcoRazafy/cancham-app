import Image from "next/image";

const CHIFFRES = [
  { valeur: "50", texte: "mères célibataires accompagnées en 2027" },
  { valeur: "20 M Ar", texte: "à collecter pendant la soirée" },
  { valeur: "ODD 5 & 8", texte: "égalité des sexes, travail décent" },
];

const PHOTOS: { src: string; alt: string; legende: string }[] = [];

function Chiffres() {
  return (
    <div className="chif">
      {CHIFFRES.map((c) => (
        <div className="carte" key={c.valeur}>
          <b>{c.valeur}</b>
          <span>{c.texte}</span>
        </div>
      ))}
    </div>
  );
}

function Association() {
  return (
    <div className="assoc">
      <small>Projet FANILO · Femmes d’Avenir</small>
      <b>Hope for a Better Life</b>
    </div>
  );
}

export function Solidaire() {
  const avecPhotos = PHOTOS.length === 3;
  return (
    <section className="sec brume solid" id="solidaire">
      <div className="wrap grille">
        <div className="txt">
          <div className="sur">Engagement solidaire</div>
          <h2>
            Une soirée de fête, <em>un geste qui compte.</em>
          </h2>
          <p>
            Le Gala soutient <b>FANILO – Femmes d’Avenir</b>, porté à
            Antananarivo par l’association Hope for a Better Life : formation en
            entrepreneuriat et en gestion, plans d’affaires, kits de démarrage
            et suivi des activités de mères célibataires. Les fonds sont suivis
            sur une ligne comptable distincte, avec un rapport d’impact six mois
            après le Gala.
          </p>
          {avecPhotos ? <Chiffres /> : null}
        </div>
        {avecPhotos ? (
          <div className="mosaique">
            {PHOTOS.map((p, i) => (
              <figure className={`m${i + 1}`} key={p.src}>
                <Image
                  src={p.src}
                  alt={p.alt}
                  fill
                  sizes="(max-width: 980px) 55vw, 340px"
                />
                <figcaption>{p.legende}</figcaption>
              </figure>
            ))}
            <Association />
          </div>
        ) : (
          <div className="repere-solidaire">
            <Association />
            <Chiffres />
          </div>
        )}
      </div>
    </section>
  );
}
