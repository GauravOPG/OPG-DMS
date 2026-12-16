import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  numeric,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { posts, employees, locations } from "./org";

// ============================================================================
// M37 — WHATSAPP ASSISTANT (SOW §30.14)
// ============================================================================

export const m37WhatsappSessions = pgTable(
  "m37_whatsapp_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mobileNumber: varchar("mobile_number", { length: 32 }).notNull(),
    employeeId: uuid("employee_id").references(() => employees.id),
    postId: uuid("post_id").references(() => posts.id),
    actorType: varchar("actor_type", { length: 32 }).notNull().default("employee"), // employee | distributor | dealer | asp | consumer
    adapterMode: varchar("adapter_mode", { length: 24 }).notNull().default("stub"), // stub | live
    lastCommand: varchar("last_command", { length: 64 }),
    lastActiveAt: timestamp("last_active_at", { withTimezone: true }).defaultNow().notNull(),
    isVerified: boolean("is_verified").default(true).notNull(),
    dataClassification: varchar("data_classification", { length: 24 }).default("Internal").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m37_sessions_mobile_idx").on(t.mobileNumber)],
);

export const m37WhatsappMessages = pgTable(
  "m37_whatsapp_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: uuid("session_id").references(() => m37WhatsappSessions.id).notNull(),
    mobileNumber: varchar("mobile_number", { length: 32 }).notNull(),
    postId: uuid("post_id").references(() => posts.id),
    direction: varchar("direction", { length: 16 }).notNull(), // inbound | outbound
    command: varchar("command", { length: 64 }).notNull(),
    messageText: text("message_text").notNull(),
    attachmentUrl: text("attachment_url"),
    resultStatus: varchar("result_status", { length: 24 }).notNull().default("processed"), // processed | denied | error
    linkedModule: varchar("linked_module", { length: 16 }),
    linkedEntityId: varchar("linked_entity_id", { length: 64 }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m37_messages_session_idx").on(t.sessionId, t.createdAt)],
);

// ============================================================================
// M40 — ASSET MANAGEMENT (SOW §30.17)
// ============================================================================

export const m40Assets = pgTable(
  "m40_assets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    assetTag: varchar("asset_tag", { length: 48 }).notNull().unique(),
    qrCode: varchar("qr_code", { length: 80 }).notNull().unique(),
    name: varchar("name", { length: 180 }).notNull(),
    category: varchar("category", { length: 32 }).notNull(), // it_hardware | software_licence | plant_machinery | tool | vehicle | demo_unit
    locationId: uuid("location_id").references(() => locations.id),
    locationName: varchar("location_name", { length: 120 }).notNull().default("Head Office — Delhi NCR"),
    custodianPostId: uuid("custodian_post_id").references(() => posts.id),
    custodianPostNo: varchar("custodian_post_no", { length: 48 }),
    purchaseDate: varchar("purchase_date", { length: 16 }),
    purchaseCostInr: numeric("purchase_cost_inr", { precision: 14, scale: 2 }).default("0").notNull(),
    warrantyExpiry: varchar("warranty_expiry", { length: 16 }),
    amcVendor: varchar("amc_vendor", { length: 120 }),
    amcExpiry: varchar("amc_expiry", { length: 16 }),
    licenceRenewalDate: varchar("licence_renewal_date", { length: 16 }),
    sapAssetCode: varchar("sap_asset_code", { length: 48 }),
    depreciationMethod: varchar("depreciation_method", { length: 32 }).default("SLM").notNull(),
    depreciationRatePct: numeric("depreciation_rate_pct", { precision: 5, scale: 2 }).default("15.00").notNull(),
    m23MaintenanceSchedule: varchar("m23_maintenance_schedule", { length: 80 }),
    status: varchar("status", { length: 32 }).notNull().default("issued"), // available | issued | in_maintenance | audit_due | disposed
    lastAuditAt: timestamp("last_audit_at", { withTimezone: true }),
    disposalNotes: text("disposal_notes"),
    dataClassification: varchar("data_classification", { length: 24 }).default("Internal").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("m40_assets_cat_status_idx").on(t.category, t.status),
    index("m40_assets_post_idx").on(t.custodianPostId),
  ],
);

