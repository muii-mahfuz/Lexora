-- CreateEnum
CREATE TYPE "CaseStatus" AS ENUM ('active', 'closed');

-- CreateEnum
CREATE TYPE "EventKind" AS ENUM ('hearing', 'meeting', 'deadline');

-- CreateEnum
CREATE TYPE "EventStatus" AS ENUM ('scheduled', 'completed', 'missed', 'cancelled');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('todo', 'in_progress', 'done', 'cancelled');

-- CreateEnum
CREATE TYPE "TaskPriority" AS ENUM ('low', 'medium', 'high', 'urgent');

-- CreateEnum
CREATE TYPE "DocumentCategory" AS ENUM ('pleading', 'evidence', 'agreement', 'correspondence', 'court_order', 'other');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('matter_assigned', 'task_assigned', 'event_assigned', 'event_changed', 'mentioned');

-- CreateEnum
CREATE TYPE "NotificationTarget" AS ENUM ('matter', 'task', 'event', 'comment');

-- CreateTable
CREATE TABLE "case" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "matter_id" UUID NOT NULL,
    "creator_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "court" TEXT NOT NULL,
    "case_number" TEXT NOT NULL,
    "status" "CaseStatus" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "case_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "matter_id" UUID NOT NULL,
    "case_id" UUID,
    "creator_id" UUID NOT NULL,
    "kind" "EventKind" NOT NULL,
    "title" TEXT NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "status" "EventStatus" NOT NULL DEFAULT 'scheduled',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_responsible" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "removed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "event_responsible_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "matter_id" UUID NOT NULL,
    "assignee_id" UUID NOT NULL,
    "creator_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "due_at" TIMESTAMPTZ(3) NOT NULL,
    "status" "TaskStatus" NOT NULL DEFAULT 'todo',
    "priority" "TaskPriority" NOT NULL DEFAULT 'medium',
    "completed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checklist_item" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "matter_id" UUID NOT NULL,
    "task_id" UUID,
    "position" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "checklist_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comment" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "matter_id" UUID NOT NULL,
    "task_id" UUID,
    "author_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "comment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comment_mention" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "comment_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "comment_mention_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "matter_id" UUID NOT NULL,
    "creator_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category" "DocumentCategory" NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "restricted" BOOLEAN NOT NULL DEFAULT false,
    "archived_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_version" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "file_key" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "mime" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "document_version_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_access" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "removed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "document_access_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "matter_id" UUID NOT NULL,
    "type" "NotificationType" NOT NULL,
    "target_type" "NotificationTarget" NOT NULL,
    "target_id" UUID NOT NULL,
    "read_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "notification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "case_organization_id_matter_id_idx" ON "case"("organization_id", "matter_id");

