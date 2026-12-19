import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { PlantSummary } from "@/contracts/plants";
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

async function latestPhotoByPlant(plantIds: string[]): Promise<Map<string, string>> {
  const rows = await db
    .selectDistinctOn([checkIns.plantId], { plantId: checkIns.plantId, pathname: checkIns.photoPathname })
    .from(checkIns)
    .where(inArray(checkIns.plantId, plantIds))
    .orderBy(checkIns.plantId, desc(checkIns.takenAt));
  return new Map(rows.map((r) => [r.plantId, r.pathname]));
}
