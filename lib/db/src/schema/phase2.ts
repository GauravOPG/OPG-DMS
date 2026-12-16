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
import { pgEnum } from "drizzle-orm/pg-core";
import {
  divisions,
  orgFunctions,
  departments,
  profitCentres,
  processCoordinators,
  posts,
} from "./org";
import { users } from "./users";
import { workItems } from "./workItems";

// Shared Data Classification across documents, formats, and master records
export const dataClassificationEnum = pgEnum("data_classification", [
  "public",
  "internal",
  "restricted",
  "confidential",
]);

// ============================================================================
// M2 — FMS (Flow Management System)
// ============================================================================

export const fmsProcesses = pgTable(
  "fms_processes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    processNo: varchar("process_no", { length: 64 }).notNull().unique(),
    name: varchar("name", { length: 255 }).notNull(),
    ownerPostId: uuid("owner_post_id").references(() => posts.id),
    departmentId: uuid("department_id").references(() => departments.id),
    divisionId: uuid("division_id").references(() => divisions.id),
    objective: text("objective"),
    category: varchar("category", { length: 64 }).notNull().default("general"),
    status: varchar("status", { length: 32 }).notNull().default("active"), // draft | active | retired
    currentVersion: integer("current_version").notNull().default(1),
    casePrefix: varchar("case_prefix", { length: 16 }).notNull().default("FMS"),
    uniqueKeyFields: jsonb("unique_key_fields").$type<string[]>().notNull().default([]),
    customFieldsSchema: jsonb("custom_fields_schema")
      .$type<
        Array<{
          key: string;
          label: string;
          type: "text" | "number" | "currency" | "date" | "dropdown" | "party" | "attachment";
          required?: boolean;
          options?: string[];
        }>
      >()
      .notNull()
      .default([]),
    linkedFormatIds: jsonb("linked_format_ids").$type<string[]>().notNull().default([]),
    isActive: boolean("is_active").notNull().default(true),
    effectiveFrom: date("effective_from").defaultNow().notNull(),
    effectiveTo: date("effective_to"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_fms_processes_status").on(t.status)],
);

export const fmsStages = pgTable(
  "fms_stages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    processId: uuid("process_id")
      .notNull()
      .references(() => fmsProcesses.id),
    version: integer("version").notNull().default(1),
    stageNo: integer("stage_no").notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_fms_stages_process_ver").on(t.processId, t.version)],
);

export const fmsSteps = pgTable(
  "fms_steps",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    processId: uuid("process_id")
      .notNull()
      .references(() => fmsProcesses.id),
    version: integer("version").notNull().default(1),
    stageId: uuid("stage_id")
      .notNull()
      .references(() => fmsStages.id),
    stepCode: varchar("step_code", { length: 64 }).notNull(),
    stepOrder: integer("step_order").notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    responsiblePostId: uuid("responsible_post_id").references(() => posts.id),
    responsibleRule: varchar("responsible_rule", { length: 64 })
      .notNull()
      .default("fixed_post"), // fixed_post | initiator_reporting_post | initiator_post | case_owner
    whatAction: text("what_action").notNull(),
    requiredOutput: text("required_output"),
    triggerType: varchar("trigger_type", { length: 32 }).notNull().default("previous_step"),
    tatValue: integer("tat_value").notNull().default(24),
    tatUnit: varchar("tat_unit", { length: 16 }).notNull().default("hours"), // hours | days
    escalationPct: integer("escalation_pct").notNull().default(100),
    howMethod: text("how_method"),
    formatId: uuid("format_id"),
    sopLink: varchar("sop_link", { length: 500 }),
    systemRef: varchar("system_ref", { length: 120 }),
    stepKind: varchar("step_kind", { length: 32 }).notNull().default("normal"), // normal | decision | parallel_split | parallel_join
    branchConfig: jsonb("branch_config")
      .$type<{
        decisionField?: string;
        branches?: Array<{ value: string; nextStepCode: string }>;
        parallelStepCodes?: string[];
      }>()
      .default({}),
    joinStepCodes: jsonb("join_step_codes").$type<string[]>().notNull().default([]),
    requiresVerification: boolean("requires_verification").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_fms_steps_process_ver").on(t.processId, t.version),
    index("idx_fms_steps_stage").on(t.stageId),
  ],
);

