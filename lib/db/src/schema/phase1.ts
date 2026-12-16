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
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { userRoleEnum } from "./enums";
import { posts, employees, divisions, locations } from "./org";
import { users } from "./users";
import { workItems } from "./workItems";

export const handoverSnapshots = pgTable(
  "handover_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id),
    outgoingEmployeeId: uuid("outgoing_employee_id").references(() => employees.id),
    incomingEmployeeId: uuid("incoming_employee_id").references(() => employees.id),
    hodPostId: uuid("hod_post_id").references(() => posts.id),
    generatedAt: timestamp("generated_at", { withTimezone: true }).notNull().defaultNow(),
    snapshotJson: jsonb("snapshot_json").$type<Record<string, unknown>>().notNull().default({}),
    outgoingSignedAt: timestamp("outgoing_signed_at", { withTimezone: true }),
    outgoingSignedBy: uuid("outgoing_signed_by").references(() => users.id),
    outgoingRemarks: text("outgoing_remarks"),
    incomingSignedAt: timestamp("incoming_signed_at", { withTimezone: true }),
    incomingSignedBy: uuid("incoming_signed_by").references(() => users.id),
    incomingRemarks: text("incoming_remarks"),
    hodSignedAt: timestamp("hod_signed_at", { withTimezone: true }),
    hodSignedBy: uuid("hod_signed_by").references(() => users.id),
    hodRemarks: text("hod_remarks"),
    status: varchar("status", { length: 32 }).notNull().default("pending_signoff"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("handover_snapshots_post_idx").on(table.postId, table.generatedAt)],
);

export const workItemAttachments = pgTable(
  "work_item_attachments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workItemId: uuid("work_item_id")
      .notNull()
      .references(() => workItems.id),
    fileName: varchar("file_name", { length: 255 }).notNull(),
    contentType: varchar("content_type", { length: 128 }),
    sizeBytes: integer("size_bytes"),
    objectPath: text("object_path").notNull(),
    uploadedByUserId: uuid("uploaded_by_user_id").references(() => users.id),
    uploadedByPostId: uuid("uploaded_by_post_id").references(() => posts.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("work_item_attachments_item_idx").on(table.workItemId)],
);

export const workItemEvents = pgTable(
  "work_item_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workItemId: uuid("work_item_id")
      .notNull()
      .references(() => workItems.id),
    eventType: varchar("event_type", { length: 64 }).notNull(),
    actorUserId: uuid("actor_user_id").references(() => users.id),
    actorPostId: uuid("actor_post_id").references(() => posts.id),
    remarks: text("remarks"),
    payload: jsonb("payload").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("work_item_events_item_idx").on(table.workItemId, table.createdAt)],
);

export const workItemApprovals = pgTable(
  "work_item_approvals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workItemId: uuid("work_item_id")
      .notNull()
      .references(() => workItems.id),
    approvalType: varchar("approval_type", { length: 32 }).notNull(), // hold_request | promise_revision
    requestedByUserId: uuid("requested_by_user_id").references(() => users.id),
    requestedByPostId: uuid("requested_by_post_id").references(() => posts.id),
    approverPostId: uuid("approver_post_id").references(() => posts.id),
    requestedValue: jsonb("requested_value").$type<Record<string, unknown>>().default({}),
    reason: text("reason").notNull(),
    status: varchar("status", { length: 32 }).notNull().default("pending"), // pending | approved | rejected
    decidedByUserId: uuid("decided_by_user_id").references(() => users.id),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decisionRemarks: text("decision_remarks"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("work_item_approvals_item_idx").on(table.workItemId, table.status),
    index("work_item_approvals_approver_idx").on(table.approverPostId, table.status),
  ],
);

export const holidayCalendars = pgTable("holiday_calendars", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 150 }).notNull(),
  year: integer("year").notNull(),
  divisionId: uuid("division_id").references(() => divisions.id),
  locationId: uuid("location_id").references(() => locations.id),
  isDefault: boolean("is_default").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  effectiveFrom: date("effective_from").notNull().defaultNow(),
  effectiveTo: date("effective_to"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const holidays = pgTable(
  "holidays",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    calendarId: uuid("calendar_id")
      .notNull()
      .references(() => holidayCalendars.id),
    holidayDate: date("holiday_date").notNull(),
    name: varchar("name", { length: 150 }).notNull(),
    isOptional: boolean("is_optional").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("holidays_calendar_date_idx").on(table.calendarId, table.holidayDate)],
);

export const systemSettings = pgTable("system_settings", {
  id: uuid("id").defaultRandom().primaryKey(),
  key: varchar("key", { length: 100 }).notNull().unique(),
  value: jsonb("value").$type<Record<string, unknown>>().notNull().default({}),
  description: text("description"),
  updatedByUserId: uuid("updated_by_user_id").references(() => users.id),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const escalationMatrices = pgTable("escalation_matrices", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: varchar("code", { length: 48 }).notNull().unique(),
  module: varchar("module", { length: 64 }).notNull(), // all | fms_step | delegation | cyclic_activity | compliance | etc.
  triggerType: varchar("trigger_type", { length: 48 }).notNull(), // overdue | tat_breach | verification_pending | vacant_post
  afterHours: integer("after_hours").notNull().default(24),
  escalateLevels: integer("escalate_levels").notNull().default(1),
  notifyChannels: jsonb("notify_channels").$type<string[]>().notNull().default(["in_app"]),
  isActive: boolean("is_active").notNull().default(true),
  effectiveFrom: date("effective_from").notNull().defaultNow(),
  effectiveTo: date("effective_to"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const escalations = pgTable(
  "escalations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workItemId: uuid("work_item_id")
      .notNull()
      .references(() => workItems.id),
    matrixId: uuid("matrix_id").references(() => escalationMatrices.id),
    fromPostId: uuid("from_post_id")
      .notNull()
      .references(() => posts.id),
    escalatedToPostId: uuid("escalated_to_post_id")
      .notNull()
      .references(() => posts.id),
    level: integer("level").notNull().default(1),
    triggerType: varchar("trigger_type", { length: 48 }).notNull(),
    reason: text("reason").notNull(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("escalations_item_level_idx").on(table.workItemId, table.level),
    index("escalations_to_post_idx").on(table.escalatedToPostId, table.resolvedAt),
  ],
);

export const rolePermissions = pgTable(
  "role_permissions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    role: userRoleEnum("role").notNull(),
    moduleCode: varchar("module_code", { length: 32 }).notNull(),
    action: varchar("action", { length: 32 }).notNull(), // view | create | edit | deactivate | verify | approve | export | bulk_upload | admin
    allowed: boolean("allowed").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("role_permissions_unique_idx").on(table.role, table.moduleCode, table.action),
  ],
);

export type HandoverSnapshot = typeof handoverSnapshots.$inferSelect;
export type WorkItemAttachment = typeof workItemAttachments.$inferSelect;
export type WorkItemEvent = typeof workItemEvents.$inferSelect;
export type WorkItemApproval = typeof workItemApprovals.$inferSelect;
export type HolidayCalendar = typeof holidayCalendars.$inferSelect;
export type Holiday = typeof holidays.$inferSelect;
export type SystemSetting = typeof systemSettings.$inferSelect;
export type EscalationMatrix = typeof escalationMatrices.$inferSelect;
export type Escalation = typeof escalations.$inferSelect;
export type RolePermission = typeof rolePermissions.$inferSelect;
