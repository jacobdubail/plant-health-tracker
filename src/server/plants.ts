import "server-only";
import { asc, desc, eq, inArray, max } from "drizzle-orm";
import { cacheLife, cacheTag, io } from "next/cache";
import type { PhotoLinks } from "@/contracts/photos";
import type { PlantSummary } from "@/contracts/plants";
import { defaultCommonName } from "@/contracts/species";
import { localDateIn, type LocalDate } from "@/domain/local-date";
import { planWatering } from "@/domain/plant-schedules";
import { db } from "./db/client";
import { carePlanRevisions, checkIns, healthAssessments, plants, species, waterings } from "./db/schema";
import { getOwnerSettings } from "./owner-settings";
import { invalidate, OWNER_DATA_LIFE, ownerTag } from "./cache";
import { signPhotos } from "./photos";
import { wateringService } from "./waterings";

export { PlantNotFoundError } from "./waterings";

export interface PlantsOverview {
  today: LocalDate;
  plants: PlantSummary[];
  dueToday: PlantSummary[];
  /** Most overdue first. */
  overdue: PlantSummary[];
  /** Plants whose Check-in Reminder is due today (Watering Days only). */
  checkInRemindersDue: PlantSummary[];
}

export type PlantStatusFilter = "active" | "archived" | "any";

/**
 * The owner's Plants with their Watering schedule, in the owner's timezone. Active only by
 * default; an Archived Plant has no schedule (`watering` is null) and is never due.
 * Rows come from the owner's cache; the schedule and photo links are worked out here, per
 * request, so "due today" never goes stale and links never outlive their window.
 */
export async function loadPlants(
  ownerId: string,
  options: {
    plantIds?: string[];
    now?: Date;
    /** `false` skips signing photo links (photo is null), for jobs that only need schedules. */
    photos?: boolean;
    status?: PlantStatusFilter;
    /** Skip the cache, for reading back a write in the same request. */
    fresh?: boolean;
  } = {},
): Promise<PlantsOverview> {
  const status = options.status ?? "active";
  // The clock must be read at request time, never captured in a prerender. Cached reads
  // can resolve during one, so mark the I/O boundary before reading it.
  if (!options.now) await io();
  const now = options.now ?? new Date();
  const [settings, owned] = await Promise.all([
    getOwnerSettings(ownerId),
    options.fresh ? queryOwnerPlants(ownerId) : cachedOwnerPlants(ownerId),
  ]);
  const wanted = options.plantIds && new Set(options.plantIds.map((id) => id.toLowerCase()));
  const rows = owned.rows.filter(
    ({ plant }) => (status === "any" || plant.archived === (status === "archived")) && (!wanted || wanted.has(plant.id)),
  );

  const today = localDateIn(now, settings.timezone);
  if (rows.length === 0) return { today, plants: [], dueToday: [], overdue: [], checkInRemindersDue: [] };

  const byPlant = <T extends { plantId: string }>(list: T[]) => new Map(list.map((r) => [r.plantId, r]));
  const latestCheckIns = byPlant(owned.latestCheckIns);
  const carePlans = byPlant(owned.carePlans);
  const lastWaterings = byPlant(owned.lastWaterings);
  // `?? []`: entries cached before the field was selected lack it.
  const latestHealth = byPlant(owned.latestHealth ?? []);
  const links =
    options.photos === false
      ? new Map<string, PhotoLinks>()
      : await signPhotos(rows.flatMap(({ plant }) => latestCheckIns.get(plant.id) ?? []));

  const plan = planWatering(
    rows.map(({ plant }) => ({
      id: plant.id,
      createdAt: plant.createdAt,
      carePlan: carePlans.get(plant.id) ?? null,
      lastWateredOn: lastWaterings.get(plant.id)?.lastWateredOn ?? null,
      firstDueOn: plant.firstDueOn,
      lastCheckInAt: latestCheckIns.get(plant.id)?.takenAt ?? null,
      archived: plant.archived,
    })),
    { wateringWeekdays: settings.wateringWeekdays, timeZone: settings.timezone },
    now,
  );

  const summaries = new Map<string, PlantSummary>();
  for (const { plant, species: s } of rows) {
    const checkIn = latestCheckIns.get(plant.id);
    const carePlan = carePlans.get(plant.id);
    const watering = plan.byPlant.get(plant.id);
    summaries.set(plant.id, {
      id: plant.id,
      nickname: plant.nickname,
      archived: plant.archived,
      createdAt: plant.createdAt.toISOString(),
      species: { scientificName: s.scientificName, commonName: defaultCommonName(s) },
      // `?? null`: rows cached before the field was selected lack it.
      growingConditions: plant.growingConditions ?? null,
      photo: checkIn ? (links.get(checkIn.pathname) ?? null) : null,
      health: latestHealth.get(plant.id)?.status ?? null,
      watering:
        carePlan && watering
          ? { intervalDays: carePlan.intervalDays, toleranceDays: carePlan.toleranceDays, ...watering }
          : null,
    });
  }

  const pick = (plantIds: string[]) => plantIds.map((id) => summaries.get(id)!);
  return {
    today,
    plants: [...summaries.values()],
    dueToday: pick(plan.dueToday),
    overdue: pick(plan.overdue),
    checkInRemindersDue: pick(plan.checkInRemindersDue),
  };
}

