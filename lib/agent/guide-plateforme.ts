/* Ce que l’assistant sait de CanCham Connect : une fiche par page, avec ce qu’on y voit et ce qu’on y fait.
   Le résumé de chaque page va dans les consignes ; le détail est lu à la demande (outil guide_page)
   et joint d’office pour la page ouverte. Un test vérifie que chaque page de /admin et /membre a sa fiche :
   en ajoutant une page, ajoutez sa fiche ici. */

export type FichePage = {
  /** Adresses couvertes, avec [id] pour une partie variable */
  chemins: string[];
  nom: string;
  resume: string;
  detail: string;
};

export const PAGES_GUIDE: FichePage[] = [
  /* ── Back-office : pilotage ── */
  {
    chemins: ["/admin"],
    nom: "Tableau de bord",
    resume: "vue d’ensemble de la Chambre : chiffres clés, graphiques, derniers messages, paiements et activité.",
    detail:
      "En haut, un bandeau d’accueil « Bonjour » avec la date et quatre chiffres : Membres à jour, Demandes à examiner, Cotisations en retard, Encaissé dans l’année ; bouton « Voir l’espace comme un membre ». Puis : Encaissements (barres du montant encaissé par mois en ariary, 6 derniers mois) ; Tendance (courbes sur 12 mois : inscriptions aux événements, demandes d’adhésion, nouveaux membres) ; Membres par pays (Madagascar, Canada et autres pays, en nombre et en %, candidatures exclues, avec une barre de proportion) ; Répartition des adhérents (nombre de membres par formule, ex. Madagascar — Entreprise, Canada — Diaspora & travailleur autonome) ; Prochains événements (lien « Gérer le programme ») ; Derniers messages des membres (bouton Répondre, lien « Toute la messagerie ») ; Derniers paiements (lien « Toutes les factures ») ; Activité récente (lien « Tout le journal ») ; Demandes d’achat de ressources (lien « Gérer les ressources »). On peut aussi y ajouter un membre. Les chiffres se lisent avec l’outil tableau_de_bord.",
  },
  {
    chemins: ["/admin/journal"],
    nom: "Journal d’activité",
    resume: "historique de toutes les actions de l’équipe et des membres.",
    detail: "Liste paginée (Précédentes / Suivantes) de qui a fait quoi et quand : validations, paiements, modifications de fiches, publications… Un champ « Membre, facture, auteur… » filtre le journal. L’outil journal donne les mêmes lignes.",
  },
  {
    chemins: ["/admin/courriels"],
    nom: "Journal des e-mails",
    resume: "tous les courriels envoyés par la plateforme et leur suivi (remis, ouvert, rebond).",
    detail: "Liste des courriels envoyés (accès, factures, relances, billets, newsletters…), avec leur état de remise. Recherche par adresse e-mail ou objet, filtre, lien « voir les rebonds ». En cas de rebond, il faut vérifier l’adresse sur la fiche du membre puis renvoyer l’accès. L’assistant n’a pas d’outil pour ce journal : il renvoie vers la page.",
  },
  {
    chemins: ["/admin/equipe"],
    nom: "Équipe & accès",
    resume: "les personnes de l’équipe, leur rôle (Admin ou Super admin) et ce que chaque rôle peut faire.",
    detail: "Tableau « Qui peut faire quoi » (actions autorisées pour Super admin et Admin). Liste des collègues avec recherche, date de dernière connexion (« Jamais connecté »), bouton « Ajouter un collègue » / « Inviter un collègue » (nom, adresse e-mail, fonction, rôle, puis « Créer et envoyer les accès »), « Promouvoir » ou « Passer en … », « Retirer l’accès à l’équipe ». L’assistant ne gère pas les accès de l’équipe.",
  },
  {
    chemins: ["/admin/profil"],
    nom: "Mon profil (équipe)",
    resume: "le profil de la personne connectée : nom, photo, fonction, mot de passe.",
    detail: "Modifier nom complet, fonction, e-mail, téléphone et photo (« Enregistrer le profil ») ; changer le mot de passe (actuel, nouveau, confirmation). Encadré « Où ce profil apparaît » : messagerie, journal d’activité, menu du back-office. Zone sensible : « Supprimer mon compte ».",
  },
  {
    chemins: ["/admin/recherche"],
    nom: "Recherche",
    resume: "résultats de la barre de recherche du haut : membres, contacts, événements, actualités, ressources, factures.",
    detail: "Page de résultats de la barre « Rechercher un membre, un événement… » en haut de chaque page. Chaque résultat mène à sa fiche.",
  },
  /* ── Adhérents ── */
  {
    chemins: ["/admin/membres"],
    nom: "Membres",
    resume: "la liste des entreprises et indépendants, avec filtres par situation, formule et date de demande.",
    detail: "Onglets par situation (tous, à jour, en attente de paiement, en retard, candidatures…). Recherche « Entreprise, contact, e-mail, téléphone, ville… », filtres Formule, Période de la demande, Ordre des demandes, bouton Exporter, bouton « Ajouter un membre » (entreprise ou indépendant, secteur, ville, contact clé, formule, statut à la création, paiement éventuel). Chaque ligne montre l’accès (« Accès actif », « Sans contact », « Ajouté par l’équipe ») et mène à la fiche.",
  },
  {
    chemins: ["/admin/annuaire/[id]", "/admin/membres/[id]"],
    nom: "Fiche d’un membre",
    resume: "la fiche vitrine d’un membre, avec un mode gestion et l’onglet « Suivi de l’équipe ».",
    detail: "Onglet « Profil » : la vitrine (couverture, logo, présentation, besoins actuels, produits & services, contacts, vidéo). Le bouton « Gérer ce membre » ouvre le mode gestion : modifier la fiche, la couverture (Repositionner), ajouter un besoin, un produit ou un service, ajouter ou retirer un contact, en faire le contact principal ; « Terminer » le referme. Onglet « Suivi de l’équipe » : Détails de l’adhésion (Membre depuis, Formule, Cotisation, Dernier règlement, Prochain renouvellement), Accès à la plateforme, Factures, commentaires internes de l’équipe, Activité / Modifications, et Zone sensible. Actions selon le cas : « Enregistrer le paiement », « Valider et envoyer l’accès », « Refuser la demande », « Remettre à l’examen », « Envoyer une relance », « Renvoyer l’invitation », « Supprimer ce membre » (définitif). L’ancienne adresse /admin/membres/[id] mène ici.",
  },
  {
    chemins: ["/admin/annuaire"],
    nom: "Annuaire",
    resume: "l’annuaire des membres tel que les membres le voient, avec recherche et filtre par secteur.",
    detail: "Cartes des membres (logo, secteur, « Recherche actuellement »), recherche « par nom, secteur ou ville », filtre « Tous les secteurs ». Chaque carte ouvre la fiche du membre.",
  },
  /* ── Programme ── */
  {
    chemins: ["/admin/evenements"],
    nom: "Événements",
    resume: "tous les événements, à venir et passés, avec leurs inscriptions.",
    detail: "Liste des événements avec recherche (événement, lieu), filtre, nombre d’inscriptions, bouton « Nouvel événement » et lien « Gérer l’événement ».",
  },
  {
    chemins: ["/admin/evenements/nouveau", "/admin/evenements/[id]/modifier"],
    nom: "Créer ou modifier un événement",
    resume: "le formulaire d’un événement : essentiel, présentation, programme, intervenants, diffusion et billets.",
    detail: "Sections : L’essentiel (titre, date, début, fin, format Présentiel / Webinaire / Hybride, lieu, capacité, case « Afficher le nombre de places restantes ») ; Présentation (description, « À qui s’adresse ce rendez-vous », photo) ; Programme (étapes avec heure, titre, détail) ; Intervenants (nom, fonction, entreprise, présentation, photo) ; tag rattaché aux inscrits ; Diffusion (réservé aux membres ou aussi public) ; Billets des membres et Billets du public (nom, personnes par billet, prix en Ar, places ou illimité).",
  },
  {
    chemins: ["/admin/evenements/[id]", "/admin/evenements/[id]/inscrits"],
    nom: "Page d’un événement",
    resume: "la présentation d’un événement, ses inscrits, la liste d’accueil, les rappels et les courriels aux inscrits.",
    detail: "Boutons Modifier, Page publique, Partager. Vue présentation : programme, intervenants, public visé. Vue inscrits (?vue=inscrits) : onglets par statut, recherche « Nom, entreprise, e-mail… », Exporter ; pour chaque inscrit : Voir le QR code, Renvoyer le QR code par e-mail, Modifier le billet, Retirer de la liste, Relancer. Liste d’accueil du jour J : pointer les arrivées, « Scanner les QR codes » ou saisir le code du billet, inscrire une arrivée directe, Historique des arrivées. Rappels : « Ajouter un rappel » (titre, date d’envoi à l’heure de Madagascar, objet, message, « M’envoyer un test »). Courriels aux inscrits : « Écrire aux inscrits », et « Confirmation d’inscription » à personnaliser (courriel du billet). L’ancienne adresse …/inscrits mène à la vue inscrits.",
  },
  {
    chemins: ["/admin/agenda"],
    nom: "Agenda",
    resume: "le calendrier de la personne connectée : ses rappels, les événements et les rendez-vous.",
    detail: "Bouton Aujourd’hui, période précédente / suivante, choix de l’affichage. « Nouveau rappel » : titre, date, heure ou toute la journée, note ; un rappel se modifie, se coche comme fait ou se supprime. Les rappels dépassés sont marqués.",
  },
  {
    chemins: ["/admin/rendez-vous"],
    nom: "Rendez-vous",
    resume: "les rendez-vous B2B pris par les membres, les types de rendez-vous et les personnes qui reçoivent.",
    detail: "Liste des rendez-vous (date, membre, avec qui, lieu, statut À confirmer / Confirmé / Annulé / Passé) avec filtres Personne et Période ; actions Confirmer, Annuler, Rejoindre la visio. Section « Personnes qui reçoivent » (spécialité, salle de visio, « Reçoit des rendez-vous », Régler). Section Types : « Créer un type de rendez-vous » (titre, précision, durée en minutes, visio ou présentiel, prix affiché, couleur de repère, heures d’accueil par jour de la semaine, « Proposé aux membres », « Chaque réservation attend la confirmation de l’équipe »), copier le lien d’un type, « Voir la page de réservation », « Comment ça marche ».",
  },
  {
    chemins: ["/admin/rendez-vous/apercu"],
    nom: "Aperçu de la réservation",
    resume: "ce que voit un membre quand il réserve un rendez-vous.",
    detail: "Aperçu membre de la page de réservation : choix du type, calendrier des créneaux disponibles (mois précédent / suivant), « Ce dont vous souhaitez parler ». Signale si les membres ne voient pas encore ce rendez-vous ou s’il n’y a aucune heure d’accueil.",
  },
  {
    chemins: ["/admin/actualites", "/admin/actualites/[id]"],
    nom: "Actualités",
    resume: "le fil des publications de la Chambre et des membres, avec commentaires.",
    detail: "Fil des actualités, filtre du fil, mention « Diffusée aussi sur la page publique » ou « Plateforme uniquement ». Publication rapide (texte, photos, vidéo, « Rédiger un article complet », « Qui peut voir la publication » : membres ou public). Chaque actualité a ses commentaires (ajouter, modifier, retirer) et un bouton Modifier.",
  },
  {
    chemins: ["/admin/actualites/nouvelle", "/admin/actualites/[id]/modifier"],
    nom: "Rédiger ou modifier une actualité",
    resume: "le formulaire d’un article : titre, résumé, texte, photos, catégorie, diffusion.",
    detail: "Champs Titre, Résumé, Texte de l’article, Catégorie, Date de publication, Photos (couverture, ordre), Diffusion (plateforme ou aussi page publique). En modification : « Supprimer l’actualité ».",
  },
  {
    chemins: ["/admin/ressources", "/admin/ressources/[id]"],
    nom: "Ressources",
    resume: "la bibliothèque : dossiers et documents (guides, modèles, formations, rapports), gratuits ou payants, et qui y a accès.",
    detail: "Dossiers et documents, « Ajouter une ressource », « Nouveau dossier ». Sur une ressource : Modifier, Déplacer, Copier / Couper / Coller, Mettre en premier ou en dernier, « Qui a accès à cette ressource » (Tous les membres ou Personnalisé — entreprises choisies), « Ouvrir l’accès à des entreprises », retirer un accès. Un dossier peut être réservé. La lecture d’une ressource se fait par étapes ; une ressource payante est accessible après achat.",
  },
  {
    chemins: ["/admin/ressources/nouvelle", "/admin/ressources/[id]/modifier"],
    nom: "Ajouter ou modifier une ressource",
    resume: "déposer un fichier ou composer une page de ressource, avec titre, catégorie, prix et dossier.",
    detail: "Deux façons : « Déposer un fichier » ou « Composer une page » avec des blocs (grand titre, sous-titre, texte, photo, vidéo YouTube / Vimeo / Google Drive, glisser pour réordonner). Réglages : titre, description, catégorie, accès (inclus dans l’adhésion ou payant, prix en ariary), dossier, couverture. « Retirer la ressource » pour la supprimer.",
  },
  {
    chemins: ["/admin/offres-cancham"],
    nom: "Services CanCham",
    resume: "les services proposés par la Chambre (inclus dans l’adhésion ou payants) et les offres entre membres.",
    detail: "Services proposés, filtrés Inclus dans l’adhésion / Payants. « Nouveau service » : photo de couverture, titre, description, type gratuit ou payant, tarif en ariary, lien (par exemple vers un type de rendez-vous). Chaque service se modifie ou se retire. Les offres entre membres (« En profiter ») apparaissent aussi.",
  },
  /* ── Communication ── */
  {
    chemins: ["/admin/messagerie"],
    nom: "Messagerie",
    resume: "les conversations avec les membres et les groupes.",
    detail: "Liste des conversations avec recherche, « Nouvelle conversation ». Dans une conversation : écrire, émojis, joindre une image, une vidéo ou un PDF ; sur un message : Modifier, Supprimer, Transférer. Panneau Informations : entreprise, contact, e-mail, site web, fichiers partagés, recherche dans la conversation.",
  },
  {
    chemins: ["/admin/newsletter"],
    nom: "Newsletter",
    resume: "les lettres envoyées, programmées et en brouillon, avec leurs statistiques d’ouverture et de clics.",
    detail: "Chiffres : Audience, Ouverture moyenne, Clics moyens, Prochain envoi. Tableau des lettres : statut, envoi, destinataires, ouverture, clics, actions (Programmer, Annuler, supprimer un brouillon). Bouton « Nouvelle lettre ».",
  },
  {
    chemins: ["/admin/newsletter/nouvelle", "/admin/newsletter/[id]"],
    nom: "Écrire une newsletter",
    resume: "l’éditeur de lettre : objet, audience par tags, sections et envoi.",
    detail: "Objet du courriel ; audience : « Envoyer aux entreprises avec le tag » et « Ne pas envoyer aux entreprises avec le tag » (sans tag : tous les membres et les contacts sans entreprise) ; on peut aussi écrire aux inscrits d’un événement ou annoncer un événement. Éditeur : ajouter une section (bandeau, texte, image, colonnes, bouton, encadré, pied de page), variables, mise en forme, aperçu, plein écran. Envoi : « Envoyer maintenant », « Programmer » (date et heure de Madagascar), « Enregistrer le brouillon », « Dupliquer », « Annuler l’envoi ».",
  },
  {
    chemins: ["/admin/contacts"],
    nom: "Contacts",
    resume: "toutes les personnes et entreprises (membres et contacts externes), avec tags, import et export CSV.",
    detail: "Recherche « Entreprise, contact, e-mail, secteur… », filtres Situations et Tags, repères « Adresse en erreur », « Contact sans entreprise », « Reçoit la newsletter envoyée à tous ». « Ajouter un contact » (avec ou sans entreprise, nouvelle entreprise possible), « Importer des contacts (CSV) » avec correspondance des colonnes, « Exporter en CSV ». Sélection multiple pour ajouter ou retirer des tags.",
  },
  {
    chemins: ["/admin/etiquettes"],
    nom: "Tags",
    resume: "les tags posés sur les entreprises et les tags automatiques.",
    detail: "Chiffres : Tags, Entreprises taguées, Entreprises sans tag, Le plus utilisé. Liste des tags (tri Les plus utilisés / De A à Z, recherche), « Créer le tag », Renommer, Supprimer, « Ajouter des entreprises » à un tag. Tags automatiques : « Quand une entreprise est [situation], poser le tag … », Ajouter la règle, Mettre en pause / Réactiver, Supprimer la règle.",
  },
  /* ── Facturation ── */
  {
    chemins: ["/admin/paiements"],
    nom: "Paiements & factures",
    resume: "toutes les factures, encaissées ou à encaisser, avec filtres et création de facture.",
    detail: "Chiffres de la période : Encaissé, À encaisser, Factures émises, Cotisations en retard. Recherche « Numéro, membre, objet… », filtres Année et Devise (Ariary / Dollars canadiens), Exporter. « Nouvelle facture » : membre facturé, objet, montant, devise, date, situation (À régler / Déjà réglée), mode de paiement. Sur une facture : « Marquer comme payée », Supprimer.",
  },
  {
    chemins: ["/admin/paiements/[id]"],
    nom: "Facture",
    resume: "une facture imprimable, avec son règlement.",
    detail: "Facture avec émetteur, « Facturé à », désignation, montant, total, reste à payer ; boutons « Imprimer / Exporter PDF », « Fiche du membre », « Marquer comme payée » (date et mode du règlement), Supprimer. Une facture d’un membre supprimé est conservée.",
  },
  {
    chemins: ["/admin/reglements"],
    nom: "Règlements annoncés",
    resume: "les paiements déclarés par les membres ou le public (virement, mobile money, dépôt, espèces) à confirmer ou écarter.",
    detail: "Liste des règlements annoncés à vérifier : « Argent reçu » pour confirmer, « Écarter » pour refuser ; remises d’espèces au bureau ou passage de l’équipe. Section « Derniers règlements confirmés ». Lien « Coordonnées de paiement ». L’outil reglements_en_attente donne ces règlements.",
  },
  {
    chemins: ["/admin/reglements/coordonnees"],
    nom: "Coordonnées de paiement",
    resume: "les coordonnées affichées aux membres pour payer : banque, mobile money, espèces.",
    detail: "Compte bancaire (titulaire, banque, agence, RIB, IBAN, BIC / SWIFT), portefeuilles mobiles (MVola, Orange Money, Airtel Money), espèces (adresse du bureau, horaires) et plateformes acceptées. « Enregistrer les coordonnées ».",
  },
  /* ── Comptabilité ── */
  {
    chemins: ["/admin/comptabilite"],
    nom: "Comptabilité — tableau",
    resume: "les soldes de trésorerie, recettes, dépenses et résultat de l’exercice, et ce qui reste à compléter.",
    detail: "Choix de l’exercice. Chiffres : Trésorerie totale, Recettes, Dépenses, Résultat provisoire. Soldes par compte (avec l’état du rapprochement), graphique Encaissements et décaissements par mois, Remise au comptable par mois (« Prêt à remettre », « Mois remis au comptable »), À compléter, Dernières opérations, bouton « Nouvelle opération ».",
  },
  {
    chemins: ["/admin/comptabilite/operations"],
    nom: "Journal des opérations",
    resume: "toutes les recettes, dépenses et virements, avec leur pièce, leur écriture et les questions au comptable.",
    detail: "Filtres : compte de trésorerie, mois, activité, état (Brouillon / Validée), recherche « Libellé, tiers, montant, référence… », total de la sélection. Boutons « Nouvelle opération » (entrée, sortie ou virement : date, trésorerie, montant, frais, compte PCG, activité ou projet, tiers, libellé, référence externe avec pièce obligatoire, pièce justificative ; « Enregistrer en brouillon » ou « Enregistrer et valider »), Virement, Rapprocher (solde réel). Détail d’une opération : écriture en partie double, pièce, question au comptable et sa réponse, Valider, Modifier, « Corriger l’imputation » (reclasser), Contre-passer, supprimer un brouillon.",
  },
  {
    chemins: ["/admin/comptabilite/rapports"],
    nom: "Remise au comptable",
    resume: "le suivi mois par mois de la remise au comptable et du verrouillage.",
    detail: "Suivi des remises de l’année : pour chaque mois, le nombre d’opérations et l’état (à compléter, prêt à remettre, fait). Dossier du mois avec les rapprochements. « Remettre et verrouiller » un mois prêt ; « Rouvrir le mois » (profil comptable).",
  },
  {
    chemins: ["/admin/comptabilite/tiers"],
    nom: "Fiches tiers",
    resume: "les fiches des clients, membres, prestataires et bailleurs avec NIF, STAT, RCS ou CIN.",
    detail: "Liste avec type, NIF, STAT, RCS / CIN, nombre d’opérations, encaissé, décaissé. Recherche « Nom, NIF, STAT… », « Ajouter les membres de la plateforme », signalement des fiches sans NIF (le comptable en a besoin pour justifier les charges). Fiche : nom ou raison sociale, type, NIF, STAT, RCS, CIN, adresse, membre rattaché ; « Enregistrer la fiche », « Supprimer la fiche ».",
  },
  {
    chemins: ["/admin/comptabilite/reglages"],
    nom: "Réglages de la comptabilité",
    resume: "l’exercice, les soldes d’ouverture, le taux du dollar canadien et le plan comptable.",
    detail: "Exercice et soldes d’ouverture au 1er janvier par compte de trésorerie, taux $CA → ariary (« Enregistrer les paramètres », profil Comptable), ouverture de l’exercice suivant, reprise d’un classeur Excel, plan comptable avec recherche et ajout de sous-comptes à 6 chiffres (profil Comptable). L’assistant ne modifie pas ces réglages.",
  },
  /* ── Espace membre ── */
  {
    chemins: ["/membre"],
    nom: "Espace membre — vue d’ensemble",
    resume: "l’accueil du membre : bandeau, offres entre membres, prochains événements, messages et annuaire.",
    detail: "Bandeau d’accueil, offres que les adhérents se réservent entre eux (« Toutes les offres »), événements à venir et « Cette semaine » avec inscription (« M’inscrire », billet), messages non lus, raccourcis « Demander un rendez-vous B2B », « Voir ma cotisation », « Explorer l’annuaire ».",
  },
  {
    chemins: ["/membre/annuaire", "/membre/annuaire/[id]"],
    nom: "Espace membre — annuaire",
    resume: "l’annuaire des autres membres et leurs fiches vitrines.",
    detail: "Recherche par nom, secteur ou ville et filtre par secteur. Une fiche montre À propos (secteur, ville, site, membre depuis), Recherche actuellement, Produits & services, contacts, vidéo de présentation, et le bouton « Envoyer un message ».",
  },
  {
    chemins: ["/membre/evenements", "/membre/evenements/[id]"],
    nom: "Espace membre — événements",
    resume: "les événements ouverts aux membres, l’inscription et le billet.",
    detail: "Liste des événements. Page d’un événement : À propos, Au programme, public visé, intervenants, « S’inscrire » (choix du billet, paiement si payant), « Votre inscription » avec le QR code à présenter à l’accueil, « Annuler mon inscription », « Inscrire quelqu’un ».",
  },
  {
    chemins: ["/membre/agenda"],
    nom: "Espace membre — agenda",
    resume: "le calendrier du membre : ses rappels, ses événements et ses rendez-vous.",
    detail: "Même fonctionnement que l’agenda de l’équipe : nouveau rappel (titre, date, heure, note), modifier, supprimer, période précédente ou suivante.",
  },
  {
    chemins: ["/membre/rendez-vous"],
    nom: "Espace membre — rendez-vous",
    resume: "prendre un rendez-vous B2B avec l’équipe et suivre ses rendez-vous.",
    detail: "« Vos rendez-vous à venir » (À confirmer ou Confirmé, Rejoindre la visio, Ajouter à mon agenda, Annuler) et « Prendre un rendez-vous » : choix du type, du jour et de l’heure, « Ce dont vous souhaitez parler ».",
  },
  {
    chemins: ["/membre/actualites", "/membre/actualites/[id]", "/membre/actualites/nouvelle"],
    nom: "Espace membre — actualités",
    resume: "le fil d’actualités où les membres lisent, commentent et publient.",
    detail: "Le membre lit les actualités, commente, et publie (texte, photos, vidéo, article complet) en choisissant qui peut voir la publication. Il peut modifier ou supprimer ses propres publications.",
  },
  {
    chemins: ["/membre/messagerie"],
    nom: "Espace membre — messagerie",
    resume: "les conversations du membre avec l’équipe et les autres membres.",
    detail: "Même messagerie que l’équipe : conversations, pièces jointes, modifier ou supprimer ses messages. Les réponses de l’équipe arrivent ici.",
  },
  {
    chemins: ["/membre/ressources", "/membre/ressources/[id]"],
    nom: "Espace membre — ressources",
    resume: "la bibliothèque côté membre : ressources incluses et ressources payantes à acheter.",
    detail: "Dossiers et documents accessibles au membre. Une ressource payante s’achète (« Accès après achat ») ; la lecture se fait par étapes, contenu protégé.",
  },
  {
    chemins: ["/membre/offres-cancham"],
    nom: "Espace membre — services CanCham",
    resume: "les services de la Chambre, gratuits ou payants, que le membre peut réserver ou payer.",
    detail: "Services gratuits et services payants, avec Payer, Réserver, Prendre rendez-vous ou Ouvrir le lien.",
  },
  {
    chemins: ["/membre/profil"],
    nom: "Espace membre — mon entreprise",
    resume: "la fiche vitrine de l’entreprise du membre, modifiable, et l’onglet factures & cotisations.",
    detail: "Onglet « Ma fiche » : la vitrine comme dans l’annuaire (couverture, logo, présentation, besoins, produits, contacts, vidéo, motivations), bouton « Modifier ma fiche », « Mon certificat ». Onglet « Factures & cotisations » : Formule, Adhésion, Renouvellement, À régler, tableau des factures (Voir · PDF, Régler). Si l’inscription n’est pas terminée, un message invite à la reprendre.",
  },
  {
    chemins: ["/membre/profil/certificat"],
    nom: "Espace membre — certificat d’adhésion",
    resume: "le certificat d’adhésion imprimable du membre.",
    detail: "Certificat « Membre officiel » avec la date de validité (« Valable jusqu’au ») et la signature de la présidence ; bouton « Imprimer / Exporter PDF ».",
  },
  {
    chemins: ["/membre/cotisations", "/membre/cotisations/[id]"],
    nom: "Espace membre — cotisations & factures",
    resume: "la situation de cotisation du membre et l’historique de ses factures.",
    detail: "Membre depuis, Total réglé, Prochain renouvellement, bouton « Régler ma cotisation » ou « Régler maintenant ». Historique de facturation (facture, date, objet, montant, statut, Voir · PDF, Régler). Une facture s’imprime ou s’exporte en PDF.",
  },
  {
    chemins: ["/membre/cotisations/payer", "/membre/cotisations/payer/[id]", "/membre/cotisations/retour"],
    nom: "Espace membre — payer",
    resume: "le paiement d’une facture : carte, virement, dépôt bancaire, mobile money ou espèces.",
    detail: "Choix du moyen : carte (paiement sécurisé), virement bancaire (coordonnées et motif à recopier), dépôt bancaire (bordereau à imprimer), MVola, Orange Money ou Airtel Money (référence de l’opération), espèces (bon de remise, rendez-vous au bureau). Après un virement ou un dépôt, « J’ai réglé · prévenir l’équipe » crée un règlement annoncé que l’équipe confirme. La page de retour indique Paiement reçu, refusé ou en cours.",
  },
  {
    chemins: ["/membre/aide"],
    nom: "Espace membre — besoin d’aide",
    resume: "l’aide en ligne : questions fréquentes par thème et accès rapides.",
    detail: "Recherche dans l’aide (cotisation, service, événement, ressource…), thèmes, accès rapides, et « Contacter l’équipe » si la réponse n’y est pas.",
  },
  {
    chemins: ["/membre/contact"],
    nom: "Espace membre — contacter l’équipe",
    resume: "le formulaire pour écrire à l’équipe, et les coordonnées de la Chambre.",
    detail: "Formulaire (motif, sujet, message) : la réponse arrive dans la messagerie. Coordonnées : téléphone, WhatsApp, e-mail, adresse, horaires, réseaux (LinkedIn, Facebook).",
  },
  {
    chemins: ["/membre/recherche"],
    nom: "Espace membre — recherche",
    resume: "les résultats de la recherche côté membre.",
    detail: "Résultats de la barre de recherche de l’espace membre.",
  },
];

