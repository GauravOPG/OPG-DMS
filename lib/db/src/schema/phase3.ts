import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  numeric,
  date,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import {
  orgFunctions,
  departments,
  profitCentres,
  locations,
  posts,
  employees,
} from "./org";
import { users } from "./users";
import { workItems } from "./workItems";
import { dataClassificationEnum } from "./phase2";

// ============================================================================
// M3 — MULTI-TIER DELEGATION (SOW §5)
// ============================================================================

export const delegations = pgTable(
  "delegations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    delegationNo: varchar("delegation_no", { length: 48 }).notNull().unique(),
    parentDelegationId: uuid("parent_delegation_id"),
    rootDelegationId: uuid("root_delegation_id"),
    tierLevel: integer("tier_level").notNull().default(1),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description"),
    category: varchar("category", { length: 64 }).notNull().default("operational"),
    priority: varchar("priority", { length: 16 }).notNull().default("medium"),
    delegatorPostId: uuid("delegator_post_id")
      .notNull()
      .references(() => posts.id),
    rcPostId: uuid("rc_post_id")
      .notNull()
      .references(() => posts.id),
    coRcPostIds: jsonb("co_rc_post_ids").$type<string[]>().notNull().default([]),
    watcherPostIds: jsonb("watcher_post_ids").$type<string[]>().notNull().default([]),
    verifierPostId: uuid("verifier_post_id").references(() => posts.id),
    requestedDate: date("requested_date").notNull(),
    originalPromiseDate: date("original_promise_date"),
    currentPromiseDate: date("current_promise_date"),
    promiseRevisionCount: integer("promise_revision_count").notNull().default(0),
    status: varchar("status", { length: 32 }).notNull().default("open"),
    // open | in_progress | submitted_for_verification | verified_closed | rejected | cancelled
    proofAttachments: jsonb("proof_attachments")
      .$type<Array<{ fileName: string; objectPath: string }>>()
      .notNull()
      .default([]),
    closureRemarks: text("closure_remarks"),
    verificationRemarks: text("verification_remarks"),
    isRecurring: boolean("is_recurring").notNull().default(false),
    recurrenceRule: jsonb("recurrence_rule").$type<Record<string, unknown> | null>(),
    workItemId: uuid("work_item_id").references(() => workItems.id),
    sourceRefType: varchar("source_ref_type", { length: 48 }),
    sourceRefId: uuid("source_ref_id"),
    isManagementDelegation: boolean("is_management_delegation").notNull().default(false),
    pfcId: uuid("pfc_id").references(() => profitCentres.id),
    departmentId: uuid("department_id").references(() => departments.id),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdByUserId: uuid("created_by_user_id").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_delegations_rc_status").on(t.rcPostId, t.status),
    index("idx_delegations_delegator").on(t.delegatorPostId),
    index("idx_delegations_parent").on(t.parentDelegationId),
  ],
);

export const delegationPromiseRevisions = pgTable(
  "delegation_promise_revisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    delegationId: uuid("delegation_id")
      .notNull()
      .references(() => delegations.id, { onDelete: "cascade" }),
    requestedByPostId: uuid("requested_by_post_id").references(() => posts.id),
    oldPromiseDate: date("old_promise_date"),
    newPromiseDate: date("new_promise_date").notNull(),
    reason: text("reason").notNull(),
    status: varchar("status", { length: 24 }).notNull().default("pending"), // pending | approved | rejected
    reviewedByPostId: uuid("reviewed_by_post_id").references(() => posts.id),
    reviewRemarks: text("review_remarks"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_del_rev_delegation").on(t.delegationId)],
);

// ============================================================================
// M4 — CYCLIC LIST OF ACTIVITIES (CL) (SOW §6)
// ============================================================================

export const clRoleTemplates = pgTable("cl_role_templates", {
  id: uuid("id").defaultRandom().primaryKey(),
  templateCode: varchar("template_code", { length: 48 }).notNull().unique(),
  name: varchar("name", { length: 180 }).notNull(),
  functionId: uuid("function_id").references(() => orgFunctions.id),
  description: text("description"),
  activitiesJson: jsonb("activities_json")
    .$type<
      Array<{
        name: string;
        frequency: string;
        dueTimeRule: string;
        expectedOutput: string;
        evidenceMandatory: boolean;
        dayOfMonth?: number;
        weekdays?: number[];
      }>
    >()
    .notNull()
    .default([]),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const clMasters = pgTable(
  "cl_masters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    activityNo: varchar("activity_no", { length: 48 }).notNull().unique(),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description"),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id),
    functionId: uuid("function_id").references(() => orgFunctions.id),
    roleTemplateId: uuid("role_template_id").references(() => clRoleTemplates.id),
    frequency: varchar("frequency", { length: 32 }).notNull().default("daily"),
    recurrenceConfig: jsonb("recurrence_config")
      .$type<{
        weekdays?: number[];
        dayOfMonth?: number;
        nthWeek?: number;
        nthWeekday?: number;
        monthOfYear?: number;
        rollRule?: "next_working_day" | "previous_working_day" | "none";
      }>()
      .notNull()
      .default({}),
    dueTimeRule: varchar("due_time_rule", { length: 32 }).notNull().default("17:00 IST"),
    expectedOutput: varchar("expected_output", { length: 255 }),
    linkedFormatId: uuid("linked_format_id"),
    checklistItems: jsonb("checklist_items")
      .$type<Array<{ label: string; isMandatory: boolean }>>()
      .notNull()
      .default([]),
    evidenceMandatory: boolean("evidence_mandatory").notNull().default(false),
    verifierPostId: uuid("verifier_post_id").references(() => posts.id),
    sourceMode: varchar("source_mode", { length: 24 }).notNull().default("top_down"), // bottom_up | top_down
    approvalStatus: varchar("approval_status", { length: 24 }).notNull().default("approved"), // draft | pending_hod | approved | rejected
    approvedByPostId: uuid("approved_by_post_id").references(() => posts.id),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    version: integer("version").notNull().default(1),
    versionHistory: jsonb("version_history")
      .$type<Array<{ version: number; changedAt: string; summary: string }>>()
      .notNull()
      .default([]),
    isActive: boolean("is_active").notNull().default(true),
    effectiveFrom: date("effective_from").defaultNow().notNull(),
    effectiveTo: date("effective_to"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_cl_masters_post").on(t.postId, t.approvalStatus)],
);

export const clOccurrences = pgTable(
  "cl_occurrences",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clMasterId: uuid("cl_master_id")
      .notNull()
      .references(() => clMasters.id, { onDelete: "cascade" }),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id),
    verifierPostId: uuid("verifier_post_id").references(() => posts.id),
    occurrenceDate: date("occurrence_date").notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    status: varchar("status", { length: 32 }).notNull().default("open"),
    // open | in_progress | submitted_for_verification | verified_closed | rejected | na_pending | na_approved
    remarks: text("remarks"),
    proofAttachments: jsonb("proof_attachments")
      .$type<Array<{ fileName: string; objectPath: string }>>()
      .notNull()
      .default([]),
    naReason: text("na_reason"),
    verificationRemarks: text("verification_remarks"),
    isSpotChecked: boolean("is_spot_checked").notNull().default(false),
    workItemId: uuid("work_item_id").references(() => workItems.id),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_cl_occ_post_date").on(t.postId, t.occurrenceDate),
    index("idx_cl_occ_status").on(t.status),
  ],
);

