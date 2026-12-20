/**
 * Check-in History: a Plant's past Check-ins and each one's Health Assessment as it was
 * written at the time. Read-only. Dependencies are injected so tests use fakes.
 */
import type { HealthIssue, HealthStatus } from "@/contracts/health";
import { PlantNotFoundError } from "../waterings/watering-service";

export interface CheckInSummaryRecord {
  id: string;
  takenAt: Date;
  photoPathname: string;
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
  /** Short-lived signed links for private photos, keyed by pathname. */
  signPhotoLinks(pathnames: readonly string[]): Promise<Map<string, string>>;
}

export class CheckInNotFoundError extends Error {
  constructor(readonly checkInId: string) {
    super(`Check-in not found: ${checkInId}`);
    this.name = "CheckInNotFoundError";
  }
}

type WithPhoto<T> = Omit<T, "photoPathname"> & { photoUrl: string | null };

export type TimelineEntry = WithPhoto<CheckInSummaryRecord>;
export type PastCheckIn = WithPhoto<CheckInDetailRecord>;

function withPhoto<T extends { photoPathname: string }>({ photoPathname, ...rest }: T, links: Map<string, string>) {
  return { ...rest, photoUrl: links.get(photoPathname) ?? null };
}

export function createCheckInHistoryService({ repository, signPhotoLinks }: CheckInHistoryDeps) {
  return {
    /** The Plant's Check-ins oldest first, each with a signed photo link. */
    async timeline(ownerId: string, plantId: string): Promise<TimelineEntry[]> {
      const id = plantId.toLowerCase();
      if (!(await repository.isOwnedPlant(ownerId, id))) throw new PlantNotFoundError([plantId]);
      const checkIns = await repository.listCheckIns(id);
      const links = await signPhotoLinks(checkIns.map((c) => c.photoPathname));
      return checkIns.map((c) => withPhoto(c, links));
    },

    /** One past Check-in with its Health Assessment unchanged since it was written. */
    async checkIn(ownerId: string, plantId: string, checkInId: string): Promise<PastCheckIn> {
      const found = await repository.findCheckIn(ownerId, plantId.toLowerCase(), checkInId.toLowerCase());
      if (!found) throw new CheckInNotFoundError(checkInId);
      return withPhoto(found, await signPhotoLinks([found.photoPathname]));
    },
  };
}

export type CheckInHistoryService = ReturnType<typeof createCheckInHistoryService>;
