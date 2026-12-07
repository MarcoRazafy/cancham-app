-- Comptabilité : module CanCham Compta (PCG 2005 Madagascar) intégré au back-office
-- Les écritures en partie double se recalculent à partir des opérations : elles ne sont pas stockées.

-- CreateEnum
CREATE TYPE "ProfilCompta" AS ENUM ('saisie', 'direction', 'comptable', 'lecture');

-- CreateEnum
CREATE TYPE "SensOperation" AS ENUM ('entree', 'sortie');

-- CreateEnum
CREATE TYPE "TypeTiers" AS ENUM ('membre', 'client', 'prestataire', 'bailleur');

-- CreateEnum
CREATE TYPE "StatutOperation" AS ENUM ('brouillon', 'validee');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "profilCompta" "ProfilCompta";

-- CreateTable
CREATE TABLE "compta_comptes" (
    "numero" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "compta_comptes_pkey" PRIMARY KEY ("numero")
);

-- CreateTable
CREATE TABLE "compta_tresoreries" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "compte" TEXT NOT NULL,
    "devise" "Devise" NOT NULL DEFAULT 'MGA',
    "compteFrais" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "compta_tresoreries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compta_exercices" (
    "annee" INTEGER NOT NULL,
    "tauxCad" DOUBLE PRECISION NOT NULL DEFAULT 3240,
    "ouvertures" JSONB NOT NULL DEFAULT '{}',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "compta_exercices_pkey" PRIMARY KEY ("annee")
);

