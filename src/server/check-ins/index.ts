import "server-only";
import { healthAssessor } from "../health";
import { deletePhoto, readPhoto } from "../photos";
import { createCheckInService, type CheckInService } from "./check-in-service";
import { drizzleCheckInRepository } from "./drizzle-repository";

export function checkInService(): CheckInService {
  return createCheckInService({
    assessor: healthAssessor(),
    assessorModel: process.env.AI_GATEWAY_MODEL!,
    repository: drizzleCheckInRepository,
    photos: { read: readPhoto, remove: deletePhoto },
  });
}