const motif = (chemin: string) => new RegExp(`^${chemin.replace(/\[[^\]]+\]/g, "[^/]+")}/?$`);

/** La fiche de la page à cette adresse (paramètres ignorés), ou null. */
export function ficheDePage(adresse: string): FichePage | null {
  const chemin = adresse.split(/[?#]/)[0];
  return PAGES_GUIDE.find((p) => p.chemins.some((c) => motif(c).test(chemin))) ?? null;
}

const simple = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Les fiches qui répondent à une adresse ou à un nom de page (au plus 3). */
export function chercherFiches(demande: string): FichePage[] {
  const q = demande.trim();
  if (!q) return [];
  const parAdresse = q.startsWith("/") ? ficheDePage(q) : null;
  if (parAdresse) return [parAdresse];
  const phrase = simple(q);
  const mots = phrase.split(/\s+/).filter((m) => m.length > 2);
  // L’expression entière (nom d’une section) compte le plus, puis les mots du nom, puis ceux du texte.
  const score = (p: FichePage) => {
    const nom = simple(p.nom);
    const texte = simple(`${p.resume} ${p.detail}`);
    return (nom.includes(phrase) || texte.includes(phrase) ? 10 : 0) + mots.filter((m) => nom.includes(m)).length * 2 + mots.filter((m) => texte.includes(m)).length;
  };
  return PAGES_GUIDE.map((p) => ({ p, score: score(p) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.p);
}

export const GUIDE_PLATEFORME = [
  "CanCham Connect a deux espaces : le back-office de l’équipe (/admin) et l’espace membre (/membre). Une page publique présente aussi les événements ouverts au public. Pages :",
  ...PAGES_GUIDE.map((p) => `- ${p.nom} (${p.chemins[0]}) : ${p.resume}`),
].join("\n");