export const m40AssetTransactions = pgTable(
  "m40_asset_transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    assetId: uuid("asset_id").references(() => m40Assets.id).notNull(),
    transactionType: varchar("transaction_type", { length: 32 }).notNull(), // issue | return | m20_onboarding | m20_exit_clearance | maintenance | disposal
    fromPostId: uuid("from_post_id").references(() => posts.id),
    toPostId: uuid("to_post_id").references(() => posts.id),
    remarks: text("remarks"),
    performedByPostId: uuid("performed_by_post_id").references(() => posts.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m40_tx_asset_idx").on(t.assetId, t.createdAt)],
);

export const m40AssetAudits = pgTable(
  "m40_asset_audits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    assetId: uuid("asset_id").references(() => m40Assets.id).notNull(),
    qrScanned: varchar("qr_scanned", { length: 80 }).notNull(),
    conditionStatus: varchar("condition_status", { length: 24 }).notNull().default("verified_ok"), // verified_ok | damaged | missing | relocated
    locationVerified: varchar("location_verified", { length: 120 }),
    auditedByPostId: uuid("audited_by_post_id").references(() => posts.id),
    channel: varchar("channel", { length: 24 }).default("expo_qr").notNull(),
    notes: text("notes"),
    auditedAt: timestamp("audited_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m40_audits_asset_idx").on(t.assetId, t.auditedAt)],
);

// ============================================================================
// M41 — IT & HR HELPDESK + KNOWLEDGE BASE (SOW §30.18)
// ============================================================================

export const m41KbArticles = pgTable(
  "m41_kb_articles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    articleCode: varchar("article_code", { length: 32 }).notNull().unique(),
    moduleCode: varchar("module_code", { length: 16 }).notNull().default("M41"),
    category: varchar("category", { length: 32 }).notNull(), // it_hardware | software | access | system_issue | hr_query | payroll_query | user_manual
    title: varchar("title", { length: 220 }).notNull(),
    summary: text("summary").notNull(),
    stepsMarkdown: text("steps_markdown").notNull(),
    tags: jsonb("tags").$type<string[]>().default([]).notNull(),
    helpfulCount: integer("helpful_count").default(0).notNull(),
    isPublished: boolean("is_published").default(true).notNull(),
    dataClassification: varchar("data_classification", { length: 24 }).default("Internal").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m41_kb_cat_idx").on(t.category, t.moduleCode)],
);

export const m41HelpdeskTickets = pgTable(
  "m41_helpdesk_tickets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ticketNo: varchar("ticket_no", { length: 32 }).notNull().unique(),
    category: varchar("category", { length: 32 }).notNull(), // it_hardware | software | access | system_issue | hr_query | payroll_query
    subject: varchar("subject", { length: 220 }).notNull(),
    description: text("description").notNull(),
    priority: varchar("priority", { length: 16 }).notNull().default("medium"), // low | medium | high | critical
    slaHours: integer("sla_hours").default(24).notNull(),
    slaDueAt: timestamp("sla_due_at", { withTimezone: true }).notNull(),
    requesterPostId: uuid("requester_post_id").references(() => posts.id),
    assignedPostId: uuid("assigned_post_id").references(() => posts.id),
    linkedKbArticleId: uuid("linked_kb_article_id").references(() => m41KbArticles.id),
    workItemId: uuid("work_item_id"),
    status: varchar("status", { length: 40 }).notNull().default("open"), // open | in_progress | pending_requester_confirmation | closed | escalated
    resolutionNotes: text("resolution_notes"),
    escalatedAt: timestamp("escalated_at", { withTimezone: true }),
    requesterConfirmedAt: timestamp("requester_confirmed_at", { withTimezone: true }),
    dataClassification: varchar("data_classification", { length: 24 }).default("Internal").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("m41_tickets_cat_status_idx").on(t.category, t.status),
    index("m41_tickets_post_idx").on(t.assignedPostId),
  ],
);

// ============================================================================
// M42 — EMAIL TO TASK (SOW §30.19)
// ============================================================================

