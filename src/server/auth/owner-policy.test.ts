import { describe, expect, it } from "vitest";
import { decideOwner } from "./owner-policy";

describe("decideOwner", () => {
  it("rejects a signed-out request", () => {
    expect(decideOwner(null, "user_owner")).toEqual({ kind: "signed-out" });
  });

  it("allows the configured owner", () => {
    expect(decideOwner("user_owner", "user_owner")).toEqual({ kind: "owner", ownerId: "user_owner" });
  });

  it("forbids any other signed-in user", () => {
    expect(decideOwner("user_other", "user_owner")).toEqual({ kind: "forbidden" });
  });

  it("fails closed when no owner is configured", () => {
    expect(decideOwner("user_owner", undefined)).toEqual({ kind: "forbidden" });
    expect(decideOwner("user_owner", "")).toEqual({ kind: "forbidden" });
  });
});
