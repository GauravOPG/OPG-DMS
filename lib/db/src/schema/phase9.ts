import {
  pgTable,
  uuid,
  text,
  integer,
  numeric,
  boolean,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { posts, employees } from "./org";
import { users } from "./users";

// =============================================================================
// M33 — SERIAL & WARRANTY GENEALOGY (SOW §30.10)
// =============================================================================

export const m33SerialGenealogy = pgTable(
  "m33_serial_genealogy",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    serialNo: text("serial_no").notNull().unique(),
    skuCode: text("sku_code").notNull(),
    modelName: text("model_name").notNull(),
    productCategory: text("product_category").notNull(), // battery | inverter | charger | ess | ev_2w
    brand: text("brand").notNull().default("Mtekpower"), // Mtekpower | Ferrato
    plantCode: text("plant_code").notNull().default("EV-3"),
    productionLot: text("production_lot").notNull(),
    productionDate: text("production_date").notNull(),
    bomVersion: text("bom_version").notNull().default("BOM-v1.0"),
    cellVendorCode: text("cell_vendor_code"),
    cellVendorLot: text("cell_vendor_lot"),
    componentLotsJson: jsonb("component_lots_json").$type<Array<{ component: string; vendorCode: string; lotNo: string }>>().default([]).notNull(),
    qcEolResult: text("qc_eol_result").notNull().default("pass"), // pass | rework | fail
    cfaName: text("cfa_name"),
    distributorName: text("distributor_name"),
    dealerName: text("dealer_name"),
    consumerName: text("consumer_name"),
    consumerPhone: text("consumer_phone"),
    installationDate: text("installation_date"),
    currentStage: text("current_stage").notNull().default("produced"), // produced | qc_passed | cfa | distributor | dealer | consumer | in_repair | refurbished | scrapped
    warrantyStartDate: text("warranty_start_date"),
    warrantyEndDate: text("warranty_end_date"),
    warrantyTermMonths: integer("warranty_term_months").notNull().default(36),
    warrantySource: text("warranty_source").notNull().default("default_rule"), // consumer_registration | invoice | default_rule
    extendedWarrantyMonths: integer("extended_warranty_months").notNull().default(0),
    amcValidUntil: text("amc_valid_until"),
    warrantyStatus: text("warranty_status").notNull().default("active"), // active | expired | void_tampered | pending_replacement | replaced
    replacementApprovalStatus: text("replacement_approval_status").notNull().default("none"), // none | pending | approved | rejected
    duplicateFlag: boolean("duplicate_flag").notNull().default(false),
    tamperedFlag: boolean("tampered_flag").notNull().default(false),
    tamperNotes: text("tamper_notes"),
    refurbCount: integer("refurb_count").notNull().default(0),
    ownerPostId: uuid("owner_post_id").references(() => posts.id, { onDelete: "set null" }),
    dataClassification: text("data_classification").notNull().default("Internal"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_m33_serial_sku").on(t.skuCode),
    index("idx_m33_serial_lot").on(t.productionLot),
    index("idx_m33_serial_stage").on(t.currentStage),
  ],
);

export const m33SerialEvents = pgTable(
  "m33_serial_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    serialId: uuid("serial_id")
      .notNull()
      .references(() => m33SerialGenealogy.id, { onDelete: "cascade" }),
    serialNo: text("serial_no").notNull(),
    eventType: text("event_type").notNull(), // produced | qc_eol | cfa_in | distributor_in | dealer_in | consumer_reg | installation | complaint | trc_inward | trc_repair | replacement | refurb
    sourceModule: text("source_module").notNull().default("M23"), // M23 | M12 | M13 | M14 | M21 | M45 | SAP
    actorPostId: uuid("actor_post_id").references(() => posts.id, { onDelete: "set null" }),
    locationName: text("location_name").notNull(),
    refNo: text("ref_no"),
    notes: text("notes"),
    eventAt: timestamp("event_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_m33_events_serial").on(t.serialNo)],
);

