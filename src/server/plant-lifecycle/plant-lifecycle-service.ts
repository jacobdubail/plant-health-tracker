/**
 * Plant Lifecycle: archiving a Plant that died or was given away, undoing that, and the
 * one way to lose a Plant's history for good. Dependencies are injected so tests use fakes.
 */
import { isOwnedPhoto } from "../photo-paths";
import { PlantNotFoundError } from "../waterings/watering-service";

export interface DeletablePlant {
  nickname: string;
  archived: boolean;
  /** Its Check-in photos, the only Blob objects a Plant owns, minus any another Plant's Check-in also uses. */
  photoPathnames: string[];
}

export interface PlantLifecycleRepository {
  /** Sets the flag on the owner's Plant; false when the owner has no such Plant. */
  setArchived(ownerId: string, plantId: string, archived: boolean): Promise<boolean>;
  loadForDelete(ownerId: string, plantId: string): Promise<DeletablePlant | null>;
  /** Deletes the owner's Archived Plant; its records go with it by cascade. False when nothing matched. */
  deleteArchivedPlant(ownerId: string, plantId: string): Promise<boolean>;
}

export interface PlantLifecycleDeps {
  repository: PlantLifecycleRepository;
  deletePhotos(pathnames: string[]): Promise<void>;
}

/** Only an Archived Plant can be deleted, so history is never lost in one step. */
export class PlantNotArchivedError extends Error {
  constructor(readonly plantId: string) {
    super(`Archive the Plant before deleting it: ${plantId}`);
    this.name = "PlantNotArchivedError";
  }
}

export class DeleteNotConfirmedError extends Error {
  constructor() {
    super("Type the Plant's nickname to confirm deleting it");
    this.name = "DeleteNotConfirmedError";
  }
}

export function createPlantLifecycleService({ repository, deletePhotos }: PlantLifecycleDeps) {
  async function setArchived(ownerId: string, plantId: string, archived: boolean) {
    if (!(await repository.setArchived(ownerId, plantId.toLowerCase(), archived))) throw new PlantNotFoundError([plantId]);
  }

  return {
    /** Takes the Plant out of the Today view, schedules and reminders; its history stays. Idempotent. */
    archive: (ownerId: string, plantId: string) => setArchived(ownerId, plantId, true),

    /** Puts the Plant back on the schedule. Idempotent. */
    unarchive: (ownerId: string, plantId: string) => setArchived(ownerId, plantId, false),

    /**
     * Deletes an Archived Plant, its records and its photos once `confirmNickname` matches.
     * Photos go first: if that fails, nothing in the database has changed and a retry
     * finishes the job (deleting a missing photo is a no-op).
     */
    async deletePermanently(ownerId: string, plantId: string, confirmNickname: string): Promise<{ photosDeleted: number }> {
      const id = plantId.toLowerCase();
      const plant = await repository.loadForDelete(ownerId, id);
      if (!plant) throw new PlantNotFoundError([plantId]);
      if (!plant.archived) throw new PlantNotArchivedError(plantId);
      if (confirmNickname.trim() !== plant.nickname.trim()) throw new DeleteNotConfirmedError();

      // Never delete outside the owner's photo folder, whatever the row says.
      const photos = [...new Set(plant.photoPathnames)].filter((p) => isOwnedPhoto(ownerId, p));
      if (photos.length > 0) await deletePhotos(photos);
      if (!(await repository.deleteArchivedPlant(ownerId, id))) throw new PlantNotFoundError([plantId]);
      return { photosDeleted: photos.length };
    },
  };
}

export type PlantLifecycleService = ReturnType<typeof createPlantLifecycleService>;
