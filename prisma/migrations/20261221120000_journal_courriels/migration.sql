-- CreateTable
CREATE TABLE "courriels_envoyes" (
    "id" TEXT NOT NULL,
    "destinataire" TEXT NOT NULL,
    "sujet" TEXT NOT NULL,
    "statut" TEXT NOT NULL,
    "resendId" TEXT,
    "livreLe" TIMESTAMP(3),
    "ouvertLe" TIMESTAMP(3),
    "erreurLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "courriels_envoyes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "courriels_envoyes_resendId_key" ON "courriels_envoyes"("resendId");

-- CreateIndex
CREATE INDEX "courriels_envoyes_createdAt_idx" ON "courriels_envoyes"("createdAt");

-- CreateIndex
CREATE INDEX "courriels_envoyes_destinataire_idx" ON "courriels_envoyes"("destinataire");
