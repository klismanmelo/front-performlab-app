-- Banco de exercícios: classificação, catálogos (músculos, equipamentos, tags),
-- mídia, cuidados, progressões, prescrição, referências e fluxo de curadoria.

-- CreateEnum
CREATE TYPE "ExerciseStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ExerciseLevel" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED');

-- CreateEnum
CREATE TYPE "MovementPattern" AS ENUM ('SQUAT', 'HINGE', 'LUNGE', 'PUSH_HORIZONTAL', 'PUSH_VERTICAL', 'PULL_HORIZONTAL', 'PULL_VERTICAL', 'CARRY', 'ROTATION', 'ANTI_EXTENSION', 'JUMP', 'LANDING', 'SPRINT', 'CHANGE_OF_DIRECTION', 'ISOLATION', 'MOBILITY');

-- CreateEnum
CREATE TYPE "ExerciseMechanic" AS ENUM ('COMPOUND', 'ISOLATION');

-- CreateEnum
CREATE TYPE "Laterality" AS ENUM ('BILATERAL', 'UNILATERAL', 'ALTERNATING');

-- CreateEnum
CREATE TYPE "ImpactLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "ExerciseSource" AS ENUM ('PRIME', 'FREE_EXERCISE_DB', 'WGER', 'USER');

-- CreateEnum
CREATE TYPE "MuscleRole" AS ENUM ('PRIMARY', 'SECONDARY', 'STABILIZER');

-- CreateEnum
CREATE TYPE "BodyRegion" AS ENUM ('NECK', 'SHOULDER', 'ARM', 'CHEST', 'UPPER_BACK', 'LOWER_BACK', 'CORE', 'HIP', 'GROIN', 'THIGH_FRONT', 'THIGH_BACK', 'KNEE', 'CALF', 'ANKLE_FOOT');

-- CreateEnum
CREATE TYPE "TagGroup" AS ENUM ('QUALITY', 'PURPOSE', 'CONTEXT', 'SPORT');

-- CreateEnum
CREATE TYPE "MediaKind" AS ENUM ('IMAGE', 'GIF', 'VIDEO', 'EXTERNAL_VIDEO');

-- CreateEnum
CREATE TYPE "CautionSeverity" AS ENUM ('AVOID', 'MODIFY', 'WATCH');

-- CreateEnum
CREATE TYPE "RelationKind" AS ENUM ('PROGRESSION', 'REGRESSION', 'VARIATION', 'ALTERNATIVE');

-- CreateEnum
CREATE TYPE "StudyType" AS ENUM ('SYSTEMATIC_REVIEW', 'RCT', 'COHORT', 'CONSENSUS', 'EXPERT_OPINION');

-- AlterEnum
ALTER TYPE "UserRole" ADD VALUE 'CURATOR';

-- AlterTable
ALTER TABLE "exercises" ADD COLUMN     "aliases" TEXT[],
ADD COLUMN     "baseExerciseId" TEXT,
ADD COLUMN     "commonErrors" TEXT[],
ADD COLUMN     "cues" TEXT[],
ADD COLUMN     "eccentricFocus" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "externalId" TEXT,
ADD COLUMN     "fatigueCost" INTEGER,
ADD COLUMN     "impact" "ImpactLevel",
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "laterality" "Laterality",
ADD COLUMN     "level" "ExerciseLevel",
ADD COLUMN     "license" TEXT,
ADD COLUMN     "licenseAuthor" TEXT,
ADD COLUMN     "mechanic" "ExerciseMechanic",
ADD COLUMN     "movementPattern" "MovementPattern",
ADD COLUMN     "nameEn" TEXT,
ADD COLUMN     "purpose" TEXT,
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "reviewedById" TEXT,
ADD COLUMN     "slug" TEXT,
ADD COLUMN     "source" "ExerciseSource" NOT NULL DEFAULT 'PRIME',
ADD COLUMN     "sourceUrl" TEXT,
ADD COLUMN     "status" "ExerciseStatus" NOT NULL DEFAULT 'DRAFT',
ADD COLUMN     "steps" TEXT[];

-- CreateTable
CREATE TABLE "muscles" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT,
    "region" "BodyRegion" NOT NULL,

    CONSTRAINT "muscles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercise_muscles" (
    "exerciseId" TEXT NOT NULL,
    "muscleId" TEXT NOT NULL,
    "role" "MuscleRole" NOT NULL DEFAULT 'PRIMARY',

    CONSTRAINT "exercise_muscles_pkey" PRIMARY KEY ("exerciseId","muscleId")
);

-- CreateTable
CREATE TABLE "equipment" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT,

    CONSTRAINT "equipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercise_equipment" (
    "exerciseId" TEXT NOT NULL,
    "equipmentId" TEXT NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "exercise_equipment_pkey" PRIMARY KEY ("exerciseId","equipmentId")
);

-- CreateTable
CREATE TABLE "tags" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "group" "TagGroup" NOT NULL,

    CONSTRAINT "tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercise_tags" (
    "exerciseId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,
    "weight" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "exercise_tags_pkey" PRIMARY KEY ("exerciseId","tagId")
);

