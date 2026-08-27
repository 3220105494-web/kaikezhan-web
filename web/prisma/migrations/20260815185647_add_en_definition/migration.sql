-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_words" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "word" TEXT NOT NULL,
    "phoneticUs" TEXT,
    "phoneticUk" TEXT,
    "translation" TEXT NOT NULL,
    "pos" TEXT,
    "exampleEn" TEXT,
    "exampleCn" TEXT,
    "enDefinition" TEXT,
    "exampleReviewed" BOOLEAN NOT NULL DEFAULT false,
    "frequency" INTEGER,
    "isPhrase" BOOLEAN NOT NULL DEFAULT false,
    "inKaogang" BOOLEAN NOT NULL DEFAULT false,
    "inTextbook" BOOLEAN NOT NULL DEFAULT false
);
INSERT INTO "new_words" ("exampleCn", "exampleEn", "frequency", "id", "inKaogang", "inTextbook", "isPhrase", "phoneticUk", "phoneticUs", "pos", "translation", "word") SELECT "exampleCn", "exampleEn", "frequency", "id", "inKaogang", "inTextbook", "isPhrase", "phoneticUk", "phoneticUs", "pos", "translation", "word" FROM "words";
DROP TABLE "words";
ALTER TABLE "new_words" RENAME TO "words";
CREATE UNIQUE INDEX "words_word_key" ON "words"("word");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
