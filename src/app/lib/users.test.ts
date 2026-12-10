import { beforeEach, describe, expect, it } from "vitest";

import { createUser, getUserByUsername } from "@/app/lib/users";
import { resetDb } from "@/test/helpers";
import { UUID_V4_REGEX } from "@/test/fixtures";

describe("users queries", () => {
  beforeEach(resetDb);

  it("creates and reads back a user", async () => {
    const created = await createUser({
      username: "ada_username",
      displayName: "Ada",
      password: "password",
    });

    expect(created.userId).toMatch(UUID_V4_REGEX);
    expect(created.createdAt).toBeTruthy();

    const found = await getUserByUsername("ada_username");
    expect(found).toMatchObject({
      username: "ada_username",
      displayName: "Ada",
    });
  });

  it("returns undefined for a missing user", async () => {
    expect(await getUserByUsername("non_existent_username")).toBeUndefined();
  });

  it("enforces unique usernames", async () => {
    await createUser({
      username: "dup_username",
      displayName: "One",
      password: "password",
    });
    await expect(
      createUser({
        username: "dup_username",
        displayName: "Two",
        password: "password",
      }),
    ).rejects.toThrow();
  });
});
