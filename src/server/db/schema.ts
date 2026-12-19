import { boolean, pgTable, smallint, text, timestamp, uuid } from "drizzle-orm/pg-core";

/** Weekday numbers follow JS `Date#getDay`: 0 = Sunday … 6 = Saturday. */
export const DEFAULT_WATERING_WEEKDAYS = [0, 3];
export const DEFAULT_TIMEZONE = "America/Los_Angeles";

export const ownerSettings = pgTable("owner_settings", {
  ownerId: text("owner_id").primaryKey(),
  wateringWeekdays: smallint("watering_weekdays").array().notNull().default(DEFAULT_WATERING_WEEKDAYS),
  timezone: text("timezone").notNull().default(DEFAULT_TIMEZONE),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Minimal Plant; Species, Growing Conditions and photos arrive with the Add Plant issues.
export const plants = pgTable("plants", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: text("owner_id").notNull(),
  nickname: text("nickname").notNull(),
  archived: boolean("archived").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
