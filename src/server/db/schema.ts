import { boolean, index, pgTable, smallint, text, timestamp, uuid } from "drizzle-orm/pg-core";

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

/** Botanical identity shared by many Plants; keyed by scientific name. */
export const species = pgTable("species", {
  id: uuid("id").primaryKey().defaultRandom(),
  scientificName: text("scientific_name").notNull().unique(),
  authorship: text("authorship").notNull().default(""),
  commonNames: text("common_names").array().notNull().default([]),
  gbifId: text("gbif_id"),
  powoId: text("powo_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const plants = pgTable(
  "plants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id").notNull(),
    nickname: text("nickname").notNull(),
    speciesId: uuid("species_id")
      .notNull()
      .references(() => species.id),
    archived: boolean("archived").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("plants_owner_idx").on(t.ownerId)],
);

/** A dated photo of a Plant. The Health Assessment joins in a later migration. */
export const checkIns = pgTable(
  "check_ins",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    plantId: uuid("plant_id")
      .notNull()
      .references(() => plants.id, { onDelete: "cascade" }),
    photoPathname: text("photo_pathname").notNull(),
    takenAt: timestamp("taken_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("check_ins_plant_taken_idx").on(t.plantId, t.takenAt)],
);

/** One row per browser/device that enabled notifications. */
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id").notNull(),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("push_subscriptions_owner_idx").on(t.ownerId)],
);
