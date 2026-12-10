import { beforeEach, describe, expect, it } from "vitest";

import {
  createGroup,
  getGroupById,
  getGroupWithMembership,
} from "@/app/lib/groups";
import { createMembership } from "@/app/lib/memberships";
import { resetDb } from "@/test/helpers";
import { createTestUsers, UUID_V4_REGEX } from "@/test/fixtures";

describe("groups queries", () => {
  beforeEach(resetDb);

  it("creates and reads back a group", async () => {
    const [created_user] = await createTestUsers(1);
    const created = await createGroup({
      name: "new_group",
      description: "test description",
      submissionWindowDays: 2,
      votingWindowDays: 2,
      createdBy: created_user.userId,
    });

    expect(created.groupId).toMatch(UUID_V4_REGEX);
    expect(created.createdAt).toBeTruthy();

    const found = await getGroupById(created.groupId);
    expect(found).toMatchObject({
      name: "new_group",
      description: "test description",
    });
  });

  it("returns undefined for a missing group", async () => {
    expect(await getGroupById("non-existent-id")).toBeUndefined();
  });

  it("reports membership state for a group", async () => {
    const [member, outsider] = await createTestUsers(2);
    const created = await createGroup({
      name: "member_group",
      description: "test description",
      submissionWindowDays: 2,
      votingWindowDays: 2,
      createdBy: member.userId,
    });
    await createMembership({
      groupId: created.groupId,
      userId: member.userId,
    });

    expect(
      await getGroupWithMembership(created.groupId, member.userId),
    ).toMatchObject({ group: { groupId: created.groupId }, isMember: true });
    expect(
      await getGroupWithMembership(created.groupId, outsider.userId),
    ).toMatchObject({ group: { groupId: created.groupId }, isMember: false });
    expect(
      await getGroupWithMembership("non-existent-id", member.userId),
    ).toBeUndefined();
  });

  it("enforces greater than 0 for windows", async () => {
    const [created_user] = await createTestUsers(1);
    await expect(
      createGroup({
        name: "invalid_group",
        description: "Invalid",
        submissionWindowDays: 0,
        votingWindowDays: 2,
        createdBy: created_user.userId,
      }),
    ).rejects.toThrow();
    await expect(
      createGroup({
        name: "invalid_group_2",
        description: "Invalid",
        submissionWindowDays: 2,
        votingWindowDays: 0,
        createdBy: created_user.userId,
      }),
    ).rejects.toThrow();
  });

  it("enforces created by real user", async () => {
    await expect(
      createGroup({
        name: "invalid_user_group",
        description: "Invalid",
        submissionWindowDays: 2,
        votingWindowDays: 2,
        createdBy: "non-existent-id",
      }),
    ).rejects.toThrow();
  });
});