export const fmsChecklistItems = pgTable(
  "fms_checklist_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    stageId: uuid("stage_id")
      .notNull()
      .references(() => fmsStages.id),
    stepId: uuid("step_id").references(() => fmsSteps.id),
    itemOrder: integer("item_order").notNull().default(1),
    label: varchar("label", { length: 300 }).notNull(),
    isMandatory: boolean("is_mandatory").notNull().default(true),
    requiresEvidence: boolean("requires_evidence").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
  },
  (t) => [index("idx_fms_checklist_stage").on(t.stageId)],
);

// M26 Master Records declared early so fms_cases can reference party_id
export const masterRecords = pgTable(
  "master_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    recordNo: varchar("record_no", { length: 64 }).notNull().unique(),
    category: varchar("category", { length: 64 }).notNull(), // customer | vendor | prospective_vendor | consumer | prospect_customer | prospect_vendor | prospect_candidate | product_sku
    name: varchar("name", { length: 255 }).notNull(),
    tradeName: varchar("trade_name", { length: 255 }),
    status: varchar("status", { length: 32 }).notNull().default("active"), // active | prospective | pending_approval | inactive | merged
    ownerPostId: uuid("owner_post_id").references(() => posts.id),
    divisionId: uuid("division_id").references(() => divisions.id),
    sapCode: varchar("sap_code", { length: 64 }),
    sapSyncStatus: varchar("sap_sync_status", { length: 32 }).notNull().default("not_applicable"), // not_applicable | unmapped | synced | mismatch
    mobile: varchar("mobile", { length: 32 }),
    email: varchar("email", { length: 255 }),
    gstin: varchar("gstin", { length: 32 }),
    pan: varchar("pan", { length: 32 }),
    city: varchar("city", { length: 120 }),
    state: varchar("state", { length: 120 }),
    classification: dataClassificationEnum("classification").notNull().default("internal"),
    kycDocs: jsonb("kyc_docs")
      .$type<Array<{ name: string; objectPath: string; verified?: boolean }>>()
      .notNull()
      .default([]),
    attributes: jsonb("attributes").$type<Record<string, unknown>>().notNull().default({}),
    mergedIntoId: uuid("merged_into_id"),
    isActive: boolean("is_active").notNull().default(true),
    effectiveFrom: date("effective_from").defaultNow().notNull(),
    effectiveTo: date("effective_to"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_mdm_category").on(t.category),
    index("idx_mdm_mobile").on(t.mobile),
    index("idx_mdm_gstin").on(t.gstin),
    index("idx_mdm_pan").on(t.pan),
  ],
);

export const fmsCases = pgTable(
  "fms_cases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    caseNo: varchar("case_no", { length: 64 }).notNull().unique(),
    processId: uuid("process_id")
      .notNull()
      .references(() => fmsProcesses.id),
    processVersion: integer("process_version").notNull().default(1),
    title: varchar("title", { length: 300 }).notNull(),
    status: varchar("status", { length: 32 }).notNull().default("open"), // open | on_hold | closed | cancelled
    priority: varchar("priority", { length: 16 }).notNull().default("medium"),
    initiatorUserId: uuid("initiator_user_id").references(() => users.id),
    initiatorPostId: uuid("initiator_post_id").references(() => posts.id),
    ownerPostId: uuid("owner_post_id").references(() => posts.id),
    divisionId: uuid("division_id").references(() => divisions.id),
    departmentId: uuid("department_id").references(() => departments.id),
    pfcId: uuid("pfc_id").references(() => profitCentres.id),
    pcId: uuid("pc_id").references(() => processCoordinators.id),
    partyId: uuid("party_id").references(() => masterRecords.id),
    uniqueBusinessKey: varchar("unique_business_key", { length: 255 }),
    customData: jsonb("custom_data").$type<Record<string, unknown>>().notNull().default({}),
    currentStageId: uuid("current_stage_id").references(() => fmsStages.id),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_fms_cases_process_status").on(t.processId, t.status),
    index("idx_fms_cases_unique_key").on(t.processId, t.uniqueBusinessKey),
    index("idx_fms_cases_party").on(t.partyId),
  ],
);