-- CreateIndex
CREATE UNIQUE INDEX "case_id_organization_id_key" ON "case"("id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "case_id_matter_id_organization_id_key" ON "case"("id", "matter_id", "organization_id");

-- CreateIndex
CREATE INDEX "event_organization_id_matter_id_starts_at_idx" ON "event"("organization_id", "matter_id", "starts_at");

-- CreateIndex
CREATE INDEX "event_organization_id_starts_at_idx" ON "event"("organization_id", "starts_at");

-- CreateIndex
CREATE UNIQUE INDEX "event_id_organization_id_key" ON "event"("id", "organization_id");

-- CreateIndex
CREATE INDEX "event_responsible_organization_id_membership_id_idx" ON "event_responsible"("organization_id", "membership_id");

-- CreateIndex
CREATE UNIQUE INDEX "event_responsible_id_organization_id_key" ON "event_responsible"("id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "event_responsible_organization_id_event_id_membership_id_key" ON "event_responsible"("organization_id", "event_id", "membership_id");

-- CreateIndex
CREATE INDEX "task_organization_id_matter_id_due_at_idx" ON "task"("organization_id", "matter_id", "due_at");

-- CreateIndex
CREATE INDEX "task_organization_id_assignee_id_status_due_at_idx" ON "task"("organization_id", "assignee_id", "status", "due_at");

-- CreateIndex
CREATE UNIQUE INDEX "task_id_organization_id_key" ON "task"("id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "task_id_matter_id_organization_id_key" ON "task"("id", "matter_id", "organization_id");

-- CreateIndex
CREATE INDEX "checklist_item_organization_id_matter_id_task_id_position_idx" ON "checklist_item"("organization_id", "matter_id", "task_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "checklist_item_id_organization_id_key" ON "checklist_item"("id", "organization_id");

-- CreateIndex
CREATE INDEX "comment_organization_id_matter_id_created_at_idx" ON "comment"("organization_id", "matter_id", "created_at");

-- CreateIndex
CREATE INDEX "comment_organization_id_task_id_created_at_idx" ON "comment"("organization_id", "task_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "comment_id_organization_id_key" ON "comment"("id", "organization_id");

-- CreateIndex
CREATE INDEX "comment_mention_organization_id_membership_id_idx" ON "comment_mention"("organization_id", "membership_id");

-- CreateIndex
CREATE UNIQUE INDEX "comment_mention_id_organization_id_key" ON "comment_mention"("id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "comment_mention_organization_id_comment_id_membership_id_key" ON "comment_mention"("organization_id", "comment_id", "membership_id");

-- CreateIndex
CREATE INDEX "document_organization_id_matter_id_archived_at_idx" ON "document"("organization_id", "matter_id", "archived_at");

-- CreateIndex
CREATE UNIQUE INDEX "document_id_organization_id_key" ON "document"("id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "document_version_file_key_key" ON "document_version"("file_key");

-- CreateIndex
CREATE UNIQUE INDEX "document_version_id_organization_id_key" ON "document_version"("id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "document_version_organization_id_document_id_number_key" ON "document_version"("organization_id", "document_id", "number");

-- CreateIndex
CREATE INDEX "document_access_organization_id_membership_id_idx" ON "document_access"("organization_id", "membership_id");

-- CreateIndex
CREATE UNIQUE INDEX "document_access_id_organization_id_key" ON "document_access"("id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "document_access_organization_id_document_id_membership_id_key" ON "document_access"("organization_id", "document_id", "membership_id");

-- CreateIndex
CREATE INDEX "notification_organization_id_membership_id_read_at_created__idx" ON "notification"("organization_id", "membership_id", "read_at", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "notification_id_organization_id_key" ON "notification"("id", "organization_id");

-- AddForeignKey
ALTER TABLE "case" ADD CONSTRAINT "case_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case" ADD CONSTRAINT "case_matter_id_organization_id_fkey" FOREIGN KEY ("matter_id", "organization_id") REFERENCES "matter"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case" ADD CONSTRAINT "case_creator_id_organization_id_fkey" FOREIGN KEY ("creator_id", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event" ADD CONSTRAINT "event_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event" ADD CONSTRAINT "event_matter_id_organization_id_fkey" FOREIGN KEY ("matter_id", "organization_id") REFERENCES "matter"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event" ADD CONSTRAINT "event_case_id_matter_id_organization_id_fkey" FOREIGN KEY ("case_id", "matter_id", "organization_id") REFERENCES "case"("id", "matter_id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event" ADD CONSTRAINT "event_creator_id_organization_id_fkey" FOREIGN KEY ("creator_id", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_responsible" ADD CONSTRAINT "event_responsible_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_responsible" ADD CONSTRAINT "event_responsible_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_responsible" ADD CONSTRAINT "event_responsible_membership_id_organization_id_fkey" FOREIGN KEY ("membership_id", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task" ADD CONSTRAINT "task_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task" ADD CONSTRAINT "task_matter_id_organization_id_fkey" FOREIGN KEY ("matter_id", "organization_id") REFERENCES "matter"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task" ADD CONSTRAINT "task_assignee_id_organization_id_fkey" FOREIGN KEY ("assignee_id", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task" ADD CONSTRAINT "task_creator_id_organization_id_fkey" FOREIGN KEY ("creator_id", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklist_item" ADD CONSTRAINT "checklist_item_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklist_item" ADD CONSTRAINT "checklist_item_matter_id_organization_id_fkey" FOREIGN KEY ("matter_id", "organization_id") REFERENCES "matter"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklist_item" ADD CONSTRAINT "checklist_item_task_id_matter_id_organization_id_fkey" FOREIGN KEY ("task_id", "matter_id", "organization_id") REFERENCES "task"("id", "matter_id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment" ADD CONSTRAINT "comment_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment" ADD CONSTRAINT "comment_matter_id_organization_id_fkey" FOREIGN KEY ("matter_id", "organization_id") REFERENCES "matter"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment" ADD CONSTRAINT "comment_task_id_matter_id_organization_id_fkey" FOREIGN KEY ("task_id", "matter_id", "organization_id") REFERENCES "task"("id", "matter_id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment" ADD CONSTRAINT "comment_author_id_organization_id_fkey" FOREIGN KEY ("author_id", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment_mention" ADD CONSTRAINT "comment_mention_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment_mention" ADD CONSTRAINT "comment_mention_comment_id_organization_id_fkey" FOREIGN KEY ("comment_id", "organization_id") REFERENCES "comment"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment_mention" ADD CONSTRAINT "comment_mention_membership_id_organization_id_fkey" FOREIGN KEY ("membership_id", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document" ADD CONSTRAINT "document_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document" ADD CONSTRAINT "document_matter_id_organization_id_fkey" FOREIGN KEY ("matter_id", "organization_id") REFERENCES "matter"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document" ADD CONSTRAINT "document_creator_id_organization_id_fkey" FOREIGN KEY ("creator_id", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_version" ADD CONSTRAINT "document_version_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_version" ADD CONSTRAINT "document_version_document_id_organization_id_fkey" FOREIGN KEY ("document_id", "organization_id") REFERENCES "document"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_version" ADD CONSTRAINT "document_version_uploaded_by_organization_id_fkey" FOREIGN KEY ("uploaded_by", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_access" ADD CONSTRAINT "document_access_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_access" ADD CONSTRAINT "document_access_document_id_organization_id_fkey" FOREIGN KEY ("document_id", "organization_id") REFERENCES "document"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_access" ADD CONSTRAINT "document_access_membership_id_organization_id_fkey" FOREIGN KEY ("membership_id", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification" ADD CONSTRAINT "notification_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification" ADD CONSTRAINT "notification_membership_id_organization_id_fkey" FOREIGN KEY ("membership_id", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification" ADD CONSTRAINT "notification_matter_id_organization_id_fkey" FOREIGN KEY ("matter_id", "organization_id") REFERENCES "matter"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- =============================================================================
-- Custom DB-level constraints & triggers
-- =============================================================================

-- A Hearing belongs to a Case
ALTER TABLE "event" ADD CONSTRAINT "event_hearing_has_case_check" CHECK ("kind" <> 'hearing' OR "case_id" IS NOT NULL);

-- Versions count from 1 and hold a real file of at most 25 MB
ALTER TABLE "document_version" ADD CONSTRAINT "document_version_number_check" CHECK ("number" >= 1);
ALTER TABLE "document_version" ADD CONSTRAINT "document_version_size_check" CHECK ("size" BETWEEN 1 AND 26214400);

-- Document versions, notes and their mentions never change once saved
CREATE OR REPLACE FUNCTION "prevent_saved_row_mutation"()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION '% rows are never changed; % is not allowed', TG_TABLE_NAME, TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "document_version_no_update_or_delete"
BEFORE UPDATE OR DELETE ON "document_version"
FOR EACH ROW
EXECUTE FUNCTION "prevent_saved_row_mutation"();

CREATE TRIGGER "comment_no_update_or_delete"
BEFORE UPDATE OR DELETE ON "comment"
FOR EACH ROW
EXECUTE FUNCTION "prevent_saved_row_mutation"();

CREATE TRIGGER "comment_mention_no_update_or_delete"
BEFORE UPDATE OR DELETE ON "comment_mention"
FOR EACH ROW
EXECUTE FUNCTION "prevent_saved_row_mutation"();