-- CreateTable
CREATE TABLE "compta_activites" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "groupe" TEXT NOT NULL,
    "budgetRecettes" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "budgetDepenses" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "eventId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "compta_activites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compta_tiers" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "type" "TypeTiers" NOT NULL,
    "nif" TEXT NOT NULL DEFAULT '',
    "stat" TEXT NOT NULL DEFAULT '',
    "rcs" TEXT NOT NULL DEFAULT '',
    "cin" TEXT NOT NULL DEFAULT '',
    "adresse" TEXT NOT NULL DEFAULT '',
    "memberId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "compta_tiers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compta_operations" (
    "id" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "refExterne" TEXT NOT NULL DEFAULT '',
    "date" DATE NOT NULL,
    "tresorerieId" TEXT NOT NULL,
    "sens" "SensOperation" NOT NULL,
    "compte" TEXT NOT NULL DEFAULT '',
    "categorie" TEXT NOT NULL DEFAULT '',
    "montant" DECIMAL(14,2) NOT NULL,
    "frais" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "compteFrais" TEXT NOT NULL,
    "taux" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "tiersId" TEXT,
    "activiteId" TEXT,
    "libelle" TEXT NOT NULL,
    "pieceNom" TEXT,
    "pieceFichier" TEXT,
    "question" TEXT NOT NULL DEFAULT '',
    "reponse" TEXT NOT NULL DEFAULT '',
    "questionTraitee" BOOLEAN NOT NULL DEFAULT false,
    "statut" "StatutOperation" NOT NULL DEFAULT 'brouillon',
    "virement" TEXT,
    "contrepartie" TEXT,
    "importee" BOOLEAN NOT NULL DEFAULT false,
    "origine" TEXT,
    "creePar" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "compta_operations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compta_rapprochements" (
    "id" TEXT NOT NULL,
    "tresorerieId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "soldeReel" DECIMAL(14,2) NOT NULL,
    "creePar" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "compta_rapprochements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compta_clotures" (
    "mois" TEXT NOT NULL,
    "remisLe" DATE NOT NULL,
    "par" TEXT,

    CONSTRAINT "compta_clotures_pkey" PRIMARY KEY ("mois")
);

-- CreateTable
CREATE TABLE "compta_compteurs" (
    "cle" TEXT NOT NULL,
    "valeur" INTEGER NOT NULL,

    CONSTRAINT "compta_compteurs_pkey" PRIMARY KEY ("cle")
);

-- CreateIndex
CREATE UNIQUE INDEX "compta_activites_eventId_key" ON "compta_activites"("eventId");

-- CreateIndex
CREATE UNIQUE INDEX "compta_tiers_memberId_key" ON "compta_tiers"("memberId");

-- CreateIndex
CREATE INDEX "compta_tiers_nom_idx" ON "compta_tiers"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "compta_operations_ref_key" ON "compta_operations"("ref");

-- CreateIndex
CREATE UNIQUE INDEX "compta_operations_origine_key" ON "compta_operations"("origine");

-- CreateIndex
CREATE INDEX "compta_operations_date_idx" ON "compta_operations"("date");

-- CreateIndex
CREATE INDEX "compta_operations_tresorerieId_date_idx" ON "compta_operations"("tresorerieId", "date");

-- CreateIndex
CREATE INDEX "compta_operations_virement_idx" ON "compta_operations"("virement");

-- CreateIndex
CREATE INDEX "compta_rapprochements_tresorerieId_date_idx" ON "compta_rapprochements"("tresorerieId", "date");

-- AddForeignKey
ALTER TABLE "compta_activites" ADD CONSTRAINT "compta_activites_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compta_tiers" ADD CONSTRAINT "compta_tiers_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compta_operations" ADD CONSTRAINT "compta_operations_tresorerieId_fkey" FOREIGN KEY ("tresorerieId") REFERENCES "compta_tresoreries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compta_operations" ADD CONSTRAINT "compta_operations_tiersId_fkey" FOREIGN KEY ("tiersId") REFERENCES "compta_tiers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compta_operations" ADD CONSTRAINT "compta_operations_activiteId_fkey" FOREIGN KEY ("activiteId") REFERENCES "compta_activites"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compta_rapprochements" ADD CONSTRAINT "compta_rapprochements_tresorerieId_fkey" FOREIGN KEY ("tresorerieId") REFERENCES "compta_tresoreries"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ───────────── Données de référence (classeur CanCham : « PC 2025 », « Activités 2025 ») ─────────────

-- Plan comptable PCG 2005
INSERT INTO "compta_comptes" ("numero", "libelle") VALUES
  ('102400', 'Legs et donations avec contrepartie d''actifs immobilisés'),
  ('106000', 'Réserves'),
  ('110000', 'Report à nouveau solde créditeur'),
  ('119000', 'Report à nouveau solde débiteur'),
  ('120000', 'Résultat de l''exercice (bénéfice)'),
  ('129000', 'Résultat de l''exercice (perte)'),
  ('131000', 'Subventions d''équipement'),
  ('204000', 'Logiciels informatiques et assimilés'),
  ('208000', 'Autres immobilisations incorporelles'),
  ('215000', 'Installations techniques'),
  ('218000', 'Autres immobilisations corporelles'),
  ('218100', 'Mobiliers et matériel de bureau'),
  ('218200', 'Matériel informatique'),
  ('274000', 'Prêts'),
  ('275000', 'Dépôts et cautionnements versés'),
  ('280000', 'Amortissement des immobilisations incorporelles'),
  ('280182', 'Amortissement matériel informatique'),
  ('280400', 'Amortissement logiciels informatiques et assimilés'),
  ('281000', 'Amortissement des immobilisations corporelles'),
  ('281181', 'Amortissement mobiliers et matériels de bureau'),
  ('345000', 'Prestations de service en cours'),
  ('401000', 'Fournisseurs de biens et services'),
  ('403000', 'Fournisseurs effets à payer'),
  ('404000', 'Fournisseurs d''immobilisations'),
  ('408000', 'Fournisseurs factures non parvenues'),
  ('409000', 'Fournisseurs débiteurs : avances et acomptes'),
  ('411000', 'Clients'),
  ('411200', 'Membres'),
  ('416000', 'Clients douteux'),
  ('417000', 'Client : compte payé à l''avance'),
  ('418000', 'Clients produits non encore facturés'),
  ('419000', 'Membres : cotisations payées à l''avance'),
  ('441000', 'État, financeurs : subventions à recevoir'),
  ('453000', 'Associations affiliées, adhérents comptes courants'),
  ('467000', 'Autres comptes débiteurs ou créditeurs'),
  ('486000', 'Charges constatées d''avance'),
  ('512100', 'Banque principal BMOI'),
  ('512200', 'Banque TFO BMOI'),
  ('513000', 'MVola TELMA'),
  ('530000', 'Caisse'),
  ('531000', 'Caisse Canada (CAD)'),
  ('581000', 'Virements de fonds'),
  ('602000', 'Autres approvisionnements'),
  ('604000', 'Achats d''études et de prestations de service'),
  ('606000', 'Eau et électricité'),
  ('606100', 'Fournitures de bureau et approvisionnement'),
  ('606200', 'Consommables informatiques'),
  ('607100', 'Marchandises et divers'),
  ('613000', 'Loyer siège'),
  ('613100', 'Locations de voiture'),
  ('613200', 'Location immobilière pour activités'),
  ('615000', 'Entretien, réparations et maintenance'),
  ('616000', 'Primes d''assurances'),
  ('618000', 'Documentation et divers : impression, reliure'),
  ('621000', 'Personnel extérieur à l''entreprise'),
  ('622000', 'Rémunérations d''intermédiaires'),
  ('622100', 'Frais de participation aux événements'),
  ('622200', 'Honoraires'),
  ('623000', 'Promotion, publicité, relations publiques'),
  ('623100', 'Parution presse, frais journalistes'),
  ('624000', 'Transports administratifs'),
  ('625000', 'Déplacements, missions et réceptions'),
  ('625100', 'Réceptions pour événements'),
  ('625200', 'Frais de séjour et déplacements : mission à l''extérieur'),
  ('625300', 'Frais de déplacement : billets d''avion'),
  ('625400', 'Frais du CA'),
  ('625500', 'Autres frais d''activité'),
  ('626100', 'Frais de télécommunications : crédit, appels'),
  ('626200', 'Internet'),
  ('627000', 'Services bancaires et assimilés'),
  ('627500', 'Frais MVola'),
  ('627510', 'Frais MVola : transfert'),
  ('627520', 'Frais MVola : retrait'),
  ('628000', 'Cotisations et divers (adhésions à d''autres organismes)'),
  ('635000', 'Autres impôts et taxes'),
  ('653000', 'Jetons de présence'),
  ('654000', 'Pertes sur créances irrécouvrables'),
  ('656000', 'Dons et libéralités'),
  ('658000', 'Autres charges de gestion courante'),
  ('661000', 'Charges d''intérêts'),
  ('666000', 'Pertes de change'),
  ('681000', 'Dotations aux amortissements'),
  ('706000', 'Vente de prestations de service'),
  ('708000', 'Produits des activités annexes : participations aux événements'),
  ('742000', 'Subventions reçues'),
  ('748000', 'Prestations reçues en nature'),
  ('756100', 'Cotisations'),
  ('756200', 'Recettes des levées de fonds'),
  ('758000', 'Autres produits de gestion courante'),
  ('766000', 'Gains de change'),
  ('768000', 'Autres produits financiers')
ON CONFLICT ("numero") DO NOTHING;

-- Comptes de trésorerie
INSERT INTO "compta_tresoreries" ("id", "nom", "compte", "devise", "compteFrais", "ordre") VALUES
  ('BQ', 'Banque BMOI principal', '512100', 'MGA', '627000', 0),
  ('TF', 'Banque TFO BMOI', '512200', 'MGA', '627000', 1),
  ('MV', 'MVola', '513000', 'MGA', '627510', 2),
  ('CA', 'Caisse Ariary', '530000', 'MGA', '627000', 3),
  ('CD', 'Caisse Canada', '531000', 'CAD', '627000', 4)
ON CONFLICT ("id") DO NOTHING;

-- Activités et projets (budgets vides : ils se saisissent dans Rapports > Activités)
INSERT INTO "compta_activites" ("id", "nom", "groupe", "ordre") VALUES
  ('act-cotisations', 'Cotisations', 'Fonctionnement', 0),
  ('act-prestations-de-services', 'Prestations de services', 'Fonctionnement', 1),
  ('act-loyer-siege', 'Loyer siège', 'Fonctionnement', 2),
  ('act-honoraires', 'Honoraires', 'Fonctionnement', 3),
  ('act-administration', 'Administration', 'Fonctionnement', 4),
  ('act-communication', 'Communication', 'Fonctionnement', 5),
  ('act-frais-bancaires', 'Frais bancaires', 'Fonctionnement', 6),
  ('act-ago', 'AGO', 'Événements', 7),
  ('act-mecc-sial-2026', 'MECC/SIAL 2026', 'Événements', 8),
  ('act-doing-business-au-canada', 'Doing Business au Canada', 'Événements', 9),
  ('act-formations-et-ateliers', 'Formations et ateliers', 'Événements', 10),
  ('act-webinaires-et-reseautage', 'Webinaires et réseautage', 'Événements', 11),
  ('act-networking', 'Networking', 'Événements', 12),
  ('act-salons-locaux', 'Salons locaux', 'Événements', 13),
  ('act-gala-des-10-ans', 'Gala des 10 ans', 'Événements', 14),
  ('act-projet-tfo-salaires', 'Projet TFO : salaires', 'Projet TFO', 15),
  ('act-projet-tfo-consultation', 'Projet TFO : consultation', 'Projet TFO', 16),
  ('act-projet-tfo-ateliers-et-formations', 'Projet TFO : ateliers et formations', 'Projet TFO', 17),
  ('act-projet-tfo-traduction', 'Projet TFO : traduction', 'Projet TFO', 18),
  ('act-projet-tfo-tirage-et-communication', 'Projet TFO : tirage et communication', 'Projet TFO', 19),
  ('act-projet-tfo-frais-d-exposition', 'Projet TFO : frais d''exposition', 'Projet TFO', 20),
  ('act-projet-tfo-autres-couts', 'Projet TFO : autres coûts', 'Projet TFO', 21)
ON CONFLICT ("id") DO NOTHING;

-- Exercice 2026 : taux $CA → ariary du classeur, soldes d’ouverture à saisir dans Réglages
INSERT INTO "compta_exercices" ("annee", "tauxCad", "ouvertures", "updatedAt") VALUES
  (2026, 3240, '{"BQ": 0, "TF": 0, "MV": 0, "CA": 0, "CD": 0}', CURRENT_TIMESTAMP)
ON CONFLICT ("annee") DO NOTHING;
