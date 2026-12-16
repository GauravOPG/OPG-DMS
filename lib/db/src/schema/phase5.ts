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
import { posts, employees } from "./org";

// ============================================================================
// M11: NETWORK MASTERS & TARGET MANAGEMENT SYSTEM (SOW §13)
// ============================================================================

export const m11Geographies = pgTable(
  "m11_geographies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    geoCode: varchar("geo_code", { length: 40 }).notNull().unique(),
    country: varchar("country", { length: 64 }).notNull().default("India"),
    zone: varchar("zone", { length: 40 }).notNull(),
    state: varchar("state", { length: 80 }).notNull(),
    district: varchar("district", { length: 80 }).notNull(),
    cityTown: varchar("city_town", { length: 80 }).notNull(),
    pincode: varchar("pincode", { length: 16 }),
    townTier: varchar("town_tier", { length: 16 }).notNull().default("Tier-2"),
    marketPotentialLakh: numeric("market_potential_lakh", { precision: 12, scale: 2 }).notNull().default("0"),
    effectiveFrom: date("effective_from").notNull().defaultNow(),
    effectiveTo: date("effective_to"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m11_geo_zone_state_idx").on(t.zone, t.state, t.district)],
);

export const m11Territories = pgTable(
  "m11_territories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    territoryCode: varchar("territory_code", { length: 40 }).notNull().unique(),
    name: varchar("name", { length: 120 }).notNull(),
    territoryType: varchar("territory_type", { length: 24 }).notNull().default("sales"), // sales | service
    division: varchar("division", { length: 40 }).notNull().default("Mtekpower"),
    segment: varchar("segment", { length: 40 }).notNull().default("Power"), // Power | Mobility | Enterprise | Exports | Ecommerce
    geographyId: uuid("geography_id").references(() => m11Geographies.id),
    ownerPostId: uuid("owner_post_id").references(() => posts.id),
    hierarchyLevel: varchar("hierarchy_level", { length: 32 }).notNull().default("ASM"), // NSM | ZoneHead | StateHead | RM | ASM | ASE | TSE
    beatRoutesJson: jsonb("beat_routes_json").$type<Array<{ day: string; routeName: string; stops: number }>>().default([]),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m11_terr_owner_idx").on(t.ownerPostId, t.territoryType)],
);

export const m11ChannelPartners = pgTable(
  "m11_channel_partners",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    partnerCode: varchar("partner_code", { length: 40 }).notNull().unique(),
    name: varchar("name", { length: 160 }).notNull(),
    partnerType: varchar("partner_type", { length: 32 }).notNull().default("distributor"), // cfa | distributor | dbp | dealer | sub_dealer | retailer | 3s | b2b | b2g | export
    sapBpCode: varchar("sap_bp_code", { length: 40 }),
    companyKey: varchar("company_key", { length: 24 }).notNull().default("OPG"),
    distributorGroup: varchar("distributor_group", { length: 32 }).notNull().default("A_LAB_INV"), // A_LAB_INV | B_LIB_ESS | C_ERB | D_SOLAR | FERRATO_2W | MTEKPOWER_2W
    parentPartnerId: uuid("parent_partner_id"),
    territoryId: uuid("territory_id").references(() => m11Territories.id),
    geographyId: uuid("geography_id").references(() => m11Geographies.id),
    ownerPostId: uuid("owner_post_id").references(() => posts.id),
    status: varchar("status", { length: 24 }).notNull().default("active"), // prospect | active | dormant | terminated
    creditLimitLakh: numeric("credit_limit_lakh", { precision: 12, scale: 2 }).notNull().default("25"),
    kycStatus: varchar("kyc_status", { length: 24 }).notNull().default("verified"),
    geoLat: numeric("geo_lat", { precision: 10, scale: 6 }),
    geoLng: numeric("geo_lng", { precision: 10, scale: 6 }),
    firstBilledMonth: varchar("first_billed_month", { length: 7 }), // YYYY-MM
    grade: varchar("grade", { length: 4 }).notNull().default("B"), // A | B | C | D
    redFlagOverride: boolean("red_flag_override").notNull().default(false),
    redFlagReason: text("red_flag_reason"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("m11_partner_grp_status_idx").on(t.distributorGroup, t.status),
    index("m11_partner_geo_idx").on(t.geographyId, t.ownerPostId),
  ],
);

export const m11ServiceNetwork = pgTable("m11_service_network", {
  id: uuid("id").defaultRandom().primaryKey(),
  nodeCode: varchar("node_code", { length: 40 }).notNull().unique(),
  nodeType: varchar("node_type", { length: 24 }).notNull().default("asp"), // branch | asp | engineer | trc | spares_node
  name: varchar("name", { length: 140 }).notNull(),
  geographyId: uuid("geography_id").references(() => m11Geographies.id),
  ownerPostId: uuid("owner_post_id").references(() => posts.id),
  skillsJson: jsonb("skills_json").$type<string[]>().default([]),
  coverageRadiusKm: integer("coverage_radius_km").notNull().default(50),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m11CallCentreMasters = pgTable("m11_call_centre_masters", {
  id: uuid("id").defaultRandom().primaryKey(),
  queueCode: varchar("queue_code", { length: 40 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  queueType: varchar("queue_type", { length: 24 }).notNull().default("ics_sales"), // ics_sales | service
  agentsCount: integer("agents_count").notNull().default(12),
  campaignName: varchar("campaign_name", { length: 120 }),
  dispositionsJson: jsonb("dispositions_json").$type<string[]>().default([]),
  scriptsSummary: text("scripts_summary"),
  allocationRuleJson: jsonb("allocation_rule_json").$type<Record<string, unknown>>().default({}),
  feedsM2L2c: boolean("feeds_m2_l2c").notNull().default(true),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m11Targets = pgTable(
  "m11_targets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    targetNo: varchar("target_no", { length: 40 }).notNull().unique(),
    fiscalYear: varchar("fiscal_year", { length: 16 }).notNull().default("FY26-27"),
    periodMonth: varchar("period_month", { length: 7 }).notNull(), // YYYY-MM
    level: varchar("level", { length: 24 }).notNull().default("post"), // company | division | segment | zone | state | post | partner
    division: varchar("division", { length: 40 }).notNull().default("Mtekpower"),
    segment: varchar("segment", { length: 40 }).notNull().default("Power"),
    targetType: varchar("target_type", { length: 24 }).notNull().default("value"), // value | volume | mix | crr | nbd | collections | coverage | activity | scheme | npd
    geographyId: uuid("geography_id").references(() => m11Geographies.id),
    postId: uuid("post_id").references(() => posts.id),
    partnerId: uuid("partner_id").references(() => m11ChannelPartners.id),
    parentTargetId: uuid("parent_target_id"),
    originalPlanValue: numeric("original_plan_value", { precision: 14, scale: 2 }).notNull().default("0"),
    revisedPlanValue: numeric("revised_plan_value", { precision: 14, scale: 2 }).notNull().default("0"),
    stretchBufferPct: numeric("stretch_buffer_pct", { precision: 5, scale: 2 }).notNull().default("10"),
    weeklyPhasingJson: jsonb("weekly_phasing_json").$type<Array<{ week: string; pct: number; value: number }>>().default([]),
    bottomUpCommitment: numeric("bottom_up_commitment", { precision: 14, scale: 2 }).notNull().default("0"),
    isFrozen: boolean("is_frozen").notNull().default(false),
    frozenAt: timestamp("frozen_at", { withTimezone: true }),
    status: varchar("status", { length: 24 }).notNull().default("draft"), // draft | released | frozen
    revisionLogJson: jsonb("revision_log_json").$type<Array<{ at: string; oldVal: number; newVal: number; reason: string }>>().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m11_targets_period_lvl_idx").on(t.periodMonth, t.level, t.postId)],
);

export const m11Schemes = pgTable("m11_schemes", {
  id: uuid("id").defaultRandom().primaryKey(),
  schemeCode: varchar("scheme_code", { length: 40 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  division: varchar("division", { length: 40 }).notNull().default("Mtekpower"),
  distributorGroup: varchar("distributor_group", { length: 32 }).notNull().default("A_LAB_INV"),
  validFrom: date("valid_from").notNull(),
  validTo: date("valid_to").notNull(),
  targetSlabJson: jsonb("target_slab_json").$type<Array<{ minLakh: number; payoutPct: number; label: string }>>().default([]),
  payoutRulePct: numeric("payout_rule_pct", { precision: 5, scale: 2 }).notNull().default("2.5"),
  payoutStatus: varchar("payout_status", { length: 24 }).notNull().default("active"), // active | pending_checker | approved | closed
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m11SalesActuals = pgTable(
  "m11_sales_actuals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    invoiceNo: varchar("invoice_no", { length: 64 }).notNull().unique(),
    invoiceDate: date("invoice_date").notNull(),
    periodMonth: varchar("period_month", { length: 7 }).notNull(), // YYYY-MM
    partnerId: uuid("partner_id").references(() => m11ChannelPartners.id),
    territoryId: uuid("territory_id").references(() => m11Territories.id),
    attributedPostId: uuid("attributed_post_id").references(() => posts.id),
    division: varchar("division", { length: 40 }).notNull().default("Mtekpower"),
    segment: varchar("segment", { length: 40 }).notNull().default("Power"),
    productGroup: varchar("product_group", { length: 40 }).notNull().default("A_LAB_INV"),
    taxableValueLakh: numeric("taxable_value_lakh", { precision: 12, scale: 2 }).notNull().default("0"),
    qty: integer("qty").notNull().default(0),
    isNbd: boolean("is_nbd").notNull().default(false),
    source: varchar("source", { length: 24 }).notNull().default("sap_upload"), // sap_upload | manual | lms
    verificationStatus: varchar("verification_status", { length: 24 }).notNull().default("verified"), // verified | pending_checker
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m11_actuals_period_post_idx").on(t.periodMonth, t.attributedPostId, t.partnerId)],
);

// ============================================================================
// M16: REPORTS, ANALYTICS & INTELLIGENCE (SOW §18)
// ============================================================================

export const m16ReportRegister = pgTable("m16_report_register", {
  id: uuid("id").defaultRandom().primaryKey(),
  reportNo: varchar("report_no", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  functionName: varchar("function_name", { length: 64 }).notNull(),
  questionAnswered: text("question_answered").notNull(),
  frequency: varchar("frequency", { length: 24 }).notNull().default("weekly"), // daily | weekly | monthly | quarterly
  publishTimeIst: varchar("publish_time_ist", { length: 24 }).notNull().default("09:00 IST"),
  ownerPostId: uuid("owner_post_id").references(() => posts.id),
  reviewerPostId: uuid("reviewer_post_id").references(() => posts.id),
  watcherPostIdsJson: jsonb("watcher_post_ids_json").$type<string[]>().default([]),
  format: varchar("format", { length: 24 }).notNull().default("PDF + In-App"),
  dataSource: varchar("data_source", { length: 64 }).notNull().default("DMS Live"),
  status: varchar("status", { length: 24 }).notNull().default("active"), // draft | active | inactive
  isMdControlCentre: boolean("is_md_control_centre").notNull().default(false),
  lastPublishedAt: timestamp("last_published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m16ReportObligations = pgTable(
  "m16_report_obligations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reportId: uuid("report_id").notNull().references(() => m16ReportRegister.id),
    periodKey: varchar("period_key", { length: 16 }).notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    ownerPostId: uuid("owner_post_id").references(() => posts.id),
    reviewerPostId: uuid("reviewer_post_id").references(() => posts.id),
    status: varchar("status", { length: 24 }).notNull().default("open"), // open | submitted | verified | late
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    isMonthFrozen: boolean("is_month_frozen").notNull().default(false),
    frozenSnapshotJson: jsonb("frozen_snapshot_json").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m16_oblig_period_status_idx").on(t.periodKey, t.status)],
);

export const m16FunctionMomData = pgTable(
  "m16_function_mom_data",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    functionName: varchar("function_name", { length: 64 }).notNull(),
    periodKey: varchar("period_key", { length: 16 }).notNull(), // YYYY-MM
    kpiSummaryJson: jsonb("kpi_summary_json").$type<Array<{ name: string; plan: string; actual: string; rag: string }>>().default([]),
    planValue: numeric("plan_value", { precision: 14, scale: 2 }).notNull().default("100"),
    actualValue: numeric("actual_value", { precision: 14, scale: 2 }).notNull().default("92"),
    ragStatus: varchar("rag_status", { length: 12 }).notNull().default("green"), // green | amber | red
    ageingOpenCount: integer("ageing_open_count").notNull().default(0),
    topExceptionsJson: jsonb("top_exceptions_json").$type<Array<{ issue: string; ownerPostNo: string; ageingDays: number }>>().default([]),
    uploadSource: varchar("upload_source", { length: 64 }).notNull().default("DMS + SAP Dump"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m16_mom_fn_period_idx").on(t.functionName, t.periodKey)],
);

export const m16MetricDictionary = pgTable("m16_metric_dictionary", {
  id: uuid("id").defaultRandom().primaryKey(),
  metricCode: varchar("metric_code", { length: 40 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  moduleCode: varchar("module_code", { length: 16 }).notNull(),
  formula: text("formula").notNull(),
  uom: varchar("uom", { length: 24 }).notNull(),
  ownerFunction: varchar("owner_function", { length: 64 }).notNull(),
  assumptions: text("assumptions"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m16Forecasts = pgTable("m16_forecasts", {
  id: uuid("id").defaultRandom().primaryKey(),
  forecastNo: varchar("forecast_no", { length: 32 }).notNull().unique(),
  moduleCode: varchar("module_code", { length: 16 }).notNull(),
  metricName: varchar("metric_name", { length: 120 }).notNull(),
  periodKey: varchar("period_key", { length: 16 }).notNull(),
  forecastValue: numeric("forecast_value", { precision: 14, scale: 2 }).notNull(),
  confidenceLow: numeric("confidence_low", { precision: 14, scale: 2 }).notNull(),
  confidenceHigh: numeric("confidence_high", { precision: 14, scale: 2 }).notNull(),
  driversJson: jsonb("drivers_json").$type<string[]>().default([]),
  keyAssumption: text("key_assumption").notNull(),
  lastErrorPct: numeric("last_error_pct", { precision: 6, scale: 2 }).notNull().default("0"),
  reviewerPostId: uuid("reviewer_post_id").references(() => posts.id),
  actingPostId: uuid("acting_post_id").references(() => posts.id),
  status: varchar("status", { length: 24 }).notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// M17: BUSINESS RHYTHMS, CALENDARS, SCHEDULING & HUDDLES (SOW §19 + §30.3)
// ============================================================================

export const m17Rhythms = pgTable("m17_rhythms", {
  id: uuid("id").defaultRandom().primaryKey(),
  rhythmCode: varchar("rhythm_code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 140 }).notNull(),
  rhythmType: varchar("rhythm_type", { length: 32 }).notNull().default("weekly_review"), // daily_huddle | weekly_review | monthly_mom | quarterly_qbr | plant_review
  frequency: varchar("frequency", { length: 32 }).notNull().default("weekly"), // daily | weekly | monthly_nth_weekday | quarterly
  nthWeekdayRule: varchar("nth_weekday_rule", { length: 40 }), // e.g. "1st_Monday" | "2nd_Friday"
  timeIst: varchar("time_ist", { length: 24 }).notNull().default("09:30 IST"),
  durationMins: integer("duration_mins").notNull().default(45),
  chairPostId: uuid("chair_post_id").references(() => posts.id),
  mandatoryPostIdsJson: jsonb("mandatory_post_ids_json").$type<string[]>().default([]),
  optionalPostIdsJson: jsonb("optional_post_ids_json").$type<string[]>().default([]),
  agendaJson: jsonb("agenda_json").$type<string[]>().default([]),
  inputReportNosJson: jsonb("input_report_nos_json").$type<string[]>().default([]),
  expectedOutputs: text("expected_outputs"),
  venueOrLink: varchar("venue_or_link", { length: 200 }),
  isProtectedFieldDayBypass: boolean("is_protected_field_day_bypass").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m17ProtectedFieldDays = pgTable("m17_protected_field_days", {
  id: uuid("id").defaultRandom().primaryKey(),
  division: varchar("division", { length: 40 }).notNull(),
  weekdaysJson: jsonb("weekdays_json").$type<number[]>().default([2, 3, 4]), // Tue-Thu = 2,3,4
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
});

export const m17MeetingInstances = pgTable(
  "m17_meeting_instances",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    meetingNo: varchar("meeting_no", { length: 32 }).notNull().unique(),
    rhythmId: uuid("rhythm_id").references(() => m17Rhythms.id),
    title: varchar("title", { length: 160 }).notNull(),
    scheduledDate: date("scheduled_date").notNull(),
    startTimeIst: varchar("start_time_ist", { length: 16 }).notNull().default("10:00"),
    endTimeIst: varchar("end_time_ist", { length: 16 }).notNull().default("11:00"),
    chairPostId: uuid("chair_post_id").references(() => posts.id),
    status: varchar("status", { length: 24 }).notNull().default("scheduled"), // scheduled | completed | rescheduled | cancelled
    rescheduleReason: text("reschedule_reason"),
    rescheduleCount: integer("reschedule_count").notNull().default(0),
    attendanceJson: jsonb("attendance_json").$type<Array<{ postNo: string; present: boolean }>>().default([]),
    momSummary: text("mom_summary"),
    decisionsJson: jsonb("decisions_json").$type<string[]>().default([]),
    actionsCreatedCount: integer("actions_created_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m17_mtg_date_status_idx").on(t.scheduledDate, t.status)],
);

export const m17ResourceBookings = pgTable("m17_resource_bookings", {
  id: uuid("id").defaultRandom().primaryKey(),
  bookingNo: varchar("booking_no", { length: 32 }).notNull().unique(),
  resourceType: varchar("resource_type", { length: 24 }).notNull().default("room"), // room | vehicle | demo_unit | vc_link
  resourceName: varchar("resource_name", { length: 120 }).notNull(),
  bookedByPostId: uuid("booked_by_post_id").references(() => posts.id),
  startAt: timestamp("start_at", { withTimezone: true }).notNull(),
  endAt: timestamp("end_at", { withTimezone: true }).notNull(),
  purpose: text("purpose"),
  externalGuestEmail: varchar("external_guest_email", { length: 160 }),
  externalOtpCode: varchar("external_otp_code", { length: 12 }),
  status: varchar("status", { length: 24 }).notNull().default("confirmed"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m17FieldVisits = pgTable("m17_field_visits", {
  id: uuid("id").defaultRandom().primaryKey(),
  visitNo: varchar("visit_no", { length: 32 }).notNull().unique(),
  postId: uuid("post_id").references(() => posts.id),
  territoryId: uuid("territory_id").references(() => m11Territories.id),
  partnerId: uuid("partner_id").references(() => m11ChannelPartners.id),
  plannedDate: date("planned_date").notNull(),
  checkInAt: timestamp("check_in_at", { withTimezone: true }),
  checkOutAt: timestamp("check_out_at", { withTimezone: true }),
  geoLat: numeric("geo_lat", { precision: 10, scale: 6 }),
  geoLng: numeric("geo_lng", { precision: 10, scale: 6 }),
  outcomeNotes: text("outcome_notes"),
  status: varchar("status", { length: 24 }).notNull().default("planned"), // planned | completed | missed
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m17Events = pgTable("m17_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  eventNo: varchar("event_no", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  eventType: varchar("event_type", { length: 32 }).notNull().default("dealer_meet"),
  eventDate: date("event_date").notNull(),
  locationName: varchar("location_name", { length: 120 }).notNull(),
  ownerPostId: uuid("owner_post_id").references(() => posts.id),
  budgetLakh: numeric("budget_lakh", { precision: 10, scale: 2 }).notNull().default("5"),
  actualCostLakh: numeric("actual_cost_lakh", { precision: 10, scale: 2 }).notNull().default("0"),
  checklistJson: jsonb("checklist_json").$type<Array<{ item: string; done: boolean }>>().default([]),
  inviteesCount: integer("invitees_count").notNull().default(0),
  rsvpCount: integer("rsvp_count").notNull().default(0),
  qrAttendedCount: integer("qr_attended_count").notNull().default(0),
  leadsGeneratedCount: integer("leads_generated_count").notNull().default(0),
  revenueAttributedLakh: numeric("revenue_attributed_lakh", { precision: 12, scale: 2 }).notNull().default("0"),
  status: varchar("status", { length: 24 }).notNull().default("planned"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m17DailyHuddles = pgTable(
  "m17_daily_huddles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    huddleDate: date("huddle_date").notNull(),
    huddleType: varchar("huddle_type", { length: 24 }).notNull().default("ho_board"), // ho_board | plant_board | sales_daily
    employeeId: uuid("employee_id").references(() => employees.id),
    postId: uuid("post_id").references(() => posts.id),
    departmentName: varchar("department_name", { length: 80 }).notNull().default("Corporate"),
    yesterdayPlan: text("yesterday_plan"),
    yesterdayActual: text("yesterday_actual"),
    breakdownText: text("breakdown_text"),
    todayCommitment: text("today_commitment"),
    starredCommitmentsJson: jsonb("starred_commitments_json").$type<string[]>().default([]),
    anyRequestText: text("any_request_text"),
    requestTargetModule: varchar("request_target_module", { length: 16 }), // M3 | M10
    salesSnapshotJson: jsonb("sales_snapshot_json").$type<Record<string, unknown>>().default({}),
    autoScore: integer("auto_score").notNull().default(80),
    rubricBreakdownJson: jsonb("rubric_breakdown_json").$type<Record<string, number>>().default({}),
    status: varchar("status", { length: 24 }).notNull().default("submitted"), // submitted | backfilled | absent_leave
    remarkTag: varchar("remark_tag", { length: 32 }), // breakthrough | breakdown | client_feedback | employee_feedback
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m17_huddle_date_emp_idx").on(t.huddleDate, t.employeeId, t.huddleType)],
);

export const m17WeeklyReviews = pgTable(
  "m17_weekly_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    weekKey: varchar("week_key", { length: 12 }).notNull(), // e.g. 2026-W50
    employeeId: uuid("employee_id").references(() => employees.id),
    postId: uuid("post_id").references(() => posts.id),
    departmentName: varchar("department_name", { length: 80 }).notNull().default("Corporate"),
    lastWeekCommitments: text("last_week_commitments"),
    lastWeekDone: text("last_week_done"),
    locationsCovered: text("locations_covered"),
    thisWeekPlanJson: jsonb("this_week_plan_json").$type<Record<string, string[]>>().default({}), // Mon..Sat day columns
    top5BigRocksJson: jsonb("top5_big_rocks_json").$type<string[]>().default([]),
    dailyWinsImportedJson: jsonb("daily_wins_imported_json").$type<string[]>().default([]),
    commitmentKeptPct: integer("commitment_kept_pct").notNull().default(85),
    isLocked: boolean("is_locked").notNull().default(false),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m17_weekly_key_emp_idx").on(t.weekKey, t.employeeId)],
);

export const m17HuddleScoreRubric = pgTable("m17_huddle_score_rubric", {
  id: uuid("id").defaultRandom().primaryKey(),
  configKey: varchar("config_key", { length: 32 }).notNull().unique().default("default"),
  onTimeClosurePts: integer("on_time_closure_pts").notNull().default(30),
  lateClosurePts: integer("late_closure_pts").notNull().default(15),
  overduePenaltyPts: integer("overdue_penalty_pts").notNull().default(10),
  nextDayPlanPts: integer("next_day_plan_pts").notNull().default(20),
  timingBonusPts: integer("timing_bonus_pts").notNull().default(10),
  backfillDeductionPts: integer("backfill_deduction_pts").notNull().default(15),
  kpiBandWeightPct: integer("kpi_band_weight_pct").notNull().default(40),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// M25: VIRTUAL MEETING ROOMS WITH AI RECORDER (SOW §24)
// ============================================================================

export const m25MeetingRooms = pgTable("m25_meeting_rooms", {
  id: uuid("id").defaultRandom().primaryKey(),
  roomCode: varchar("room_code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 140 }).notNull(),
  roomType: varchar("room_type", { length: 32 }).notNull().default("standing_function"), // standing_function | standing_project | standing_rhythm | ad_hoc
  provider: varchar("provider", { length: 24 }).notNull().default("jitsi"),
  roomSlug: varchar("room_slug", { length: 120 }).notNull(),
  joinUrl: text("join_url").notNull(),
  linkedRhythmId: uuid("linked_rhythm_id").references(() => m17Rhythms.id),
  hostPostId: uuid("host_post_id").references(() => posts.id),
  guestLinkToken: varchar("guest_link_token", { length: 48 }),
  guestOtpCode: varchar("guest_otp_code", { length: 12 }),
  aiAgentEnabled: boolean("ai_agent_enabled").notNull().default(true),
  consentNoticeText: text("consent_notice_text").notNull().default("This OPG DMS meeting is being recorded and transcribed by the AI Recorder. Confidential payroll/HR data is strictly excluded."),
  status: varchar("status", { length: 24 }).notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m25RecordingsTranscripts = pgTable("m25_recordings_transcripts", {
  id: uuid("id").defaultRandom().primaryKey(),
  recordingNo: varchar("recording_no", { length: 32 }).notNull().unique(),
  roomId: uuid("room_id").references(() => m25MeetingRooms.id),
  meetingInstanceId: uuid("meeting_instance_id").references(() => m17MeetingInstances.id),
  title: varchar("title", { length: 160 }).notNull(),
  sourceType: varchar("source_type", { length: 24 }).notNull().default("live_recorder"), // live_recorder | uploaded_file | uploaded_transcript
  languageMix: varchar("language_mix", { length: 16 }).notNull().default("en_hi"),
  consentConfirmed: boolean("consent_confirmed").notNull().default(true),
  transcriptText: text("transcript_text").notNull(),
  speakersJson: jsonb("speakers_json").$type<Array<{ speaker: string; dmsUserName: string; postNo: string }>>().default([]),
  aiDraftMomJson: jsonb("ai_draft_mom_json").$type<{
    summary: string;
    decisions: string[];
    actionPoints: Array<{ title: string; ownerPostNo: string; dueDate: string; targetModule: "M3" | "M5" }>;
  }>().notNull(),
  chairApproved: boolean("chair_approved").notNull().default(false),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  actionsSpawnedCount: integer("actions_spawned_count").notNull().default(0),
  durationMins: integer("duration_mins").notNull().default(45),
  retentionDays: integer("retention_days").notNull().default(365),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
