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
import { posts } from "./org";

// ============================================================================
// SHARED EXTERNAL OTP SESSIONS (M12, M13, M14, M21, M22)
// ============================================================================
export const extOtpSessions = pgTable(
  "ext_otp_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    portalType: varchar("portal_type", { length: 24 }).notNull(), // partner | consumer
    roleType: varchar("role_type", { length: 32 }).notNull(), // distributor | cfa | dbp | dealer | ferrato_3s | asp | engineer | freelancer | influencer | consumer
    entityId: uuid("entity_id").notNull(),
    mobile: varchar("mobile", { length: 24 }).notNull(),
    otpCode: varchar("otp_code", { length: 12 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("ext_otp_mobile_idx").on(t.portalType, t.mobile)],
);

// ============================================================================
// M12: DISTRIBUTOR / CFA / DBP APPLICATION (SOW §14)
// ============================================================================
export const m12Distributors = pgTable(
  "m12_distributors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 32 }).notNull().unique(),
    name: varchar("name", { length: 180 }).notNull(),
    partnerRole: varchar("partner_role", { length: 24 }).notNull().default("distributor"), // distributor | cfa | dbp
    division: varchar("division", { length: 40 }).notNull().default("Mtekpower"),
    mobile: varchar("mobile", { length: 24 }).notNull(),
    email: varchar("email", { length: 120 }),
    city: varchar("city", { length: 80 }).notNull().default("Gurgaon"),
    state: varchar("state", { length: 80 }).notNull().default("Haryana"),
    pincode: varchar("pincode", { length: 16 }).notNull().default("122001"),
    gstin: varchar("gstin", { length: 24 }),
    pan: varchar("pan", { length: 16 }),
    bankDetailsJson: jsonb("bank_details_json").$type<{ bank?: string; accountNo?: string; ifsc?: string }>().default({}),
    agreementEsignStatus: varchar("agreement_esign_status", { length: 24 }).notNull().default("pending"), // pending | signed
    securityDepositLakh: numeric("security_deposit_lakh", { precision: 10, scale: 2 }).notNull().default("5"),
    creditLimitLakh: numeric("credit_limit_lakh", { precision: 12, scale: 2 }).notNull().default("50"),
    creditUtilisedLakh: numeric("credit_utilised_lakh", { precision: 12, scale: 2 }).notNull().default("18"),
    salesApproved: boolean("sales_approved").notNull().default(false),
    financeApproved: boolean("finance_approved").notNull().default(false),
    managementApproved: boolean("management_approved").notNull().default(false),
    sapBpCode: varchar("sap_bp_code", { length: 40 }),
    onboardingStatus: varchar("onboarding_status", { length: 24 }).notNull().default("active"), // pending_sales | pending_finance | pending_mgmt | active | suspended
    monthlyTargetLakh: numeric("monthly_target_lakh", { precision: 12, scale: 2 }).notNull().default("40"),
    monthlyAchievedLakh: numeric("monthly_achieved_lakh", { precision: 12, scale: 2 }).notNull().default("31"),
    currentSlab: varchar("current_slab", { length: 24 }).notNull().default("Silver"),
    projectedPayoutLakh: numeric("projected_payout_lakh", { precision: 10, scale: 2 }).notNull().default("0.85"),
    qtyToNextSlab: integer("qty_to_next_slab").notNull().default(45),
    rmPostId: uuid("rm_post_id").references(() => posts.id, { onDelete: "set null" }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m12_dist_role_idx").on(t.partnerRole, t.onboardingStatus)],
);

export const m12CatalogueProducts = pgTable("m12_catalogue_products", {
  id: uuid("id").defaultRandom().primaryKey(),
  sku: varchar("sku", { length: 48 }).notNull().unique(),
  name: varchar("name", { length: 180 }).notNull(),
  brand: varchar("brand", { length: 32 }).notNull().default("Mtekpower"), // Mtekpower | Ferrato
  category: varchar("category", { length: 64 }).notNull(),
  mrpInr: numeric("mrp_inr", { precision: 12, scale: 2 }).notNull(),
  partnerPriceInr: numeric("partner_price_inr", { precision: 12, scale: 2 }).notNull(),
  stockQty: integer("stock_qty").notNull().default(250),
  warrantyMonths: integer("warranty_months").notNull().default(36),
  activeSchemeText: varchar("active_scheme_text", { length: 160 }),
  datasheetUrl: text("datasheet_url"),
  imageUrl: text("image_url"),
  isNewLaunch: boolean("is_new_launch").notNull().default(false),
  onlineBuyable: boolean("online_buyable").notNull().default(false),
  specsJson: jsonb("specs_json").$type<Record<string, string>>().default({}),
  isActive: boolean("is_active").notNull().default(true),
});

export const m12Orders = pgTable(
  "m12_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderNo: varchar("order_no", { length: 40 }).notNull().unique(),
    distributorId: uuid("distributor_id")
      .notNull()
      .references(() => m12Distributors.id, { onDelete: "cascade" }),
    itemsJson: jsonb("items_json")
      .$type<Array<{ sku: string; name: string; qty: number; unitPriceInr: number; lineTotalInr: number }>>()
      .notNull()
      .default([]),
    totalAmountLakh: numeric("total_amount_lakh", { precision: 12, scale: 2 }).notNull(),
    schemeDiscountLakh: numeric("scheme_discount_lakh", { precision: 10, scale: 2 }).notNull().default("0"),
    overCreditLimit: boolean("over_credit_limit").notNull().default(false),
    overLimitApprovalStatus: varchar("over_limit_approval_status", { length: 24 }).notNull().default("not_required"), // not_required | pending | approved | rejected
    sapSoCode: varchar("sap_so_code", { length: 40 }),
    trackingStatus: varchar("tracking_status", { length: 24 }).notNull().default("allocated"), // pending_approval | allocated | dispatched | in_transit | delivered
    lrNo: varchar("lr_no", { length: 48 }),
    ewayBillNo: varchar("eway_bill_no", { length: 48 }),
    vehicleNo: varchar("vehicle_no", { length: 32 }),
    o2dTatHours: integer("o2d_tat_hours").notNull().default(36),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m12_orders_dist_idx").on(t.distributorId, t.trackingStatus)],
);

export const m12SecondarySales = pgTable("m12_secondary_sales", {
  id: uuid("id").defaultRandom().primaryKey(),
  invoiceNo: varchar("invoice_no", { length: 48 }).notNull(),
  distributorId: uuid("distributor_id")
    .notNull()
    .references(() => m12Distributors.id, { onDelete: "cascade" }),
  dealerId: uuid("dealer_id"),
  dealerName: varchar("dealer_name", { length: 160 }).notNull(),
  sku: varchar("sku", { length: 48 }).notNull(),
  qty: integer("qty").notNull(),
  valueLakh: numeric("value_lakh", { precision: 10, scale: 2 }).notNull(),
  serialsJson: jsonb("serials_json").$type<string[]>().notNull().default([]),
  saleDate: date("sale_date").notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m12PartnerInventory = pgTable("m12_partner_inventory", {
  id: uuid("id").defaultRandom().primaryKey(),
  distributorId: uuid("distributor_id")
    .notNull()
    .references(() => m12Distributors.id, { onDelete: "cascade" }),
  sku: varchar("sku", { length: 48 }).notNull(),
  serialNo: varchar("serial_no", { length: 64 }).notNull(),
  status: varchar("status", { length: 24 }).notNull().default("in_stock"), // in_stock | sold | defective
  ageingDays: integer("ageing_days").notNull().default(14),
  receivedAt: timestamp("received_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m12PartnerLedger = pgTable("m12_partner_ledger", {
  id: uuid("id").defaultRandom().primaryKey(),
  distributorId: uuid("distributor_id")
    .notNull()
    .references(() => m12Distributors.id, { onDelete: "cascade" }),
  entryType: varchar("entry_type", { length: 32 }).notNull(), // invoice | payment_upi | payment_bank | credit_note | debit_note | tds_cert | scheme_payout | cfa_commission
  refNo: varchar("ref_no", { length: 48 }).notNull(),
  amountLakh: numeric("amount_lakh", { precision: 12, scale: 2 }).notNull(),
  ageingBucket: varchar("ageing_bucket", { length: 24 }).notNull().default("0-30d"),
  reconciled: boolean("reconciled").notNull().default(true),
  entryDate: date("entry_date").notNull().defaultNow(),
});

export const m12PartnerClaims = pgTable("m12_partner_claims", {
  id: uuid("id").defaultRandom().primaryKey(),
  claimNo: varchar("claim_no", { length: 40 }).notNull().unique(),
  distributorId: uuid("distributor_id")
    .notNull()
    .references(() => m12Distributors.id, { onDelete: "cascade" }),
  claimType: varchar("claim_type", { length: 32 }).notNull(), // scheme | price_difference | transit_damage | shortage | defective_rgp
  amountLakh: numeric("amount_lakh", { precision: 10, scale: 2 }).notNull(),
  photoProofUrl: text("photo_proof_url"),
  description: text("description").notNull(),
  status: varchar("status", { length: 24 }).notNull().default("submitted"), // submitted | approved | rejected | settled
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m12Communications = pgTable("m12_communications", {
  id: uuid("id").defaultRandom().primaryKey(),
  commType: varchar("comm_type", { length: 32 }).notNull(), // circular | price_change | scheme_launch | training | helpdesk_ticket
  title: varchar("title", { length: 200 }).notNull(),
  body: text("body").notNull(),
  targetRole: varchar("target_role", { length: 32 }).notNull().default("all"),
  distributorId: uuid("distributor_id"),
  status: varchar("status", { length: 24 }).notNull().default("published"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// M13: DEALER & RETAILER APP INCL. FERRATO 3S (SOW §15)
// ============================================================================
export const m13Dealers = pgTable(
  "m13_dealers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 32 }).notNull().unique(),
    name: varchar("name", { length: 180 }).notNull(),
    dealerType: varchar("dealer_type", { length: 24 }).notNull().default("dealer"), // dealer | retailer | ferrato_3s
    isFerrato3s: boolean("is_ferrato_3s").notNull().default(false),
    mobile: varchar("mobile", { length: 24 }).notNull(),
    city: varchar("city", { length: 80 }).notNull(),
    pincode: varchar("pincode", { length: 16 }).notNull(),
    territory: varchar("territory", { length: 80 }).notNull().default("North-NCR"),
    geoLat: numeric("geo_lat", { precision: 9, scale: 6 }),
    geoLng: numeric("geo_lng", { precision: 9, scale: 6 }),
    shopPhotoUrl: text("shop_photo_url"),
    gstin: varchar("gstin", { length: 24 }),
    mappedDistributorId: uuid("mapped_distributor_id").references(() => m12Distributors.id, { onDelete: "set null" }),
    rmPostId: uuid("rm_post_id").references(() => posts.id, { onDelete: "set null" }),
    loyaltyPoints: integer("loyalty_points").notNull().default(420),
    loyaltyTier: varchar("loyalty_tier", { length: 24 }).notNull().default("Silver"),
    status: varchar("status", { length: 24 }).notNull().default("active"), // pending | active | dormant
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m13_dealers_dist_idx").on(t.mappedDistributorId, t.isFerrato3s)],
);

export const m13ConsumerSales = pgTable("m13_consumer_sales", {
  id: uuid("id").defaultRandom().primaryKey(),
  dealerId: uuid("dealer_id")
    .notNull()
    .references(() => m13Dealers.id, { onDelete: "cascade" }),
  serialNo: varchar("serial_no", { length: 64 }).notNull().unique(),
  sku: varchar("sku", { length: 48 }).notNull(),
  brand: varchar("brand", { length: 32 }).notNull().default("Mtekpower"),
  consumerName: varchar("consumer_name", { length: 140 }).notNull(),
  consumerMobile: varchar("consumer_mobile", { length: 24 }).notNull(),
  invoicePhotoUrl: text("invoice_photo_url"),
  warrantyActivated: boolean("warranty_activated").notNull().default(true),
  warrantyExpiryDate: date("warranty_expiry_date").notNull(),
  consumerAppInvited: boolean("consumer_app_invited").notNull().default(true),
  loyaltyPointsEarned: integer("loyalty_points_earned").notNull().default(50),
  saleDate: date("sale_date").notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m13Ferrato3sBookings = pgTable("m13_ferrato_3s_bookings", {
  id: uuid("id").defaultRandom().primaryKey(),
  bookingNo: varchar("booking_no", { length: 40 }).notNull().unique(),
  dealerId: uuid("dealer_id")
    .notNull()
    .references(() => m13Dealers.id, { onDelete: "cascade" }),
  customerName: varchar("customer_name", { length: 140 }).notNull(),
  customerMobile: varchar("customer_mobile", { length: 24 }).notNull(),
  vehicleModel: varchar("vehicle_model", { length: 80 }).notNull(), // Disruptor | Defy 22 | Faast F4
  testRideCompleted: boolean("test_ride_completed").notNull().default(true),
  financeProvider: varchar("finance_provider", { length: 80 }),
  insurancePolicyNo: varchar("insurance_policy_no", { length: 64 }),
  pdiCompleted: boolean("pdi_completed").notNull().default(false),
  rtoVahanStatus: varchar("rto_vahan_status", { length: 32 }).notNull().default("pending_vahan"), // pending_vahan | temp_reg | rc_issued
  vehicleRegNo: varchar("vehicle_reg_no", { length: 32 }),
  status: varchar("status", { length: 24 }).notNull().default("booked"), // booked | pdi_done | delivered
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m13FerratoJobCards = pgTable("m13_ferrato_job_cards", {
  id: uuid("id").defaultRandom().primaryKey(),
  jobCardNo: varchar("job_card_no", { length: 40 }).notNull().unique(),
  dealerId: uuid("dealer_id")
    .notNull()
    .references(() => m13Dealers.id, { onDelete: "cascade" }),
  vehicleRegNo: varchar("vehicle_reg_no", { length: 32 }).notNull(),
  customerName: varchar("customer_name", { length: 140 }).notNull(),
  serviceType: varchar("service_type", { length: 32 }).notNull().default("periodic"), // periodic | warranty | accidental
  labourInr: numeric("labour_inr", { precision: 10, scale: 2 }).notNull().default("650"),
  partsInr: numeric("parts_inr", { precision: 10, scale: 2 }).notNull().default("1200"),
  status: varchar("status", { length: 24 }).notNull().default("open"), // open | in_bay | ready | delivered
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m13DealerActivities = pgTable("m13_dealer_activities", {
  id: uuid("id").defaultRandom().primaryKey(),
  dealerId: uuid("dealer_id")
    .notNull()
    .references(() => m13Dealers.id, { onDelete: "cascade" }),
  activityType: varchar("activity_type", { length: 32 }).notNull(), // branding_pos | campaign_lead | loyalty_redemption | spares_request
  title: varchar("title", { length: 180 }).notNull(),
  pincode: varchar("pincode", { length: 16 }),
  photoProofUrl: text("photo_proof_url"),
  responseTatHours: integer("response_tat_hours"),
  pointsDelta: integer("points_delta").notNull().default(0),
  status: varchar("status", { length: 24 }).notNull().default("open"), // open | responded | converted | approved | fulfilled
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// M21: SERVICE ASP & FREELANCERS (SOW §30.4) — declared before M14 FKs
// ============================================================================
export const m21ServicePartners = pgTable(
  "m21_service_partners",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 32 }).notNull().unique(),
    name: varchar("name", { length: 180 }).notNull(),
    partnerType: varchar("partner_type", { length: 24 }).notNull().default("asp"), // asp | freelancer
    mobile: varchar("mobile", { length: 24 }).notNull(),
    city: varchar("city", { length: 80 }).notNull(),
    servicePincodesJson: jsonb("service_pincodes_json").$type<string[]>().notNull().default([]),
    skillsJson: jsonb("skills_json").$type<string[]>().notNull().default(["Inverter", "Battery"]),
    m27CertStatus: varchar("m27_cert_status", { length: 24 }).notNull().default("certified"),
    serviceHeadApproved: boolean("service_head_approved").notNull().default(true),
    rating: numeric("rating", { precision: 3, scale: 2 }).notNull().default("4.50"),
    ftfPct: integer("ftf_pct").notNull().default(84),
    tatCompliancePct: integer("tat_compliance_pct").notNull().default(88),
    repeatPct: integer("repeat_pct").notNull().default(4),
    grade: varchar("grade", { length: 4 }).notNull().default("A"), // A | B | C | D (feeds M15 scorecard)
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m21_asp_type_idx").on(t.partnerType, t.isActive)],
);

export const m21Engineers = pgTable("m21_engineers", {
  id: uuid("id").defaultRandom().primaryKey(),
  aspId: uuid("asp_id").references(() => m21ServicePartners.id, { onDelete: "cascade" }),
  code: varchar("code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 140 }).notNull(),
  mobile: varchar("mobile", { length: 24 }).notNull(),
  skillsJson: jsonb("skills_json").$type<string[]>().notNull().default(["Inverter", "Battery"]),
  pincodesJson: jsonb("pincodes_json").$type<string[]>().notNull().default([]),
  activeLoadCount: integer("active_load_count").notNull().default(1),
  rating: numeric("rating", { precision: 3, scale: 2 }).notNull().default("4.60"),
  sparesStockJson: jsonb("spares_stock_json").$type<Array<{ partCode: string; name: string; qty: number }>>().default([]),
  isActive: boolean("is_active").notNull().default(true),
});

// ============================================================================
// M14: CONSUMER APPLICATION (SOW §16)
// ============================================================================
export const m14Consumers = pgTable(
  "m14_consumers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 32 }).notNull().unique(),
    name: varchar("name", { length: 140 }).notNull(),
    mobile: varchar("mobile", { length: 24 }).notNull().unique(),
    email: varchar("email", { length: 120 }),
    city: varchar("city", { length: 80 }).notNull().default("Gurgaon"),
    pincode: varchar("pincode", { length: 16 }).notNull().default("122001"),
    brandPreference: varchar("brand_preference", { length: 24 }).notNull().default("Mtekpower"), // Mtekpower | Ferrato
    referralCode: varchar("referral_code", { length: 24 }).notNull(),
    rewardPoints: integer("reward_points").notNull().default(100),
    dpdpMarketingConsent: boolean("dpdp_marketing_consent").notNull().default(false),
    dpdpNotificationsConsent: boolean("dpdp_notifications_consent").notNull().default(true),
    consentUpdatedAt: timestamp("consent_updated_at", { withTimezone: true }).defaultNow().notNull(),
    dataDeletionRequestedAt: timestamp("data_deletion_requested_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m14_consumer_pincode_idx").on(t.pincode, t.brandPreference)],
);

export const m14RegisteredProducts = pgTable("m14_registered_products", {
  id: uuid("id").defaultRandom().primaryKey(),
  consumerId: uuid("consumer_id")
    .notNull()
    .references(() => m14Consumers.id, { onDelete: "cascade" }),
  serialNo: varchar("serial_no", { length: 64 }).notNull().unique(),
  brand: varchar("brand", { length: 24 }).notNull().default("Mtekpower"),
  sku: varchar("sku", { length: 48 }).notNull(),
  productName: varchar("product_name", { length: 160 }).notNull(),
  purchaseDate: date("purchase_date").notNull(),
  warrantyEnd: date("warranty_end").notNull(),
  warrantyStatus: varchar("warranty_status", { length: 24 }).notNull().default("active"), // active | expired | extended
  invoiceUrl: text("invoice_url"),
  vehicleRegNo: varchar("vehicle_reg_no", { length: 32 }),
  rcDocUrl: text("rc_doc_url"),
  insuranceDocUrl: text("insurance_doc_url"),
  batteryHealthPct: integer("battery_health_pct").notNull().default(94),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m14ServiceRequests = pgTable(
  "m14_service_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ticketNo: varchar("ticket_no", { length: 40 }).notNull().unique(),
    consumerId: uuid("consumer_id")
      .notNull()
      .references(() => m14Consumers.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => m14RegisteredProducts.id, { onDelete: "set null" }),
    requestType: varchar("request_type", { length: 32 }).notNull().default("complaint"), // complaint | installation | solar_survey | rsa | periodic_service
    category: varchar("category", { length: 64 }).notNull(),
    pincode: varchar("pincode", { length: 16 }).notNull(),
    description: text("description").notNull(),
    photoUrl: text("photo_url"),
    preferredSlot: varchar("preferred_slot", { length: 48 }),
    assignedAspId: uuid("assigned_asp_id").references(() => m21ServicePartners.id, { onDelete: "set null" }),
    assignedEngineerId: uuid("assigned_engineer_id").references(() => m21Engineers.id, { onDelete: "set null" }),
    status: varchar("status", { length: 24 }).notNull().default("assigned"), // open | assigned | en_route | visited | resolved
    closureOtp: varchar("closure_otp", { length: 8 }).notNull().default("6192"),
    customerRating: integer("customer_rating"),
    csatRemarks: text("csat_remarks"),
    m2CaseRef: varchar("m2_case_ref", { length: 48 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m14_sr_status_idx").on(t.consumerId, t.status)],
);

export const m14AmcOrders = pgTable("m14_amc_orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderNo: varchar("order_no", { length: 40 }).notNull().unique(),
  consumerId: uuid("consumer_id")
    .notNull()
    .references(() => m14Consumers.id, { onDelete: "cascade" }),
  productId: uuid("product_id").references(() => m14RegisteredProducts.id, { onDelete: "set null" }),
  planType: varchar("plan_type", { length: 32 }).notNull(), // amc | extended_warranty | online_sku_purchase
  planOrSkuName: varchar("plan_or_sku_name", { length: 160 }).notNull(),
  amountInr: numeric("amount_inr", { precision: 10, scale: 2 }).notNull(),
  paymentStatus: varchar("payment_status", { length: 24 }).notNull().default("paid"),
  validUntil: date("valid_until"),
  deliveryStatus: varchar("delivery_status", { length: 24 }).notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m21ServiceJobs = pgTable(
  "m21_service_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    jobNo: varchar("job_no", { length: 40 }).notNull().unique(),
    serviceRequestId: uuid("service_request_id").references(() => m14ServiceRequests.id, { onDelete: "set null" }),
    m2CaseRef: varchar("m2_case_ref", { length: 48 }).notNull(),
    pincode: varchar("pincode", { length: 16 }).notNull(),
    productCategory: varchar("product_category", { length: 64 }).notNull(),
    jobType: varchar("job_type", { length: 24 }).notNull().default("repair"), // repair | installation | amc | pm
    isMarketplaceOpen: boolean("is_marketplace_open").notNull().default(false),
    assignedAspId: uuid("assigned_asp_id").references(() => m21ServicePartners.id, { onDelete: "set null" }),
    assignedEngineerId: uuid("assigned_engineer_id").references(() => m21Engineers.id, { onDelete: "set null" }),
    reassignmentCount: integer("reassignment_count").notNull().default(0),
    status: varchar("status", { length: 24 }).notNull().default("allocated"), // marketplace | allocated | accepted | en_route | checked_in | completed
    checkinGeo: varchar("checkin_geo", { length: 64 }),
    diagnosisJson: jsonb("diagnosis_json").$type<Record<string, boolean | string>>().default({}),
    partsUsedJson: jsonb("parts_used_json").$type<Array<{ partCode: string; qty: number }>>().default([]),
    replacementApprovalStatus: varchar("replacement_approval_status", { length: 24 }).notNull().default("not_needed"),
    closureOtp: varchar("closure_otp", { length: 8 }).notNull().default("6192"),
    distanceKm: integer("distance_km").notNull().default(12),
    tatMet: boolean("tat_met").notNull().default(true),
    ftfMet: boolean("ftf_met").notNull().default(true),
    isRepeatJob: boolean("is_repeat_job").notNull().default(false),
    payoutAmountInr: numeric("payout_amount_inr", { precision: 10, scale: 2 }).notNull().default("450"),
    customerRating: integer("customer_rating"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m21_jobs_asp_idx").on(t.assignedAspId, t.status)],
);

export const m21PayoutStatements = pgTable("m21_payout_statements", {
  id: uuid("id").defaultRandom().primaryKey(),
  statementNo: varchar("statement_no", { length: 40 }).notNull().unique(),
  periodMonth: varchar("period_month", { length: 7 }).notNull().default("2026-12"),
  aspId: uuid("asp_id")
    .notNull()
    .references(() => m21ServicePartners.id, { onDelete: "cascade" }),
  jobsCount: integer("jobs_count").notNull().default(0),
  grossInr: numeric("gross_inr", { precision: 12, scale: 2 }).notNull(),
  incentivesInr: numeric("incentives_inr", { precision: 10, scale: 2 }).notNull().default("0"),
  deductionsInr: numeric("deductions_inr", { precision: 10, scale: 2 }).notNull().default("0"),
  tdsInr: numeric("tds_inr", { precision: 10, scale: 2 }).notNull().default("0"),
  netPayableInr: numeric("net_payable_inr", { precision: 12, scale: 2 }).notNull(),
  approvalStatus: varchar("approval_status", { length: 24 }).notNull().default("pending"), // pending | approved | paid
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// M22: INFLUENCER, LEADS & REFERRALS (SOW §30.5)
// ============================================================================
export const m22Influencers = pgTable(
  "m22_influencers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 32 }).notNull().unique(),
    name: varchar("name", { length: 140 }).notNull(),
    mobile: varchar("mobile", { length: 24 }).notNull().unique(),
    influencerType: varchar("influencer_type", { length: 32 }).notNull().default("electrician"), // electrician | mechanic | installer | solar_integrator | customer | other
    city: varchar("city", { length: 80 }).notNull().default("Gurgaon"),
    pincode: varchar("pincode", { length: 16 }).notNull().default("122001"),
    pan: varchar("pan", { length: 16 }),
    upiId: varchar("upi_id", { length: 80 }),
    kycStatus: varchar("kyc_status", { length: 24 }).notNull().default("verified"),
    dpdpConsent: boolean("dpdp_consent").notNull().default(true),
    tier: varchar("tier", { length: 24 }).notNull().default("Silver"), // Bronze | Silver | Gold | Platinum
    pointsBalance: integer("points_balance").notNull().default(250),
    monthlyRewardInr: numeric("monthly_reward_inr", { precision: 10, scale: 2 }).notNull().default("1500"),
    referralCode: varchar("referral_code", { length: 24 }).notNull().unique(),
    isFlaggedFraud: boolean("is_flagged_fraud").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("m22_inf_type_idx").on(t.influencerType, t.pincode)],
);

export const m22Leads = pgTable("m22_leads", {
  id: uuid("id").defaultRandom().primaryKey(),
  leadNo: varchar("lead_no", { length: 40 }).notNull().unique(),
  influencerId: uuid("influencer_id")
    .notNull()
    .references(() => m22Influencers.id, { onDelete: "cascade" }),
  customerName: varchar("customer_name", { length: 140 }).notNull(),
  customerMobile: varchar("customer_mobile", { length: 24 }).notNull(),
  needCategory: varchar("need_category", { length: 64 }).notNull(),
  pincode: varchar("pincode", { length: 16 }).notNull(),
  routedPostId: uuid("routed_post_id").references(() => posts.id, { onDelete: "set null" }),
  m2LeadRef: varchar("m2_lead_ref", { length: 48 }),
  status: varchar("status", { length: 24 }).notNull().default("qualified"), // submitted | duplicate_blocked | qualified | converted | lost
  rewardInr: numeric("reward_inr", { precision: 10, scale: 2 }).notNull().default("250"),
  isSelfReferral: boolean("is_self_referral").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m22SerialScans = pgTable("m22_serial_scans", {
  id: uuid("id").defaultRandom().primaryKey(),
  influencerId: uuid("influencer_id")
    .notNull()
    .references(() => m22Influencers.id, { onDelete: "cascade" }),
  serialNo: varchar("serial_no", { length: 64 }).notNull(),
  sku: varchar("sku", { length: 48 }).notNull(),
  validatedAgainstSale: boolean("validated_against_sale").notNull().default(true),
  pointsAwarded: integer("points_awarded").notNull().default(100),
  rewardInr: numeric("reward_inr", { precision: 10, scale: 2 }).notNull().default("150"),
  fraudFlagReason: varchar("fraud_flag_reason", { length: 120 }),
  scannedAt: timestamp("scanned_at", { withTimezone: true }).defaultNow().notNull(),
});

export const m22Redemptions = pgTable("m22_redemptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  redemptionNo: varchar("redemption_no", { length: 40 }).notNull().unique(),
  influencerId: uuid("influencer_id")
    .notNull()
    .references(() => m22Influencers.id, { onDelete: "cascade" }),
  mode: varchar("mode", { length: 24 }).notNull().default("upi"), // upi | gift_catalogue
  destination: varchar("destination", { length: 120 }).notNull(),
  amountInr: numeric("amount_inr", { precision: 10, scale: 2 }).notNull(),
  tdsInr: numeric("tds_inr", { precision: 10, scale: 2 }).notNull().default("0"),
  netInr: numeric("net_inr", { precision: 10, scale: 2 }).notNull(),
  makerPostId: uuid("maker_post_id").references(() => posts.id, { onDelete: "set null" }),
  checkerPostId: uuid("checker_post_id").references(() => posts.id, { onDelete: "set null" }),
  status: varchar("status", { length: 24 }).notNull().default("pending"), // pending | approved | paid | rejected
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
