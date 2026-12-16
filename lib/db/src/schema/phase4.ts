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
import { divisions, departments, posts, employees, profitCentres } from "./org";
import { users } from "./users";

// ============================================================================
// M5 — PROJECT MANAGEMENT (TOC / CCPM & STAGE-GATE) (SOW §7 & §7.4)
// ============================================================================

export const projectBufferPolicies = pgTable("project_buffer_policies", {
  id: uuid("id").defaultRandom().primaryKey(),
  policyCode: varchar("policy_code", { length: 40 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  projectBufferPct: integer("project_buffer_pct").notNull().default(50),
  feedingBufferPct: integer("feeding_buffer_pct").notNull().default(50),
  greenMaxRatio: numeric("green_max_ratio", { precision: 4, scale: 2 }).notNull().default("0.33"),
  yellowMaxRatio: numeric("yellow_max_ratio", { precision: 4, scale: 2 }).notNull().default("0.67"),
  isDefault: boolean("is_default").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const projectTemplates = pgTable("project_templates", {
  id: uuid("id").defaultRandom().primaryKey(),
  templateCode: varchar("template_code", { length: 40 }).notNull().unique(),
  name: varchar("name", { length: 180 }).notNull(),
  projectType: varchar("project_type", { length: 40 }).notNull(), // npd | capex | new_cfa_branch | it_implementation | market_launch | cost_reduction | vendor_development
  description: text("description"),
  wbsTemplateJson: jsonb("wbs_template_json").$type<Array<{ code: string; title: string; durationDays: number; predecessorCodes: string[]; isMilestone?: boolean; roleHint?: string }>>().default([]).notNull(),
  stageGatesJson: jsonb("stage_gates_json").$type<string[]>().default([]).notNull(),
  fullKitChecklistJson: jsonb("full_kit_checklist_json").$type<string[]>().default([]).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectNo: varchar("project_no", { length: 40 }).notNull().unique(),
    name: varchar("name", { length: 220 }).notNull(),
    projectType: varchar("project_type", { length: 40 }).notNull().default("npd"),
    objective: text("objective").notNull(),
    charterSummary: text("charter_summary"),
    charterApproved: boolean("charter_approved").notNull().default(false),
    sponsorPostId: uuid("sponsor_post_id").references(() => posts.id).notNull(),
    pmPostId: uuid("pm_post_id").references(() => posts.id).notNull(),
    cftPostIds: jsonb("cft_post_ids").$type<string[]>().default([]).notNull(),
    divisionId: uuid("division_id").references(() => divisions.id),
    pfcId: uuid("pfc_id").references(() => profitCentres.id),
    bufferPolicyId: uuid("buffer_policy_id").references(() => projectBufferPolicies.id),
    startDate: date("start_date").notNull(),
    targetEndDate: date("target_end_date").notNull(),
    bufferedEndDate: date("buffered_end_date").notNull(),
    criticalChainDays: integer("critical_chain_days").notNull().default(30),
    projectBufferDays: integer("project_buffer_days").notNull().default(15),
    budgetLakh: numeric("budget_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
    capexOrOpex: varchar("capex_or_opex", { length: 16 }).notNull().default("capex"),
    currentGate: varchar("current_gate", { length: 32 }).notNull().default("concept"),
    fullKitReady: boolean("full_kit_ready").notNull().default(false),
    fullKitChecklistJson: jsonb("full_kit_checklist_json").$type<Array<{ item: string; done: boolean }>>().default([]).notNull(),
    chainCompletedPct: integer("chain_completed_pct").notNull().default(0),
    bufferConsumedPct: integer("buffer_consumed_pct").notNull().default(0),
    feverZone: varchar("fever_zone", { length: 16 }).notNull().default("green"), // green | yellow | red
    status: varchar("status", { length: 24 }).notNull().default("draft"), // draft | active | on_hold | completed | cancelled
    benefitsTargetJson: jsonb("benefits_target_json").$type<Array<{ metric: string; target: string; realized: string }>>().default([]).notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_projects_status").on(t.status), index("idx_projects_fever").on(t.feverZone)],
);

export const projectWbsActivities = pgTable(
  "project_wbs_activities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id").references(() => projects.id).notNull(),
    parentActivityId: uuid("parent_activity_id"),
    activityCode: varchar("activity_code", { length: 32 }).notNull(),
    title: varchar("title", { length: 240 }).notNull(),
    ownerPostId: uuid("owner_post_id").references(() => posts.id).notNull(),
    predecessorIds: jsonb("predecessor_ids").$type<string[]>().default([]).notNull(),
    dependencyType: varchar("dependency_type", { length: 8 }).notNull().default("FS"), // FS | SS | FF | SF
    aggressiveDurationDays: integer("aggressive_duration_days").notNull().default(5),
    remainingDurationDays: integer("remaining_duration_days").notNull().default(5),
    percentComplete: integer("percent_complete").notNull().default(0),
    isCriticalChain: boolean("is_critical_chain").notNull().default(false),
    isMilestone: boolean("is_milestone").notNull().default(false),
    feedingBufferDays: integer("feeding_buffer_days").notNull().default(0),
    plannedStartDate: date("planned_start_date"),
    dueDate: date("due_date").notNull(),
    status: varchar("status", { length: 24 }).notNull().default("open"), // open | in_progress | on_hold | completed
    deliverableProof: text("deliverable_proof"),
    queryHoldNote: text("query_hold_note"),
    workItemId: uuid("work_item_id"),
    sortOrder: integer("sort_order").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_wbs_project").on(t.projectId), index("idx_wbs_owner").on(t.ownerPostId)],
);

export const projectFeverHistory = pgTable(
  "project_fever_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id").references(() => projects.id).notNull(),
    snapshotDate: date("snapshot_date").notNull(),
    chainCompletedPct: integer("chain_completed_pct").notNull(),
    bufferConsumedPct: integer("buffer_consumed_pct").notNull(),
    feverZone: varchar("fever_zone", { length: 16 }).notNull(),
    alertSent: boolean("alert_sent").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_fever_project_date").on(t.projectId, t.snapshotDate)],
);

export const projectStageGates = pgTable(
  "project_stage_gates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id").references(() => projects.id).notNull(),
    gateName: varchar("gate_name", { length: 32 }).notNull(), // concept | feasibility | design | validation | pilot | launch
    gateOrder: integer("gate_order").notNull(),
    criteriaSummary: text("criteria_summary"),
    mandatoryDocsJson: jsonb("mandatory_docs_json").$type<Array<{ doc: string; uploaded: boolean }>>().default([]).notNull(),
    decision: varchar("decision", { length: 24 }).notNull().default("pending"), // pending | go | hold | recycle | kill
    decidedByPostId: uuid("decided_by_post_id").references(() => posts.id),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    remarks: text("remarks"),
  },
  (t) => [index("idx_gates_project").on(t.projectId)],
);

export const projectBudgets = pgTable(
  "project_budgets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id").references(() => projects.id).notNull(),
    costHead: varchar("cost_head", { length: 120 }).notNull(),
    capexOrOpex: varchar("capex_or_opex", { length: 16 }).notNull().default("capex"),
    budgetLakh: numeric("budget_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
    committedLakh: numeric("committed_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
    actualLakh: numeric("actual_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
    forecastLakh: numeric("forecast_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_pbudget_project").on(t.projectId)],
);

export const projectRisksIssues = pgTable(
  "project_risks_issues",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id").references(() => projects.id).notNull(),
    recordType: varchar("record_type", { length: 24 }).notNull(), // risk | issue | change_request
    refNo: varchar("ref_no", { length: 40 }).notNull(),
    title: varchar("title", { length: 220 }).notNull(),
    description: text("description"),
    ownerPostId: uuid("owner_post_id").references(() => posts.id),
    probability: integer("probability").default(3), // 1..5
    impact: integer("impact").default(3), // 1..5
    mitigationPlan: text("mitigation_plan"),
    tatDays: integer("tat_days"),
    dueDate: date("due_date"),
    scopeImpact: text("scope_impact"),
    dateImpactDays: integer("date_impact_days").default(0),
    budgetImpactLakh: numeric("budget_impact_lakh", { precision: 12, scale: 2 }).default("0"),
    status: varchar("status", { length: 24 }).notNull().default("open"), // open | mitigated | approved | rejected | closed
    approvedByPostId: uuid("approved_by_post_id").references(() => posts.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_pri_project").on(t.projectId, t.recordType)],
);

export const projectDeliverables = pgTable("project_deliverables", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id").references(() => projects.id).notNull(),
  deliverableCode: varchar("deliverable_code", { length: 40 }).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  version: integer("version").notNull().default(1),
  fileRef: text("file_ref"),
  status: varchar("status", { length: 24 }).notNull().default("submitted"), // submitted | accepted | rejected
  acceptedByPostId: uuid("accepted_by_post_id").references(() => posts.id),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// M7 — SCORECARDS & PERFORMANCE MANAGEMENT (SOW §9 + §30.3)
// ============================================================================

export const kpiMasters = pgTable(
  "kpi_masters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    kpiCode: varchar("kpi_code", { length: 40 }).notNull().unique(),
    name: varchar("name", { length: 200 }).notNull(),
    description: text("description"),
    postId: uuid("post_id").references(() => posts.id).notNull(),
    roleFamily: varchar("role_family", { length: 80 }).notNull().default("General"),
    departmentId: uuid("department_id").references(() => departments.id),
    divisionId: uuid("division_id").references(() => divisions.id),
    pfcId: uuid("pfc_id").references(() => profitCentres.id),
    businessPlanGoalId: uuid("business_plan_goal_id"),
    uom: varchar("uom", { length: 20 }).notNull().default("%"), // Num | % | Lakh | Days
    polarity: varchar("polarity", { length: 8 }).notNull().default("hib"), // hib (Higher is Better) | lib (Lower is Better)
    dataSource: varchar("data_source", { length: 16 }).notNull().default("manual"), // auto | manual
    autoMetricKey: varchar("auto_metric_key", { length: 64 }),
    weight: integer("weight").notNull().default(20),
    targetValue: numeric("target_value", { precision: 14, scale: 2 }).notNull().default("100"),
    scoringBandsJson: jsonb("scoring_bands_json").$type<Array<{ minPct: number; score: number; label: string }>>().default([]).notNull(),
    frequency: varchar("frequency", { length: 20 }).notNull().default("monthly"), // weekly | monthly | quarterly
    aggregationMethod: varchar("aggregation_method", { length: 16 }).notNull().default("average"), // sum | average
    isActive: boolean("is_active").notNull().default(true),
    effectiveFrom: date("effective_from").defaultNow().notNull(),
    effectiveTo: date("effective_to"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_kpi_post").on(t.postId), index("idx_kpi_family").on(t.roleFamily)],
);

export const kpiEntries = pgTable(
  "kpi_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    kpiId: uuid("kpi_id").references(() => kpiMasters.id).notNull(),
    postId: uuid("post_id").references(() => posts.id).notNull(),
    employeeId: uuid("employee_id").references(() => employees.id),
    periodType: varchar("period_type", { length: 16 }).notNull().default("monthly"), // weekly | monthly | quarterly
    periodKey: varchar("period_key", { length: 20 }).notNull(), // e.g. 2026-12 or 2026-W50
    targetValue: numeric("target_value", { precision: 14, scale: 2 }).notNull(),
    actualValue: numeric("actual_value", { precision: 14, scale: 2 }).notNull(),
    scorePct: numeric("score_pct", { precision: 6, scale: 2 }).notNull().default("0"),
    weightedScore: numeric("weighted_score", { precision: 6, scale: 2 }).notNull().default("0"),
    entrySource: varchar("entry_source", { length: 24 }).notNull().default("manual"), // auto | manual | pms_import
    status: varchar("status", { length: 20 }).notNull().default("verified"), // draft | submitted | verified | rejected
    makerUserId: uuid("maker_user_id").references(() => users.id),
    checkerUserId: uuid("checker_user_id").references(() => users.id),
    remarks: text("remarks"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_kpientry_post_period").on(t.postId, t.periodKey), index("idx_kpientry_kpi").on(t.kpiId)],
);

export const scorecardReviews = pgTable(
  "scorecard_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    postId: uuid("post_id").references(() => posts.id).notNull(),
    employeeId: uuid("employee_id").references(() => employees.id),
    periodKey: varchar("period_key", { length: 20 }).notNull(),
    overallScorePct: numeric("overall_score_pct", { precision: 6, scale: 2 }).notNull(),
    reviewerPostId: uuid("reviewer_post_id").references(() => posts.id),
    status: varchar("status", { length: 20 }).notNull().default("pending"), // pending | signed
    remarks: text("remarks"),
    spawnedDelegationId: uuid("spawned_delegation_id"),
    signedAt: timestamp("signed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_screv_period").on(t.periodKey, t.postId)],
);

// ============================================================================
// M9 — COMPLIANCES (MULTI-ENTITY STATUTORY REGISTER) (SOW §11)
// ============================================================================

export const complianceEntities = pgTable("compliance_entities", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 180 }).notNull(),
  cin: varchar("cin", { length: 40 }),
  gstin: varchar("gstin", { length: 32 }),
  state: varchar("state", { length: 64 }).notNull().default("Delhi NCR"),
  locationName: varchar("location_name", { length: 120 }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const complianceMasters = pgTable(
  "compliance_masters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    complianceNo: varchar("compliance_no", { length: 40 }).notNull().unique(),
    entityId: uuid("entity_id").references(() => complianceEntities.id).notNull(),
    actName: varchar("act_name", { length: 120 }).notNull(), // GST | Income Tax / TDS | ROC / MCA | Labour (PF/ESI/PT) | Factory & Pollution | BIS / EPR
    title: varchar("title", { length: 220 }).notNull(),
    description: text("description"),
    state: varchar("state", { length: 64 }).notNull().default("All India"),
    frequency: varchar("frequency", { length: 24 }).notNull().default("monthly"), // monthly | quarterly | half_yearly | yearly | event
    dueRuleType: varchar("due_rule_type", { length: 24 }).notNull().default("fixed_date"), // fixed_date | month_end_offset | event
    dueRuleConfigJson: jsonb("due_rule_config_json").$type<{ dayOfMonth?: number; offsetDays?: number; monthOfYear?: number }>().default({}).notNull(),
    ownerPostId: uuid("owner_post_id").references(() => posts.id).notNull(),
    verifierPostId: uuid("verifier_post_id").references(() => posts.id).notNull(),
    proofMandatory: boolean("proof_mandatory").notNull().default(true),
    penaltyNote: text("penalty_note"),
    version: integer("version").notNull().default(1),
    versionHistoryJson: jsonb("version_history_json").$type<Array<{ version: number; changedAt: string; summary: string }>>().default([]).notNull(),
    isActive: boolean("is_active").notNull().default(true),
    effectiveFrom: date("effective_from").defaultNow().notNull(),
    effectiveTo: date("effective_to"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_comp_entity").on(t.entityId), index("idx_comp_owner").on(t.ownerPostId)],
);

export const complianceObligations = pgTable(
  "compliance_obligations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    complianceId: uuid("compliance_id").references(() => complianceMasters.id).notNull(),
    entityId: uuid("entity_id").references(() => complianceEntities.id).notNull(),
    periodKey: varchar("period_key", { length: 24 }).notNull(),
    dueDate: date("due_date").notNull(),
    ownerPostId: uuid("owner_post_id").references(() => posts.id).notNull(),
    verifierPostId: uuid("verifier_post_id").references(() => posts.id).notNull(),
    status: varchar("status", { length: 32 }).notNull().default("open"), // open | submitted_for_verification | closed | rejected | na_pending | na_approved
    challanRef: varchar("challan_ref", { length: 120 }),
    proofFileRef: text("proof_file_ref"),
    remarks: text("remarks"),
    naReason: text("na_reason"),
    reminderStage: varchar("reminder_stage", { length: 16 }).default("none"), // none | T-15 | T-7 | T-1 | on_date | escalated
    workItemId: uuid("work_item_id"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_compob_due").on(t.dueDate, t.status), index("idx_compob_entity").on(t.entityId)],
);

export const complianceLicences = pgTable("compliance_licences", {
  id: uuid("id").defaultRandom().primaryKey(),
  licenceNo: varchar("licence_no", { length: 64 }).notNull().unique(),
  entityId: uuid("entity_id").references(() => complianceEntities.id).notNull(),
  licenceType: varchar("licence_type", { length: 120 }).notNull(), // Factory Licence | Pollution Consent | BIS | EPR Battery | Trade Licence
  issuingAuthority: varchar("issuing_authority", { length: 140 }).notNull(),
  state: varchar("state", { length: 64 }).notNull(),
  locationName: varchar("location_name", { length: 120 }),
  issueDate: date("issue_date").notNull(),
  expiryDate: date("expiry_date").notNull(),
  renewalLeadDays: integer("renewal_lead_days").notNull().default(60),
  ownerPostId: uuid("owner_post_id").references(() => posts.id).notNull(),
  verifierPostId: uuid("verifier_post_id").references(() => posts.id),
  documentRef: text("document_ref"),
  status: varchar("status", { length: 24 }).notNull().default("active"), // active | expiring_soon | expired | renewed
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// M18 — FINANCE OPERATIONS (COLLECTION ENGINE & PAYABLES O2P) (SOW §20)
// ============================================================================

export const collectionCases = pgTable(
  "collection_cases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    caseNo: varchar("case_no", { length: 40 }).notNull().unique(),
    entityId: uuid("entity_id").references(() => complianceEntities.id),
    counterpartyName: varchar("counterparty_name", { length: 200 }).notNull(),
    counterpartyMdmId: uuid("counterparty_mdm_id"),
    category: varchar("category", { length: 40 }).notNull(), // overdue_ar | emd | bg_pbg | security_deposit | retention | vendor_advance | legal_advance | customs_refund | subsidy_incentive | export_incentive | insurance_claim | other_recoverable
    docRef: varchar("doc_ref", { length: 100 }).notNull(),
    amountLakh: numeric("amount_lakh", { precision: 14, scale: 2 }).notNull(),
    collectedLakh: numeric("collected_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
    dueDate: date("due_date"),
    rcPostId: uuid("rc_post_id").references(() => posts.id).notNull(),
    stage: varchar("stage", { length: 40 }).notNull().default("follow_up"),
    status: varchar("status", { length: 32 }).notNull().default("open"), // open | ptp | escalated | credit_hold_queued | legal_track | closed
    nextAction: text("next_action"),
    nextActionDate: date("next_action_date"),
    ptpDate: date("ptp_date"),
    ptpAmountLakh: numeric("ptp_amount_lakh", { precision: 14, scale: 2 }),
    brokenPromiseCount: integer("broken_promise_count").notNull().default(0),
    linkedTenderRef: varchar("linked_tender_ref", { length: 80 }),
    bgExpiryDate: date("bg_expiry_date"),
    legalStage: varchar("legal_stage", { length: 40 }), // notice | case_filed | hearing | order | recovery
    nextHearingDate: date("next_hearing_date"),
    monthFreezeKey: varchar("month_freeze_key", { length: 16 }),
    remarks: text("remarks"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_coll_cat").on(t.category), index("idx_coll_rc").on(t.rcPostId), index("idx_coll_status").on(t.status)],
);

export const collectionReceipts = pgTable(
  "collection_receipts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    caseId: uuid("case_id").references(() => collectionCases.id, { onDelete: "cascade" }).notNull(),
    amountLakh: numeric("amount_lakh", { precision: 14, scale: 2 }).notNull(),
    utrRef: varchar("utr_ref", { length: 120 }).notNull(),
    receiptDate: date("receipt_date").notNull(),
    remarks: text("remarks"),
    recordedByUserId: uuid("recorded_by_user_id").references(() => users.id),
    recordedByPostId: uuid("recorded_by_post_id").references(() => posts.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_coll_receipt_case").on(t.caseId),
    index("idx_coll_receipt_date").on(t.receiptDate),
  ],
);

export const collectionCaseActivities = pgTable(
  "collection_case_activities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    caseId: uuid("case_id").references(() => collectionCases.id, { onDelete: "cascade" }).notNull(),
    actionType: varchar("action_type", { length: 32 }).notNull(), // case_opened | ptp | broken_ptp | credit_hold | legal | next_action | receipt | note
    summary: text("summary").notNull(),
    remarks: text("remarks"),
    previousStatus: varchar("previous_status", { length: 32 }),
    newStatus: varchar("new_status", { length: 32 }),
    metadataJson: jsonb("metadata_json")
      .$type<{
        ptpDate?: string | null;
        ptpAmountLakh?: string | null;
        brokenPromiseCount?: number;
        legalStage?: string | null;
        nextHearingDate?: string | null;
        nextAction?: string | null;
        nextActionDate?: string | null;
        receiptId?: string;
        receiptAmountLakh?: string;
        utrRef?: string;
        receiptDate?: string;
      }>()
      .default({})
      .notNull(),
    recordedByUserId: uuid("recorded_by_user_id").references(() => users.id),
    recordedByPostId: uuid("recorded_by_post_id").references(() => posts.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_coll_act_case").on(t.caseId),
    index("idx_coll_act_created").on(t.caseId, t.createdAt),
  ],
);

export const collectionDailyPlans = pgTable("collection_daily_plans", {
  id: uuid("id").defaultRandom().primaryKey(),
  planDate: date("plan_date").notNull(),
  rcPostId: uuid("rc_post_id").references(() => posts.id).notNull(),
  plannedLakh: numeric("planned_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  actualLakh: numeric("actual_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  monthTargetLakh: numeric("month_target_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  remarks: text("remarks"),
});

export const payablesO2p = pgTable(
  "payables_o2p",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    payableNo: varchar("payable_no", { length: 40 }).notNull().unique(),
    entityId: uuid("entity_id").references(() => complianceEntities.id),
    vendorName: varchar("vendor_name", { length: 200 }).notNull(),
    isMsme: boolean("is_msme").notNull().default(false),
    msmeCategory: varchar("msme_category", { length: 20 }).notNull().default("non_msme"), // micro | small | medium | non_msme
    prNo: varchar("pr_no", { length: 60 }),
    poNo: varchar("po_no", { length: 60 }),
    grnNo: varchar("grn_no", { length: 60 }),
    invoiceNo: varchar("invoice_no", { length: 80 }).notNull(),
    invoiceDate: date("invoice_date").notNull(),
    acceptanceDate: date("acceptance_date").notNull(),
    agreedTermsDays: integer("agreed_terms_days").notNull().default(45),
    dueDate: date("due_date").notNull(),
    msme43bhDueDate: date("msme_43bh_due_date"),
    amountLakh: numeric("amount_lakh", { precision: 14, scale: 2 }).notNull(),
    threeWayMatchStatus: varchar("three_way_match_status", { length: 20 }).notNull().default("matched"), // pending | matched | mismatch
    gstr2bStatus: varchar("gstr2b_status", { length: 20 }).notNull().default("matched"), // pending | matched | hold
    stage: varchar("stage", { length: 32 }).notNull().default("approval"), // pr | po | vendor_ack | grn | qc | invoice | three_way_match | gstr2b_check | approval | paid
    approvalSlab: varchar("approval_slab", { length: 32 }).notNull().default("HOD <= 5L"),
    approvedByPostId: uuid("approved_by_post_id").references(() => posts.id),
    paidDate: date("paid_date"),
    paymentRef: varchar("payment_ref", { length: 80 }),
    paymentCategory: varchar("payment_category", { length: 24 }).notNull().default("vendor_due"), // vendor_due | pdc | lc | import | gst | salary
    isMustPay: boolean("is_must_pay").notNull().default(false),
    remarks: text("remarks"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_pay_due").on(t.dueDate, t.stage), index("idx_pay_msme").on(t.isMsme)],
);

export const dailyPaymentPlans = pgTable("daily_payment_plans", {
  id: uuid("id").defaultRandom().primaryKey(),
  planDate: date("plan_date").notNull().unique(),
  openingFundLakh: numeric("opening_fund_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  expectedCollectionsLakh: numeric("expected_collections_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  mustPayLakh: numeric("must_pay_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  otherPayablesLakh: numeric("other_payables_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  netShortfallLakh: numeric("net_shortfall_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  notes: text("notes"),
});

// ============================================================================
// OWNER BUSINESS DASHBOARD — P&L MIS (SOW §30.2)
// ============================================================================

export const financialMisEntries = pgTable("financial_mis_entries", {
  id: uuid("id").defaultRandom().primaryKey(),
  periodKey: varchar("period_key", { length: 20 }).notNull(), // e.g. 2026-12
  divisionName: varchar("division_name", { length: 100 }).notNull(),
  productLine: varchar("product_line", { length: 120 }).notNull(),
  revenuePlanLakh: numeric("revenue_plan_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  revenueActualLakh: numeric("revenue_actual_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  contributionMarginPlanLakh: numeric("contribution_margin_plan_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  contributionMarginActualLakh: numeric("contribution_margin_actual_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  fixedCostPlanLakh: numeric("fixed_cost_plan_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  fixedCostActualLakh: numeric("fixed_cost_actual_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  pbtPlanLakh: numeric("pbt_plan_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  pbtActualLakh: numeric("pbt_actual_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  source: varchar("source", { length: 32 }).notNull().default("manual_upload"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// M29 — LEADERBOARDS & GAMIFICATION (SOW §28 + §30.3)
// ============================================================================

export const gamificationRules = pgTable("gamification_rules", {
  id: uuid("id").defaultRandom().primaryKey(),
  ruleCode: varchar("rule_code", { length: 48 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  category: varchar("category", { length: 32 }).notNull(), // performance | discipline | adoption | recognition
  points: integer("points").notNull().default(10),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const gamificationLedger = pgTable(
  "gamification_ledger",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id").references(() => employees.id).notNull(),
    postId: uuid("post_id").references(() => posts.id),
    ruleCode: varchar("rule_code", { length: 48 }).notNull(),
    periodKey: varchar("period_key", { length: 20 }).notNull(),
    points: integer("points").notNull(),
    sourceModule: varchar("source_module", { length: 32 }).notNull(),
    sourceRefId: varchar("source_ref_id", { length: 80 }),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_gam_emp_period").on(t.employeeId, t.periodKey)],
);

export const gamificationBadges = pgTable("gamification_badges", {
  id: uuid("id").defaultRandom().primaryKey(),
  employeeId: uuid("employee_id").references(() => employees.id).notNull(),
  badgeCode: varchar("badge_code", { length: 48 }).notNull(),
  badgeName: varchar("badge_name", { length: 120 }).notNull(),
  periodKey: varchar("period_key", { length: 20 }).notNull(),
  awardedAt: timestamp("awarded_at", { withTimezone: true }).defaultNow().notNull(),
});

export const leaderboardConfigs = pgTable("leaderboard_configs", {
  id: uuid("id").defaultRandom().primaryKey(),
  boardKey: varchar("board_key", { length: 48 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  scope: varchar("scope", { length: 32 }).notNull(), // org | inter_dept | intra_dept | role_family
  visibleToRoles: jsonb("visible_to_roles").$type<string[]>().default(["employee", "hod", "management", "super_admin"]).notNull(),
  lastResetPeriod: varchar("last_reset_period", { length: 20 }).default("2026-12"),
  resetHistoryJson: jsonb("reset_history_json").$type<Array<{ periodKey: string; resetAt: string; winnerName: string; topPoints: number }>>().default([]).notNull(),
  isActive: boolean("is_active").notNull().default(true),
});
