import { describe, expect, it } from "vitest";
import { decideOwner } from "./owner-policy";

const config = { ownerUserId: "user_owner" };

describe("decideOwner", () => {
  it("rejects a signed-out request", () => {
    expect(decideOwner(null, config)).toEqual({ kind: "signed-out" });
  });

  it("allows the configured owner", () => {
    expect(decideOwner("user_owner", config)).toEqual({ kind: "owner", ownerId: "user_owner" });
  });

  it("forbids any other signed-in user", () => {
    expect(decideOwner("user_other", config)).toEqual({ kind: "forbidden" });
  });

  it("fails closed when no owner is configured", () => {
    expect(decideOwner("user_owner", { ownerUserId: undefined })).toEqual({ kind: "forbidden" });
    expect(decideOwner("user_owner", { ownerUserId: "" })).toEqual({ kind: "forbidden" });
  });

  it("maps the owner to the configured data owner id", () => {
    expect(decideOwner("user_prod", { ownerUserId: "user_prod", ownerDataId: "user_dev" })).toEqual({
      kind: "owner",
      ownerId: "user_dev",
    });
  });

  it("still forbids other users when a data owner id is set", () => {
    expect(decideOwner("user_dev", { ownerUserId: "user_prod", ownerDataId: "user_dev" })).toEqual({
      kind: "forbidden",
    });
  });

  it("falls back to the Clerk user id when the data owner id is empty", () => {
    expect(decideOwner("user_owner", { ownerUserId: "user_owner", ownerDataId: "" })).toEqual({
      kind: "owner",
      ownerId: "user_owner",
    });
  });
});
