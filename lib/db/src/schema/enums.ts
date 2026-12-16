import { pgEnum } from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", [
  "employee",
  "hod",
  "management",
  "department_admin",
  "super_admin",
  "auditor",
]);

export const postChargeTypeEnum = pgEnum("post_charge_type", [
  "regular",
  "officiating",
  "additional",
]);

export const workItemSourceEnum = pgEnum("work_item_source", [
  "fms_step",
  "delegation",
  "cyclic_activity",
  "project_activity",
  "compliance",
  "report_obligation",
  "helpslip",
  "meeting_action",
  "verification",
]);

export const workItemStatusEnum = pgEnum("work_item_status", [
  "open",
  "in_progress",
  "on_hold",
  "submitted_for_verification",
  "closed",
  "rejected",
  "na",
]);

export const workItemPriorityEnum = pgEnum("work_item_priority", [
  "low",
  "medium",
  "high",
  "critical",
]);

export const jobStatusEnum = pgEnum("job_status", [
  "pending",
  "running",
  "completed",
  "failed",
  "cancelled",
]);

export const notificationChannelEnum = pgEnum("notification_channel", [
  "in_app",
  "email",
  "whatsapp",
]);

export const syncStatusEnum = pgEnum("sync_status", [
  "started",
  "completed",
  "partial",
  "failed",
]);
