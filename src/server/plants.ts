import "server-only";
import { and, asc, desc, eq, inArray, max } from "drizzle-orm";
import type { PlantSummary } from "@/contracts/plants";
import { defaultCommonName } from "@/contracts/species";
import { localDateIn, type LocalDate } from "@/domain/local-date";
import { planWatering } from "@/domain/plant-schedules";
import { db } from "./db/client";
import { carePlanRevisions, checkIns, plants, species, waterings } from "./db/schema";
import { getOwnerSettings } from "./owner-settings";
import { signPhotoLinks } from "./photos";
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
 */
export async function loadPlants(
  ownerId: string,
  /** `photos: false` skips signing photo links (photoUrl is null), for jobs that only need schedules. */
  options: { plantIds?: string[]; now?: Date; photos?: boolean; status?: PlantStatusFilter } = {},
): Promise<PlantsOverview> {
  const status = options.status ?? "active";
  const now = options.now ?? new Date();
  const settings = await getOwnerSettings(ownerId);
  const rows = await db
    .select({ plant: plants, species })
    .from(plants)
    .innerJoin(species, eq(plants.speciesId, species.id))
    .where(
      and(
        eq(plants.ownerId, ownerId),
        status === "any" ? undefined : eq(plants.archived, status === "archived"),
        options.plantIds ? inArray(plants.id, options.plantIds) : undefined,
      ),
    )
    .orderBy(asc(plants.createdAt));

  const today = localDateIn(now, settings.timezone);
  if (rows.length === 0) return { today, plants: [], dueToday: [], overdue: [], checkInRemindersDue: [] };

  const ids = rows.map((r) => r.plant.id);
  const [latestCheckIns, carePlans, lastWaterings] = await Promise.all([
    latestCheckInByPlant(ids),
    currentCarePlanByPlant(ids),
    lastWateringByPlant(ids),
  ]);
  const links =
    options.photos === false
      ? new Map<string, string>()
      : await signPhotoLinks([...latestCheckIns.values()].map((c) => c.pathname));

  const plan = planWatering(
    rows.map(({ plant }) => ({
      id: plant.id,
      createdAt: plant.createdAt,
      carePlan: carePlans.get(plant.id) ?? null,
      lastWateredOn: lastWaterings.get(plant.id) ?? null,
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
      photoUrl: checkIn ? (links.get(checkIn.pathname) ?? null) : null,
      watering: carePlan && watering ? { ...carePlan, ...watering } : null,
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
  const { plants: [plant] } = await loadPlants(ownerId, { plantIds: [plantId], now });
  return { watering: { id, plantId, wateredOn: day }, plant };
}

async function latestCheckInByPlant(plantIds: string[]) {
  const rows = await db
    .selectDistinctOn([checkIns.plantId], {
      plantId: checkIns.plantId,
      pathname: checkIns.photoPathname,
      takenAt: checkIns.takenAt,
    })
    .from(checkIns)
    .where(inArray(checkIns.plantId, plantIds))
    .orderBy(checkIns.plantId, desc(checkIns.takenAt));
  return new Map(rows.map((r) => [r.plantId, { pathname: r.pathname, takenAt: r.takenAt }]));
}

/** The current Care Plan is each Plant's latest revision. */
async function currentCarePlanByPlant(plantIds: string[]) {
  const rows = await db
    .selectDistinctOn([carePlanRevisions.plantId], {
      plantId: carePlanRevisions.plantId,
      intervalDays: carePlanRevisions.intervalDays,
      toleranceDays: carePlanRevisions.toleranceDays,
    })
    .from(carePlanRevisions)
    .where(inArray(carePlanRevisions.plantId, plantIds))
    .orderBy(carePlanRevisions.plantId, desc(carePlanRevisions.createdAt));
  return new Map(rows.map((r) => [r.plantId, { intervalDays: r.intervalDays, toleranceDays: r.toleranceDays }]));
}

async function lastWateringByPlant(plantIds: string[]) {
  const rows = await db
    .select({ plantId: waterings.plantId, lastWateredOn: max(waterings.wateredOn) })
    .from(waterings)
    .where(inArray(waterings.plantId, plantIds))
    .groupBy(waterings.plantId);
  return new Map(rows.flatMap((r) => (r.lastWateredOn ? [[r.plantId, r.lastWateredOn] as const] : [])));
}
