import Link from "next/link";
import {
  fmtCotisation,
  libelleFormule,
  ORDRE_FORMULES,
} from "@/lib/membership";

const FLECHE = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14" />
    <path d="m12 5 7 7-7 7" />
  </svg>
);

const NOMBRES = [
  "Zéro",
  "Une",
  "Deux",
  "Trois",
  "Quatre",
  "Cinq",
  "Six",
  "Sept",
];

const VALEURS = [
  {
    titre: "Ouverture",
    accroche: "Une porte ouverte à chacun.",
    texte:
      "Quels que soient votre taille, votre secteur ou votre parcours, votre initiative mérite notre attention, avec la même exigence d’intégrité pour tous.",
  },
  {
    titre: "Audace",
    accroche: "Une ambition qui se prouve sur le terrain.",
    texte:
      "Deux missions par an, accueil d’investisseurs, déploiement en régions : nous passons aux actes, avec une méthode rigoureuse.",
  },
  {
    titre: "Connexion",
    accroche: "Des partenariats solides, pas une liste de contacts.",
    texte:
      "L’humain est au cœur de notre démarche. Nous réunissons les conditions pour que les projets et les visions se rencontrent vraiment.",
  },
  {
    titre: "Réciprocité",
    accroche: "Gagnant pour les deux rives.",
    texte:
      "Ni exploitation ni simple assistance : des échanges équilibrés, où chaque partie apporte et reçoit une valeur réelle.",
  },
];

const AVANTAGES = [
  {
    filet: "cc-f-rouge",
    titre: "Mise en relation entre membres",
    texte:
      "Partenaires, fournisseurs, clients : plus de 100 entreprises à portée de main, des deux côtés de l’océan.",
    icone: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
  },
  {
    filet: "cc-f-vert",
    titre: "Le Top 10 des opportunités au Canada",
    texte:
      "Les résultats de notre étude de marché : les pistes les plus prometteuses, déjà identifiées pour vous.",
    icone: (
      <>
        <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
        <polyline points="16 7 22 7 22 13" />
      </>
    ),
  },
  {
    filet: "cc-f-rouge",
    titre: "Programme CO-LAB",
    texte:
      "Faites découvrir vos produits et services lors d’un événement co-organisé avec la CanCham.",
    icone: (
      <>
        <path d="M2 3h20" />
        <path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3" />
        <path d="m7 21 5-5 5 5" />
      </>
    ),
  },
  {
    filet: "cc-f-vert",
    titre: "Votre vidéo de présentation",
    texte:
      "Votre entreprise présentée en vidéo et diffusée sur les réseaux de la CanCham.",
    icone: (
      <>
        <path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" />
        <rect x="2" y="6" width="14" height="12" rx="2" />
      </>
    ),
  },
  {
    filet: "cc-f-rouge",
    titre: "Guides pratiques",
    texte:
      "Immigrer au Canada en tant qu’entrepreneur, préparer votre voyage : démarches et repères expliqués clairement.",
    icone: (
      <>
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
      </>
    ),
  },
  {
    filet: "cc-f-vert",
    titre: "Espace membre & webinaires",
    texte:
      "Ressources, outils et ateliers sur les opportunités canadiennes : affaires, études, travail, immigration.",
    icone: (
      <>
        <rect width="7" height="7" x="3" y="3" rx="1" />
        <rect width="7" height="7" x="14" y="3" rx="1" />
        <rect width="7" height="7" x="14" y="14" rx="1" />
        <rect width="7" height="7" x="3" y="14" rx="1" />
      </>
    ),
  },
];

const RENDEZ_VOUS = [
  {
    titre: "MECC – Mission économique et commerciale au Canada",
    texte:
      "Notre mission annuelle : rencontres B2B, visites d’entreprises, mises en relation.",
  },
  {
    titre: "Missions d’acheteurs et d’investisseurs",
    texte: "Des partenaires canadiens qui viennent collaborer à Madagascar.",
  },
  {
    titre: "DBC – Doing Business in Canada",
    texte: "Les codes et pratiques du monde des affaires canadien.",
  },
  {
    titre: "Canada Expo",
    texte: "Étudier, travailler, immigrer et entreprendre au Canada.",
  },
  {
    titre: "Mastermind & réseautage",
    texte:
      "Des rencontres régulières pour faire émerger de nouvelles opportunités.",
  },
];

