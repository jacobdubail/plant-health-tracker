import { boolean, date, index, jsonb, pgTable, primaryKey, smallint, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { GrowingConditions } from "@/contracts/growing-conditions";
import type { HealthIssue, HealthStatus } from "@/contracts/health";
import type { FocalPoint } from "@/lib/focal-point";
import type { PhotoVariantFormat } from "@/lib/photo-variants";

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
    /** Null until the owner records any. */
    growingConditions: jsonb("growing_conditions").$type<GrowingConditions>(),
    /**
     * Set when the owner didn't know when it was last watered: the Plant is due on this
     * Watering Day until its first Watering is logged.
     */
    firstDueOn: date("first_due_on", { mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("plants_owner_idx").on(t.ownerId)],
);

/** A dated photo of a Plant. Saved only once its Health Assessment accepts the photo. */
export const checkIns = pgTable(
  "check_ins",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    plantId: uuid("plant_id")
      .notNull()
      .references(() => plants.id, { onDelete: "cascade" }),
    photoPathname: text("photo_pathname").notNull(),
    /** Format of the resized copies stored next to the photo; null when it has none. */
    photoVariants: text("photo_variants").$type<PhotoVariantFormat>(),
    /** Where the Plant sits in the photo, from its Health Assessment; null means centered. */
    photoFocus: jsonb("photo_focus").$type<FocalPoint>(),
    takenAt: timestamp("taken_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("check_ins_plant_taken_idx").on(t.plantId, t.takenAt)],
);

/** The judgment attached to a Check-in; exactly one per Check-in. */
export const healthAssessments = pgTable("health_assessments", {
  checkInId: uuid("check_in_id")
    .primaryKey()
    .references(() => checkIns.id, { onDelete: "cascade" }),
  status: text("status").$type<HealthStatus>().notNull(),
  summary: text("summary").notNull(),
  issues: jsonb("issues").$type<HealthIssue[]>().notNull().default([]),
  comparison: text("comparison"),
  model: text("model").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Append-only; a Plant's current Care Plan is its latest revision. */
export const carePlanRevisions = pgTable(
  "care_plan_revisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    plantId: uuid("plant_id")
      .notNull()
      .references(() => plants.id, { onDelete: "cascade" }),
    intervalDays: smallint("interval_days").notNull(),
    toleranceDays: smallint("tolerance_days").notNull(),
    rationale: text("rationale").notNull(),
    /** The Check-in whose Health Assessment produced this revision. */
    checkInId: uuid("check_in_id").references(() => checkIns.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("care_plan_revisions_plant_created_idx").on(t.plantId, t.createdAt)],
);

export type RecommendationStatus = "open" | "done" | "dismissed";
export interface RecommendationNote {
  checkInId: string;
  note: string;
  at: string;
}

export const recommendations = pgTable(
  "recommendations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    plantId: uuid("plant_id")
      .notNull()
      .references(() => plants.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    detail: text("detail").notNull(),
    status: text("status").$type<RecommendationStatus>().notNull().default("open"),
    looksResolved: boolean("looks_resolved").notNull().default(false),
    notes: jsonb("notes").$type<RecommendationNote[]>().notNull().default([]),
    sourceCheckInId: uuid("source_check_in_id").references(() => checkIns.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (t) => [index("recommendations_plant_status_idx").on(t.plantId, t.status)],
);

/** A dated, free-text entry the owner writes on a Plant; linked when written while marking a Recommendation done. */
export const careNotes = pgTable(
  "care_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    plantId: uuid("plant_id")
      .notNull()
      .references(() => plants.id, { onDelete: "cascade" }),
    recommendationId: uuid("recommendation_id").references(() => recommendations.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("care_notes_plant_created_idx").on(t.plantId, t.createdAt)],
);

/**
 * The owner watering a Plant on a calendar date in their timezone. One per Plant per
 * day, so a double tap logs once.
 */
export const waterings = pgTable(
  "waterings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    plantId: uuid("plant_id")
      .notNull()
      .references(() => plants.id, { onDelete: "cascade" }),
    wateredOn: date("watered_on", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("waterings_plant_day_idx").on(t.plantId, t.wateredOn)],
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

/** One row per owner per local date the daily Watering reminder went out; makes the Reminder Dispatcher idempotent. */
export const reminderDispatches = pgTable(
  "reminder_dispatches",
  {
    ownerId: text("owner_id").notNull(),
    localDate: date("local_date", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.ownerId, t.localDate] })],
);
