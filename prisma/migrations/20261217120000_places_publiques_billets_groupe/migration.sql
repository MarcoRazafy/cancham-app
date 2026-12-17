-- Nombre de places affiché ou caché sur la page publique de l'événement
ALTER TABLE "events" ADD COLUMN "placesPubliques" BOOLEAN NOT NULL DEFAULT true;

-- Billet de groupe : un billet vaut N personnes (table de 10…), chacune avec son nom et son QR code
ALTER TABLE "billets_evenements" ADD COLUMN "personnes" INTEGER NOT NULL DEFAULT 1;

-- Fonction de chaque participant, demandée à l'inscription
ALTER TABLE "attendees" ADD COLUMN "fonction" TEXT;