-- CreateTable
CREATE TABLE "exercise_media" (
    "id" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "kind" "MediaKind" NOT NULL,
    "url" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "caption" TEXT,
    "posterUrl" TEXT,
    "durationSec" INTEGER,
    "view" TEXT,
    "aiGenerated" BOOLEAN NOT NULL DEFAULT false,
    "aiModel" TEXT,
    "aiPrompt" TEXT,
    "license" TEXT,
    "author" TEXT,
    "sourceUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exercise_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercise_cautions" (
    "id" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "region" "BodyRegion" NOT NULL,
    "condition" TEXT NOT NULL,
    "severity" "CautionSeverity" NOT NULL,
    "guidance" TEXT,

    CONSTRAINT "exercise_cautions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercise_relations" (
    "fromId" TEXT NOT NULL,
    "toId" TEXT NOT NULL,
    "kind" "RelationKind" NOT NULL,
    "note" TEXT,

    CONSTRAINT "exercise_relations_pkey" PRIMARY KEY ("fromId","toId","kind")
);

-- CreateTable
CREATE TABLE "exercise_prescriptions" (
    "id" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "goal" TEXT NOT NULL,
    "setsMin" INTEGER,
    "setsMax" INTEGER,
    "repsMin" INTEGER,
    "repsMax" INTEGER,
    "seconds" INTEGER,
    "rir" INTEGER,
    "pct1rmMin" INTEGER,
    "pct1rmMax" INTEGER,
    "restSeconds" INTEGER,
    "perWeek" INTEGER,
    "notes" TEXT,

    CONSTRAINT "exercise_prescriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scientific_references" (
    "id" TEXT NOT NULL,
    "doi" TEXT,
    "pmid" TEXT,
    "title" TEXT NOT NULL,
    "authors" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "journal" TEXT,
    "url" TEXT,
    "studyType" "StudyType" NOT NULL,
    "summary" TEXT,

    CONSTRAINT "scientific_references_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercise_references" (
    "exerciseId" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "claim" TEXT NOT NULL,

    CONSTRAINT "exercise_references_pkey" PRIMARY KEY ("exerciseId","referenceId")
);

-- CreateIndex
CREATE UNIQUE INDEX "muscles_slug_key" ON "muscles"("slug");

-- CreateIndex
CREATE INDEX "exercise_muscles_muscleId_idx" ON "exercise_muscles"("muscleId");

-- CreateIndex
CREATE UNIQUE INDEX "equipment_slug_key" ON "equipment"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "tags_slug_key" ON "tags"("slug");

-- CreateIndex
CREATE INDEX "exercise_tags_tagId_idx" ON "exercise_tags"("tagId");

-- CreateIndex
CREATE UNIQUE INDEX "exercise_media_exerciseId_order_key" ON "exercise_media"("exerciseId", "order");

-- CreateIndex
CREATE INDEX "exercise_cautions_exerciseId_idx" ON "exercise_cautions"("exerciseId");

-- CreateIndex
CREATE INDEX "exercise_relations_toId_idx" ON "exercise_relations"("toId");

-- CreateIndex
CREATE UNIQUE INDEX "exercise_prescriptions_exerciseId_goal_key" ON "exercise_prescriptions"("exerciseId", "goal");

-- CreateIndex
CREATE UNIQUE INDEX "scientific_references_doi_key" ON "scientific_references"("doi");

-- CreateIndex
CREATE UNIQUE INDEX "scientific_references_pmid_key" ON "scientific_references"("pmid");

-- CreateIndex
CREATE UNIQUE INDEX "exercises_slug_key" ON "exercises"("slug");

-- CreateIndex
CREATE INDEX "exercises_category_level_idx" ON "exercises"("category", "level");

-- CreateIndex
CREATE UNIQUE INDEX "exercises_source_externalId_key" ON "exercises"("source", "externalId");

-- AddForeignKey
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_baseExerciseId_fkey" FOREIGN KEY ("baseExerciseId") REFERENCES "exercises"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_muscles" ADD CONSTRAINT "exercise_muscles_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_muscles" ADD CONSTRAINT "exercise_muscles_muscleId_fkey" FOREIGN KEY ("muscleId") REFERENCES "muscles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_equipment" ADD CONSTRAINT "exercise_equipment_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_equipment" ADD CONSTRAINT "exercise_equipment_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_tags" ADD CONSTRAINT "exercise_tags_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_tags" ADD CONSTRAINT "exercise_tags_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "tags"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_media" ADD CONSTRAINT "exercise_media_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_cautions" ADD CONSTRAINT "exercise_cautions_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_relations" ADD CONSTRAINT "exercise_relations_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_relations" ADD CONSTRAINT "exercise_relations_toId_fkey" FOREIGN KEY ("toId") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_prescriptions" ADD CONSTRAINT "exercise_prescriptions_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_references" ADD CONSTRAINT "exercise_references_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_references" ADD CONSTRAINT "exercise_references_referenceId_fkey" FOREIGN KEY ("referenceId") REFERENCES "scientific_references"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Exercícios que já existiam continuam visíveis: os oficiais ficam aprovados
-- e os criados pelo atleta são marcados como dele.
UPDATE "exercises" SET "status" = 'APPROVED', "reviewedAt" = CURRENT_TIMESTAMP WHERE "userId" IS NULL;
UPDATE "exercises" SET "status" = 'APPROVED', "source" = 'USER' WHERE "userId" IS NOT NULL;
