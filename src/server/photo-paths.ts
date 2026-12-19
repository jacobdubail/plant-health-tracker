/** Every photo an owner uploads lives under this prefix; uploads and reads enforce it. */
export function ownerPhotoPrefix(ownerId: string): string {
  return `photos/${ownerId}/`;
}

export function isOwnedPhoto(ownerId: string, pathname: string): boolean {
  return pathname.startsWith(ownerPhotoPrefix(ownerId)) && !pathname.split("/").some((part) => part === ".." || part === "");
}
