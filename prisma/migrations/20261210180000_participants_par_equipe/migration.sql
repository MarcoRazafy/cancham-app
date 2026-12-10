-- Participants ajoutés par l'équipe depuis le back-office (« Inscrire quelqu'un », arrivée directe)
ALTER TABLE "attendees" ADD COLUMN "parEquipe" BOOLEAN NOT NULL DEFAULT false;