const SERVICES = [
  {
    titre: "Étude de marché personnalisée",
    texte:
      "Le potentiel de votre produit au Canada et votre stratégie de mise en marché.",
  },
  {
    titre: "Vidéos produits",
    texte:
      "Tournage, montage et diffusion sur nos réseaux et ceux de nos partenaires.",
  },
  {
    titre: "Bureau et salle de réunion",
    texte: "Le bureau CanCham, aussi le vôtre, sur réservation.",
  },
];

const ETAPES = [
  {
    titre: "Vous candidatez en ligne.",
    texte: "Le formulaire d’inscription ne prend que quelques minutes.",
  },
  {
    titre: "Nous faisons connaissance.",
    texte:
      "Un bref entretien avec notre équipe, puis la validation de votre candidature.",
  },
  {
    titre: "Vous finalisez votre adhésion.",
    texte: "Cotisation, documents et signature du contrat d’adhésion.",
  },
  {
    titre: "Nous vous accompagnons.",
    texte:
      "Accès à votre espace membre, puis un suivi tout au long de votre parcours.",
  },
];

export function SectionsAPropos() {
  return (
    <div className="cc">
      <section id="a-propos" className="cc-sec cc-blanc">
        <div className="cc-wrap cc-ap">
          <div>
            <span className="cc-surtitre">Qui sommes-nous</span>
            <h2 className="cc-h2">
              Rendre la rencontre Canada-Madagascar{" "}
              <span className="cc-saillant cc-s-rouge">concrète.</span>
            </h2>
            <p className="cc-lead" style={{ marginTop: 24 }}>
              Depuis 2016, la Chambre de Commerce et de Coopération
              Canada-Madagascar transforme la relation entre nos deux pays en
              moteur de développement partagé :{" "}
              <strong style={{ color: "var(--marque-nuit)" }}>
                entreprise par entreprise, projet par projet, personne par
                personne.
              </strong>
            </p>
            <p className="cc-lead">
              Nous croyons que Madagascar a les talents, les ressources et
              l’ambition pour atteindre les standards qui font la force du
              Canada. Et que le Canada trouve à Madagascar des partenaires, des
              produits et des opportunités qui enrichissent son propre
              écosystème.
            </p>
          </div>
          <div className="cc-mv">
            <article className="cc-carte cc-f-rouge cc-fixe cc-ombre">
              <div className="cc-tag">
                <span className="cc-surtitre">Notre mission</span>
              </div>
              <p className="cc-grand">
                Renforcer les échanges commerciaux, économiques, sociaux et
                culturels entre le Canada et Madagascar.
              </p>
              <p className="cc-txt">
                Notre rôle : provoquer les bonnes rencontres, puis les
                accompagner jusqu’à ce qu’elles portent leurs fruits.
              </p>
            </article>
            <article className="cc-carte cc-f-vert cc-fixe cc-vision">
              <div className="cc-tag">
                <span className="cc-surtitre">Notre vision 2036</span>
              </div>
              <p className="cc-grand">
                Faire des affaires, étudier, investir ou collaborer entre le
                Canada et Madagascar sera devenu un réflexe naturel, fluide et
                accessible.
              </p>
              <p className="cc-txt">
                La distance ne sera plus une frontière. Chaque Malagasy qui rêve
                d’horizons, chaque Canadien qui cherche un partenaire de
                confiance trouvera sur l’autre rive une évidence.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section id="valeurs" className="cc-sec">
        <div className="cc-wrap">
          <div className="cc-bloc cc-carte cc-f-degrade cc-fixe cc-ombre">
            <div className="cc-tete">
              <div>
                <span className="cc-surtitre">Nos valeurs</span>
                <h2 className="cc-h2">
                  Quatre valeurs,{" "}
                  <span className="cc-saillant cc-s-vert">
                    une même exigence.
                  </span>
                </h2>
              </div>
              <p className="cc-lead">
                Elles guident chacune de nos mises en relation, de chaque côté
                de l’océan, et c’est à elles que nous demandons à être jugés.
              </p>
            </div>
            <div className="cc-val">
              {VALEURS.map((v, i) => (
                <article key={v.titre} className="cc-v">
                  <span className="cc-num">{`0${i + 1}`}</span>
                  <h3 className="cc-h3">{v.titre}</h3>
                  <p className="cc-accroche">{v.accroche}</p>
                  <p className="cc-txt">{v.texte}</p>
                </article>
              ))}
            </div>
          </div>
          <p className="cc-legende">
            10 ans de pont · Une nouvelle décennie de rendez-vous
          </p>
        </div>
      </section>
    </div>
  );
}

