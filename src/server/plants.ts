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

export interface PlantsOverview {
  today: LocalDate;
  plants: PlantSummary[];
  dueToday: PlantSummary[];
  /** Most overdue first. */
  overdue: PlantSummary[];
}

/** The owner's active Plants with their Watering schedule, in the owner's timezone. */
export async function loadPlants(ownerId: string, options: { plantId?: string; now?: Date } = {}): Promise<PlantsOverview> {
  const now = options.now ?? new Date();
  const settings = await getOwnerSettings(ownerId);
  const rows = await db
    .select({ plant: plants, species })
    .from(plants)
    .innerJoin(species, eq(plants.speciesId, species.id))
    .where(
      and(
        eq(plants.ownerId, ownerId),
        eq(plants.archived, false),
        options.plantId ? eq(plants.id, options.plantId) : undefined,
      ),
    )
    .orderBy(asc(plants.createdAt));

  const today = localDateIn(now, settings.timezone);
  if (rows.length === 0) return { today, plants: [], dueToday: [], overdue: [] };

  const ids = rows.map((r) => r.plant.id);
  const [latestCheckIns, carePlans, lastWaterings] = await Promise.all([
    latestCheckInByPlant(ids),
    currentCarePlanByPlant(ids),
    lastWateringByPlant(ids),
  ]);
  const links = await signPhotoLinks([...latestCheckIns.values()].map((c) => c.pathname));

  const plan = planWatering(
    rows.map(({ plant }) => ({
      id: plant.id,
      createdAt: plant.createdAt,
      carePlan: carePlans.get(plant.id) ?? null,
      lastWateredOn: lastWaterings.get(plant.id) ?? null,
      lastCheckInAt: latestCheckIns.get(plant.id)?.takenAt ?? null,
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
  return { today, plants: [...summaries.values()], dueToday: pick(plan.dueToday), overdue: pick(plan.overdue) };
}

export async function listPlants(ownerId: string): Promise<PlantSummary[]> {
  return (await loadPlants(ownerId)).plants;
}

export class PlantNotFoundError extends Error {
  constructor(readonly plantId: string) {
    super(`Plant not found: ${plantId}`);
    this.name = "PlantNotFoundError";
  }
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
  const [owned] = await db
    .select({ id: plants.id })
    .from(plants)
    .where(and(eq(plants.id, plantId), eq(plants.ownerId, ownerId), eq(plants.archived, false)));
  if (!owned) throw new PlantNotFoundError(plantId);

  const settings = await getOwnerSettings(ownerId);
  const day = wateredOn ?? localDateIn(now, settings.timezone);
  if (day > localDateIn(now, settings.timezone)) throw new RangeError("A Watering can't be in the future");

  await db.insert(waterings).values({ plantId, wateredOn: day }).onConflictDoNothing();
  const [watering] = await db
    .select({ id: waterings.id, plantId: waterings.plantId, wateredOn: waterings.wateredOn })
    .from(waterings)
    .where(and(eq(waterings.plantId, plantId), eq(waterings.wateredOn, day)));

  const { plants: [plant] } = await loadPlants(ownerId, { plantId, now });
  return { watering, plant };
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
