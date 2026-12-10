-- Billets d'événement : plusieurs types de billets (Standard, VIP…) par événement,
-- une liste pour les membres et une pour le public, avec prix et places propres.

-- CreateTable
CREATE TABLE "billets_evenements" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "public" BOOLEAN NOT NULL DEFAULT false,
    "nom" TEXT NOT NULL,
    "prix" INTEGER NOT NULL DEFAULT 0,
    "places" INTEGER,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "billets_evenements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "billets_evenements_eventId_idx" ON "billets_evenements"("eventId");

-- AddForeignKey
ALTER TABLE "billets_evenements" ADD CONSTRAINT "billets_evenements_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "attendees" ADD COLUMN "billetId" TEXT,
ADD COLUMN "billetNom" TEXT,
ADD COLUMN "montant" INTEGER NOT NULL DEFAULT 0;

-- AddForeignKey
ALTER TABLE "attendees" ADD CONSTRAINT "attendees_billetId_fkey" FOREIGN KEY ("billetId") REFERENCES "billets_evenements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Reprise : un billet « Standard » au prix actuel pour chaque événement (membres),
-- et un second pour le public quand l'événement est ouvert au public.
INSERT INTO "billets_evenements" ("id", "eventId", "public", "nom", "prix", "ordre")
SELECT 'bm_' || "id", "id", false, 'Standard', CASE WHEN "payant" THEN "prix" ELSE 0 END, 0
FROM "events";

INSERT INTO "billets_evenements" ("id", "eventId", "public", "nom", "prix", "ordre")
SELECT 'bp_' || "id", "id", true, 'Standard', "prixPublic", 0
FROM "events"
WHERE "public";

-- Inscrits venus de l'espace membre : leur code (sans le suffixe -2, -3… des accompagnants)
-- est celui d'une inscription de membre au même événement.
UPDATE "attendees" a
SET "billetId" = 'bm_' || a."eventId",
    "billetNom" = 'Standard',
    "montant" = CASE WHEN e."payant" THEN e."prix" ELSE 0 END
FROM "events" e
WHERE e."id" = a."eventId"
  AND a."code" IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM "registrations" r
    WHERE r."eventId" = a."eventId"
      AND r."code" = regexp_replace(a."code", '-[0-9]{1,2}$', '')
  );

-- Les autres inscrits avec un code viennent de la page publique.
-- Ceux ajoutés par l'équipe (sans code) restent sans billet.
UPDATE "attendees" a
SET "billetId" = 'bp_' || a."eventId",
    "billetNom" = 'Standard',
    "montant" = e."prixPublic"
FROM "events" e
WHERE e."id" = a."eventId"
  AND a."code" IS NOT NULL
  AND a."billetId" IS NULL
  AND e."public";