export function SectionsAdhesion() {
  return (
    <div className="cc">
      <section id="avantages" className="cc-sec cc-blanc">
        <div className="cc-wrap cc-av">
          <div>
            <span className="cc-surtitre">Pourquoi rejoindre la CanCham</span>
            <h2 className="cc-h2">
              Votre accès direct{" "}
              <span className="cc-saillant cc-s-rouge">au Canada.</span>
            </h2>
            <p className="cc-lead">
              Contacts ciblés, informations fiables, accompagnement concret :
              tout ce qu’il faut pour exporter, investir, étudier ou vous
              installer au Canada, sans avancer seul.
            </p>
            <span className="cc-pill cc-pill-vert">
              Inclus dès votre adhésion
            </span>
            <div className="cc-btns">
              <Link href="/auth/inscription" className="cc-btn cc-btn-action">
                Devenir membre {FLECHE}
              </Link>
            </div>
          </div>
          <div className="cc-grille">
            {AVANTAGES.map((a) => (
              <article key={a.titre} className={`cc-carte ${a.filet}`}>
                <span className="cc-ico">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    {a.icone}
                  </svg>
                </span>
                <h3>{a.titre}</h3>
                <p className="cc-txt">{a.texte}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="services" className="cc-sec cc-nuit">
        <div className="cc-wrap">
          <div className="cc-tete">
            <div>
              <span className="cc-surtitre">Aller plus loin</span>
              <h2 className="cc-h2">
                De la rencontre{" "}
                <span className="cc-saillant cc-s-vert">à la vente.</span>
              </h2>
            </div>
            <p className="cc-lead">
              Des événements à tarif réduit et des services réservés aux
              membres, pour passer de l’intention à la transaction.
            </p>
          </div>
          <div className="cc-sv">
            <div>
              <div className="cc-sv-titre">
                <h3>Nos rendez-vous phares</h3>
                <span className="cc-pill cc-pill-vert">
                  Tarif réduit membres
                </span>
              </div>
              <ul className="cc-liste">
                {RENDEZ_VOUS.map((r) => (
                  <li key={r.titre}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M5 12h14" />
                      <path d="m12 5 7 7-7 7" />
                    </svg>
                    <div>
                      <b>{r.titre}</b>
                      <span>{r.texte}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="cc-carte cc-f-degrade cc-fixe cc-ombre cc-panneau">
              <span className="cc-surtitre">Exclusif membres</span>
              <div className="cc-sv-titre">
                <h3>Nos services sur mesure</h3>
              </div>
              <div className="cc-ligne cc-vedette">
                <b>
                  Mise en relation directe avec des acheteurs{" "}
                  <span className="cc-badge">Rémunéré au résultat</span>
                </b>
                <span>
                  Notre commission ne porte que sur votre première vente issue
                  de la mise en relation.
                </span>
              </div>
              {SERVICES.map((s) => (
                <div key={s.titre} className="cc-ligne">
                  <b>{s.titre}</b>
                  <span>{s.texte}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="adhesion" className="cc-sec cc-blanc">
        <div className="cc-wrap cc-ad">
          <div>
            <span className="cc-surtitre">Adhésion</span>
            <h2 className="cc-h2">
              Rejoindre la CanCham,{" "}
              <span className="cc-saillant cc-s-vert">en 4 étapes.</span>
            </h2>
            <p className="cc-lead">
              Un parcours simple, avec une équipe à vos côtés, du formulaire
              jusqu’à vos premiers projets.
            </p>
            <ol className="cc-etapes">
              {ETAPES.map((e) => (
                <li key={e.titre}>
                  <div>
                    <b>{e.titre}</b> <span>{e.texte}</span>
                  </div>
                </li>
              ))}
            </ol>
            <div className="cc-btns">
              <Link href="/auth/inscription" className="cc-btn cc-btn-action">
                Devenir membre {FLECHE}
              </Link>
              <Link href="/evenements" className="cc-btn cc-btn-contour">
                Voir les événements
              </Link>
            </div>
          </div>
          <div
            id="formules"
            className="cc-carte cc-f-degrade cc-fixe cc-ombre cc-tarifs"
          >
            <span className="cc-surtitre">Choisissez votre formule</span>
            <h3 className="cc-h3">
              {NOMBRES[ORDRE_FORMULES.length] ?? ORDRE_FORMULES.length} manières
              de nous rejoindre.
            </h3>
            <p className="cc-sub">
              Chaque profil a sa formule. Toutes donnent accès au cœur de notre
              communauté.
            </p>
            <ul>
              {ORDRE_FORMULES.map((f) => (
                <li key={f}>
                  <span>{libelleFormule(f)}</span>
                  <span className="cc-prix">
                    {fmtCotisation(f)} <small>/ par an</small>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
