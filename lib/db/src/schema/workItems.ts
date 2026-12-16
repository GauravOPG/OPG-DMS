import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import {
  workItemSourceEnum,
  workItemStatusEnum,
  workItemPriorityEnum,
} from "./enums";
import {
  posts,
  profitCentres,
  processCoordinators,
  departments,
  divisions,
} from "./org";

export const workItems = pgTable(
  "work_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sourceModule: workItemSourceEnum("source_module").notNull(),
    sourceRefId: varchar("source_ref_id", { length: 128 }).notNull(),
    title: varchar("title", { length: 300 }).notNull(),
    description: text("description"),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id),
    verifierPostId: uuid("verifier_post_id").references(() => posts.id),
    assignedByPostId: uuid("assigned_by_post_id").references(() => posts.id),
    dueAt: timestamp("due_at", { withTimezone: true }),
    promiseAt: timestamp("promise_at", { withTimezone: true }),
    originalPromiseAt: timestamp("original_promise_at", { withTimezone: true }),
    promiseRevisionCount: integer("promise_revision_count").notNull().default(0),
    status: workItemStatusEnum("status").notNull().default("open"),
    priority: workItemPriorityEnum("priority").notNull().default("medium"),
    requiresVerification: boolean("requires_verification").notNull().default(false),
    pfcId: uuid("pfc_id").references(() => profitCentres.id),
    pcId: uuid("pc_id").references(() => processCoordinators.id),
    departmentId: uuid("department_id").references(() => departments.id),
    divisionId: uuid("division_id").references(() => divisions.id),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    verificationRemarks: text("verification_remarks"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("work_items_post_status_idx").on(table.postId, table.status),
    index("work_items_verifier_status_idx").on(table.verifierPostId, table.status),
    index("work_items_due_at_idx").on(table.dueAt),
    index("work_items_div_dept_idx").on(table.divisionId, table.departmentId),
    index("work_items_pfc_idx").on(table.pfcId),
    index("work_items_pc_idx").on(table.pcId),
    index("work_items_source_ref_idx").on(table.sourceModule, table.sourceRefId),
  ],
);

export type WorkItem = typeof workItems.$inferSelect;
export type NewWorkItem = typeof workItems.$inferInsert;
