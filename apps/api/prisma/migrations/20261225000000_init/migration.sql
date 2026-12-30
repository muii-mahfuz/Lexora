-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('organization_admin', 'managing_partner', 'lawyer', 'intake_officer', 'finance_officer', 'client');

-- CreateEnum
CREATE TYPE "MembershipState" AS ENUM ('invited', 'pending', 'active', 'suspended', 'deactivated');

-- CreateEnum
CREATE TYPE "InvitationStatus" AS ENUM ('awaiting_approval', 'sent', 'accepted', 'rejected', 'expired', 'revoked', 'replaced');

-- CreateEnum
CREATE TYPE "RoleApprovalDecision" AS ENUM ('requested', 'approved', 'rejected', 'voided', 'cancelled');

-- CreateEnum
CREATE TYPE "AuthTokenPurpose" AS ENUM ('verify', 'reset', 'email_change', 'intake_verify');

-- CreateEnum
CREATE TYPE "ClientType" AS ENUM ('person', 'company');

-- CreateEnum
CREATE TYPE "ClientStatus" AS ENUM ('prospective', 'active');

-- CreateEnum
CREATE TYPE "IntakeSource" AS ENUM ('public_form', 'portal', 'staff');

-- CreateEnum
CREATE TYPE "IntakeState" AS ENUM ('submitted', 'conflict_check', 'awaiting_approval', 'accepted', 'rejected', 'withdrawn');

-- CreateEnum
CREATE TYPE "ConflictResult" AS ENUM ('clear', 'potential_conflict');

-- CreateEnum
CREATE TYPE "PartyKind" AS ENUM ('client', 'opposing', 'related');

-- CreateEnum
CREATE TYPE "MatterState" AS ENUM ('open', 'on_hold', 'closed');

-- CreateEnum
CREATE TYPE "BillingModel" AS ENUM ('hourly', 'fixed_fee', 'retainer_based', 'expense_based');

