import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import * as schema from "./schema";
import { getRankingByRoundAndUser, saveRanking } from "./rankings";

vi.mock("./db", () => ({ getDb: vi.fn() }));
import { getDb } from "./db";

const client = createClient({ url: ":memory:" });
const db = drizzle(client, { schema });
const roundId = "a825e838-94ab-4b52-bf4a-abdd267d405b";

beforeAll(async () => {
  await migrate(db, { migrationsFolder: "./drizzle" });
  vi.mocked(getDb).mockResolvedValue(db);
  await db.insert(schema.users).values([
    {
      userId: "alice",
      username: "alice",
      displayName: "Alice",
      passwordHash: "hash",
    },
    {
      userId: "bob",
      username: "bob",
      displayName: "Bob",
      passwordHash: "hash",
    },
  ]);
  await db.insert(schema.groups).values({
    groupId: "group-1",
    name: "Music",
    description: "Our music",
    createdBy: "alice",
    submissionWindowDays: 2,
    votingWindowDays: 3,
  });
  await db.insert(schema.rounds).values([
    {
      roundId,
      groupId: "group-1",
      name: "Round one",
      description: "Favourite tracks",
      roundNumber: 1,
      submissionDeadline: "2099-01-01",
      votingDeadline: "2099-01-03",
    },
    {
      roundId: "other-round",
      groupId: "group-1",
      name: "Round two",
      description: "More tracks",
      roundNumber: 2,
      submissionDeadline: "2099-02-01",
      votingDeadline: "2099-02-03",
    },
  ]);
  await db.insert(schema.songSubmissions).values([
    {
      submissionId: "sub-1",
      roundId,
      userId: "alice",
      songUrl: "https://soundcloud.com/artist/one",
    },
    {
      submissionId: "sub-2",
      roundId,
      userId: "bob",
      songUrl: "https://soundcloud.com/artist/two",
    },
  ]);
});

afterAll(() => client.close());

it("returns an empty ranking before a user saves one", async () => {
  expect(await getRankingByRoundAndUser(roundId, "alice")).toEqual([]);
});

it("saves a ranking and returns submission ids in rank order", async () => {
  await saveRanking({
    roundId,
    userId: "alice",
    submissionIds: ["sub-2", "sub-1"],
  });

  expect(await getRankingByRoundAndUser(roundId, "alice")).toEqual([
    "sub-2",
    "sub-1",
  ]);
});

it("replaces a previous ranking instead of appending to it", async () => {
  await saveRanking({
    roundId,
    userId: "alice",
    submissionIds: ["sub-1", "sub-2"],
  });

  expect(await getRankingByRoundAndUser(roundId, "alice")).toEqual([
    "sub-1",
    "sub-2",
  ]);
});

it("keeps rankings separate per user and per round", async () => {
  await saveRanking({
    roundId,
    userId: "bob",
    submissionIds: ["sub-1", "sub-2"],
  });
  await saveRanking({
    roundId: "other-round",
    userId: "alice",
    submissionIds: ["sub-1"],
  });

  expect(await getRankingByRoundAndUser(roundId, "bob")).toEqual([
    "sub-1",
    "sub-2",
  ]);
  expect(await getRankingByRoundAndUser("other-round", "alice")).toEqual([
    "sub-1",
  ]);
});

it("clears a ranking when saving an empty list", async () => {
  await saveRanking({ roundId, userId: "alice", submissionIds: [] });

  expect(await getRankingByRoundAndUser(roundId, "alice")).toEqual([]);
});