export async function listPlants(ownerId: string, status: PlantStatusFilter = "active"): Promise<PlantSummary[]> {
  return (await loadPlants(ownerId, { status })).plants;
}

/**
 * Logs a Watering for an active Plant on `wateredOn` (default: today in the owner's
 * timezone). Logging the same day twice keeps one Watering.
 */
export async function logWatering(
  ownerId: string,
  plantId: string,
  wateredOn?: LocalDate,
  now: Date = new Date(),
): Promise<{ watering: { id: string; plantId: string; wateredOn: LocalDate }; plant: PlantSummary }> {
  const [{ id, wateredOn: day }] = await wateringService(() => now).logWaterings(ownerId, [plantId], wateredOn);
  invalidate({ kind: "waterings", ownerId, plantIds: [plantId] });
  const { plants: [plant] } = await loadPlants(ownerId, { plantIds: [plantId], now, fresh: true });
  return { watering: { id, plantId, wateredOn: day }, plant };
}

/** Every Plant the owner has, archived too, with what its summary needs. Plain rows, no clock. */
async function queryOwnerPlants(ownerId: string) {
  const rows = await db
    .select({
      plant: {
        id: plants.id,
        nickname: plants.nickname,
        archived: plants.archived,
        growingConditions: plants.growingConditions,
        firstDueOn: plants.firstDueOn,
        createdAt: plants.createdAt,
      },
      species: { scientificName: species.scientificName, commonNames: species.commonNames },
    })
    .from(plants)
    .innerJoin(species, eq(plants.speciesId, species.id))
    .where(eq(plants.ownerId, ownerId))
    .orderBy(asc(plants.createdAt));
  const ids = rows.map((r) => r.plant.id);
  if (ids.length === 0) return { rows, latestCheckIns: [], carePlans: [], lastWaterings: [], latestHealth: [] };
  const [latestCheckIns, carePlans, lastWaterings, latestHealth] = await Promise.all([
    latestCheckInByPlant(ids),
    currentCarePlanByPlant(ids),
    lastWateringByPlant(ids),
    latestHealthByPlant(ids),
  ]);
  return { rows, latestCheckIns, carePlans, lastWaterings, latestHealth };
}

async function cachedOwnerPlants(ownerId: string): ReturnType<typeof queryOwnerPlants> {
  "use cache: remote";
  cacheTag(ownerTag(ownerId));
  cacheLife(OWNER_DATA_LIFE);
  return queryOwnerPlants(ownerId);
}

async function latestCheckInByPlant(plantIds: string[]) {
  return db
    .selectDistinctOn([checkIns.plantId], {
      plantId: checkIns.plantId,
      pathname: checkIns.photoPathname,
      variants: checkIns.photoVariants,
      focus: checkIns.photoFocus,
      takenAt: checkIns.takenAt,
    })
    .from(checkIns)
    .where(inArray(checkIns.plantId, plantIds))
    .orderBy(checkIns.plantId, desc(checkIns.takenAt));
}

/** Each Plant's latest Health Assessment status, as the Plant page shows it. */
async function latestHealthByPlant(plantIds: string[]) {
  return db
    .selectDistinctOn([checkIns.plantId], { plantId: checkIns.plantId, status: healthAssessments.status })
    .from(checkIns)
    .innerJoin(healthAssessments, eq(healthAssessments.checkInId, checkIns.id))
    .where(inArray(checkIns.plantId, plantIds))
    .orderBy(checkIns.plantId, desc(checkIns.takenAt));
}

/** The current Care Plan is each Plant's latest revision. */
async function currentCarePlanByPlant(plantIds: string[]) {
  return db
    .selectDistinctOn([carePlanRevisions.plantId], {
      plantId: carePlanRevisions.plantId,
      intervalDays: carePlanRevisions.intervalDays,
      toleranceDays: carePlanRevisions.toleranceDays,
    })
    .from(carePlanRevisions)
    .where(inArray(carePlanRevisions.plantId, plantIds))
    .orderBy(carePlanRevisions.plantId, desc(carePlanRevisions.createdAt));
}

async function lastWateringByPlant(plantIds: string[]) {
  const rows = await db
    .select({ plantId: waterings.plantId, lastWateredOn: max(waterings.wateredOn) })
    .from(waterings)
    .where(inArray(waterings.plantId, plantIds))
    .groupBy(waterings.plantId);
  return rows.flatMap((r) => (r.lastWateredOn ? [{ plantId: r.plantId, lastWateredOn: r.lastWateredOn }] : []));
}
