const CHIFFRES = [
  { valeur: "+100", texte: "entreprises dans le réseau" },
  { valeur: "16", texte: "secteurs représentés" },
  { valeur: "7", texte: "grandes villes au Canada" },
  {
    valeur: "+17 M CAD",
    texte: "de ventes et d’intentions d’achat depuis 2017",
  },
  { valeur: "100+", texte: "entrepreneurs malgaches accompagnés" },
  {
    valeur: "9",
    texte: "éditions de la Mission économique et commerciale au Canada (MECC)",
  },
];

const CAP_2027 = [
  { nom: "MCM 2027", texte: "Mission canadienne à Madagascar" },
  { nom: "MECC 10", texte: "SIAL Toronto, mai 2027" },
  { nom: "MECC 11", texte: "SITV 2027, MTL Connecte 2027" },
];

export function DixAns() {
  return (
    <section className="sec vertsec" id="cancham">
      <div className="wrap">
        <div className="tete">
          <div>
            <div className="sur">Dix ans de pont</div>
            <h2>
              Canada × Madagascar, <em>depuis 2016.</em>
            </h2>
          </div>
          <p>
            La Chambre de Commerce et de Coopération Canada–Madagascar réunit
            dirigeants, entrepreneurs et institutions pour ouvrir de vraies
            portes entre nos deux pays.
          </p>
        </div>
        <div className="stats">
          {CHIFFRES.map((c) => (
            <div className="carte" key={c.texte}>
              <b>{c.valeur}</b>
              <span>{c.texte}</span>
            </div>
          ))}
        </div>
        <div className="cap">
          <div className="lbl">Cap 2027</div>
          {CAP_2027.map((c) => (
            <div key={c.nom}>
              <b>{c.nom}</b>
              <span>{c.texte}</span>
            </div>
          ))}
        </div>
        <p className="avec">
          Ils travaillent avec nous :{" "}
          <b>Chambre de commerce du Montréal métropolitain (CCMM)</b> ·{" "}
          <b>Ministère du Tourisme et de l’Artisanat</b>
        </p>
      </div>
    </section>
  );
}
