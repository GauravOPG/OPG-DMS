import { pgTable, uuid, varchar, boolean, timestamp } from "drizzle-orm/pg-core";
import { userRoleEnum } from "./enums";
import { employees } from "./org";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  clerkUserId: varchar("clerk_user_id", { length: 128 }).notNull().unique(),
  employeeId: uuid("employee_id").references(() => employees.id),
  email: varchar("email", { length: 255 }),
  phone: varchar("phone", { length: 32 }),
  fullName: varchar("full_name", { length: 200 }).notNull(),
  role: userRoleEnum("role").notNull().default("employee"),
  dailyDigestEnabled: boolean("daily_digest_enabled").notNull().default(true),
  dailyDigestChannel: varchar("daily_digest_channel", { length: 32 }).notNull().default("in_app"),
  isActive: boolean("is_active").notNull().default(true),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