export const m33WarrantyRules = pgTable("m33_warranty_rules", {
  id: uuid("id").defaultRandom().primaryKey(),
  productCategory: text("product_category").notNull(),
  channel: text("channel").notNull().default("Channel"),
  defaultTermMonths: integer("default_term_months").notNull().default(36),
  unregisteredRule: text("unregistered_rule").notNull().default("Manufacture date + 90 days grace"),
  extendedMaxMonths: integer("extended_max_months").notNull().default(24),
  amcEligible: boolean("amc_eligible").notNull().default(true),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m33FfrAlerts = pgTable("m33_ffr_alerts", {
  id: uuid("id").defaultRandom().primaryKey(),
  cohortMonth: text("cohort_month").notNull(),
  modelName: text("model_name").notNull(),
  vendorCode: text("vendor_code").notNull(),
  productionLot: text("production_lot").notNull(),
  segment: text("segment").notNull().default("Channel"),
  producedCount: integer("produced_count").notNull().default(0),
  failedCount: integer("failed_count").notNull().default(0),
  replacedCount: integer("replaced_count").notNull().default(0),
  ffrPct: numeric("ffr_pct", { precision: 6, scale: 2 }).notNull().default("0"),
  afrPct: numeric("afr_pct", { precision: 6, scale: 2 }).notNull().default("0"),
  severity: text("severity").notNull().default("amber"), // amber | red
  linkedM15VendorCode: text("linked_m15_vendor_code"),
  capaWorkItemId: uuid("capa_work_item_id"),
  ownerPostId: uuid("owner_post_id").references(() => posts.id, { onDelete: "set null" }),
  status: text("status").notNull().default("open"), // open | acknowledged | closed
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// =============================================================================
// M34 — TOC BUFFER MANAGEMENT & REPLENISHMENT (SOW §30.11)
// =============================================================================

export const m34TocBuffers = pgTable(
  "m34_toc_buffers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    skuCode: text("sku_code").notNull(),
    skuName: text("sku_name").notNull(),
    locationType: text("location_type").notNull(), // plant | cfa | distributor
    locationCode: text("location_code").notNull(),
    locationName: text("location_name").notNull(),
    replenishmentTimeDays: integer("replenishment_time_days").notNull().default(7),
    targetLevel: integer("target_level").notNull().default(100),
    onHandQty: integer("on_hand_qty").notNull().default(50),
    inTransitQty: integer("in_transit_qty").notNull().default(0),
    soPendingQty: integer("so_pending_qty").notNull().default(0),
    effectiveStock: integer("effective_stock").notNull().default(50),
    penetrationPct: numeric("penetration_pct", { precision: 6, scale: 2 }).notNull().default("50"),
    zone: text("zone").notNull().default("yellow"), // green | yellow | red | black
    consecutiveRedDays: integer("consecutive_red_days").notNull().default(0),
    consecutiveGreenDays: integer("consecutive_green_days").notNull().default(0),
    stockValueLakh: numeric("stock_value_lakh", { precision: 10, scale: 2 }).notNull().default("0"),
    daysWithoutMovement: integer("days_without_movement").notNull().default(0),
    isSlowMoving: boolean("is_slow_moving").notNull().default(false),
    isNonMoving: boolean("is_non_moving").notNull().default(false),
    dataSource: text("data_source").notNull().default("sap"), // sap | csv_upload | manual
    ownerPostId: uuid("owner_post_id").references(() => posts.id, { onDelete: "set null" }),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_m34_buf_zone").on(t.zone), index("idx_m34_buf_sku_loc").on(t.skuCode, t.locationCode)],
);

export const m34ReplenishmentSignals = pgTable("m34_replenishment_signals", {
  id: uuid("id").defaultRandom().primaryKey(),
  bufferId: uuid("buffer_id").references(() => m34TocBuffers.id, { onDelete: "cascade" }),
  skuCode: text("sku_code").notNull(),
  locationCode: text("location_code").notNull(),
  priorityScore: integer("priority_score").notNull().default(50),
  zone: text("zone").notNull().default("red"),
  recommendedQty: integer("recommended_qty").notNull().default(0),
  signalType: text("signal_type").notNull().default("transfer_request"), // transfer_request | production_priority | purchase_request
  targetRef: text("target_ref"),
  status: text("status").notNull().default("open"), // open | dispatched_to_m23 | converted_to_pr | completed | dismissed
  assignedPostId: uuid("assigned_post_id").references(() => posts.id, { onDelete: "set null" }),
  workItemId: uuid("work_item_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m34DbmSuggestions = pgTable("m34_dbm_suggestions", {
  id: uuid("id").defaultRandom().primaryKey(),
  bufferId: uuid("buffer_id").references(() => m34TocBuffers.id, { onDelete: "cascade" }),
  skuCode: text("sku_code").notNull(),
  locationCode: text("location_code").notNull(),
  currentTarget: integer("current_target").notNull(),
  suggestedTarget: integer("suggested_target").notNull(),
  direction: text("direction").notNull(), // increase | decrease
  triggerReason: text("trigger_reason").notNull(),
  status: text("status").notNull().default("pending_approval"), // pending_approval | approved | rejected
  approvedByPostId: uuid("approved_by_post_id").references(() => posts.id, { onDelete: "set null" }),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// =============================================================================
// M35 — S&OP (SOW §30.12)
// =============================================================================

export const m35SopCycles = pgTable("m35_sop_cycles", {
  id: uuid("id").defaultRandom().primaryKey(),
  cycleMonth: text("cycle_month").notNull(), // YYYY-MM
  versionNo: integer("version_no").notNull().default(1),
  status: text("status").notNull().default("draft"), // draft | review | frozen
  frozenAt: timestamp("frozen_at", { withTimezone: true }),
  frozenByPostId: uuid("frozen_by_post_id").references(() => posts.id, { onDelete: "set null" }),
  totalDemandRevenueLakh: numeric("total_demand_revenue_lakh", { precision: 12, scale: 2 }).notNull().default("0"),
  totalSupplyCostLakh: numeric("total_supply_cost_lakh", { precision: 12, scale: 2 }).notNull().default("0"),
  projectedGrossMarginPct: numeric("projected_gross_margin_pct", { precision: 6, scale: 2 }).notNull().default("0"),
  forecastAccuracyPct: numeric("forecast_accuracy_pct", { precision: 6, scale: 2 }).notNull().default("0"),
  rhythmCode: text("rhythm_code").notNull().default("RHY-SOP-MTH"),
  preReadSummary: text("pre_read_summary"),
  decisionsJson: jsonb("decisions_json").$type<Array<{ decision: string; ownerPostNo?: string; workItemId?: string }>>().default([]).notNull(),
  ownerPostId: uuid("owner_post_id").references(() => posts.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m35DemandPlan = pgTable("m35_demand_plan", {
  id: uuid("id").defaultRandom().primaryKey(),
  cycleId: uuid("cycle_id").references(() => m35SopCycles.id, { onDelete: "cascade" }),
  cycleMonth: text("cycle_month").notNull(),
  skuCode: text("sku_code").notNull(),
  skuName: text("sku_name").notNull(),
  channel: text("channel").notNull(), // Channel | Ferrato 3S | B2B Power | Exports | B2G
  m11TargetQty: integer("m11_target_qty").notNull().default(0),
  historyBaselineQty: integer("history_baseline_qty").notNull().default(0),
  salesInputQty: integer("sales_input_qty").notNull().default(0),
  consensusQty: integer("consensus_qty").notNull().default(0),
  actualQty: integer("actual_qty").notNull().default(0),
  unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull().default("0"),
  forecastAccuracyPct: numeric("forecast_accuracy_pct", { precision: 6, scale: 2 }).notNull().default("0"),
  ownerPostId: uuid("owner_post_id").references(() => posts.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m35SupplyPlan = pgTable("m35_supply_plan", {
  id: uuid("id").defaultRandom().primaryKey(),
  cycleId: uuid("cycle_id").references(() => m35SopCycles.id, { onDelete: "cascade" }),
  cycleMonth: text("cycle_month").notNull(),
  skuCode: text("sku_code").notNull(),
  skuName: text("sku_name").notNull(),
  supplySource: text("supply_source").notNull().default("inhouse_production"), // inhouse_production | traded_procurement
  plantCode: text("plant_code").notNull().default("EV-3"),
  lineCode: text("line_code").notNull().default("EV3-LI-L1"),
  lineCapacityQty: integer("line_capacity_qty").notNull().default(0),
  plannedQty: integer("planned_qty").notNull().default(0),
  capacityUtilPct: numeric("capacity_util_pct", { precision: 6, scale: 2 }).notNull().default("0"),
  unitCost: numeric("unit_cost", { precision: 12, scale: 2 }).notNull().default("0"),
  status: text("status").notNull().default("planned"),
  ownerPostId: uuid("owner_post_id").references(() => posts.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m35MaterialPlan = pgTable("m35_material_plan", {
  id: uuid("id").defaultRandom().primaryKey(),
  cycleId: uuid("cycle_id").references(() => m35SopCycles.id, { onDelete: "cascade" }),
  cycleMonth: text("cycle_month").notNull(),
  itemCode: text("item_code").notNull(),
  itemName: text("item_name").notNull(),
  vendorCode: text("vendor_code").notNull(),
  leadTimeDays: integer("lead_time_days").notNull().default(45),
  requiredQty: integer("required_qty").notNull().default(0),
  onHandQty: integer("on_hand_qty").notNull().default(0),
  openPoQty: integer("open_po_qty").notNull().default(0),
  netShortfallQty: integer("net_shortfall_qty").notNull().default(0),
  orderByDate: text("order_by_date").notNull(),
  ownerPostId: uuid("owner_post_id").references(() => posts.id, { onDelete: "set null" }),
  status: text("status").notNull().default("open"), // open | po_raised | covered
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// =============================================================================
// M36 — DAILY BRIEFS FOR EVERY POST (SOW §30.13)
// =============================================================================

export const m36BriefConfigs = pgTable("m36_brief_configs", {
  id: uuid("id").defaultRandom().primaryKey(),
  role: text("role").notNull().unique(), // employee | hod | management | department_admin | super_admin | auditor
  deliveryTimeIst: text("delivery_time_ist").notNull().default("07:30"),
  channelsJson: jsonb("channels_json").$type<string[]>().default(["in_app", "email", "whatsapp"]).notNull(),
  blocksJson: jsonb("blocks_json").$type<string[]>().default([]).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m36BriefLogs = pgTable(
  "m36_brief_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    briefDate: text("brief_date").notNull(),
    postId: uuid("post_id").references(() => posts.id, { onDelete: "set null" }),
    postNo: text("post_no").notNull(),
    role: text("role").notNull(),
    channel: text("channel").notNull().default("in_app"), // in_app | email | whatsapp
    deliveryStatus: text("delivery_status").notNull().default("delivered_stub"), // generated | delivered_stub | delivered | failed
    dataClassification: text("data_classification").notNull().default("Internal"),
    itemCountsJson: jsonb("item_counts_json").$type<Record<string, number>>().default({}).notNull(),
    briefSnapshotJson: jsonb("brief_snapshot_json").$type<Record<string, unknown>>().default({}).notNull(),
    generatedAt: timestamp("generated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_m36_logs_date_post").on(t.briefDate, t.postNo)],
);

// =============================================================================
// M38 — LEGAL, CONTRACTS & REGULATORY INTELLIGENCE (SOW §30.15)
// =============================================================================

export const m38LitigationCases = pgTable(
  "m38_litigation_cases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    caseNo: text("case_no").notNull().unique(),
    entityCode: text("entity_code").notNull().default("OPG"), // OPG | ESMT | MIPL | OTTOPG | OKAYA
    courtForum: text("court_forum").notNull(),
    parties: text("parties").notNull(),
    nature: text("nature").notNull(), // recovery | commercial | labour | consumer | ip | tax
    amountInvolvedLakh: numeric("amount_involved_lakh", { precision: 12, scale: 2 }).notNull().default("0"),
    advocateName: text("advocate_name").notNull(),
    stage: text("stage").notNull().default("filing"), // filing | pleadings | evidence | arguments | reserved | disposed
    nextHearingDate: text("next_hearing_date"),
    hearingRhythmRef: text("hearing_rhythm_ref"),
    ordersSummary: text("orders_summary"),
    nextAction: text("next_action"),
    legalCostsLakh: numeric("legal_costs_lakh", { precision: 10, scale: 2 }).notNull().default("0"),
    outcome: text("outcome").notNull().default("pending"), // pending | won | settled | dismissed | appealed
    linkedM18CaseRef: text("linked_m18_case_ref"),
    ownerPostId: uuid("owner_post_id").references(() => posts.id, { onDelete: "set null" }),
    dataClassification: text("data_classification").notNull().default("Confidential"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_m38_lit_entity").on(t.entityCode)],
);

export const m38Contracts = pgTable(
  "m38_contracts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    contractNo: text("contract_no").notNull().unique(),
    entityCode: text("entity_code").notNull().default("OPG"),
    contractType: text("contract_type").notNull(), // distributor | dealer | vendor | customer | lease | nda | service
    title: text("title").notNull(),
    counterparty: text("counterparty").notNull(),
    valueLakh: numeric("value_lakh", { precision: 12, scale: 2 }).notNull().default("0"),
    effectiveFrom: text("effective_from").notNull(),
    effectiveTo: text("effective_to").notNull(),
    renewalAlertDays: integer("renewal_alert_days").notNull().default(45),
    esignStatus: text("esign_status").notNull().default("signed"), // draft | sent_for_esign | signed | expired
    keyClauses: text("key_clauses").notNull(),
    obligations: text("obligations"),
    status: text("status").notNull().default("active"), // active | expiring_soon | expired | terminated
    ownerPostId: uuid("owner_post_id").references(() => posts.id, { onDelete: "set null" }),
    dataClassification: text("data_classification").notNull().default("Confidential"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_m38_con_entity").on(t.entityCode)],
);

export const m38RegulatoryAlerts = pgTable("m38_regulatory_alerts", {
  id: uuid("id").defaultRandom().primaryKey(),
  alertNo: text("alert_no").notNull().unique(),
  domain: text("domain").notNull(), // gst | income_tax_tds | labour_codes | bis_qco | battery_epr | ev_subsidy | mca | dgft_epcg | dpdp | state_notification
  sourceType: text("source_type").notNull().default("manual"), // manual | rss_adapter
  sourceFeedName: text("source_feed_name").notNull().default("Manual Legal Entry"),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  publishedDate: text("published_date").notNull(),
  affectedEntitiesJson: jsonb("affected_entities_json").$type<string[]>().default(["OPG"]).notNull(),
  affectedProcessesJson: jsonb("affected_processes_json").$type<string[]>().default([]).notNull(),
  reviewStatus: text("review_status").notNull().default("new"), // new | under_review | converted | dismissed
  reviewerPostId: uuid("reviewer_post_id").references(() => posts.id, { onDelete: "set null" }),
  convertedM9Ref: text("converted_m9_ref"),
  convertedM3WorkItemId: uuid("converted_m3_work_item_id"),
  dataClassification: text("data_classification").notNull().default("Internal"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m38AlertFeeds = pgTable("m38_alert_feeds", {
  id: uuid("id").defaultRandom().primaryKey(),
  feedName: text("feed_name").notNull(),
  domain: text("domain").notNull(),
  feedUrl: text("feed_url").notNull(),
  adapterMode: text("adapter_mode").notNull().default("rss_stub"), // manual | rss_stub
  isActive: boolean("is_active").notNull().default(true),
  lastPolledAt: timestamp("last_polled_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// =============================================================================
// M39 — PRICING & DISCOUNT APPROVAL (SOW §30.16)
// =============================================================================

export const m39PriceLists = pgTable("m39_price_lists", {
  id: uuid("id").defaultRandom().primaryKey(),
  priceListCode: text("price_list_code").notNull(),
  skuCode: text("sku_code").notNull(),
  skuName: text("sku_name").notNull(),
  channel: text("channel").notNull(),
  region: text("region").notNull().default("Pan-India"),
  partnerGroup: text("partner_group").notNull().default("Distributor"),
  listPrice: numeric("list_price", { precision: 12, scale: 2 }).notNull(),
  nlcCost: numeric("nlc_cost", { precision: 12, scale: 2 }).notNull(),
  targetMarginPct: numeric("target_margin_pct", { precision: 6, scale: 2 }).notNull().default("18"),
  effectiveFrom: text("effective_from").notNull(),
  effectiveTo: text("effective_to").notNull(),
  status: text("status").notNull().default("active"), // active | draft | expired
  sapSynced: boolean("sap_synced").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m39DiscountRequests = pgTable("m39_discount_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  requestNo: text("request_no").notNull().unique(),
  skuCode: text("sku_code").notNull(),
  skuName: text("sku_name").notNull(),
  channel: text("channel").notNull(),
  region: text("region").notNull().default("North"),
  partnerName: text("partner_name").notNull(),
  salesPostId: uuid("sales_post_id").references(() => posts.id, { onDelete: "set null" }),
  qty: integer("qty").notNull().default(1),
  listPrice: numeric("list_price", { precision: 12, scale: 2 }).notNull(),
  requestedPrice: numeric("requested_price", { precision: 12, scale: 2 }).notNull(),
  nlcCost: numeric("nlc_cost", { precision: 12, scale: 2 }).notNull(),
  discountPct: numeric("discount_pct", { precision: 6, scale: 2 }).notNull().default("0"),
  projectedMarginPct: numeric("projected_margin_pct", { precision: 6, scale: 2 }).notNull().default("0"),
  marginImpactLakh: numeric("margin_impact_lakh", { precision: 10, scale: 2 }).notNull().default("0"),
  approvalSlab: text("approval_slab").notNull().default("sales_head"), // sales_head | finance_head | management
  status: text("status").notNull().default("pending_approval"), // pending_approval | approved | rejected | synced_to_sap
  approvedByPostId: uuid("approved_by_post_id").references(() => posts.id, { onDelete: "set null" }),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  sapAdapterStatus: text("sap_adapter_status").notNull().default("pending"), // pending | queued_dtw | synced
  remarks: text("remarks"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m39ApprovalSlabs = pgTable("m39_approval_slabs", {
  id: uuid("id").defaultRandom().primaryKey(),
  slabName: text("slab_name").notNull().unique(),
  minDiscountPct: numeric("min_discount_pct", { precision: 6, scale: 2 }).notNull().default("0"),
  maxDiscountPct: numeric("max_discount_pct", { precision: 6, scale: 2 }).notNull().default("5"),
  maxOrderValueLakh: numeric("max_order_value_lakh", { precision: 10, scale: 2 }).notNull().default("10"),
  approverRole: text("approver_role").notNull().default("hod"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// =============================================================================
// M30 — PERMISSION-AWARE AI ASSISTANT (SOW §29)
// =============================================================================

export const m30BlockedTopics = pgTable("m30_blocked_topics", {
  id: uuid("id").defaultRandom().primaryKey(),
  topicKey: text("topic_key").notNull().unique(),
  label: text("label").notNull(),
  keywordsJson: jsonb("keywords_json").$type<string[]>().default([]).notNull(),
  reason: text("reason").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  updatedByPostId: uuid("updated_by_post_id").references(() => posts.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m30AssistantLogs = pgTable(
  "m30_assistant_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    postId: uuid("post_id").references(() => posts.id, { onDelete: "set null" }),
    role: text("role").notNull(),
    functionName: text("function_name").notNull().default("General"),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    intentType: text("intent_type").notNull().default("company_search"), // app_help | company_search | my_records | draft_action | refused_confidential | unanswered
    refusedReason: text("refused_reason"),
    deepLinksJson: jsonb("deep_links_json").$type<Array<{ label: string; href: string }>>().default([]).notNull(),
    citationsJson: jsonb("citations_json").$type<Array<{ source: string; title: string }>>().default([]).notNull(),
    providerMode: text("provider_mode").notNull().default("retrieval_only"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_m30_logs_intent").on(t.intentType), index("idx_m30_logs_user").on(t.userId)],
);
