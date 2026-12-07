import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import * as schema from "./schema";
import {
  getRankingByRoundAndUser,
  getResultsByRoundId,
  getRoundChooser,
  getVotesByRoundId,
  saveRanking,
} from "./rankings";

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

describe("results", () => {
  const resultsRoundId = "results-round";
  const unrankedRoundId = "unranked-round";
  const tieRoundId = "tie-round";

  beforeAll(async () => {
    await db.insert(schema.users).values([
      {
        userId: "carol",
        username: "carol",
        displayName: "Carol",
        passwordHash: "hash",
      },
      {
        userId: "dave",
        username: "dave",
        displayName: "Dave",
        passwordHash: "hash",
      },
      {
        userId: "erin",
        username: "erin",
        displayName: "Erin",
        passwordHash: "hash",
      },
      {
        userId: "frank",
        username: "frank",
        displayName: "Frank",
        passwordHash: "hash",
      },
    ]);
    await db.insert(schema.rounds).values([
      {
        roundId: resultsRoundId,
        groupId: "group-1",
        name: "Results round",
        description: "Ranked results",
        roundNumber: 3,
        submissionDeadline: "2099-03-01",
        votingDeadline: "2099-03-03",
      },
      {
        roundId: tieRoundId,
        groupId: "group-1",
        name: "Tie round",
        description: "Tie broken by submission id",
        roundNumber: 4,
        submissionDeadline: "2099-04-01",
        votingDeadline: "2099-04-03",
      },
      {
        roundId: unrankedRoundId,
        groupId: "group-1",
        name: "Unranked round",
        description: "No rankings",
        roundNumber: 5,
        submissionDeadline: "2099-05-01",
        votingDeadline: "2099-05-03",
      },
    ]);
    await db.insert(schema.songSubmissions).values([
      {
        submissionId: "sub-a",
        roundId: resultsRoundId,
        userId: "carol",
        songUrl: "https://soundcloud.com/artist/a",
      },
      {
        submissionId: "sub-b",
        roundId: resultsRoundId,
        userId: "bob",
        songUrl: "https://soundcloud.com/artist/b",
      },
      {
        submissionId: "sub-c",
        roundId: resultsRoundId,
        userId: "dave",
        songUrl: "https://soundcloud.com/artist/c",
      },
      {
        submissionId: "sub-d",
        roundId: resultsRoundId,
        userId: "alice",
        songUrl: "https://soundcloud.com/artist/d",
      },
      {
        submissionId: "sub-e",
        roundId: resultsRoundId,
        userId: "erin",
        songUrl: "https://soundcloud.com/artist/e",
      },
      {
        submissionId: "sub-f",
        roundId: resultsRoundId,
        userId: "frank",
        songUrl: "https://soundcloud.com/artist/f",
      },
      {
        submissionId: "sub-u",
        roundId: unrankedRoundId,
        userId: "carol",
        songUrl: "https://soundcloud.com/artist/u",
      },
      {
        submissionId: "sub-x",
        roundId: tieRoundId,
        userId: "alice",
        songUrl: "https://soundcloud.com/artist/x",
      },
      {
        submissionId: "sub-y",
        roundId: tieRoundId,
        userId: "bob",
        songUrl: "https://soundcloud.com/artist/y",
      },
      {
        submissionId: "sub-p",
        roundId: tieRoundId,
        userId: "carol",
        songUrl: "https://soundcloud.com/artist/p",
      },
      {
        submissionId: "sub-q",
        roundId: tieRoundId,
        userId: "dave",
        songUrl: "https://soundcloud.com/artist/q",
      },
    ]);
    await db.insert(schema.songRankings).values([
      {
        submissionId: "sub-c",
        roundId: resultsRoundId,
        userId: "carol",
        rank: 1,
      },
      {
        submissionId: "sub-a",
        roundId: resultsRoundId,
        userId: "carol",
        rank: 2,
      },
      {
        submissionId: "sub-e",
        roundId: resultsRoundId,
        userId: "carol",
        rank: 3,
      },
      {
        submissionId: "sub-c",
        roundId: resultsRoundId,
        userId: "bob",
        rank: 1,
      },
      {
        submissionId: "sub-a",
        roundId: resultsRoundId,
        userId: "bob",
        rank: 2,
      },
      {
        submissionId: "sub-e",
        roundId: resultsRoundId,
        userId: "bob",
        rank: 3,
      },
      {
        submissionId: "sub-a",
        roundId: resultsRoundId,
        userId: "dave",
        rank: 1,
      },
      {
        submissionId: "sub-b",
        roundId: resultsRoundId,
        userId: "dave",
        rank: 2,
      },
      {
        submissionId: "sub-a",
        roundId: resultsRoundId,
        userId: "erin",
        rank: 1,
      },
      {
        submissionId: "sub-b",
        roundId: resultsRoundId,
        userId: "erin",
        rank: 2,
      },
      {
        submissionId: "sub-b",
        roundId: resultsRoundId,
        userId: "alice",
        rank: 1,
      },
      {
        submissionId: "sub-d",
        roundId: resultsRoundId,
        userId: "alice",
        rank: 2,
      },
      {
        submissionId: "sub-x",
        roundId: tieRoundId,
        userId: "erin",
        rank: 1,
      },
      {
        submissionId: "sub-y",
        roundId: tieRoundId,
        userId: "erin",
        rank: 2,
      },
      {
        submissionId: "sub-y",
        roundId: tieRoundId,
        userId: "frank",
        rank: 1,
      },
      {
        submissionId: "sub-x",
        roundId: tieRoundId,
        userId: "frank",
        rank: 2,
      },
      {
        submissionId: "sub-q",
        roundId: tieRoundId,
        userId: "alice",
        rank: 1,
      },
      {
        submissionId: "sub-q",
        roundId: tieRoundId,
        userId: "bob",
        rank: 1,
      },
      {
        submissionId: "sub-p",
        roundId: tieRoundId,
        userId: "dave",
        rank: 1,
      },
    ]);
  });

  it("ranks submissions by points and keeps unranked ones last", async () => {
    const results = await getResultsByRoundId(resultsRoundId);

    expect(results.map((result) => result.submissionId)).toEqual([
      "sub-a",
      "sub-c",
      "sub-b",
      "sub-e",
      "sub-d",
      "sub-f",
    ]);
    expect(results[0]).toMatchObject({
      userId: "carol",
      displayName: "Carol",
      songUrl: "https://soundcloud.com/artist/a",
      points: 8,
      voteCount: 4,
    });
    expect(results[1].points).toBe(6);
    expect(results[2].points).toBe(4);
    expect(results[5]).toMatchObject({
      userId: "frank",
      points: 0,
      voteCount: 0,
    });
  });

  it("breaks a points tie by submission id", async () => {
    const results = await getResultsByRoundId(tieRoundId);

    expect(results.map((result) => result.submissionId)).toEqual([
      "sub-x",
      "sub-y",
      "sub-q",
      "sub-p",
    ]);
    expect(results[0].points).toBe(3);
    expect(results[1].points).toBe(3);
  });

  it("returns zero points for a round without rankings", async () => {
    const results = await getResultsByRoundId(unrankedRoundId);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      submissionId: "sub-u",
      points: 0,
      voteCount: 0,
    });
  });

  it("groups votes by submission in rank order", async () => {
    const votes = await getVotesByRoundId(tieRoundId);

    expect(votes.get("sub-x")).toEqual([
      { userId: "erin", displayName: "Erin", rank: 1 },
      { userId: "frank", displayName: "Frank", rank: 2 },
    ]);
    expect(votes.get("sub-y")).toEqual([
      { userId: "frank", displayName: "Frank", rank: 1 },
      { userId: "erin", displayName: "Erin", rank: 2 },
    ]);
  });

  it("returns no votes for a round without rankings", async () => {
    const votes = await getVotesByRoundId(unrankedRoundId);

    expect(votes.size).toBe(0);
  });

  it("returns an empty list for a round without submissions", async () => {
    expect(await getResultsByRoundId("other-round")).toEqual([]);
  });

  it("picks the winning submitter as the round chooser", async () => {
    expect(await getRoundChooser("group-1", resultsRoundId)).toBe("carol");
  });

  it("falls back to the group creator when a round has no rankings", async () => {
    expect(await getRoundChooser("group-1", unrankedRoundId)).toBe("alice");
  });
});
