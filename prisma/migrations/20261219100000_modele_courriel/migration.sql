CREATE TABLE "modeles_courriels" (
    "cle" TEXT NOT NULL,
    "sujet" TEXT NOT NULL,
    "contenu" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "modeles_courriels_pkey" PRIMARY KEY ("cle")
);
