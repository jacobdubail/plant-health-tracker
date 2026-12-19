import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { CreatePlantRequest, PlantSummary } from "@/contracts/plants";
import { defaultCommonName } from "@/contracts/species";
import { db } from "./db/client";
import { checkIns, plants, species } from "./db/schema";
import { signPhotoLinks } from "./photos";

export async function listPlants(ownerId: string): Promise<PlantSummary[]> {
  const rows = await db
    .select({ plant: plants, species })
    .from(plants)
    .innerJoin(species, eq(plants.speciesId, species.id))
    .where(and(eq(plants.ownerId, ownerId), eq(plants.archived, false)))
    .orderBy(asc(plants.createdAt));
  if (rows.length === 0) return [];

  const latestPhotos = await latestPhotoByPlant(rows.map((r) => r.plant.id));
  const links = await signPhotoLinks([...latestPhotos.values()]);

  return rows.map(({ plant, species: s }) => {
    const pathname = latestPhotos.get(plant.id);
    return {
      id: plant.id,
      nickname: plant.nickname,
      archived: plant.archived,
      createdAt: plant.createdAt.toISOString(),
      species: { scientificName: s.scientificName, commonName: defaultCommonName(s) },
      photoUrl: pathname ? (links.get(pathname) ?? null) : null,
    };
  });
}

/**
 * Saves the Species (once per scientific name), the Plant, and its first Check-in.
 * The caller must already have checked that the photo belongs to the owner.
 */
export async function createPlant(ownerId: string, request: CreatePlantRequest): Promise<PlantSummary> {
  const candidate = request.species;
  const [savedSpecies] = await db
    .insert(species)
    .values({
      scientificName: candidate.scientificName,
      authorship: candidate.authorship,
      commonNames: candidate.commonNames,
      gbifId: candidate.gbifId,
      powoId: candidate.powoId,
    })
    .onConflictDoUpdate({
      target: species.scientificName,
      set: { commonNames: candidate.commonNames, gbifId: candidate.gbifId, powoId: candidate.powoId },
    })
    .returning();

  const plantId = crypto.randomUUID();
  const nickname = request.nickname || defaultCommonName(savedSpecies);
  // neon-http has no interactive transactions; batch runs both inserts atomically.
  const [[plant]] = await db.batch([
    db.insert(plants).values({ id: plantId, ownerId, nickname, speciesId: savedSpecies.id }).returning(),
    db.insert(checkIns).values({ plantId, photoPathname: request.photoPathname }),
  ]);

  const links = await signPhotoLinks([request.photoPathname]);
  return {
    id: plant.id,
    nickname: plant.nickname,
    archived: plant.archived,
    createdAt: plant.createdAt.toISOString(),
    species: { scientificName: savedSpecies.scientificName, commonName: defaultCommonName(savedSpecies) },
    photoUrl: links.get(request.photoPathname) ?? null,
  };
}

async function latestPhotoByPlant(plantIds: string[]): Promise<Map<string, string>> {
  const rows = await db
    .selectDistinctOn([checkIns.plantId], { plantId: checkIns.plantId, pathname: checkIns.photoPathname })
    .from(checkIns)
    .where(inArray(checkIns.plantId, plantIds))
    .orderBy(checkIns.plantId, desc(checkIns.takenAt));
  return new Map(rows.map((r) => [r.plantId, r.pathname]));
}
