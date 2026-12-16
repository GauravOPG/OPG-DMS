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

// ============================================================================
// STEP B — M5 SPLIT: NPD TRACK (SOW §7.6) & HOD-LED CFT TRACK (SOW §7.7)
// ============================================================================

export const npdCategories = pgTable("npd_categories", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  track: text("track").notNull(), // traded_contract_mfg | in_house_dev | vehicle_2w
  defaultRdLeaderPostId: uuid("default_rd_leader_post_id"),
  certApplicableDefault: boolean("cert_applicable_default").notNull().default(true),
  certificationType: text("certification_type").notNull().default("BIS"),
  s23DoerRole: text("s23_doer_role").notNull().default("Plant Operations"),
  tatProfileJson: jsonb("tat_profile_json").$type<Record<string, number>>().notNull().default({}),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const npdSalesChannels = pgTable("npd_sales_channels", {
  id: uuid("id").defaultRandom().primaryKey(),
  channelName: text("channel_name").notNull().unique(), // Channel sales, Exports, B2B Power, B2B Mobility, B2G/Tender
  salesRcPostId: uuid("sales_rc_post_id"),
  isActive: boolean("is_active").notNull().default(true),
});

export const npdStageMasters = pgTable("npd_stage_masters", {
  id: uuid("id").defaultRandom().primaryKey(),
  stageCode: text("stage_code").notNull().unique(), // S02..S25
  stageName: text("stage_name").notNull(),
  seqNo: integer("seq_no").notNull(),
  departmentName: text("department_name").notNull(),
  doerRole: text("doer_role").notNull(), // named_post | rd_leader | sales_rc | track_doer
  defaultPostId: uuid("default_post_id"),
  predecessorsJson: jsonb("predecessors_json").$type<string[]>().notNull().default([]),
  appliesTraded: boolean("applies_traded").notNull().default(true),
  appliesInHouse: boolean("applies_in_house").notNull().default(true),
  appliesVehicle2w: boolean("applies_vehicle_2w").notNull().default(true),
  isCertStage: boolean("is_cert_stage").notNull().default(false),
  defaultTatDays: integer("default_tat_days").notNull().default(7),
  isActive: boolean("is_active").notNull().default(true),
});

export const npdProjects = pgTable(
  "npd_projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectCode: text("project_code").notNull().unique(),
    phase: text("phase").notNull().default("1 Now"), // 1 Now | 2 Q4 | 3 NY Q1 | 4 NY Q2
    sorStartDate: text("sor_start_date"), // YYYY-MM-DD
    categoryId: uuid("category_id").notNull(),
    track: text("track").notNull(), // traded_contract_mfg | in_house_dev | vehicle_2w
    rdLeaderPostId: uuid("rd_leader_post_id"),
    rdSupportPostId: uuid("rd_support_post_id"),
    salesChannel: text("sales_channel").notNull().default("Channel sales"),
    salesRcPostId: uuid("sales_rc_post_id"),
    projectSpec: text("project_spec").notNull(),
    teamTargetGtmDate: text("team_target_gtm_date"),
    certOverride: boolean("cert_override"),
    systemLaunchDate: text("system_launch_date"), // S24 planned date
    gtmGapDays: integer("gtm_gap_days").notNull().default(0),
    currentStageCode: text("current_stage_code").notNull().default("S02"),
    currentOwnerPostId: uuid("current_owner_post_id"),
    currentDueDate: text("current_due_date"),
    currentStatus: text("current_status").notNull().default("Pending"), // WD | DWD | WND | Pending | Waiting | No date | N/A
    delayDays: integer("delay_days").notNull().default(0),
    wndCount: integer("wnd_count").notNull().default(0),
    overallStatus: text("overall_status").notNull().default("in_progress"), // in_progress | launched | on_hold | cancelled
    rag: text("rag").notNull().default("green"), // green | amber | red
    createdByPostId: uuid("created_by_post_id"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_npd_projects_track").on(t.track), index("idx_npd_projects_phase").on(t.phase)],
);

export const npdProjectStages = pgTable(
  "npd_project_stages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    npdProjectId: uuid("npd_project_id").notNull(),
    stageCode: text("stage_code").notNull(),
    stageName: text("stage_name").notNull(),
    seqNo: integer("seq_no").notNull(),
    ownerPostId: uuid("owner_post_id"),
    tatDays: integer("tat_days").notNull().default(7),
    plannedDate: text("planned_date"),
    actualDate: text("actual_date"),
    status: text("status").notNull().default("Waiting"), // WD | DWD | WND | Pending | Waiting | No date | N/A
    delayDays: integer("delay_days").notNull().default(0),
    applicable: boolean("applicable").notNull().default(true),
    workItemId: uuid("work_item_id"),
    remarks: text("remarks"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_npd_stages_proj").on(t.npdProjectId, t.stageCode)],
);

export const npdMaterialLines = pgTable(
  "npd_material_lines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    npdProjectId: uuid("npd_project_id").notNull(),
    lineCode: text("line_code").notNull(),
    itemDescription: text("item_description").notNull(),
    specFrozen: boolean("spec_frozen").notNull().default(false),
    hsnCode: text("hsn_code"),
    sapItemCode: text("sap_item_code"),
    prNo: text("pr_no"),
    poNo: text("po_no"),
    vendorName: text("vendor_name"),
    currentStage: text("current_stage").notNull().default("M02"), // M02..M13
    stageDatesJson: jsonb("stage_dates_json")
      .$type<Record<string, { planned?: string; actual?: string }>>()
      .notNull()
      .default({}),
    rejectionCount: integer("rejection_count").notNull().default(0),
    delayDays: integer("delay_days").notNull().default(0),
    status: text("status").notNull().default("open"), // open | accepted | rejected
    remarks: text("remarks"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_npd_mat_proj").on(t.npdProjectId)],
);

// HOD-Led CFT Projects Track (SOW §7.7)
export const cftProjects = pgTable("cft_projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectCode: text("project_code").notNull().unique(),
  title: text("title").notNull(),
  objective: text("objective").notNull(),
  scopeIn: text("scope_in").notNull().default(""),
  scopeOut: text("scope_out").notNull().default(""),
  successMetrics: text("success_metrics").notNull().default(""),
  sponsorPostId: uuid("sponsor_post_id").notNull(),
  leadPostId: uuid("lead_post_id").notNull(),
  startDate: text("start_date").notNull(),
  targetEndDate: text("target_end_date").notNull(),
  budgetLakh: numeric("budget_lakh", { precision: 12, scale: 2 }).notNull().default("0"),
  actualSpendLakh: numeric("actual_spend_lakh", { precision: 12, scale: 2 }).notNull().default("0"),
  approvalStatus: text("approval_status").notNull().default("pending_management_approval"), // draft | pending_management_approval | active | closed | cancelled
  approvedByUserId: uuid("approved_by_user_id"),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  useTocBuffers: boolean("use_toc_buffers").notNull().default(false),
  bufferConsumedPct: integer("buffer_consumed_pct").notNull().default(0),
  chainCompletedPct: integer("chain_completed_pct").notNull().default(0),
  rag: text("rag").notNull().default("green"),
  closureReport: text("closure_report"),
  benefitsRealised: text("benefits_realised"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const cftMembers = pgTable(
  "cft_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cftProjectId: uuid("cft_project_id").notNull(),
    memberPostId: uuid("member_post_id").notNull(),
    departmentId: uuid("department_id"),
    roleInCft: text("role_in_cft").notNull(),
    allocationPct: integer("allocation_pct").notNull().default(20),
    overAllocatedFlag: boolean("over_allocated_flag").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_cft_members_proj").on(t.cftProjectId), index("idx_cft_members_post").on(t.memberPostId)],
);

export const cftActivities = pgTable(
  "cft_activities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cftProjectId: uuid("cft_project_id").notNull(),
    title: text("title").notNull(),
    ownerPostId: uuid("owner_post_id").notNull(),
    dueDate: text("due_date").notNull(),
    status: text("status").notNull().default("open"), // open | in_progress | completed | delayed
    workItemId: uuid("work_item_id"),
    remarks: text("remarks"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_cft_act_proj").on(t.cftProjectId)],
);

export const cftChangeLogs = pgTable("cft_change_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  cftProjectId: uuid("cft_project_id").notNull(),
  logType: text("log_type").notNull(), // risk | issue | change_request
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  severity: text("severity").notNull().default("medium"), // low | medium | high | critical
  ownerPostId: uuid("owner_post_id"),
  status: text("status").notNull().default("open"),
  sponsorApproved: boolean("sponsor_approved").notNull().default(false),
  sponsorApprovedAt: timestamp("sponsor_approved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// STEP C — M31 COLLABORATION SPACES & TEAM CHAT (SOW §30.8)
// ============================================================================

export const collabSpaces = pgTable("collab_spaces", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  spaceType: text("space_type").notNull(), // department | function | npd_project | cft_project | fms_process | meeting_room | adhoc | dm | group
  linkedEntityType: text("linked_entity_type"),
  linkedEntityId: text("linked_entity_id"),
  isConfidential: boolean("is_confidential").notNull().default(false),
  approvalStatus: text("approval_status").notNull().default("approved"), // approved | pending_approval
  approvedByUserId: uuid("approved_by_user_id"),
  retentionDays: integer("retention_days").notNull().default(365),
  pinnedJson: jsonb("pinned_json").$type<Array<{ title: string; ref?: string }>>().notNull().default([]),
  createdByPostId: uuid("created_by_post_id"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const collabSpaceMembers = pgTable(
  "collab_space_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    spaceId: uuid("space_id").notNull(),
    postId: uuid("post_id"),
    userId: uuid("user_id"),
    role: text("role").notNull().default("member"), // admin | member
    lastReadAt: timestamp("last_read_at", { withTimezone: true }),
    joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_collab_members_space").on(t.spaceId)],
);

export const collabMessages = pgTable(
  "collab_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    spaceId: uuid("space_id").notNull(),
    parentMessageId: uuid("parent_message_id"),
    senderUserId: uuid("sender_user_id"),
    senderPostId: uuid("sender_post_id"),
    senderName: text("sender_name").notNull(),
    body: text("body").notNull(),
    mentionsJson: jsonb("mentions_json").$type<string[]>().notNull().default([]),
    reactionsJson: jsonb("reactions_json").$type<Record<string, number>>().notNull().default({}),
    attachmentUrl: text("attachment_url"),
    attachmentName: text("attachment_name"),
    isPinned: boolean("is_pinned").notNull().default(false),
    convertedToType: text("converted_to_type"), // m3_task | m10_helpslip | m28_suggestion
    convertedToId: uuid("converted_to_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_collab_msgs_space").on(t.spaceId, t.createdAt)],
);

export const recordComments = pgTable(
  "record_comments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    authorUserId: uuid("author_user_id"),
    authorPostId: uuid("author_post_id"),
    authorName: text("author_name").notNull(),
    body: text("body").notNull(),
    mentionsJson: jsonb("mentions_json").$type<string[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_record_comments_entity").on(t.entityType, t.entityId)],
);

// ============================================================================
// STEP D — M32 MARKETING (SOW §30.9)
// ============================================================================

export const marketingPlans = pgTable("marketing_plans", {
  id: uuid("id").defaultRandom().primaryKey(),
  planCode: text("plan_code").notNull().unique(),
  periodType: text("period_type").notNull().default("monthly"), // monthly | annual
  periodKey: text("period_key").notNull(), // 2026-12 or FY26-27
  brand: text("brand").notNull(), // Mtekpower | Ferrato
  channel: text("channel").notNull(), // Meta | Google | WhatsApp | Email | Events | POP_Branding
  activityName: text("activity_name").notNull(),
  budgetLakh: numeric("budget_lakh", { precision: 12, scale: 2 }).notNull().default("0"),
  utilisedLakh: numeric("utilised_lakh", { precision: 12, scale: 2 }).notNull().default("0"),
  carryForwardLakh: numeric("carry_forward_lakh", { precision: 12, scale: 2 }).notNull().default("0"),
  approvalStatus: text("approval_status").notNull().default("approved"), // draft | approved
  approvedByUserId: uuid("approved_by_user_id"),
  ownerPostId: uuid("owner_post_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const marketingCampaigns = pgTable("marketing_campaigns", {
  id: uuid("id").defaultRandom().primaryKey(),
  campaignCode: text("campaign_code").notNull().unique(),
  name: text("name").notNull(),
  brand: text("brand").notNull(), // Mtekpower | Ferrato
  objective: text("objective").notNull(),
  audience: text("audience").notNull().default(""),
  region: text("region").notNull().default("Pan-India"),
  channelsJson: jsonb("channels_json").$type<string[]>().notNull().default([]),
  budgetLakh: numeric("budget_lakh", { precision: 12, scale: 2 }).notNull().default("0"),
  spendLakh: numeric("spend_lakh", { precision: 12, scale: 2 }).notNull().default("0"),
  startDate: text("start_date").notNull(),
  endDate: text("end_date").notNull(),
  ownerPostId: uuid("owner_post_id"),
  agencyVendorName: text("agency_vendor_name"),
  leadTarget: integer("lead_target").notNull().default(0),
  leadsGenerated: integer("leads_generated").notNull().default(0),
  qualifiedLeads: integer("qualified_leads").notNull().default(0),
  ordersCount: integer("orders_count").notNull().default(0),
  billingLakh: numeric("billing_lakh", { precision: 12, scale: 2 }).notNull().default("0"),
  collectionLakh: numeric("collection_lakh", { precision: 12, scale: 2 }).notNull().default("0"),
  billingTargetLakh: numeric("billing_target_lakh", { precision: 12, scale: 2 }).notNull().default("0"),
  status: text("status").notNull().default("active"), // planned | active | paused | completed
  rag: text("rag").notNull().default("green"),
  m17EventRef: text("m17_event_ref"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const marketingCreatives = pgTable("marketing_creatives", {
  id: uuid("id").defaultRandom().primaryKey(),
  campaignId: uuid("campaign_id").notNull(),
  title: text("title").notNull(),
  brand: text("brand").notNull(),
  stage: text("stage").notNull().default("brief"), // brief | design | review | approval | publish
  version: integer("version").notNull().default(1),
  assetUrl: text("asset_url"),
  m26DocRef: text("m26_doc_ref"),
  ownerPostId: uuid("owner_post_id"),
  reviewerPostId: uuid("reviewer_post_id"),
  remarks: text("remarks"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const marketingPopRequests = pgTable("marketing_pop_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  requestNo: text("request_no").notNull().unique(),
  dealerName: text("dealer_name").notNull(),
  city: text("city").notNull().default(""),
  brand: text("brand").notNull(),
  itemType: text("item_type").notNull(),
  qty: integer("qty").notNull().default(1),
  estimatedCostLakh: numeric("estimated_cost_lakh", { precision: 10, scale: 2 }).notNull().default("0"),
  status: text("status").notNull().default("requested"), // requested | approved | dispatched | installed
  ownerPostId: uuid("owner_post_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// STEP E — M23 PLANT OPERATIONS (SOW §30.6)
// ============================================================================

export const plants = pgTable("plants", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(), // EV-4, EV-3, KENZO, OPPL
  name: text("name").notNull(),
  location: text("location").notNull(),
  state: text("state").notNull(),
  linesJson: jsonb("lines_json")
    .$type<Array<{ lineCode: string; lineName: string; lineType: string; dailyCapacity: number }>>()
    .notNull()
    .default([]),
  plantHeadPostId: uuid("plant_head_post_id"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const plantProductionOrders = pgTable(
  "plant_production_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    woNo: text("wo_no").notNull().unique(),
    sapProdOrderNo: text("sap_prod_order_no").notNull(),
    plantId: uuid("plant_id").notNull(),
    lineCode: text("line_code").notNull(),
    lineType: text("line_type").notNull(), // lead_acid | lithium_pack | inverter_charger | ev_2w
    shift: text("shift").notNull().default("A"),
    planDate: text("plan_date").notNull(),
    skuCode: text("sku_code").notNull(),
    skuName: text("sku_name").notNull(),
    plannedQty: integer("planned_qty").notNull().default(0),
    producedQty: integer("produced_qty").notNull().default(0),
    rejectedQty: integer("rejected_qty").notNull().default(0),
    wipQty: integer("wip_qty").notNull().default(0),
    materialAvailable: boolean("material_available").notNull().default(true),
    shortageFlag: boolean("shortage_flag").notNull().default(false),
    shortageNotes: text("shortage_notes"),
    prioritySource: text("priority_source").notNull().default("pending_so"), // buffer_signal | pending_so | sop_plan
    stationProgressJson: jsonb("station_progress_json").$type<Record<string, number>>().notNull().default({}),
    status: text("status").notNull().default("planned"), // planned | released | kitted | in_progress | completed
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_plant_wo_plant").on(t.plantId, t.planDate)],
);

export const plantSerialNumbers = pgTable(
  "plant_serial_numbers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    serialNo: text("serial_no").notNull().unique(),
    plantId: uuid("plant_id").notNull(),
    woId: uuid("wo_id"),
    skuCode: text("sku_code").notNull(),
    skuName: text("sku_name").notNull(),
    brand: text("brand").notNull().default("Mtekpower"),
    lineCode: text("line_code").notNull(),
    mfgDate: text("mfg_date").notNull(),
    eolResult: text("eol_result").notNull().default("pass"), // pass | rework | scrap
    eolMetricsJson: jsonb("eol_metrics_json").$type<Record<string, unknown>>().notNull().default({}),
    qcStatus: text("qc_status").notNull().default("passed"),
    dispatched: boolean("dispatched").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_plant_serial_plant").on(t.plantId)],
);

export const plantQualityRecords = pgTable("plant_quality_records", {
  id: uuid("id").defaultRandom().primaryKey(),
  recordNo: text("record_no").notNull().unique(),
  plantId: uuid("plant_id").notNull(),
  checkType: text("check_type").notNull(), // iqc | first_piece | in_process | eol
  refNo: text("ref_no").notNull(),
  skuCode: text("sku_code").notNull(),
  inspectedQty: integer("inspected_qty").notNull().default(0),
  rejectedQty: integer("rejected_qty").notNull().default(0),
  reworkQty: integer("rework_qty").notNull().default(0),
  scrapQty: integer("scrap_qty").notNull().default(0),
  defectReason: text("defect_reason"),
  result: text("result").notNull().default("pass"), // pass | fail | conditional
  capaWorkItemId: uuid("capa_work_item_id"),
  inspectorPostId: uuid("inspector_post_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const plantStoresInventory = pgTable("plant_stores_inventory", {
  id: uuid("id").defaultRandom().primaryKey(),
  plantId: uuid("plant_id").notNull(),
  itemCode: text("item_code").notNull(),
  itemName: text("item_name").notNull(),
  binLocation: text("bin_location").notNull(),
  batchNo: text("batch_no").notNull(),
  grnNo: text("grn_no").notNull(),
  iqcStatus: text("iqc_status").notNull().default("approved"), // pending | approved | rejected
  qtyOnHand: integer("qty_on_hand").notNull().default(0),
  sapQty: integer("sap_qty").notNull().default(0),
  varianceQty: integer("variance_qty").notNull().default(0),
  ageDays: integer("age_days").notNull().default(0),
  isSlowMoving: boolean("is_slow_moving").notNull().default(false),
  isShortage: boolean("is_shortage").notNull().default(false),
  fifoRank: integer("fifo_rank").notNull().default(1),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const plantMaintenanceLogs = pgTable("plant_maintenance_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  plantId: uuid("plant_id").notNull(),
  assetCode: text("asset_code").notNull(),
  assetName: text("asset_name").notNull(),
  logType: text("log_type").notNull(), // pm_schedule | breakdown
  description: text("description").notNull(),
  reportedAt: timestamp("reported_at", { withTimezone: true }).defaultNow().notNull(),
  respondedAt: timestamp("responded_at", { withTimezone: true }),
  repairedAt: timestamp("repaired_at", { withTimezone: true }),
  downtimeMins: integer("downtime_mins").notNull().default(0),
  sparesUsed: text("spares_used"),
  workItemId: uuid("work_item_id"),
  status: text("status").notNull().default("open"), // open | in_progress | closed
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const plantGateEntries = pgTable("plant_gate_entries", {
  id: uuid("id").defaultRandom().primaryKey(),
  gateNo: text("gate_no").notNull().unique(),
  plantId: uuid("plant_id").notNull(),
  direction: text("direction").notNull(), // inward | outward
  entryType: text("entry_type").notNull(), // material | vehicle | visitor
  docType: text("doc_type").notNull(), // PO | Invoice | RGP | NRGP | VisitorPass
  docNo: text("doc_no").notNull(),
  authorised: boolean("authorised").notNull().default(true),
  vehicleNo: text("vehicle_no"),
  partyName: text("party_name").notNull(),
  qtyDesc: text("qty_desc"),
  securityRemarks: text("security_remarks"),
  entryAt: timestamp("entry_at", { withTimezone: true }).defaultNow().notNull(),
  exitAt: timestamp("exit_at", { withTimezone: true }),
});

export const plantDispatches = pgTable("plant_dispatches", {
  id: uuid("id").defaultRandom().primaryKey(),
  dispatchNo: text("dispatch_no").notNull().unique(),
  plantId: uuid("plant_id").notNull(),
  dispatchType: text("dispatch_type").notNull(), // sales_order | cfa_transfer
  refDocNo: text("ref_doc_no").notNull(),
  destination: text("destination").notNull(),
  qty: integer("qty").notNull().default(0),
  ewayBillNo: text("eway_bill_no"),
  lrNo: text("lr_no"),
  loadingPhotoUrl: text("loading_photo_url"),
  transitDamageFlag: boolean("transit_damage_flag").notNull().default(false),
  dispatchTatHours: numeric("dispatch_tat_hours", { precision: 6, scale: 1 }).notNull().default("4.0"),
  status: text("status").notNull().default("dispatched"), // picking | packed | loaded | dispatched | delivered
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const plantManpowerSafety = pgTable("plant_manpower_safety", {
  id: uuid("id").defaultRandom().primaryKey(),
  plantId: uuid("plant_id").notNull(),
  recordDate: text("record_date").notNull(),
  recordType: text("record_type").notNull(), // attendance | safety_incident | near_miss | work_permit | safety_audit
  lineCode: text("line_code"),
  shift: text("shift").default("A"),
  regularPresent: integer("regular_present").notNull().default(0),
  contractPresent: integer("contract_present").notNull().default(0),
  skillCertifiedPct: integer("skill_certified_pct").notNull().default(85),
  description: text("description").notNull().default(""),
  severity: text("severity").default("low"),
  status: text("status").notNull().default("open"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const plantOeeLogs = pgTable("plant_oee_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  plantId: uuid("plant_id").notNull(),
  lineCode: text("line_code").notNull(),
  logDate: text("log_date").notNull(),
  shift: text("shift").notNull().default("A"),
  availabilityPct: numeric("availability_pct", { precision: 5, scale: 1 }).notNull().default("88.0"),
  performancePct: numeric("performance_pct", { precision: 5, scale: 1 }).notNull().default("85.0"),
  qualityPct: numeric("quality_pct", { precision: 5, scale: 1 }).notNull().default("96.0"),
  oeePct: numeric("oee_pct", { precision: 5, scale: 1 }).notNull().default("71.8"),
  downtimeMins: integer("downtime_mins").notNull().default(0),
  downtimeReason: text("downtime_reason"),
  lossCategory: text("loss_category").default("setup"), // breakdown | setup | minor_stop | speed | defect
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// STEP F — M45 TECHNICAL REPAIR CENTRE (SOW §30.22)
// ============================================================================

export const trcUnits = pgTable(
  "trc_units",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    trcNo: text("trc_no").notNull().unique(),
    plantOrHub: text("plant_or_hub").notNull().default("EV-4 TRC"),
    sourceType: text("source_type").notNull(), // asp | engineer | dealer | distributor | cfa
    sourceName: text("source_name").notNull(),
    region: text("region").notNull().default("North"),
    c2rOrRgpNo: text("c2r_or_rgp_no").notNull(),
    serialNo: text("serial_no").notNull(),
    brand: text("brand").notNull().default("Mtekpower"),
    productCategory: text("product_category").notNull(), // lithium_battery | lead_acid | inverter_charger | ev_2w_component
    modelName: text("model_name").notNull(),
    vendorLotNo: text("vendor_lot_no"),
    warrantyStatus: text("warranty_status").notNull().default("in_warranty"), // in_warranty | out_of_warranty | void
    inwardDate: text("inward_date").notNull(),
    transitDamage: boolean("transit_damage").notNull().default(false),
    photosJson: jsonb("photos_json").$type<string[]>().notNull().default([]),
    acknowledgedAt: timestamp("acknowledged_at", { withTimezone: true }),
    stage: text("stage").notNull().default("inward"), // inward | testing | disposition_pending | in_repair | retest | closed | scrapped
    testChecklistJson: jsonb("test_checklist_json").$type<Record<string, unknown>>().notNull().default({}),
    faultCode: text("fault_code"),
    isNff: boolean("is_nff").notNull().default(false),
    nffReason: text("nff_reason"),
    disposition: text("disposition"), // repair_return | refurbish | warranty_replace | return_as_is | vendor_claim | dismantle_parts | scrap_recycle
    estimatedValueInr: numeric("estimated_value_inr", { precision: 12, scale: 2 }).notNull().default("0"),
    dispositionApproved: boolean("disposition_approved").notNull().default(false),
    dispositionApprovedBy: uuid("disposition_approved_by"),
    rootCauseCategory: text("root_cause_category"), // design | process | vendor | field_misuse | transit | software
    capaWorkItemId: uuid("capa_work_item_id"),
    m15DebitNoteRef: text("m15_debit_note_ref"),
    repairCostInr: numeric("repair_cost_inr", { precision: 12, scale: 2 }).notNull().default("0"),
    recoveryValueInr: numeric("recovery_value_inr", { precision: 12, scale: 2 }).notNull().default("0"),
    refurbGrade: text("refurb_grade"), // A | B | C
    closedAt: timestamp("closed_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_trc_units_stage").on(t.stage), index("idx_trc_units_serial").on(t.serialNo)],
);

export const trcWorkOrders = pgTable("trc_work_orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  trcUnitId: uuid("trc_unit_id").notNull(),
  woNo: text("wo_no").notNull().unique(),
  technicianPostId: uuid("technician_post_id"),
  operationsDesc: text("operations_desc").notNull(),
  labourCostInr: numeric("labour_cost_inr", { precision: 10, scale: 2 }).notNull().default("0"),
  partsCostInr: numeric("parts_cost_inr", { precision: 10, scale: 2 }).notNull().default("0"),
  partsUsedJson: jsonb("parts_used_json").$type<Array<{ part: string; qty: number; cost: number }>>().notNull().default([]),
  retestPassed: boolean("retest_passed").notNull().default(false),
  status: text("status").notNull().default("open"), // open | in_progress | retest | completed
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const trcSparesInventory = pgTable("trc_spares_inventory", {
  id: uuid("id").defaultRandom().primaryKey(),
  itemCode: text("item_code").notNull(),
  itemName: text("item_name").notNull(),
  stockType: text("stock_type").notNull(), // refurbished_unit | harvested_spare
  grade: text("grade").notNull().default("A"), // A | B | C
  sourceSerialNo: text("source_serial_no"),
  qtyAvailable: integer("qty_available").notNull().default(1),
  recoveryValueInr: numeric("recovery_value_inr", { precision: 12, scale: 2 }).notNull().default("0"),
  issuedAs: text("issued_as"), // replacement | refurbished_sale
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const trcEprShipments = pgTable("trc_epr_shipments", {
  id: uuid("id").defaultRandom().primaryKey(),
  shipmentNo: text("shipment_no").notNull().unique(),
  recyclerName: text("recycler_name").notNull(),
  recyclerAuthNo: text("recycler_auth_no").notNull(),
  batteryChemistry: text("battery_chemistry").notNull(), // Li-Ion LFP | NMC | Lead-Acid
  unitCount: integer("unit_count").notNull().default(0),
  weightKg: numeric("weight_kg", { precision: 10, scale: 2 }).notNull().default("0"),
  eprCertificateNo: text("epr_certificate_no").notNull(),
  m9ComplianceLinked: boolean("m9_compliance_linked").notNull().default(true),
  dispatchedDate: text("dispatched_date").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
