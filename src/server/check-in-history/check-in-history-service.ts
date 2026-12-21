/**
 * Check-in History: a Plant's past Check-ins and each one's Health Assessment as it was
 * written at the time. Read-only. Dependencies are injected so tests use fakes.
 */
import type { HealthIssue, HealthStatus } from "@/contracts/health";
import type { PhotoLinks } from "@/contracts/photos";
import type { PhotoVariantFormat } from "@/lib/photo-variants";
import { PlantNotFoundError } from "../waterings/watering-service";

export interface CheckInSummaryRecord {
  id: string;
  takenAt: Date;
  photoPathname: string;
  /** Format of the photo's resized copies; null when it has none. */
  photoVariants: PhotoVariantFormat | null;
  status: HealthStatus;
}

export interface CheckInDetailRecord extends CheckInSummaryRecord {
  plant: { id: string; nickname: string };
  summary: string;
  issues: HealthIssue[];
  comparison: string | null;
}

export interface CheckInHistoryRepository {
  /** Archived Plants count: their history stays viewable. */
  isOwnedPlant(ownerId: string, plantId: string): Promise<boolean>;
  /** Oldest first. */
  listCheckIns(plantId: string): Promise<CheckInSummaryRecord[]>;
  /** Null unless the Check-in is on that Plant and the Plant is the owner's. */
  findCheckIn(ownerId: string, plantId: string, checkInId: string): Promise<CheckInDetailRecord | null>;
}

export interface CheckInHistoryDeps {
  repository: CheckInHistoryRepository;
  /** Signed links to each photo at every size, keyed by the original's pathname. */
  signPhotos(photos: readonly { pathname: string; variants: PhotoVariantFormat | null }[]): Promise<Map<string, PhotoLinks>>;
}

export class CheckInNotFoundError extends Error {
  constructor(readonly checkInId: string) {
    super(`Check-in not found: ${checkInId}`);
    this.name = "CheckInNotFoundError";
  }
}

type WithPhoto<T> = Omit<T, "photoPathname" | "photoVariants"> & { photo: PhotoLinks };

export type TimelineEntry = WithPhoto<CheckInSummaryRecord>;
export type PastCheckIn = WithPhoto<CheckInDetailRecord>;

const stored = (c: CheckInSummaryRecord) => ({ pathname: c.photoPathname, variants: c.photoVariants });

function withPhoto<T extends CheckInSummaryRecord>(record: T, links: Map<string, PhotoLinks>): WithPhoto<T> {
  const { photoPathname, photoVariants, ...rest } = record;
  void photoVariants;
  return { ...rest, photo: links.get(photoPathname)! };
}

export function createCheckInHistoryService({ repository, signPhotos }: CheckInHistoryDeps) {
  return {
    /** The Plant's Check-ins oldest first, each with signed photo links. */
    async timeline(ownerId: string, plantId: string): Promise<TimelineEntry[]> {
      const id = plantId.toLowerCase();
      if (!(await repository.isOwnedPlant(ownerId, id))) throw new PlantNotFoundError([plantId]);
      const checkIns = await repository.listCheckIns(id);
      const links = await signPhotos(checkIns.map(stored));
      return checkIns.map((c) => withPhoto(c, links));
    },

    /** One past Check-in with its Health Assessment unchanged since it was written. */
    async checkIn(ownerId: string, plantId: string, checkInId: string): Promise<PastCheckIn> {
      const found = await repository.findCheckIn(ownerId, plantId.toLowerCase(), checkInId.toLowerCase());
      if (!found) throw new CheckInNotFoundError(checkInId);
      return withPhoto(found, await signPhotos([stored(found)]));
    },
  };
}

export type CheckInHistoryService = ReturnType<typeof createCheckInHistoryService>;
