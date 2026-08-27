-- CreateIndex
CREATE INDEX "assignments_classId_idx" ON "assignments"("classId");

-- CreateIndex
CREATE INDEX "assignments_wordListId_idx" ON "assignments"("wordListId");

-- CreateIndex
CREATE INDEX "class_members_studentId_idx" ON "class_members"("studentId");

-- CreateIndex
CREATE INDEX "classes_teacherId_idx" ON "classes"("teacherId");
