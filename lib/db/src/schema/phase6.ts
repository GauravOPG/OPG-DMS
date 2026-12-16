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
} from "drizzle-orm/pg-core";
import { posts } from "./org";

// =============================================================================
// PHASE 6A: INTEGRATION LAYER (SOW §2.1, §10.3, Annexure J)
// =============================================================================

export const integrationConnectors = pgTable("integration_connectors", {
  id: uuid("id").defaultRandom().primaryKey(),
  connectorKey: varchar("connector_key", { length: 64 }).notNull().unique(),
  displayName: varchar("display_name", { length: 160 }).notNull(),
  category: varchar("category", { length: 48 }).notNull().default("erp"),
  systemOfRecordRule: text("system_of_record_rule").notNull(),
  isConfigured: boolean("is_configured").notNull().default(false),
  secretKeysJson: jsonb("secret_keys_json").$type<string[]>().notNull().default([]),
  scheduleCron: varchar("schedule_cron", { length: 64 }).default("0 */6 * * *"),
  syncMode: varchar("sync_mode", { length: 32 }).notNull().default("csv_fallback"), // api | dry_run_pack | csv_fallback
  eventTriggersJson: jsonb("event_triggers_json").$type<string[]>().notNull().default([]),
  fieldMappingsJson: jsonb("field_mappings_json")
    .$type<Array<{ sourceField: string; dmsField: string; transform?: string; required?: boolean }>>()
    .notNull()
    .default([]),
  lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
  lastSyncStatus: varchar("last_sync_status", { length: 32 }).default("not_configured"),
  recordsInTotal: integer("records_in_total").notNull().default(0),
  recordsOutTotal: integer("records_out_total").notNull().default(0),
  errorCount: integer("error_count").notNull().default(0),
  reconciliationVarianceCount: integer("reconciliation_variance_count").notNull().default(0),
  alertPostId: uuid("alert_post_id").references(() => posts.id),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const integrationReconciliations = pgTable("integration_reconciliations", {
  id: uuid("id").defaultRandom().primaryKey(),
  connectorKey: varchar("connector_key", { length: 64 }).notNull(),
  entityName: varchar("entity_name", { length: 120 }).notNull(),
  periodKey: varchar("period_key", { length: 32 }).notNull().default("2026-12"),
  sourceCount: integer("source_count").notNull().default(0),
  dmsCount: integer("dms_count").notNull().default(0),
  sourceValueLakh: numeric("source_value_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  dmsValueLakh: numeric("dms_value_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  varianceCount: integer("variance_count").notNull().default(0),
  varianceValueLakh: numeric("variance_value_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  status: varchar("status", { length: 24 }).notNull().default("reconciled"),
  detailsJson: jsonb("details_json").$type<Record<string, unknown>>().default({}),
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sapWriteGateLogs = pgTable("sap_write_gate_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  operationType: varchar("operation_type", { length: 64 }).notNull(), // create_business_partner | create_sales_order | credit_hold_flag
  sourceModule: varchar("source_module", { length: 24 }).notNull(), // M15 | M12 | M18 | M2
  sourceRefId: varchar("source_ref_id", { length: 120 }).notNull(),
  approvalGateStatus: varchar("approval_gate_status", { length: 24 }).notNull().default("pending"), // pending | approved | rejected
  commercialApproved: boolean("commercial_approved").notNull().default(false),
  sqaApproved: boolean("sqa_approved").notNull().default(false),
  managementApproved: boolean("management_approved").notNull().default(false),
  executionMode: varchar("execution_mode", { length: 24 }).notNull().default("dry_run_pack"), // api | dry_run_pack
  requestPayloadJson: jsonb("request_payload_json").$type<Record<string, unknown>>().notNull().default({}),
  responsePayloadJson: jsonb("response_payload_json").$type<Record<string, unknown>>().notNull().default({}),
  sapCodeReturned: varchar("sap_code_returned", { length: 64 }),
  createdByPostId: uuid("created_by_post_id").references(() => posts.id),
  executedAt: timestamp("executed_at", { withTimezone: true }).notNull().defaultNow(),
});

// =============================================================================
// PHASE 6B: M15 VENDOR PORTAL & VENDOR DEVELOPMENT (SOW §17)
// =============================================================================

export const m15LeadMasters = pgTable("m15_lead_masters", {
  id: uuid("id").defaultRandom().primaryKey(),
  masterType: varchar("master_type", { length: 32 }).notNull(), // lead_source | lead_status
  code: varchar("code", { length: 48 }).notNull(),
  label: varchar("label", { length: 120 }).notNull(),
  stageOrder: integer("stage_order").notNull().default(1),
  mandatoryFieldsJson: jsonb("mandatory_fields_json").$type<string[]>().notNull().default([]),
  isActive: boolean("is_active").notNull().default(true),
});

export const m15SourcingRequirements = pgTable("m15_sourcing_requirements", {
  id: uuid("id").defaultRandom().primaryKey(),
  reqNo: varchar("req_no", { length: 48 }).notNull().unique(),
  title: varchar("title", { length: 200 }).notNull(),
  reqType: varchar("req_type", { length: 32 }).notNull().default("new_part"), // new_part | alternate_source | cost_reduction | capacity | import_substitution
  partCode: varchar("part_code", { length: 64 }).notNull(),
  category: varchar("category", { length: 80 }).notNull().default("LFP Cells & BMS"),
  drawingRef: varchar("drawing_ref", { length: 120 }),
  annualVolume: integer("annual_volume").notNull().default(10000),
  targetPriceInr: numeric("target_price_inr", { precision: 14, scale: 2 }).notNull().default("0"),
  buyerPostId: uuid("buyer_post_id").references(() => posts.id),
  status: varchar("status", { length: 32 }).notNull().default("open"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const m15Vendors = pgTable("m15_vendors", {
  id: uuid("id").defaultRandom().primaryKey(),
  vendorCode: varchar("vendor_code", { length: 48 }).notNull().unique(),
  name: varchar("name", { length: 200 }).notNull(),
  vendorType: varchar("vendor_type", { length: 32 }).notNull().default("rm_component"), // rm_component | cfa_logistics | service_asp | oem_whitelabel
  lifecycleStatus: varchar("lifecycle_status", { length: 32 }).notNull().default("prospective"), // prospective | approved_avl | active | suspended
  pipelineStage: varchar("pipeline_stage", { length: 32 }).notNull().default("identification"), // identification | prequalification | evaluation | negotiation | onboarding | active
  leadSource: varchar("lead_source", { length: 64 }).default("Trade Show"),
  leadStatus: varchar("lead_status", { length: 64 }).default("New Lead"),
  sapVendorCode: varchar("sap_vendor_code", { length: 64 }), // STRICT PRE-SAP RULE: NULL until all 3 gates approved
  m26MdmRef: varchar("m26_mdm_ref", { length: 64 }),
  category: varchar("category", { length: 80 }).default("Electrical & Electronics"),
  city: varchar("city", { length: 80 }).default("Gurgaon"),
  gstin: varchar("gstin", { length: 32 }),
  pan: varchar("pan", { length: 24 }),
  msmeStatus: varchar("msme_status", { length: 24 }).default("small"), // micro | small | medium | non_msme
  msmeUdyamNo: varchar("msme_udyam_no", { length: 64 }),
  bankVerified: boolean("bank_verified").notNull().default(false),
  gstVerified: boolean("gst_verified").notNull().default(false),
  certificationsJson: jsonb("certifications_json").$type<string[]>().notNull().default([]),
  keyCustomers: text("key_customers"),
  annualTurnoverLakh: numeric("annual_turnover_lakh", { precision: 14, scale: 2 }).default("0"),
  capacitySummary: text("capacity_summary"),
  plantPhotosJson: jsonb("plant_photos_json").$type<string[]>().notNull().default([]),
  prequalScore: integer("prequal_score").notNull().default(0),
  commercialApproved: boolean("commercial_approved").notNull().default(false),
  sqaApproved: boolean("sqa_approved").notNull().default(false),
  managementApproved: boolean("management_approved").notNull().default(false),
  agreementEsignStatus: varchar("agreement_esign_status", { length: 32 }).default("pending"),
  shareOfBusinessPct: integer("share_of_business_pct").notNull().default(0),
  buyerPostId: uuid("buyer_post_id").references(() => posts.id),
  portalEmail: varchar("portal_email", { length: 160 }),
  portalPhone: varchar("portal_phone", { length: 32 }),
  portalOtpCode: varchar("portal_otp_code", { length: 12 }),
  portalOtpExpiresAt: timestamp("portal_otp_expires_at", { withTimezone: true }),
  grade: varchar("grade", { length: 4 }).notNull().default("B"),
  qualityGrade: varchar("quality_grade", { length: 4 }).notNull().default("B"),
  scorecardTotal: integer("scorecard_total").notNull().default(78),
  scorecardMetricsJson: jsonb("scorecard_metrics_json").$type<Record<string, number>>().default({}),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const m15SorPackages = pgTable("m15_sor_packages", {
  id: uuid("id").defaultRandom().primaryKey(),
  sorNo: varchar("sor_no", { length: 48 }).notNull().unique(),
  requirementId: uuid("requirement_id").references(() => m15SourcingRequirements.id),
  versionNo: varchar("version_no", { length: 16 }).notNull().default("v1.0"),
  title: varchar("title", { length: 200 }).notNull(),
  drawingSpecUrl: text("drawing_spec_url"),
  sharedVendorIdsJson: jsonb("shared_vendor_ids_json").$type<string[]>().notNull().default([]),
  queriesDeviationsJson: jsonb("queries_deviations_json")
    .$type<Array<{ vendorName: string; query: string; deviation: string; response: string; signedOff: boolean }>>()
    .notNull()
    .default([]),
  status: varchar("status", { length: 32 }).notNull().default("shared"), // draft | shared | signed_off
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const m15Rfqs = pgTable("m15_rfqs", {
  id: uuid("id").defaultRandom().primaryKey(),
  rfqNo: varchar("rfq_no", { length: 48 }).notNull().unique(),
  requirementId: uuid("requirement_id").references(() => m15SourcingRequirements.id),
  partCode: varchar("part_code", { length: 64 }).notNull(),
  partName: varchar("part_name", { length: 180 }).notNull(),
  category: varchar("category", { length: 80 }).notNull(),
  qty: integer("qty").notNull().default(5000),
  incoterms: varchar("incoterms", { length: 24 }).notNull().default("DAP Baddi"),
  deliveryTerms: varchar("delivery_terms", { length: 120 }).default("30 days from PO"),
  paymentTerms: varchar("payment_terms", { length: 120 }).default("45 days MSME / 60 days Std"),
  dueDate: varchar("due_date", { length: 16 }).notNull(),
  targetPriceInr: numeric("target_price_inr", { precision: 14, scale: 2 }).notNull().default("0"),
  lastPurchasePriceInr: numeric("last_purchase_price_inr", { precision: 14, scale: 2 }).notNull().default("0"),
  invitedVendorIdsJson: jsonb("invited_vendor_ids_json").$type<string[]>().notNull().default([]),
  clarificationsJson: jsonb("clarifications_json").$type<Array<{ question: string; answer: string; date: string }>>().notNull().default([]),
  approvalSlab: varchar("approval_slab", { length: 48 }).default("HOD Procurement (< ₹50L)"),
  buyerRecommendation: text("buyer_recommendation"),
  selectedVendorId: uuid("selected_vendor_id").references(() => m15Vendors.id),
  negotiationRoundsJson: jsonb("negotiation_rounds_json")
    .$type<Array<{ round: number; vendorName: string; quotedInr: number; revisedInr: number; remarks: string }>>()
    .notNull()
    .default([]),
  savingsLakh: numeric("savings_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  status: varchar("status", { length: 32 }).notNull().default("open"), // open | csq_ready | approved | awarded
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const m15RfqQuotes = pgTable("m15_rfq_quotes", {
  id: uuid("id").defaultRandom().primaryKey(),
  rfqId: uuid("rfq_id").notNull().references(() => m15Rfqs.id),
  vendorId: uuid("vendor_id").notNull().references(() => m15Vendors.id),
  currency: varchar("currency", { length: 8 }).notNull().default("INR"),
  fxRate: numeric("fx_rate", { precision: 10, scale: 4 }).notNull().default("1"),
  incoterm: varchar("incoterm", { length: 24 }).notNull().default("EXW"),
  materialCost: numeric("material_cost", { precision: 14, scale: 2 }).notNull().default("0"),
  conversionCost: numeric("conversion_cost", { precision: 14, scale: 2 }).notNull().default("0"),
  overheadCost: numeric("overhead_cost", { precision: 14, scale: 2 }).notNull().default("0"),
  freightCost: numeric("freight_cost", { precision: 14, scale: 2 }).notNull().default("0"),
  customsDutyPct: numeric("customs_duty_pct", { precision: 6, scale: 2 }).notNull().default("0"),
  toolingCostInr: numeric("tooling_cost_inr", { precision: 14, scale: 2 }).notNull().default("0"),
  landedCostInr: numeric("landed_cost_inr", { precision: 14, scale: 2 }).notNull().default("0"),
  leadTimeDays: integer("lead_time_days").notNull().default(21),
  moq: integer("moq").notNull().default(500),
  technicalCompliant: boolean("technical_compliant").notNull().default(true),
  qualityHistoryScore: integer("quality_history_score").notNull().default(82),
  csqRank: varchar("csq_rank", { length: 8 }).default("L1"),
  csqWeightedScore: numeric("csq_weighted_score", { precision: 6, scale: 2 }).default("0"),
  roundNo: integer("round_no").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const m15PpapSqaRecords = pgTable("m15_ppap_sqa_records", {
  id: uuid("id").defaultRandom().primaryKey(),
  recordNo: varchar("record_no", { length: 48 }).notNull().unique(),
  vendorId: uuid("vendor_id").notNull().references(() => m15Vendors.id),
  requirementId: uuid("requirement_id").references(() => m15SourcingRequirements.id),
  recordType: varchar("record_type", { length: 32 }).notNull().default("sqa_audit"), // sample_trial | ppap | sqa_audit | capa
  auditScore: integer("audit_score").notNull().default(80),
  checklistJson: jsonb("checklist_json").$type<Array<{ item: string; score: number; remarks: string }>>().notNull().default([]),
  openPointsJson: jsonb("open_points_json")
    .$type<Array<{ point: string; rca: string; ownerPostNo: string; status: string; dueDate: string }>>()
    .notNull()
    .default([]),
  openPointsCount: integer("open_points_count").notNull().default(0),
  ownerPostId: uuid("owner_post_id").references(() => posts.id),
  workItemId: uuid("work_item_id"),
  status: varchar("status", { length: 32 }).notNull().default("open"), // open | in_progress | approved | rejected
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const m15VendorPos = pgTable("m15_vendor_pos", {
  id: uuid("id").defaultRandom().primaryKey(),
  poNo: varchar("po_no", { length: 48 }).notNull().unique(),
  vendorId: uuid("vendor_id").notNull().references(() => m15Vendors.id),
  partCode: varchar("part_code", { length: 64 }).notNull(),
  description: varchar("description", { length: 200 }).notNull(),
  qty: integer("qty").notNull().default(1000),
  rateInr: numeric("rate_inr", { precision: 14, scale: 2 }).notNull().default("0"),
  amountLakh: numeric("amount_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  poDate: varchar("po_date", { length: 16 }).notNull(),
  requestedDate: varchar("requested_date", { length: 16 }).notNull(),
  committedDate: varchar("committed_date", { length: 16 }),
  dateRevisionCount: integer("date_revision_count").notNull().default(0),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  asnNo: varchar("asn_no", { length: 64 }),
  materialReadyAt: timestamp("material_ready_at", { withTimezone: true }),
  invoiceNo: varchar("invoice_no", { length: 64 }),
  ewayBillNo: varchar("eway_bill_no", { length: 64 }),
  grnNo: varchar("grn_no", { length: 64 }),
  qcStatus: varchar("qc_status", { length: 32 }).notNull().default("pending"), // pending | passed | partial_reject | rejected
  threeWayMatchStatus: varchar("three_way_match_status", { length: 32 }).notNull().default("pending"), // pending | matched | mismatch
  otifMet: boolean("otif_met").notNull().default(true),
  msme43bhDueDate: varchar("msme_43bh_due_date", { length: 16 }),
  paymentAdviceRef: varchar("payment_advice_ref", { length: 64 }),
  tdsCertRef: varchar("tds_cert_ref", { length: 64 }),
  status: varchar("status", { length: 32 }).notNull().default("issued"), // issued | accepted | asn_sent | grn_done | paid
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const m15RejectionsNotes = pgTable("m15_rejections_notes", {
  id: uuid("id").defaultRandom().primaryKey(),
  noteNo: varchar("note_no", { length: 48 }).notNull().unique(),
  vendorId: uuid("vendor_id").notNull().references(() => m15Vendors.id),
  poId: uuid("po_id").references(() => m15VendorPos.id),
  noteType: varchar("note_type", { length: 32 }).notNull().default("debit_note"), // incoming_rejection | in_process_rejection | field_ffr_rejection | debit_note | credit_note
  reasonCategory: varchar("reason_category", { length: 32 }).notNull().default("rejection"), // rejection | short_supply | rate_variance | warranty_chargeback
  qtyRejected: integer("qty_rejected").notNull().default(0),
  amountLakh: numeric("amount_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  rtvStatus: varchar("rtv_status", { length: 32 }).default("pending_pickup"),
  vendorAckStatus: varchar("vendor_ack_status", { length: 24 }).notNull().default("pending"), // pending | acknowledged | disputed
  vendorRemarks: text("vendor_remarks"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const m15VendorReconciliations = pgTable("m15_vendor_reconciliations", {
  id: uuid("id").defaultRandom().primaryKey(),
  reconNo: varchar("recon_no", { length: 48 }).notNull().unique(),
  vendorId: uuid("vendor_id").notNull().references(() => m15Vendors.id),
  periodKey: varchar("period_key", { length: 24 }).notNull().default("2026-12"),
  opgBooksLakh: numeric("opg_books_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  vendorBooksLakh: numeric("vendor_books_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  varianceLakh: numeric("variance_lakh", { precision: 14, scale: 2 }).notNull().default("0"),
  gstr2bStatus: varchar("gstr2b_status", { length: 24 }).notNull().default("matched"), // matched | mismatch | pending
  status: varchar("status", { length: 24 }).notNull().default("pending_vendor"), // pending_vendor | agreed | disputed
  vendorRemarks: text("vendor_remarks"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const m15VendorDocuments = pgTable("m15_vendor_documents", {
  id: uuid("id").defaultRandom().primaryKey(),
  vendorId: uuid("vendor_id").notNull().references(() => m15Vendors.id),
  docType: varchar("doc_type", { length: 32 }).notNull(), // iso | iatf | bis | msme | gst | nda | sla | rate_contract
  docRef: varchar("doc_ref", { length: 120 }).notNull(),
  validUntil: varchar("valid_until", { length: 16 }).notNull(),
  priceRevisionRequested: boolean("price_revision_requested").notNull().default(false),
  status: varchar("status", { length: 24 }).notNull().default("active"),
});

export const m15AlternateSources = pgTable("m15_alternate_sources", {
  id: uuid("id").defaultRandom().primaryKey(),
  itemCode: varchar("item_code", { length: 64 }).notNull().unique(),
  itemName: varchar("item_name", { length: 180 }).notNull(),
  criticality: varchar("criticality", { length: 24 }).notNull().default("critical"),
  targetApprovedSources: integer("target_approved_sources").notNull().default(2),
  approvedVendorIdsJson: jsonb("approved_vendor_ids_json").$type<string[]>().notNull().default([]),
  singleSourceRisk: boolean("single_source_risk").notNull().default(true),
  mitigationOwnerPostId: uuid("mitigation_owner_post_id").references(() => posts.id),
});