-- CreateTable
CREATE TABLE "identity" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email_verified_at" TIMESTAMPTZ(3),
    "pending_email" TEXT,
    "failed_logins" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "identity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_token" (
    "id" UUID NOT NULL,
    "identity_id" UUID,
    "intake_request_id" UUID,
    "purpose" "AuthTokenPurpose" NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "used_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "auth_token_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" UUID NOT NULL,
    "identity_id" UUID NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "last_seen_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'BDT',
    "time_entry_enabled" BOOLEAN NOT NULL DEFAULT false,
    "time_approval_required" BOOLEAN NOT NULL DEFAULT false,
    "retention_years" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "identity_id" UUID,
    "email_normalized" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "state" "MembershipState" NOT NULL,
    "activated_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "membership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invitation" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "email_normalized" TEXT NOT NULL,
    "proposed_role" "Role" NOT NULL,
    "client_id" UUID,
    "matter_id" UUID,
    "token_hash" TEXT,
    "expires_at" TIMESTAMPTZ(3),
    "status" "InvitationStatus" NOT NULL,
    "inviter_id" UUID,
    "owner_id" UUID,
    "by_operator" BOOLEAN NOT NULL DEFAULT false,
    "role_ack_required" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "invitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_approval" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "invitation_id" UUID,
    "role" "Role" NOT NULL,
    "requester_id" UUID,
    "approver_id" UUID,
    "by_operator" BOOLEAN NOT NULL DEFAULT false,
    "decision" "RoleApprovalDecision" NOT NULL,
    "reason" TEXT,
    "decided_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "role_approval_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "type" "ClientType" NOT NULL,
    "name" TEXT NOT NULL,
    "name_normalized" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "status" "ClientStatus" NOT NULL DEFAULT 'prospective',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_contact" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "client_contact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "intake_request" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "client_id" UUID,
    "applicant_name" TEXT NOT NULL,
    "applicant_email" TEXT NOT NULL,
    "applicant_phone" TEXT,
    "summary" TEXT NOT NULL,
    "source" "IntakeSource" NOT NULL,
    "email_verified_at" TIMESTAMPTZ(3),
    "state" "IntakeState" NOT NULL DEFAULT 'submitted',
    "submitted_by" UUID,
    "conflict_result" "ConflictResult",
    "conflict_notes" TEXT,
    "checked_by" UUID,
    "checked_at" TIMESTAMPTZ(3),
    "decided_by" UUID,
    "decided_at" TIMESTAMPTZ(3),
    "decision_reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "intake_request_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "party" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "intake_request_id" UUID,
    "matter_id" UUID,
    "name" TEXT NOT NULL,
    "name_normalized" TEXT NOT NULL,
    "kind" "PartyKind" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "party_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "matter" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "number" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "client_id" UUID NOT NULL,
    "intake_request_id" UUID NOT NULL,
    "responsible_lawyer_id" UUID NOT NULL,
    "state" "MatterState" NOT NULL DEFAULT 'open',
    "billing_model" "BillingModel" NOT NULL,
    "hourly_rate" DECIMAL(14,2),
    "fixed_fee" DECIMAL(14,2),
    "closure_requested_by" UUID,
    "closure_requested_at" TIMESTAMPTZ(3),
    "closure_reason" TEXT,
    "closure_approved_by" UUID,
    "closed_at" TIMESTAMPTZ(3),
    "archived_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "matter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "matter_member" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "matter_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "removed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "matter_member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "matter_sequence" (
    "organization_id" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "last_value" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "matter_sequence_pkey" PRIMARY KEY ("organization_id","year")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" UUID NOT NULL,
    "organization_id" UUID,
    "actor_id" UUID,
    "action" TEXT NOT NULL,
    "target_type" TEXT NOT NULL,
    "target_id" TEXT NOT NULL,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "identity_email_key" ON "identity"("email");

-- CreateIndex
CREATE UNIQUE INDEX "auth_token_token_hash_key" ON "auth_token"("token_hash");

-- CreateIndex
CREATE INDEX "auth_token_identity_id_purpose_idx" ON "auth_token"("identity_id", "purpose");

-- CreateIndex
CREATE INDEX "auth_token_intake_request_id_purpose_idx" ON "auth_token"("intake_request_id", "purpose");

-- CreateIndex
CREATE INDEX "session_identity_id_idx" ON "session"("identity_id");

-- CreateIndex
CREATE INDEX "session_expires_at_idx" ON "session"("expires_at");

-- CreateIndex
CREATE INDEX "membership_organization_id_role_state_idx" ON "membership"("organization_id", "role", "state");

-- CreateIndex
CREATE INDEX "membership_identity_id_organization_id_idx" ON "membership"("identity_id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "membership_id_organization_id_key" ON "membership"("id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "membership_organization_id_email_normalized_key" ON "membership"("organization_id", "email_normalized");

-- CreateIndex
CREATE UNIQUE INDEX "invitation_token_hash_key" ON "invitation"("token_hash");

-- CreateIndex
CREATE INDEX "invitation_organization_id_email_normalized_status_idx" ON "invitation"("organization_id", "email_normalized", "status");

-- CreateIndex
CREATE INDEX "invitation_organization_id_membership_id_idx" ON "invitation"("organization_id", "membership_id");

-- CreateIndex
CREATE UNIQUE INDEX "invitation_id_organization_id_key" ON "invitation"("id", "organization_id");

-- CreateIndex
CREATE INDEX "role_approval_organization_id_membership_id_decision_idx" ON "role_approval"("organization_id", "membership_id", "decision");

-- CreateIndex
CREATE INDEX "role_approval_organization_id_invitation_id_idx" ON "role_approval"("organization_id", "invitation_id");

-- CreateIndex
CREATE UNIQUE INDEX "role_approval_id_organization_id_key" ON "role_approval"("id", "organization_id");

-- CreateIndex
CREATE INDEX "client_organization_id_name_normalized_idx" ON "client"("organization_id", "name_normalized");

-- CreateIndex
CREATE INDEX "client_organization_id_status_idx" ON "client"("organization_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "client_id_organization_id_key" ON "client"("id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "client_contact_id_organization_id_key" ON "client_contact"("id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "client_contact_organization_id_client_id_membership_id_key" ON "client_contact"("organization_id", "client_id", "membership_id");

-- CreateIndex
CREATE INDEX "intake_request_organization_id_state_idx" ON "intake_request"("organization_id", "state");

-- CreateIndex
CREATE INDEX "intake_request_organization_id_client_id_idx" ON "intake_request"("organization_id", "client_id");

-- CreateIndex
CREATE UNIQUE INDEX "intake_request_id_organization_id_key" ON "intake_request"("id", "organization_id");

-- CreateIndex
CREATE INDEX "party_organization_id_name_normalized_idx" ON "party"("organization_id", "name_normalized");

-- CreateIndex
CREATE INDEX "party_organization_id_intake_request_id_idx" ON "party"("organization_id", "intake_request_id");

-- CreateIndex
CREATE INDEX "party_organization_id_matter_id_idx" ON "party"("organization_id", "matter_id");

-- CreateIndex
CREATE UNIQUE INDEX "party_id_organization_id_key" ON "party"("id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "matter_intake_request_id_key" ON "matter"("intake_request_id");

-- CreateIndex
CREATE INDEX "matter_organization_id_state_idx" ON "matter"("organization_id", "state");

-- CreateIndex
CREATE INDEX "matter_organization_id_responsible_lawyer_id_idx" ON "matter"("organization_id", "responsible_lawyer_id");

-- CreateIndex
CREATE UNIQUE INDEX "matter_id_organization_id_key" ON "matter"("id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "matter_intake_request_id_organization_id_key" ON "matter"("intake_request_id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "matter_organization_id_number_key" ON "matter"("organization_id", "number");

-- CreateIndex
CREATE INDEX "matter_member_organization_id_membership_id_idx" ON "matter_member"("organization_id", "membership_id");

-- CreateIndex
CREATE UNIQUE INDEX "matter_member_id_organization_id_key" ON "matter_member"("id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "matter_member_organization_id_matter_id_membership_id_key" ON "matter_member"("organization_id", "matter_id", "membership_id");

-- CreateIndex
CREATE INDEX "audit_log_organization_id_at_idx" ON "audit_log"("organization_id", "at");

-- CreateIndex
CREATE INDEX "audit_log_target_type_target_id_idx" ON "audit_log"("target_type", "target_id");

-- AddForeignKey
ALTER TABLE "auth_token" ADD CONSTRAINT "auth_token_identity_id_fkey" FOREIGN KEY ("identity_id") REFERENCES "identity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_token" ADD CONSTRAINT "auth_token_intake_request_id_fkey" FOREIGN KEY ("intake_request_id") REFERENCES "intake_request"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_identity_id_fkey" FOREIGN KEY ("identity_id") REFERENCES "identity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership" ADD CONSTRAINT "membership_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership" ADD CONSTRAINT "membership_identity_id_fkey" FOREIGN KEY ("identity_id") REFERENCES "identity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_membership_id_organization_id_fkey" FOREIGN KEY ("membership_id", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_inviter_id_organization_id_fkey" FOREIGN KEY ("inviter_id", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_owner_id_organization_id_fkey" FOREIGN KEY ("owner_id", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_client_id_organization_id_fkey" FOREIGN KEY ("client_id", "organization_id") REFERENCES "client"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_matter_id_organization_id_fkey" FOREIGN KEY ("matter_id", "organization_id") REFERENCES "matter"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_approval" ADD CONSTRAINT "role_approval_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_approval" ADD CONSTRAINT "role_approval_membership_id_organization_id_fkey" FOREIGN KEY ("membership_id", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_approval" ADD CONSTRAINT "role_approval_invitation_id_organization_id_fkey" FOREIGN KEY ("invitation_id", "organization_id") REFERENCES "invitation"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_approval" ADD CONSTRAINT "role_approval_requester_id_organization_id_fkey" FOREIGN KEY ("requester_id", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_approval" ADD CONSTRAINT "role_approval_approver_id_organization_id_fkey" FOREIGN KEY ("approver_id", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client" ADD CONSTRAINT "client_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_contact" ADD CONSTRAINT "client_contact_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_contact" ADD CONSTRAINT "client_contact_client_id_organization_id_fkey" FOREIGN KEY ("client_id", "organization_id") REFERENCES "client"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_contact" ADD CONSTRAINT "client_contact_membership_id_organization_id_fkey" FOREIGN KEY ("membership_id", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "intake_request" ADD CONSTRAINT "intake_request_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "intake_request" ADD CONSTRAINT "intake_request_client_id_organization_id_fkey" FOREIGN KEY ("client_id", "organization_id") REFERENCES "client"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "intake_request" ADD CONSTRAINT "intake_request_submitted_by_organization_id_fkey" FOREIGN KEY ("submitted_by", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "intake_request" ADD CONSTRAINT "intake_request_checked_by_organization_id_fkey" FOREIGN KEY ("checked_by", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "intake_request" ADD CONSTRAINT "intake_request_decided_by_organization_id_fkey" FOREIGN KEY ("decided_by", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "party" ADD CONSTRAINT "party_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "party" ADD CONSTRAINT "party_intake_request_id_organization_id_fkey" FOREIGN KEY ("intake_request_id", "organization_id") REFERENCES "intake_request"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "party" ADD CONSTRAINT "party_matter_id_organization_id_fkey" FOREIGN KEY ("matter_id", "organization_id") REFERENCES "matter"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matter" ADD CONSTRAINT "matter_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matter" ADD CONSTRAINT "matter_client_id_organization_id_fkey" FOREIGN KEY ("client_id", "organization_id") REFERENCES "client"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matter" ADD CONSTRAINT "matter_intake_request_id_organization_id_fkey" FOREIGN KEY ("intake_request_id", "organization_id") REFERENCES "intake_request"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matter" ADD CONSTRAINT "matter_responsible_lawyer_id_organization_id_fkey" FOREIGN KEY ("responsible_lawyer_id", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matter_member" ADD CONSTRAINT "matter_member_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matter_member" ADD CONSTRAINT "matter_member_matter_id_organization_id_fkey" FOREIGN KEY ("matter_id", "organization_id") REFERENCES "matter"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matter_member" ADD CONSTRAINT "matter_member_membership_id_organization_id_fkey" FOREIGN KEY ("membership_id", "organization_id") REFERENCES "membership"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matter_sequence" ADD CONSTRAINT "matter_sequence_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "identity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- =============================================================================
-- Custom DB-level constraints & triggers
-- =============================================================================

-- At most one active invitation (awaiting_approval or sent) per (organization, email)
CREATE UNIQUE INDEX "invitation_one_active_per_org_email_idx"
ON "invitation" ("organization_id", "email_normalized")
WHERE "status" IN ('awaiting_approval', 'sent');

-- Append-only / insert-only audit_log enforcement
CREATE OR REPLACE FUNCTION "prevent_audit_log_mutation"()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only; % is not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "audit_log_no_update_or_delete"
BEFORE UPDATE OR DELETE ON "audit_log"
FOR EACH ROW
EXECUTE FUNCTION "prevent_audit_log_mutation"();
