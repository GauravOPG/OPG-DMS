import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  date,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { postChargeTypeEnum } from "./enums";

export const companies = pgTable("companies", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 200 }).notNull(),
  cin: varchar("cin", { length: 64 }),
  gstin: varchar("gstin", { length: 32 }),
  isActive: boolean("is_active").notNull().default(true),
  effectiveFrom: date("effective_from").notNull().defaultNow(),
  effectiveTo: date("effective_to"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const divisions = pgTable("divisions", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id),
  code: varchar("code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 150 }).notNull(),
  brandDescription: text("brand_description"),
  isActive: boolean("is_active").notNull().default(true),
  effectiveFrom: date("effective_from").notNull().defaultNow(),
  effectiveTo: date("effective_to"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const orgFunctions = pgTable("functions", {
  id: uuid("id").defaultRandom().primaryKey(),
  divisionId: uuid("division_id").references(() => divisions.id),
  code: varchar("code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 150 }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  effectiveFrom: date("effective_from").notNull().defaultNow(),
  effectiveTo: date("effective_to"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const departments = pgTable("departments", {
  id: uuid("id").defaultRandom().primaryKey(),
  functionId: uuid("function_id")
    .notNull()
    .references(() => orgFunctions.id),
  code: varchar("code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 150 }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  effectiveFrom: date("effective_from").notNull().defaultNow(),
  effectiveTo: date("effective_to"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sections = pgTable("sections", {
  id: uuid("id").defaultRandom().primaryKey(),
  departmentId: uuid("department_id")
    .notNull()
    .references(() => departments.id),
  code: varchar("code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 150 }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  effectiveFrom: date("effective_from").notNull().defaultNow(),
  effectiveTo: date("effective_to"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const profitCentres = pgTable("profit_centres", {
  id: uuid("id").defaultRandom().primaryKey(),
  divisionId: uuid("division_id").references(() => divisions.id),
  code: varchar("code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 150 }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  effectiveFrom: date("effective_from").notNull().defaultNow(),
  effectiveTo: date("effective_to"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const processCoordinators = pgTable("process_coordinators", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 150 }).notNull(),
  scopeDescription: text("scope_description"),
  isActive: boolean("is_active").notNull().default(true),
  effectiveFrom: date("effective_from").notNull().defaultNow(),
  effectiveTo: date("effective_to"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const locations = pgTable("locations", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 150 }).notNull(),
  locationType: varchar("location_type", { length: 50 }).notNull(),
  state: varchar("state", { length: 100 }),
  city: varchar("city", { length: 100 }),
  isActive: boolean("is_active").notNull().default(true),
  effectiveFrom: date("effective_from").notNull().defaultNow(),
  effectiveTo: date("effective_to"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const posts = pgTable(
  "posts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    postNo: varchar("post_no", { length: 64 }).notNull().unique(),
    title: varchar("title", { length: 200 }).notNull(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id),
    divisionId: uuid("division_id").references(() => divisions.id),
    functionId: uuid("function_id").references(() => orgFunctions.id),
    departmentId: uuid("department_id").references(() => departments.id),
    sectionId: uuid("section_id").references(() => sections.id),
    locationId: uuid("location_id").references(() => locations.id),
    reportingPostId: uuid("reporting_post_id"),
    dottedReportingPostIds: jsonb("dotted_reporting_post_ids").$type<string[]>().default([]),
    pfcId: uuid("pfc_id").references(() => profitCentres.id),
    pcId: uuid("pc_id").references(() => processCoordinators.id),
    grade: varchar("grade", { length: 32 }),
    isSanctioned: boolean("is_sanctioned").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
    version: integer("version").notNull().default(1),
    effectiveFrom: date("effective_from").notNull().defaultNow(),
    effectiveTo: date("effective_to"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("posts_division_dept_idx").on(table.divisionId, table.departmentId),
    index("posts_reporting_post_idx").on(table.reportingPostId),
  ],
);

export const employees = pgTable("employees", {
  id: uuid("id").defaultRandom().primaryKey(),
  employeeCode: varchar("employee_code", { length: 64 }).notNull().unique(),
  fullName: varchar("full_name", { length: 200 }).notNull(),
  email: varchar("email", { length: 255 }),
  phone: varchar("phone", { length: 32 }),
  whatsappNumber: varchar("whatsapp_number", { length: 32 }),
  joiningDate: date("joining_date"),
  exitDate: date("exit_date"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const postOccupancies = pgTable(
  "post_occupancies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id),
    isPrimary: boolean("is_primary").notNull().default(true),
    chargeType: postChargeTypeEnum("charge_type").notNull().default("regular"),
    fromDate: date("from_date").notNull().defaultNow(),
    toDate: date("to_date"),
    handoverNotes: text("handover_notes"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("post_occupancies_post_active_idx").on(table.postId, table.isActive),
    index("post_occupancies_employee_active_idx").on(table.employeeId, table.isActive),
  ],
);
