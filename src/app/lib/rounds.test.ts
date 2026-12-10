import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as schema from "./schema";
import {
  createRound,
  getLatestRoundByGroupId,
  getLatestRoundsByGroupIds,
  getRoundForUser,
} from "./rounds";
import { setupInMemoryDb } from "@/test/db";

vi.mock("./db", () => ({ getDb: vi.fn() }));

const { client, db } = await setupInMemoryDb();

beforeAll(async () => {
  await db.insert(schema.users).values({
    userId: "owner",
    username: "alice",
    displayName: "Alice",
    passwordHash: "hash",
  });
  await db.insert(schema.groups).values(
    ["group-a", "group-b"].map((groupId) => ({
      groupId,
      name: groupId,
      description: "Music",
      createdBy: "owner",
      submissionWindowDays: 2,
      votingWindowDays: 3,
    })),
  );
});

afterAll(() => client.close());

it("returns the group ID and generates consecutive numbers independently per group", async () => {
  const input = {
    name: "Round",
    description: "Favourite tracks",
    submissionDeadline: "2099-01-01",
    votingDeadline: "2099-01-03",
  };
  const first = await createRound({ ...input, groupId: "group-a" });
  const second = await createRound({ ...input, groupId: "group-a" });
  const other = await createRound({ ...input, groupId: "group-b" });

  expect(first).toMatchObject({ groupId: "group-a", roundNumber: 1 });
  expect(second).toMatchObject({ groupId: "group-a", roundNumber: 2 });
  expect(other).toMatchObject({ groupId: "group-b", roundNumber: 1 });
  expect(first.roundId).toBeTruthy();
});

it("returns only the latest round for each requested group", async () => {
  const groupIds = ["latest-a", "latest-b"];
  await db.insert(schema.groups).values(
    groupIds.map((groupId) => ({
      groupId,
      name: groupId,
      description: "Music",
      createdBy: "owner",
      submissionWindowDays: 2,
      votingWindowDays: 3,
    })),
  );

  const input = {
    description: "Favourite tracks",
    submissionDeadline: "2099-01-01",
    votingDeadline: "2099-01-03",
  };
  await createRound({ ...input, groupId: "latest-a", name: "Earlier round" });
  await createRound({ ...input, groupId: "latest-a", name: "Latest round" });
  await createRound({ ...input, groupId: "latest-b", name: "Only round" });

  const latestRounds = await getLatestRoundsByGroupIds([
    ...groupIds,
    "no-rounds",
  ]);

  expect(latestRounds).toHaveLength(2);
  expect(latestRounds).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        groupId: "latest-a",
        name: "Latest round",
        roundNumber: 2,
      }),
      expect.objectContaining({
        groupId: "latest-b",
        name: "Only round",
        roundNumber: 1,
      }),
    ]),
  );
  await expect(getLatestRoundsByGroupIds([])).resolves.toEqual([]);
});

describe("getRoundForUser", () => {
  const input = {
    name: "Round",
    description: "Favourite tracks",
    submissionDeadline: "2099-01-01",
    votingDeadline: "2099-01-03",
  };

  beforeAll(async () => {
    await db.insert(schema.users).values({
      userId: "stranger",
      username: "stranger",
      displayName: "Stranger",
      passwordHash: "hash",
    });
    await db.insert(schema.memberships).values({
      groupId: "group-a",
      userId: "owner",
    });
  });

  it("returns the round for a group member", async () => {
    const round = await createRound({ ...input, groupId: "group-a" });

    await expect(
      getRoundForUser(round.roundId, "owner"),
    ).resolves.toMatchObject({
      roundId: round.roundId,
      groupId: "group-a",
    });
  });

  it("returns undefined for a non-member or a missing round", async () => {
    const round = await createRound({ ...input, groupId: "group-a" });

    await expect(
      getRoundForUser(round.roundId, "stranger"),
    ).resolves.toBeUndefined();
    await expect(
      getRoundForUser("missing-round", "owner"),
    ).resolves.toBeUndefined();
  });
});

describe("getLatestRoundByGroupId", () => {
  const input = {
    description: "Favourite tracks",
    submissionDeadline: "2099-01-01",
    votingDeadline: "2099-01-03",
  };

  beforeAll(async () => {
    await db.insert(schema.groups).values({
      groupId: "latest-c",
      name: "latest-c",
      description: "Music",
      createdBy: "owner",
      submissionWindowDays: 2,
      votingWindowDays: 3,
    });
  });

  it("returns the highest-numbered round for the group", async () => {
    await createRound({ ...input, groupId: "latest-c", name: "Earlier round" });
    const latest = await createRound({
      ...input,
      groupId: "latest-c",
      name: "Latest round",
    });

    await expect(getLatestRoundByGroupId("latest-c")).resolves.toMatchObject({
      roundId: latest.roundId,
      name: "Latest round",
      roundNumber: 2,
    });
  });

  it("returns undefined for a group without rounds", async () => {
    await expect(getLatestRoundByGroupId("no-rounds")).resolves.toBeUndefined();
  });
});