// ============================================================================
// M10 — HELPSLIP 1-3-1 DECISION MAKING (SOW §12)
// ============================================================================

export const helpslips = pgTable(
  "helpslips",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    helpslipNo: varchar("helpslip_no", { length: 48 }).notNull().unique(),
    title: varchar("title", { length: 255 }).notNull(),
    topic: varchar("topic", { length: 96 }).notNull().default("Operations"),
    problem: text("problem").notNull(),
    background: text("background").notNull(),
    solution1: jsonb("solution_1")
      .$type<{ title: string; pros: string; cons: string; costImpact: string }>()
      .notNull(),
    solution2: jsonb("solution_2")
      .$type<{ title: string; pros: string; cons: string; costImpact: string }>()
      .notNull(),
    solution3: jsonb("solution_3")
      .$type<{ title: string; pros: string; cons: string; costImpact: string }>()
      .notNull(),
    recommendedOption: integer("recommended_option").notNull(), // 1 | 2 | 3
    recommendationRationale: text("recommendation_rationale").notNull(),
    decisionNeededBy: date("decision_needed_by").notNull(),
    raiserPostId: uuid("raiser_post_id")
      .notNull()
      .references(() => posts.id),
    decisionMakerPostId: uuid("decision_maker_post_id")
      .notNull()
      .references(() => posts.id),
    watcherPostIds: jsonb("watcher_post_ids").$type<string[]>().notNull().default([]),
    status: varchar("status", { length: 24 }).notNull().default("open"),
    // open | queried_back | escalated | decided | closed
    decisionAction: varchar("decision_action", { length: 32 }),
    chosenOption: integer("chosen_option"),
    decisionRemarks: text("decision_remarks"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decidedByPostId: uuid("decided_by_post_id").references(() => posts.id),
    linkedEntityType: varchar("linked_entity_type", { length: 48 }),
    linkedEntityId: varchar("linked_entity_id", { length: 64 }),
    spawnedDelegationIds: jsonb("spawned_delegation_ids").$type<string[]>().notNull().default([]),
    departmentId: uuid("department_id").references(() => departments.id),
    workItemId: uuid("work_item_id").references(() => workItems.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_helpslips_dm_status").on(t.decisionMakerPostId, t.status),
    index("idx_helpslips_raiser").on(t.raiserPostId),
  ],
);

export const helpslipChainEntries = pgTable(
  "helpslip_chain_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    helpslipId: uuid("helpslip_id")
      .notNull()
      .references(() => helpslips.id, { onDelete: "cascade" }),
    stepOrder: integer("step_order").notNull().default(1),
    actorPostId: uuid("actor_post_id").references(() => posts.id),
    targetPostId: uuid("target_post_id").references(() => posts.id),
    action: varchar("action", { length: 32 }).notNull(),
    appendedRecommendation: text("appended_recommendation"),
    remarks: text("remarks"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_helpslip_chain_hs").on(t.helpslipId)],
);

// ============================================================================
// M19 — WAY OF WORKING & SOP LIBRARY (SOW §21)
// ============================================================================

export const wowProcessRegister = pgTable("wow_process_register", {
  id: uuid("id").defaultRandom().primaryKey(),
  processCode: varchar("process_code", { length: 48 }).notNull().unique(),
  functionId: uuid("function_id").references(() => orgFunctions.id),
  area: varchar("area", { length: 120 }).notNull(),
  processName: varchar("process_name", { length: 255 }).notNull(),
  ownerPostId: uuid("owner_post_id").references(() => posts.id),
  linkedFmsProcessId: uuid("linked_fms_process_id"),
  sopStatus: varchar("sop_status", { length: 32 }).notNull().default("not_made"), // made | under_preparation | not_made
  version: integer("version").notNull().default(1),
  lastAuditDate: date("last_audit_date"),
  lastAuditScore: integer("last_audit_score"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const wowSops = pgTable("wow_sops", {
  id: uuid("id").defaultRandom().primaryKey(),
  sopNo: varchar("sop_no", { length: 48 }).notNull().unique(),
  title: varchar("title", { length: 255 }).notNull(),
  area: varchar("area", { length: 120 }).notNull(),
  functionId: uuid("function_id").references(() => orgFunctions.id),
  ownerPostId: uuid("owner_post_id").references(() => posts.id),
  processRegisterId: uuid("process_register_id").references(() => wowProcessRegister.id),
  version: integer("version").notNull().default(1),
  status: varchar("status", { length: 32 }).notNull().default("draft"), // draft | pending_hod | pending_management | approved | superseded
  contentMarkdown: text("content_markdown").notNull().default(""),
  linkedFmsStepCodes: jsonb("linked_fms_step_codes").$type<string[]>().notNull().default([]),
  linkedClMasterIds: jsonb("linked_cl_master_ids").$type<string[]>().notNull().default([]),
  linkedFormatIds: jsonb("linked_format_ids").$type<string[]>().notNull().default([]),
  linkedVideoIds: jsonb("linked_video_ids").$type<string[]>().notNull().default([]),
  dwmItems: jsonb("dwm_items")
    .$type<
      Array<{
        name: string;
        frequency: string;
        dueTimeRule: string;
        expectedOutput: string;
        evidenceMandatory: boolean;
      }>
    >()
    .notNull()
    .default([]),
  hodApprovedAt: timestamp("hod_approved_at", { withTimezone: true }),
  mgmtApprovedAt: timestamp("mgmt_approved_at", { withTimezone: true }),
  effectiveFrom: date("effective_from").defaultNow().notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const wowSopAcknowledgements = pgTable(
  "wow_sop_acknowledgements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sopId: uuid("sop_id")
      .notNull()
      .references(() => wowSops.id, { onDelete: "cascade" }),
    sopVersion: integer("sop_version").notNull().default(1),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id),
    employeeId: uuid("employee_id").references(() => employees.id),
    userId: uuid("user_id").references(() => users.id),
    status: varchar("status", { length: 24 }).notNull().default("pending"), // pending | acknowledged
    acknowledgedAt: timestamp("acknowledged_at", { withTimezone: true }),
    triggeredByTransferId: uuid("triggered_by_transfer_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_wow_ack_post").on(t.postId, t.status)],
);

export const wowChangeRequests = pgTable("wow_change_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  crNo: varchar("cr_no", { length: 48 }).notNull().unique(),
  sopId: uuid("sop_id")
    .notNull()
    .references(() => wowSops.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  impactAnalysis: text("impact_analysis").notNull(),
  proposedChanges: text("proposed_changes").notNull(),
  requestedByPostId: uuid("requested_by_post_id").references(() => posts.id),
  status: varchar("status", { length: 24 }).notNull().default("pending"), // pending | approved | rejected | implemented
  approvedByPostId: uuid("approved_by_post_id").references(() => posts.id),
  effectiveDate: date("effective_date"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const wowRosters = pgTable("wow_rosters", {
  id: uuid("id").defaultRandom().primaryKey(),
  locationId: uuid("location_id").references(() => locations.id),
  shiftName: varchar("shift_name", { length: 64 }).notNull(),
  shiftStart: varchar("shift_start", { length: 16 }).notNull(),
  shiftEnd: varchar("shift_end", { length: 16 }).notNull(),
  effectiveFrom: date("effective_from").notNull(),
  effectiveTo: date("effective_to"),
  assignedPostIds: jsonb("assigned_post_ids").$type<string[]>().notNull().default([]),
  notes: text("notes"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const wowAudits = pgTable("wow_audits", {
  id: uuid("id").defaultRandom().primaryKey(),
  auditNo: varchar("audit_no", { length: 48 }).notNull().unique(),
  processRegisterId: uuid("process_register_id").references(() => wowProcessRegister.id),
  sopId: uuid("sop_id").references(() => wowSops.id),
  auditorPostId: uuid("auditor_post_id").references(() => posts.id),
  auditDate: date("audit_date").notNull(),
  checklistResults: jsonb("checklist_results")
    .$type<Array<{ item: string; passed: boolean; remarks?: string }>>()
    .notNull()
    .default([]),
  scorePct: integer("score_pct").notNull().default(100),
  nonConformitiesCount: integer("non_conformities_count").notNull().default(0),
  spawnedDelegationIds: jsonb("spawned_delegation_ids").$type<string[]>().notNull().default([]),
  remarks: text("remarks"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const wowGaps = pgTable("wow_gaps", {
  id: uuid("id").defaultRandom().primaryKey(),
  gapNo: varchar("gap_no", { length: 48 }).notNull().unique(),
  functionId: uuid("function_id").references(() => orgFunctions.id),
  area: varchar("area", { length: 120 }).notNull(),
  description: text("description").notNull(),
  priority: varchar("priority", { length: 16 }).notNull().default("medium"),
  solutionProcess: text("solution_process").notNull(),
  solutionSystem: text("solution_system").notNull(),
  solutionGovernance: text("solution_governance").notNull(),
  recommendedPath: text("recommended_path").notNull(),
  rcPostId: uuid("rc_post_id").references(() => posts.id),
  targetDate: date("target_date"),
  status: varchar("status", { length: 24 }).notNull().default("open"), // open | in_progress | closed
  lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
  reviewNotes: text("review_notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// M20 — HR LIFECYCLE (SOW §22)
// ============================================================================

export const hrRequisitions = pgTable("hr_requisitions", {
  id: uuid("id").defaultRandom().primaryKey(),
  reqNo: varchar("req_no", { length: 48 }).notNull().unique(),
  postId: uuid("post_id")
    .notNull()
    .references(() => posts.id),
  departmentId: uuid("department_id").references(() => departments.id),
  functionId: uuid("function_id").references(() => orgFunctions.id),
  jdSummary: text("jd_summary").notNull(),
  openingsCount: integer("openings_count").notNull().default(1),
  status: varchar("status", { length: 32 }).notNull().default("pending_approval"),
  // draft | pending_approval | approved | sourcing | closed | cancelled
  approvedByPostId: uuid("approved_by_post_id").references(() => posts.id),
  targetJoiningDate: date("target_joining_date"),
  fmsCaseId: uuid("fms_case_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const hrCandidates = pgTable("hr_candidates", {
  id: uuid("id").defaultRandom().primaryKey(),
  candidateCode: varchar("candidate_code", { length: 48 }).notNull().unique(),
  requisitionId: uuid("requisition_id").references(() => hrRequisitions.id),
  postId: uuid("post_id").references(() => posts.id),
  fullName: varchar("full_name", { length: 180 }).notNull(),
  email: varchar("email", { length: 180 }),
  phone: varchar("phone", { length: 32 }),
  source: varchar("source", { length: 32 }).notNull().default("portal"), // portal | referral | consultant | direct
  cvObjectPath: varchar("cv_object_path", { length: 255 }),
  cvFileName: varchar("cv_file_name", { length: 180 }),
  stage: varchar("stage", { length: 32 }).notNull().default("sourced"),
  // sourced | screened | l1_interview | l2_interview | l3_interview | offer | joined | rejected | talent_pool
  aiScore: integer("ai_score"),
  aiEvaluationJson: jsonb("ai_evaluation_json").$type<Record<string, unknown> | null>(),
  l1CallNotes: text("l1_call_notes"),
  expectedCtcLakh: numeric("expected_ctc_lakh", { precision: 10, scale: 2 }),
  noticePeriodDays: integer("notice_period_days"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const hrInterviews = pgTable("hr_interviews", {
  id: uuid("id").defaultRandom().primaryKey(),
  candidateId: uuid("candidate_id")
    .notNull()
    .references(() => hrCandidates.id, { onDelete: "cascade" }),
  level: varchar("level", { length: 8 }).notNull().default("L1"), // L1 | L2 | L3
  interviewerPostId: uuid("interviewer_post_id").references(() => posts.id),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
  scorecardJson: jsonb("scorecard_json")
    .$type<Array<{ competency: string; score: number; maxScore: number; notes?: string }>>()
    .notNull()
    .default([]),
  totalScorePct: integer("total_score_pct"),
  recommendation: varchar("recommendation", { length: 24 }), // strong_hire | hire | hold | reject
  recordingPath: varchar("recording_path", { length: 255 }),
  transcriptNotes: text("transcript_notes"),
  status: varchar("status", { length: 24 }).notNull().default("scheduled"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const hrOffers = pgTable("hr_offers", {
  id: uuid("id").defaultRandom().primaryKey(),
  offerNo: varchar("offer_no", { length: 48 }).notNull().unique(),
  candidateId: uuid("candidate_id")
    .notNull()
    .references(() => hrCandidates.id, { onDelete: "cascade" }),
  requisitionId: uuid("requisition_id").references(() => hrRequisitions.id),
  offeredCtcLakh: numeric("offered_ctc_lakh", { precision: 10, scale: 2 }).notNull(),
  joiningDate: date("joining_date").notNull(),
  status: varchar("status", { length: 32 }).notNull().default("negotiating"),
  // negotiating | pending_approval | approved | issued | accepted | declined
  letterObjectPath: varchar("letter_object_path", { length: 255 }),
  bgvStatus: varchar("bgv_status", { length: 24 }).notNull().default("pending"),
  referenceCheckNotes: text("reference_check_notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const hrOnboardingRecords = pgTable("hr_onboarding_records", {
  id: uuid("id").defaultRandom().primaryKey(),
  employeeId: uuid("employee_id")
    .notNull()
    .references(() => employees.id),
  candidateId: uuid("candidate_id").references(() => hrCandidates.id),
  postId: uuid("post_id").references(() => posts.id),
  joiningDate: date("joining_date").notNull(),
  buddyEmployeeId: uuid("buddy_employee_id").references(() => employees.id),
  checklistJson: jsonb("checklist_json")
    .$type<Array<{ item: string; done: boolean; completedAt?: string }>>()
    .notNull()
    .default([]),
  assetsProvisioned: boolean("assets_provisioned").notNull().default(false),
  dmsAccessProvisioned: boolean("dms_access_provisioned").notNull().default(false),
  sopAcknowledged: boolean("sop_acknowledged").notNull().default(false),
  probationEndDate: date("probation_end_date"),
  probationGoals: text("probation_goals"),
  probationStatus: varchar("probation_status", { length: 24 }).notNull().default("on_probation"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const hrLifecycleEvents = pgTable("hr_lifecycle_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  employeeId: uuid("employee_id")
    .notNull()
    .references(() => employees.id),
  eventType: varchar("event_type", { length: 32 }).notNull(),
  // transfer | promotion | increment | training | disciplinary | policy_ack
  effectiveDate: date("effective_date").notNull(),
  summary: varchar("summary", { length: 255 }).notNull(),
  detailsJson: jsonb("details_json").$type<Record<string, unknown>>().notNull().default({}),
  recordedByUserId: uuid("recorded_by_user_id").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const hrExits = pgTable("hr_exits", {
  id: uuid("id").defaultRandom().primaryKey(),
  exitNo: varchar("exit_no", { length: 48 }).notNull().unique(),
  employeeId: uuid("employee_id")
    .notNull()
    .references(() => employees.id),
  postId: uuid("post_id").references(() => posts.id),
  resignationDate: date("resignation_date").notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  lastWorkingDay: date("last_working_day").notNull(),
  reasonCategory: varchar("reason_category", { length: 64 }).notNull().default("career_growth"),
  handoverSnapshotId: uuid("handover_snapshot_id"),
  clearanceJson: jsonb("clearance_json")
    .$type<Array<{ department: string; item: string; cleared: boolean; duesAmount?: number }>>()
    .notNull()
    .default([]),
  exitInterviewNotes: text("exit_interview_notes"),
  fnfStatus: varchar("fnf_status", { length: 24 }).notNull().default("pending"), // pending | hr_verified | finance_verified | paid
  fnfAmount: numeric("fnf_amount", { precision: 12, scale: 2 }),
  relievingLetterIssued: boolean("relieving_letter_issued").notNull().default(false),
  accessRevoked: boolean("access_revoked").notNull().default(false),
  fmsCaseId: uuid("fms_case_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// M24 — HRMS (ATTENDANCE, LEAVE, CONFIDENTIAL PAYROLL, TA/DA) (SOW §23)
// ============================================================================

export const hrmsAttendance = pgTable(
  "hrms_attendance",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id").references(() => employees.id),
    contractorName: varchar("contractor_name", { length: 180 }),
    isContractual: boolean("is_contractual").notNull().default(false),
    postId: uuid("post_id").references(() => posts.id),
    locationId: uuid("location_id").references(() => locations.id),
    attendanceDate: date("attendance_date").notNull(),
    shiftName: varchar("shift_name", { length: 48 }).notNull().default("General"),
    checkInAt: timestamp("check_in_at", { withTimezone: true }),
    checkOutAt: timestamp("check_out_at", { withTimezone: true }),
    checkInGeo: jsonb("check_in_geo").$type<{ lat?: number; lng?: number; address?: string } | null>(),
    checkOutGeo: jsonb("check_out_geo").$type<{ lat?: number; lng?: number; address?: string } | null>(),
    source: varchar("source", { length: 32 }).notNull().default("biometric"),
    // biometric | mobile_geo | manual_card_excel | regularisation
    status: varchar("status", { length: 24 }).notNull().default("present"),
    // present | absent | half_day | leave | holiday | weekly_off
    isLate: boolean("is_late").notNull().default(false),
    isEarlyExit: boolean("is_early_exit").notNull().default(false),
    regularisationStatus: varchar("regularisation_status", { length: 24 }).notNull().default("none"),
    regularisationReason: text("regularisation_reason"),
    workHours: numeric("work_hours", { precision: 5, scale: 2 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_hrms_att_date").on(t.attendanceDate),
    index("idx_hrms_att_emp_date").on(t.employeeId, t.attendanceDate),
  ],
);

export const hrmsLeavePolicies = pgTable("hrms_leave_policies", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: varchar("code", { length: 24 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  annualEntitlement: numeric("annual_entitlement", { precision: 5, scale: 1 }).notNull(),
  accrualRateMonthly: numeric("accrual_rate_monthly", { precision: 5, scale: 2 }).notNull(),
  maxCarryForward: numeric("max_carry_forward", { precision: 5, scale: 1 }).notNull().default("0"),
  encashable: boolean("encashable").notNull().default(false),
  sandwichRuleEnabled: boolean("sandwich_rule_enabled").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const hrmsLeaveBalances = pgTable("hrms_leave_balances", {
  id: uuid("id").defaultRandom().primaryKey(),
  employeeId: uuid("employee_id")
    .notNull()
    .references(() => employees.id),
  leavePolicyId: uuid("leave_policy_id")
    .notNull()
    .references(() => hrmsLeavePolicies.id),
  fiscalYear: varchar("fiscal_year", { length: 16 }).notNull().default("FY2026-27"),
  openingBalance: numeric("opening_balance", { precision: 5, scale: 1 }).notNull().default("0"),
  accrued: numeric("accrued", { precision: 5, scale: 1 }).notNull().default("0"),
  used: numeric("used", { precision: 5, scale: 1 }).notNull().default("0"),
  closingBalance: numeric("closing_balance", { precision: 5, scale: 1 }).notNull().default("0"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const hrmsLeaveRequests = pgTable("hrms_leave_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  requestNo: varchar("request_no", { length: 48 }).notNull().unique(),
  employeeId: uuid("employee_id")
    .notNull()
    .references(() => employees.id),
  postId: uuid("post_id").references(() => posts.id),
  leavePolicyId: uuid("leave_policy_id")
    .notNull()
    .references(() => hrmsLeavePolicies.id),
  fromDate: date("from_date").notNull(),
  toDate: date("to_date").notNull(),
  totalDays: numeric("total_days", { precision: 5, scale: 1 }).notNull(),
  sandwichDaysAdded: numeric("sandwich_days_added", { precision: 5, scale: 1 }).notNull().default("0"),
  reason: text("reason").notNull(),
  chargeHandoverPostId: uuid("charge_handover_post_id").references(() => posts.id),
  approverPostId: uuid("approver_post_id").references(() => posts.id),
  status: varchar("status", { length: 24 }).notNull().default("pending"), // pending | approved | rejected | cancelled
  approverRemarks: text("approver_remarks"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const hrmsSalaryStructures = pgTable("hrms_salary_structures", {
  id: uuid("id").defaultRandom().primaryKey(),
  employeeId: uuid("employee_id")
    .notNull()
    .references(() => employees.id),
  effectiveFrom: date("effective_from").notNull(),
  basicMonthly: numeric("basic_monthly", { precision: 12, scale: 2 }).notNull(),
  hraMonthly: numeric("hra_monthly", { precision: 12, scale: 2 }).notNull(),
  allowancesMonthly: numeric("allowances_monthly", { precision: 12, scale: 2 }).notNull(),
  grossMonthly: numeric("gross_monthly", { precision: 12, scale: 2 }).notNull(),
  pfEmployee: numeric("pf_employee", { precision: 10, scale: 2 }).notNull(),
  esiEmployee: numeric("esi_employee", { precision: 10, scale: 2 }).notNull().default("0"),
  ptMonthly: numeric("pt_monthly", { precision: 10, scale: 2 }).notNull().default("200"),
  tdsMonthly: numeric("tds_monthly", { precision: 10, scale: 2 }).notNull().default("0"),
  netMonthly: numeric("net_monthly", { precision: 12, scale: 2 }).notNull(),
  dataClassification: dataClassificationEnum("data_classification").notNull().default("confidential"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const hrmsPayrollRuns = pgTable("hrms_payroll_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  runCode: varchar("run_code", { length: 48 }).notNull().unique(),
  periodMonth: varchar("period_month", { length: 16 }).notNull(), // YYYY-MM
  totalEmployees: integer("total_employees").notNull().default(0),
  totalGross: numeric("total_gross", { precision: 14, scale: 2 }).notNull().default("0"),
  totalDeductions: numeric("total_deductions", { precision: 14, scale: 2 }).notNull().default("0"),
  totalNet: numeric("total_net", { precision: 14, scale: 2 }).notNull().default("0"),
  status: varchar("status", { length: 24 }).notNull().default("draft"), // draft | hr_verified | finance_verified | released
  hrVerifiedByUserId: uuid("hr_verified_by_user_id").references(() => users.id),
  financeVerifiedByUserId: uuid("finance_verified_by_user_id").references(() => users.id),
  releasedAt: timestamp("released_at", { withTimezone: true }),
  dataClassification: dataClassificationEnum("data_classification").notNull().default("confidential"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const hrmsPayrollLines = pgTable("hrms_payroll_lines", {
  id: uuid("id").defaultRandom().primaryKey(),
  payrollRunId: uuid("payroll_run_id")
    .notNull()
    .references(() => hrmsPayrollRuns.id, { onDelete: "cascade" }),
  employeeId: uuid("employee_id")
    .notNull()
    .references(() => employees.id),
  payableDays: numeric("payable_days", { precision: 5, scale: 1 }).notNull().default("30"),
  lopDays: numeric("lop_days", { precision: 5, scale: 1 }).notNull().default("0"),
  otAmount: numeric("ot_amount", { precision: 10, scale: 2 }).notNull().default("0"),
  arrearsAmount: numeric("arrears_amount", { precision: 10, scale: 2 }).notNull().default("0"),
  grossPay: numeric("gross_pay", { precision: 12, scale: 2 }).notNull(),
  pfDeduction: numeric("pf_deduction", { precision: 10, scale: 2 }).notNull().default("0"),
  esiDeduction: numeric("esi_deduction", { precision: 10, scale: 2 }).notNull().default("0"),
  ptDeduction: numeric("pt_deduction", { precision: 10, scale: 2 }).notNull().default("0"),
  tdsDeduction: numeric("tds_deduction", { precision: 10, scale: 2 }).notNull().default("0"),
  otherDeductions: numeric("other_deductions", { precision: 10, scale: 2 }).notNull().default("0"),
  netPay: numeric("net_pay", { precision: 12, scale: 2 }).notNull(),
  dataClassification: dataClassificationEnum("data_classification").notNull().default("confidential"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const hrmsTadaPolicies = pgTable("hrms_tada_policies", {
  id: uuid("id").defaultRandom().primaryKey(),
  grade: varchar("grade", { length: 24 }).notNull(),
  cityTier: varchar("city_tier", { length: 16 }).notNull(), // tier_1 | tier_2 | tier_3
  dailyDaLimit: numeric("daily_da_limit", { precision: 10, scale: 2 }).notNull(),
  hotelLimitPerNight: numeric("hotel_limit_per_night", { precision: 10, scale: 2 }).notNull(),
  localConveyanceLimit: numeric("local_conveyance_limit", { precision: 10, scale: 2 }).notNull(),
  kmRate: numeric("km_rate", { precision: 6, scale: 2 }).notNull().default("12"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const hrmsTadaClaims = pgTable("hrms_tada_claims", {
  id: uuid("id").defaultRandom().primaryKey(),
  claimNo: varchar("claim_no", { length: 48 }).notNull().unique(),
  employeeId: uuid("employee_id")
    .notNull()
    .references(() => employees.id),
  postId: uuid("post_id").references(() => posts.id),
  grade: varchar("grade", { length: 24 }).notNull().default("M2"),
  cityTier: varchar("city_tier", { length: 16 }).notNull().default("tier_2"),
  tripPurpose: varchar("trip_purpose", { length: 255 }).notNull(),
  fromDate: date("from_date").notNull(),
  toDate: date("to_date").notNull(),
  travelAmount: numeric("travel_amount", { precision: 10, scale: 2 }).notNull().default("0"),
  hotelAmount: numeric("hotel_amount", { precision: 10, scale: 2 }).notNull().default("0"),
  daAmount: numeric("da_amount", { precision: 10, scale: 2 }).notNull().default("0"),
  localAmount: numeric("local_amount", { precision: 10, scale: 2 }).notNull().default("0"),
  totalAmount: numeric("total_amount", { precision: 10, scale: 2 }).notNull().default("0"),
  advanceAdjusted: numeric("advance_adjusted", { precision: 10, scale: 2 }).notNull().default("0"),
  netPayable: numeric("net_payable", { precision: 10, scale: 2 }).notNull().default("0"),
  billsJson: jsonb("bills_json")
    .$type<Array<{ fileName: string; objectPath: string; amount?: number }>>()
    .notNull()
    .default([]),
  geoProofJson: jsonb("geo_proof_json").$type<{ lat?: number; lng?: number; city?: string } | null>(),
  policyCheckStatus: varchar("policy_check_status", { length: 24 }).notNull().default("within_policy"),
  policyViolationNotes: text("policy_violation_notes"),
  approverPostId: uuid("approver_post_id").references(() => posts.id),
  status: varchar("status", { length: 24 }).notNull().default("submitted"),
  // trip_requested | trip_approved | submitted | hod_approved | finance_verified | disbursed | rejected
  paymentRef: varchar("payment_ref", { length: 64 }),
  disbursedAt: timestamp("disbursed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// M27 — LEARNING & DEVELOPMENT (SOW §26)
// ============================================================================

export const ldModules = pgTable("ld_modules", {
  id: uuid("id").defaultRandom().primaryKey(),
  moduleCode: varchar("module_code", { length: 48 }).notNull().unique(),
  title: varchar("title", { length: 255 }).notNull(),
  contentType: varchar("content_type", { length: 24 }).notNull().default("video"), // video | document | sop | format
  functionId: uuid("function_id").references(() => orgFunctions.id),
  roleTag: varchar("role_tag", { length: 80 }),
  productTag: varchar("product_tag", { length: 80 }),
  contentUrl: varchar("content_url", { length: 500 }),
  summary: text("summary"),
  linkedSopId: uuid("linked_sop_id").references(() => wowSops.id),
  linkedFormatId: uuid("linked_format_id"),
  durationMinutes: integer("duration_minutes").notNull().default(15),
  version: integer("version").notNull().default(1),
  passMarkPct: integer("pass_mark_pct").notNull().default(70),
  recertifyMonths: integer("recertify_months").notNull().default(12),
  isDailySpotlight: boolean("is_daily_spotlight").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const ldLearningPaths = pgTable("ld_learning_paths", {
  id: uuid("id").defaultRandom().primaryKey(),
  moduleId: uuid("module_id")
    .notNull()
    .references(() => ldModules.id, { onDelete: "cascade" }),
  postId: uuid("post_id").references(() => posts.id),
  roleTemplateId: uuid("role_template_id").references(() => clRoleTemplates.id),
  isMandatory: boolean("is_mandatory").notNull().default(true),
  dueDaysFromJoining: integer("due_days_from_joining").notNull().default(30),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const ldQuestions = pgTable("ld_questions", {
  id: uuid("id").defaultRandom().primaryKey(),
  moduleId: uuid("module_id")
    .notNull()
    .references(() => ldModules.id, { onDelete: "cascade" }),
  questionText: text("question_text").notNull(),
  optionsJson: jsonb("options_json").$type<string[]>().notNull(),
  correctIndex: integer("correct_index").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const ldAttempts = pgTable("ld_attempts", {
  id: uuid("id").defaultRandom().primaryKey(),
  moduleId: uuid("module_id")
    .notNull()
    .references(() => ldModules.id, { onDelete: "cascade" }),
  employeeId: uuid("employee_id")
    .notNull()
    .references(() => employees.id),
  postId: uuid("post_id").references(() => posts.id),
  attemptType: varchar("attempt_type", { length: 16 }).notNull(), // pre_test | post_test
  scorePct: integer("score_pct").notNull(),
  passed: boolean("passed").notNull().default(false),
  answersJson: jsonb("answers_json").$type<Record<string, number>>().notNull().default({}),
  certifiedUntil: date("certified_until"),
  traineeFeedback: text("trainee_feedback"),
  hodFeedback: text("hod_feedback"),
  completedAt: timestamp("completed_at", { withTimezone: true }).defaultNow().notNull(),
});

export const ldSessions = pgTable("ld_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  sessionCode: varchar("session_code", { length: 48 }).notNull().unique(),
  title: varchar("title", { length: 255 }).notNull(),
  moduleId: uuid("module_id").references(() => ldModules.id),
  locationId: uuid("location_id").references(() => locations.id),
  trainerName: varchar("trainer_name", { length: 120 }).notNull(),
  sessionDate: date("session_date").notNull(),
  maxSeats: integer("max_seats").notNull().default(30),
  status: varchar("status", { length: 24 }).notNull().default("scheduled"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const ldSessionAttendance = pgTable("ld_session_attendance", {
  id: uuid("id").defaultRandom().primaryKey(),
  sessionId: uuid("session_id")
    .notNull()
    .references(() => ldSessions.id, { onDelete: "cascade" }),
  employeeId: uuid("employee_id")
    .notNull()
    .references(() => employees.id),
  postId: uuid("post_id").references(() => posts.id),
  attended: boolean("attended").notNull().default(true),
  feedbackRating: integer("feedback_rating"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// M28 — SUGGESTION BOX (SOW §27)
// ============================================================================

export const suggestions = pgTable("suggestions", {
  id: uuid("id").defaultRandom().primaryKey(),
  suggestionNo: varchar("suggestion_no", { length: 48 }).notNull().unique(),
  category: varchar("category", { length: 64 }).notNull().default("process_improvement"),
  functionId: uuid("function_id").references(() => orgFunctions.id),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description").notNull(),
  expectedBenefit: text("expected_benefit").notNull(),
  attachmentsJson: jsonb("attachments_json")
    .$type<Array<{ fileName: string; objectPath: string }>>()
    .notNull()
    .default([]),
  isAnonymous: boolean("is_anonymous").notNull().default(false),
  suggesterUserId: uuid("suggester_user_id").references(() => users.id),
  suggesterPostId: uuid("suggester_post_id").references(() => posts.id),
  ownerPostId: uuid("owner_post_id").references(() => posts.id),
  reviewDueDate: date("review_due_date").notNull(),
  status: varchar("status", { length: 24 }).notNull().default("submitted"),
  // submitted | need_info | accepted | rejected | merged | implemented
  outcomeRemarks: text("outcome_remarks"),
  mergedIntoId: uuid("merged_into_id"),
  spawnedDelegationId: uuid("spawned_delegation_id"),
  realizedBenefit: text("realized_benefit"),
  recognitionPoints: integer("recognition_points").notNull().default(0),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  implementedAt: timestamp("implemented_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// SOW §30.3 — BUSINESS PLAN & GOALS, TEAM FEEDBACK, SCREEN TIPS, VIEW-AS-USER
// ============================================================================

export const businessPlanGoals = pgTable("business_plan_goals", {
  id: uuid("id").defaultRandom().primaryKey(),
  section: varchar("section", { length: 32 }).notNull(),
  // purpose | core_values | ten_year_goal | three_five_year | annual_goal | quarterly_priority | critical_number | swot_strength | swot_weakness | swot_opportunity | swot_threat
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  targetMetric: varchar("target_metric", { length: 120 }),
  currentMetric: varchar("current_metric", { length: 120 }),
  linkedPostId: uuid("linked_post_id").references(() => posts.id),
  fiscalYear: varchar("fiscal_year", { length: 16 }).notNull().default("FY2026-27"),
  quarter: varchar("quarter", { length: 8 }),
  sortOrder: integer("sort_order").notNull().default(1),
  isActive: boolean("is_active").notNull().default(true),
  updatedByUserId: uuid("updated_by_user_id").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const teamFeedback = pgTable("team_feedback", {
  id: uuid("id").defaultRandom().primaryKey(),
  fromUserId: uuid("from_user_id").references(() => users.id),
  fromPostId: uuid("from_post_id").references(() => posts.id),
  toEmployeeId: uuid("to_employee_id")
    .notNull()
    .references(() => employees.id),
  toPostId: uuid("to_post_id").references(() => posts.id),
  feedbackType: varchar("feedback_type", { length: 24 }).notNull().default("peer"), // peer | manager | upward
  rating: integer("rating").notNull().default(4), // 1..5
  strengthText: text("strength_text").notNull(),
  improvementText: text("improvement_text").notNull(),
  encouragementText: text("encouragement_text").notNull(),
  isPrivate: boolean("is_private").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const screenTips = pgTable("screen_tips", {
  id: uuid("id").defaultRandom().primaryKey(),
  screenKey: varchar("screen_key", { length: 64 }).notNull().unique(),
  title: varchar("title", { length: 180 }).notNull(),
  tipsMarkdown: text("tips_markdown").notNull(),
  updatedByUserId: uuid("updated_by_user_id").references(() => users.id),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const adminEmulationSessions = pgTable("admin_emulation_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  adminUserId: uuid("admin_user_id")
    .notNull()
    .references(() => users.id),
  targetUserId: uuid("target_user_id").references(() => users.id),
  targetRole: varchar("target_role", { length: 32 }),
  reason: text("reason"),
  isActive: boolean("is_active").notNull().default(true),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
});
