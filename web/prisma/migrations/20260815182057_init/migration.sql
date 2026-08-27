-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "role" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "grade" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "classes" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "inviteCode" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "classes_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "class_members" (
    "classId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "joinedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("classId", "studentId"),
    CONSTRAINT "class_members_classId_fkey" FOREIGN KEY ("classId") REFERENCES "classes" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "class_members_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "words" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "word" TEXT NOT NULL,
    "phoneticUs" TEXT,
    "phoneticUk" TEXT,
    "translation" TEXT NOT NULL,
    "pos" TEXT,
    "exampleEn" TEXT,
    "exampleCn" TEXT,
    "frequency" INTEGER,
    "isPhrase" BOOLEAN NOT NULL DEFAULT false,
    "inKaogang" BOOLEAN NOT NULL DEFAULT false,
    "inTextbook" BOOLEAN NOT NULL DEFAULT false
);

-- CreateTable
CREATE TABLE "word_lists" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "listId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "grade" INTEGER,
    "volume" TEXT,
    "edition" TEXT,
    "unit" TEXT
);

-- CreateTable
CREATE TABLE "word_list_words" (
    "wordListId" TEXT NOT NULL,
    "wordId" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL,

    PRIMARY KEY ("wordListId", "wordId"),
    CONSTRAINT "word_list_words_wordListId_fkey" FOREIGN KEY ("wordListId") REFERENCES "word_lists" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "word_list_words_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "words" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "assignments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "dueDate" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "sourceType" TEXT NOT NULL,
    "wordListId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "assignments_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "assignments_classId_fkey" FOREIGN KEY ("classId") REFERENCES "classes" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "assignment_words" (
    "assignmentId" TEXT NOT NULL,
    "wordId" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL,

    PRIMARY KEY ("assignmentId", "wordId"),
    CONSTRAINT "assignment_words_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "assignments" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "assignment_words_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "words" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "word_states" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "wordId" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL DEFAULT '',
    "planId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "fsrsState" INTEGER NOT NULL DEFAULT 0,
    "fsrsStability" REAL NOT NULL DEFAULT 0,
    "fsrsDifficulty" REAL NOT NULL DEFAULT 0,
    "fsrsDue" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fsrsReps" INTEGER NOT NULL DEFAULT 0,
    "fsrsLapses" INTEGER NOT NULL DEFAULT 0,
    "fsrsScheduledDays" INTEGER NOT NULL DEFAULT 0,
    "fsrsElapsedDays" INTEGER NOT NULL DEFAULT 0,
    "fsrsLastReview" DATETIME,
    "correctStreak" INTEGER NOT NULL DEFAULT 0,
    "wrongCount" INTEGER NOT NULL DEFAULT 0,
    "lastReviewedAt" DATETIME,
    "nextReviewAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "word_states_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "word_states_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "words" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "word_states_planId_fkey" FOREIGN KEY ("planId") REFERENCES "student_plans" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "review_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "wordId" TEXT NOT NULL,
    "assignmentId" TEXT,
    "questionType" TEXT NOT NULL,
    "correct" BOOLEAN NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "reviewedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "review_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "review_logs_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "words" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "student_plans" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "wordListId" TEXT,
    "dailyTarget" INTEGER NOT NULL DEFAULT 15,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "student_plans_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "check_ins" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "doneCount" INTEGER NOT NULL DEFAULT 0,
    "knockedCount" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "check_ins_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "classes_inviteCode_key" ON "classes"("inviteCode");

-- CreateIndex
CREATE UNIQUE INDEX "words_word_key" ON "words"("word");

-- CreateIndex
CREATE UNIQUE INDEX "word_lists_listId_key" ON "word_lists"("listId");

-- CreateIndex
CREATE INDEX "word_states_userId_status_idx" ON "word_states"("userId", "status");

-- CreateIndex
CREATE INDEX "word_states_fsrsDue_idx" ON "word_states"("fsrsDue");

-- CreateIndex
CREATE UNIQUE INDEX "word_states_userId_wordId_assignmentId_key" ON "word_states"("userId", "wordId", "assignmentId");

-- CreateIndex
CREATE INDEX "review_logs_userId_wordId_reviewedAt_idx" ON "review_logs"("userId", "wordId", "reviewedAt");

-- CreateIndex
CREATE UNIQUE INDEX "check_ins_userId_date_key" ON "check_ins"("userId", "date");