export const m42EmailRules = pgTable("m42_email_rules", {
  id: uuid("id").defaultRandom().primaryKey(),
  ruleName: varchar("rule_name", { length: 140 }).notNull(),
  counterpartyType: varchar("counterparty_type", { length: 32 }).notNull(), // customer | vendor | legal | government | internal
  matchPattern: varchar("match_pattern", { length: 200 }).notNull(),
  defaultUrgency: varchar("default_urgency", { length: 16 }).notNull().default("high"),
  targetModule: varchar("target_module", { length: 16 }).notNull(), // M3 | M2 | M38
  targetPostNo: varchar("target_post_no", { length: 48 }).notNull(),
  slaHours: integer("sla_hours").default(24).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m42InboundEmails = pgTable(
  "m42_inbound_emails",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    messageRef: varchar("message_ref", { length: 80 }).notNull().unique(),
    fromEmail: varchar("from_email", { length: 180 }).notNull(),
    fromName: varchar("from_name", { length: 140 }).notNull(),
    subject: varchar("subject", { length: 240 }).notNull(),
    snippet: text("snippet").notNull(),
    counterpartyType: varchar("counterparty_type", { length: 32 }).notNull(), // customer | vendor | legal | government | internal
    urgency: varchar("urgency", { length: 16 }).notNull().default("medium"), // low | medium | high | critical
    assignedPostId: uuid("assigned_post_id").references(() => posts.id),
    assignedPostNo: varchar("assigned_post_no", { length: 48 }),
    convertedModule: varchar("converted_module", { length: 16 }), // M3 | M2 | M38
    convertedEntityId: varchar("converted_entity_id", { length: 64 }),
    status: varchar("status", { length: 24 }).notNull().default("unactioned"), // unactioned | converted | dismissed
    receivedAt: timestamp("received_at", { withTimezone: true }).defaultNow().notNull(),
    dataClassification: varchar("data_classification", { length: 24 }).default("Internal").notNull(),
  },
  (t) => [index("m42_emails_status_idx").on(t.status, t.urgency)],
);

// ============================================================================
// M43 — CUSTOMER & PARTNER VOICE / NPS (SOW §30.20)
// ============================================================================

export const m43Surveys = pgTable("m43_surveys", {
  id: uuid("id").defaultRandom().primaryKey(),
  surveyCode: varchar("survey_code", { length: 32 }).notNull().unique(),
  title: varchar("title", { length: 180 }).notNull(),
  triggerEvent: varchar("trigger_event", { length: 40 }).notNull(), // post_service_closure | post_consumer_sale | quarterly_distributor | quarterly_dealer | quarterly_vendor
  channel: varchar("channel", { length: 24 }).notNull().default("whatsapp"), // whatsapp | app | email
  ownerPostId: uuid("owner_post_id").references(() => posts.id),
  detractorTatHours: integer("detractor_tat_hours").default(48).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m43SurveyResponses = pgTable(
  "m43_survey_responses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    surveyId: uuid("survey_id").references(() => m43Surveys.id).notNull(),
    respondentName: varchar("respondent_name", { length: 140 }).notNull(),
    respondentType: varchar("respondent_type", { length: 32 }).notNull(), // consumer | distributor | dealer | vendor
    productName: varchar("product_name", { length: 120 }).notNull(),
    region: varchar("region", { length: 64 }).notNull(),
    aspOrDealer: varchar("asp_or_dealer", { length: 120 }),
    teamName: varchar("team_name", { length: 80 }).notNull().default("Service"),
    npsScore: integer("nps_score").notNull(), // 0-10
    csatScore: integer("csat_score").notNull(), // 1-5
    npsBucket: varchar("nps_bucket", { length: 16 }).notNull(), // promoter | passive | detractor
    theme: varchar("theme", { length: 64 }).notNull().default("Service TAT"),
    comment: text("comment"),
    detractorWorkItemId: uuid("detractor_work_item_id"),
    ownerPostId: uuid("owner_post_id").references(() => posts.id),
    respondedAt: timestamp("responded_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m43_resp_bucket_idx").on(t.npsBucket, t.region)],
);

// ============================================================================
// M44 — DATA QUALITY & GOVERNANCE (SOW §30.21)
// ============================================================================

export const m44DqRules = pgTable("m44_dq_rules", {
  id: uuid("id").defaultRandom().primaryKey(),
  ruleCode: varchar("rule_code", { length: 32 }).notNull().unique(),
  moduleCode: varchar("module_code", { length: 16 }).notNull(),
  ruleType: varchar("rule_type", { length: 40 }).notNull(), // missing_mandatory_fields | duplicates | stale_records | unmapped_sap_codes | inactive_owners
  title: varchar("title", { length: 180 }).notNull(),
  severity: varchar("severity", { length: 16 }).notNull().default("high"),
  ownerPostId: uuid("owner_post_id").references(() => posts.id),
  ownerPostNo: varchar("owner_post_no", { length: 48 }),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m44DqExceptions = pgTable(
  "m44_dq_exceptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ruleId: uuid("rule_id").references(() => m44DqRules.id).notNull(),
    moduleCode: varchar("module_code", { length: 16 }).notNull(),
    entityRef: varchar("entity_ref", { length: 120 }).notNull(),
    issueSummary: text("issue_summary").notNull(),
    ownerPostId: uuid("owner_post_id").references(() => posts.id),
    workItemId: uuid("work_item_id"),
    status: varchar("status", { length: 24 }).notNull().default("open"), // open | resolved | waived
    detectedAt: timestamp("detected_at", { withTimezone: true }).defaultNow().notNull(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (t) => [index("m44_exc_mod_status_idx").on(t.moduleCode, t.status)],
);

// ============================================================================
// PART D — ROLE-BY-MODULE ACCESS MATRIX (Go-Live Governance)
// ============================================================================

export const roleModuleAccessMatrix = pgTable(
  "role_module_access_matrix",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    role: varchar("role", { length: 40 }).notNull(), // employee | hod | management | department_admin | super_admin | auditor | partner_external
    moduleCode: varchar("module_code", { length: 24 }).notNull(),
    accessLevel: varchar("access_level", { length: 24 }).notNull(), // hidden | view | embedded_only | full | admin
    notes: text("notes"),
    updatedByUserId: uuid("updated_by_user_id"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("role_mod_matrix_idx").on(t.role, t.moduleCode)],
);