export const fmsStepInstances = pgTable(
  "fms_step_instances",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => fmsCases.id),
    stageId: uuid("stage_id")
      .notNull()
      .references(() => fmsStages.id),
    stepId: uuid("step_id")
      .notNull()
      .references(() => fmsSteps.id),
    workItemId: uuid("work_item_id").references(() => workItems.id),
    assignedPostId: uuid("assigned_post_id")
      .notNull()
      .references(() => posts.id),
    status: varchar("status", { length: 32 }).notNull().default("active"), // pending | active | completed | query_raised | on_hold | skipped
    decisionValue: varchar("decision_value", { length: 120 }),
    outputRemarks: text("output_remarks"),
    attachments: jsonb("attachments")
      .$type<Array<{ fileName: string; objectPath: string }>>()
      .notNull()
      .default([]),
    checklistState: jsonb("checklist_state")
      .$type<Record<string, { checked: boolean; evidencePath?: string; checkedAt?: string }>>()
      .notNull()
      .default({}),
    plannedAt: timestamp("planned_at", { withTimezone: true }).defaultNow().notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    completedByUserId: uuid("completed_by_user_id").references(() => users.id),
    escalatedAt: timestamp("escalated_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_fms_step_inst_case").on(t.caseId),
    index("idx_fms_step_inst_post_status").on(t.assignedPostId, t.status),
  ],
);

export const fmsCaseEvents = pgTable(
  "fms_case_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => fmsCases.id),
    stepInstanceId: uuid("step_instance_id").references(() => fmsStepInstances.id),
    eventType: varchar("event_type", { length: 64 }).notNull(),
    actorUserId: uuid("actor_user_id").references(() => users.id),
    actorPostId: uuid("actor_post_id").references(() => posts.id),
    remarks: text("remarks"),
    payload: jsonb("payload").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_fms_case_events_case").on(t.caseId)],
);

export const fmsImportMappings = pgTable("fms_import_mappings", {
  id: uuid("id").defaultRandom().primaryKey(),
  processId: uuid("process_id")
    .notNull()
    .references(() => fmsProcesses.id),
  name: varchar("name", { length: 200 }).notNull(),
  templateType: varchar("template_type", { length: 64 }).notNull().default("generic_fms"),
  uniqueKeyColumn: varchar("unique_key_column", { length: 120 }).notNull(),
  columnMap: jsonb("column_map").$type<Record<string, string>>().notNull().default({}),
  stageMap: jsonb("stage_map").$type<Record<string, string>>().notNull().default({}),
  lastImportedAt: timestamp("last_imported_at", { withTimezone: true }),
  lastSheetOpenCounts: jsonb("last_sheet_open_counts")
    .$type<Record<string, number>>()
    .notNull()
    .default({}),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// M2.6 — Lead to Cash (LMS) & M2.7 — Tender Bid Management
// ============================================================================

export const leadSources = pgTable("lead_sources", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  category: varchar("category", { length: 64 }).notNull().default("inbound"),
  isActive: boolean("is_active").notNull().default(true),
  effectiveFrom: date("effective_from").defaultNow().notNull(),
});

export const leads = pgTable(
  "leads",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    leadNo: varchar("lead_no", { length: 64 }).notNull().unique(),
    caseId: uuid("case_id").references(() => fmsCases.id),
    sourceCode: varchar("source_code", { length: 32 }).notNull(),
    isSelfHunted: boolean("is_self_hunted").notNull().default(false),
    firmName: varchar("firm_name", { length: 255 }).notNull(),
    contactName: varchar("contact_name", { length: 200 }).notNull(),
    mobile: varchar("mobile", { length: 32 }).notNull(),
    email: varchar("email", { length: 255 }),
    gstin: varchar("gstin", { length: 32 }),
    city: varchar("city", { length: 120 }),
    state: varchar("state", { length: 120 }),
    territory: varchar("territory", { length: 120 }),
    divisionId: uuid("division_id").references(() => divisions.id),
    productInterest: varchar("product_interest", { length: 255 }),
    estimatedValueInr: numeric("estimated_value_inr", { precision: 14, scale: 2 }),
    icsStatus: varchar("ics_status", { length: 32 }).notNull().default("pending"), // pending | hot | warm | cold | skipped | disqualified
    icsRetryCount: integer("ics_retry_count").notNull().default(0),
    ownerPostId: uuid("owner_post_id").references(() => posts.id),
    funnelStage: varchar("funnel_stage", { length: 32 }).notNull().default("new"), // new | contacted | qualified | meeting_done | proposal | negotiation | commitment | won | lost | dormant
    nextAction: text("next_action").notNull(),
    nextActionDate: date("next_action_date").notNull(),
    lostReason: text("lost_reason"),
    ndffResponses: jsonb("ndff_responses").$type<Record<string, unknown>>().notNull().default({}),
    stageData: jsonb("stage_data").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_leads_funnel").on(t.funnelStage),
    index("idx_leads_mobile").on(t.mobile),
    index("idx_leads_gstin").on(t.gstin),
  ],
);

