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
import { jobStatusEnum, notificationChannelEnum, syncStatusEnum } from "./enums";
import { users } from "./users";
import { posts } from "./org";

export const backgroundJobs = pgTable(
  "background_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    jobType: varchar("job_type", { length: 100 }).notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().default({}),
    status: jobStatusEnum("status").notNull().default("pending"),
    runAt: timestamp("run_at", { withTimezone: true }).notNull().defaultNow(),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(3),
    lastError: text("last_error"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("background_jobs_status_run_at_idx").on(table.status, table.runAt)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    recipientUserId: uuid("recipient_user_id").references(() => users.id),
    recipientPostId: uuid("recipient_post_id").references(() => posts.id),
    channel: notificationChannelEnum("channel").notNull().default("in_app"),
    templateKey: varchar("template_key", { length: 100 }).notNull(),
    title: varchar("title", { length: 250 }).notNull(),
    body: text("body").notNull(),
    status: varchar("status", { length: 32 }).notNull().default("queued"),
    providerResponse: jsonb("provider_response").$type<Record<string, unknown> | null>(),
    readAt: timestamp("read_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("notifications_recipient_idx").on(table.recipientUserId, table.readAt)],
);

export const integrationSyncLogs = pgTable("integration_sync_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  connectorKey: varchar("connector_key", { length: 64 }).notNull(),
  direction: varchar("direction", { length: 16 }).notNull().default("inbound"),
  status: syncStatusEnum("status").notNull().default("started"),
  recordsProcessed: integer("records_processed").notNull().default(0),
  recordsFailed: integer("records_failed").notNull().default(0),
  summary: jsonb("summary").$type<Record<string, unknown>>().default({}),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const integrationErrorQueue = pgTable("integration_error_queue", {
  id: uuid("id").defaultRandom().primaryKey(),
  syncLogId: uuid("sync_log_id").references(() => integrationSyncLogs.id),
  connectorKey: varchar("connector_key", { length: 64 }).notNull(),
  externalRef: varchar("external_ref", { length: 128 }),
  payload: jsonb("payload").$type<Record<string, unknown>>().default({}),
  errorMessage: text("error_message").notNull(),
  isResolved: boolean("is_resolved").notNull().default(false),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const serviceApiKeys = pgTable("service_api_keys", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  keyPrefix: varchar("key_prefix", { length: 16 }).notNull(),
  keyHash: varchar("key_hash", { length: 128 }).notNull().unique(),
  scopes: jsonb("scopes").$type<string[]>().default([]),
  isActive: boolean("is_active").notNull().default(true),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const webhooks = pgTable("webhooks", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  targetUrl: text("target_url").notNull(),
  eventTypes: jsonb("event_types").$type<string[]>().default([]),
  secretHash: varchar("secret_hash", { length: 128 }),
  isActive: boolean("is_active").notNull().default(true),
  lastTriggeredAt: timestamp("last_triggered_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