export const tenders = pgTable(
  "tenders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenderRef: varchar("tender_ref", { length: 64 }).notNull().unique(),
    caseId: uuid("case_id").references(() => fmsCases.id),
    portalName: varchar("portal_name", { length: 120 }).notNull(),
    tenderNo: varchar("tender_no", { length: 120 }).notNull(),
    buyerName: varchar("buyer_name", { length: 255 }).notNull(),
    divisionId: uuid("division_id").references(() => divisions.id),
    ownerPostId: uuid("owner_post_id").references(() => posts.id),
    estimatedValueInr: numeric("estimated_value_inr", { precision: 14, scale: 2 }),
    nlcValueInr: numeric("nlc_value_inr", { precision: 14, scale: 2 }),
    bidPriceInr: numeric("bid_price_inr", { precision: 14, scale: 2 }),
    emdAmountInr: numeric("emd_amount_inr", { precision: 14, scale: 2 }),
    emdStatus: varchar("emd_status", { length: 32 }).notNull().default("not_required"),
    bgAmountInr: numeric("bg_amount_inr", { precision: 14, scale: 2 }),
    bgStatus: varchar("bg_status", { length: 32 }).notNull().default("not_required"),
    preBidDate: date("pre_bid_date"),
    submissionDueDate: date("submission_due_date").notNull(),
    bidDecision: varchar("bid_decision", { length: 24 }).notNull().default("pending"), // pending | bid | no_bid
    bidDecisionReason: text("bid_decision_reason"),
    hodApprovedAt: timestamp("hod_approved_at", { withTimezone: true }),
    mgmtApprovedAt: timestamp("mgmt_approved_at", { withTimezone: true }),
    submissionProofPath: varchar("submission_proof_path", { length: 500 }),
    documentChecklist: jsonb("document_checklist")
      .$type<Array<{ item: string; mandatory: boolean; done: boolean; proofPath?: string }>>()
      .notNull()
      .default([]),
    outcome: varchar("outcome", { length: 32 }).notNull().default("pipeline"), // pipeline | submitted | l1 | won | lost | cancelled
    competitorPrices: jsonb("competitor_prices")
      .$type<Array<{ competitor: string; priceInr: number; rank: string }>>()
      .notNull()
      .default([]),
    postAwardCaseId: uuid("post_award_case_id").references(() => fmsCases.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_tenders_outcome").on(t.outcome)],
);

// ============================================================================
// M6 — Formats Library, Training Videos & Governance Masters
// ============================================================================

export const formatsLibrary = pgTable(
  "formats_library",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    formatNo: varchar("format_no", { length: 64 }).notNull().unique(),
    title: varchar("title", { length: 255 }).notNull(),
    docType: varchar("doc_type", { length: 32 }).notNull().default("format"), // format | sop | policy
    functionId: uuid("function_id").references(() => orgFunctions.id),
    departmentId: uuid("department_id").references(() => departments.id),
    processId: uuid("process_id").references(() => fmsProcesses.id),
    currentVersion: integer("current_version").notNull().default(1),
    status: varchar("status", { length: 32 }).notNull().default("active"),
    classification: dataClassificationEnum("classification").notNull().default("internal"),
    allowedRoles: jsonb("allowed_roles").$type<string[]>().notNull().default([]),
    isQuickRef: boolean("is_quick_ref").notNull().default(false),
    quickRefCategory: varchar("quick_ref_category", { length: 64 }),
    currentFilePath: varchar("current_file_path", { length: 500 }),
    currentFileName: varchar("current_file_name", { length: 255 }),
    effectiveFrom: date("effective_from").defaultNow().notNull(),
    effectiveTo: date("effective_to"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_formats_type").on(t.docType)],
);

export const formatVersions = pgTable("format_versions", {
  id: uuid("id").defaultRandom().primaryKey(),
  formatId: uuid("format_id")
    .notNull()
    .references(() => formatsLibrary.id),
  versionNo: integer("version_no").notNull(),
  filePath: varchar("file_path", { length: 500 }),
  fileName: varchar("file_name", { length: 255 }),
  changeNotes: text("change_notes"),
  uploadedByUserId: uuid("uploaded_by_user_id").references(() => users.id),
  isCurrent: boolean("is_current").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const formatAccessLogs = pgTable("format_access_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  formatId: uuid("format_id")
    .notNull()
    .references(() => formatsLibrary.id),
  versionNo: integer("version_no").notNull(),
  action: varchar("action", { length: 32 }).notNull(), // download | upload | view
  actorUserId: uuid("actor_user_id").references(() => users.id),
  actorPostId: uuid("actor_post_id").references(() => posts.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const trainingVideos = pgTable("training_videos", {
  id: uuid("id").defaultRandom().primaryKey(),
  videoCode: varchar("video_code", { length: 64 }).notNull().unique(),
  title: varchar("title", { length: 255 }).notNull(),
  moduleCode: varchar("module_code", { length: 32 }).notNull(),
  processId: uuid("process_id").references(() => fmsProcesses.id),
  targetRole: varchar("target_role", { length: 64 }),
  videoUrl: varchar("video_url", { length: 500 }).notNull(),
  durationMins: integer("duration_mins").notNull().default(10),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const trainingVideoViews = pgTable("training_video_views", {
  id: uuid("id").defaultRandom().primaryKey(),
  videoId: uuid("video_id")
    .notNull()
    .references(() => trainingVideos.id),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  completed: boolean("completed").notNull().default(false),
  viewedAt: timestamp("viewed_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m6GovernanceMasters = pgTable(
  "m6_governance_masters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    masterType: varchar("master_type", { length: 32 }).notNull(), // report | buffer_policy | scorecard_kpi
    code: varchar("code", { length: 64 }).notNull().unique(),
    name: varchar("name", { length: 255 }).notNull(),
    ownerPostId: uuid("owner_post_id").references(() => posts.id),
    config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
    isActive: boolean("is_active").notNull().default(true),
    effectiveFrom: date("effective_from").defaultNow().notNull(),
    effectiveTo: date("effective_to"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_m6_gov_type").on(t.masterType)],
);

// ============================================================================
// M26 — Master Data Merge & Digital Repository
// ============================================================================

export const masterMergeRequests = pgTable("master_merge_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  sourceRecordId: uuid("source_record_id")
    .notNull()
    .references(() => masterRecords.id),
  targetRecordId: uuid("target_record_id")
    .notNull()
    .references(() => masterRecords.id),
  matchReason: varchar("match_reason", { length: 255 }).notNull(),
  status: varchar("status", { length: 32 }).notNull().default("pending"), // pending | approved | rejected
  requestedByUserId: uuid("requested_by_user_id").references(() => users.id),
  decidedByUserId: uuid("decided_by_user_id").references(() => users.id),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  remarks: text("remarks"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const repoFolders = pgTable("repo_folders", {
  id: uuid("id").defaultRandom().primaryKey(),
  parentId: uuid("parent_id"),
  name: varchar("name", { length: 200 }).notNull(),
  scopeType: varchar("scope_type", { length: 32 }).notNull().default("company"), // company | division | function | department | process | post
  scopeRefId: uuid("scope_ref_id"),
  classification: dataClassificationEnum("classification").notNull().default("internal"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const repoDocuments = pgTable(
  "repo_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    docNo: varchar("doc_no", { length: 64 }).notNull().unique(),
    folderId: uuid("folder_id").references(() => repoFolders.id),
    title: varchar("title", { length: 255 }).notNull(),
    currentVersion: integer("current_version").notNull().default(1),
    filePath: varchar("file_path", { length: 500 }),
    fileName: varchar("file_name", { length: 255 }),
    contentType: varchar("content_type", { length: 120 }),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    classification: dataClassificationEnum("classification").notNull().default("internal"),
    linkedEntityType: varchar("linked_entity_type", { length: 64 }),
    linkedEntityId: uuid("linked_entity_id"),
    ownerPostId: uuid("owner_post_id").references(() => posts.id),
    allowedRoles: jsonb("allowed_roles").$type<string[]>().notNull().default([]),
    expiryDate: date("expiry_date"),
    renewalWorkItemId: uuid("renewal_work_item_id").references(() => workItems.id),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_repo_docs_folder").on(t.folderId),
    index("idx_repo_docs_linked").on(t.linkedEntityType, t.linkedEntityId),
    index("idx_repo_docs_expiry").on(t.expiryDate),
  ],
);

export const repoDocumentLogs = pgTable("repo_document_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  documentId: uuid("document_id")
    .notNull()
    .references(() => repoDocuments.id),
  versionNo: integer("version_no").notNull().default(1),
  action: varchar("action", { length: 32 }).notNull(), // view | download | upload
  watermarked: boolean("watermarked").notNull().default(false),
  actorUserId: uuid("actor_user_id").references(() => users.id),
  actorPostId: uuid("actor_post_id").references(() => posts.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
