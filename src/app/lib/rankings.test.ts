import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as schema from "./schema";
import {
  getRankingByRoundAndUser,
  getResultsByRoundId,
  getRoundChooser,
  getVotesByRoundId,
  getVotersByRoundId,
  saveRanking,
} from "./rankings";
import { setupInMemoryDb } from "@/test/db";
import { TEST_ROUND_ID } from "@/test/factories";

vi.mock("./db", () => ({ getDb: vi.fn() }));

const { client, db } = await setupInMemoryDb();
const roundId = TEST_ROUND_ID;

const userRow = (userId: string) => ({
  userId,
  username: userId,
  displayName: userId.charAt(0).toUpperCase() + userId.slice(1),
  passwordHash: "hash",
});

const roundRow = (
  roundId: string,
  roundNumber: number,
  name: string,
  description: string,
  month: number,
) => ({
  roundId,
  groupId: "group-1",
  name,
  description,
  roundNumber,
  submissionDeadline: `2099-${month}-01`,
  votingDeadline: `2099-${month}-03`,
});

const submissionRow = (
  submissionId: string,
  roundId: string,
  userId: string,
  slug: string,
) => ({
  submissionId,
  roundId,
  userId,
  songUrl: `https://soundcloud.com/artist/${slug}`,
});

beforeAll(async () => {
  await db.insert(schema.users).values([userRow("alice"), userRow("bob")]);
  await db.insert(schema.groups).values({
    groupId: "group-1",
    name: "Music",
    description: "Our music",
    createdBy: "alice",
    submissionWindowDays: 2,
    votingWindowDays: 3,
  });
  await db
    .insert(schema.rounds)
    .values([
      roundRow(roundId, 1, "Round one", "Favourite tracks", 1),
      roundRow("other-round", 2, "Round two", "More tracks", 2),
    ]);
  await db
    .insert(schema.songSubmissions)
    .values([
      submissionRow("sub-1", roundId, "alice", "one"),
      submissionRow("sub-2", roundId, "bob", "two"),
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
    await db
      .insert(schema.users)
      .values(["carol", "dave", "erin", "frank"].map(userRow));
    await db
      .insert(schema.rounds)
      .values([
        roundRow(resultsRoundId, 3, "Results round", "Ranked results", 3),
        roundRow(tieRoundId, 4, "Tie round", "Tie broken by submission id", 4),
        roundRow(unrankedRoundId, 5, "Unranked round", "No rankings", 5),
      ]);
    await db
      .insert(schema.songSubmissions)
      .values([
        submissionRow("sub-a", resultsRoundId, "carol", "a"),
        submissionRow("sub-b", resultsRoundId, "bob", "b"),
        submissionRow("sub-c", resultsRoundId, "dave", "c"),
        submissionRow("sub-d", resultsRoundId, "alice", "d"),
        submissionRow("sub-e", resultsRoundId, "erin", "e"),
        submissionRow("sub-f", resultsRoundId, "frank", "f"),
        submissionRow("sub-u", unrankedRoundId, "carol", "u"),
        submissionRow("sub-x", tieRoundId, "alice", "x"),
        submissionRow("sub-y", tieRoundId, "bob", "y"),
        submissionRow("sub-p", tieRoundId, "carol", "p"),
        submissionRow("sub-q", tieRoundId, "dave", "q"),
      ]);
    await db.insert(schema.songRankings).values(
      [
        [
          resultsRoundId,
          "carol",
          [
            ["sub-c", 1],
            ["sub-a", 2],
            ["sub-e", 3],
          ],
        ],
        [
          resultsRoundId,
          "bob",
          [
            ["sub-c", 1],
            ["sub-a", 2],
            ["sub-e", 3],
          ],
        ],
        [
          resultsRoundId,
          "dave",
          [
            ["sub-a", 1],
            ["sub-b", 2],
          ],
        ],
        [
          resultsRoundId,
          "erin",
          [
            ["sub-a", 1],
            ["sub-b", 2],
          ],
        ],
        [
          resultsRoundId,
          "alice",
          [
            ["sub-b", 1],
            ["sub-d", 2],
          ],
        ],
        [
          tieRoundId,
          "erin",
          [
            ["sub-x", 1],
            ["sub-y", 2],
          ],
        ],
        [
          tieRoundId,
          "frank",
          [
            ["sub-y", 1],
            ["sub-x", 2],
          ],
        ],
        [tieRoundId, "alice", [["sub-q", 1]]],
        [tieRoundId, "bob", [["sub-q", 1]]],
        [tieRoundId, "dave", [["sub-p", 1]]],
      ].flatMap(([roundId, userId, ranks]) =>
        (ranks as [string, number][]).map(([submissionId, rank]) => ({
          submissionId,
          roundId: roundId as string,
          userId: userId as string,
          rank,
        })),
      ),
    );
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
      { userId: "erin", displayName: "Erin", avatar: null, rank: 1 },
      { userId: "frank", displayName: "Frank", avatar: null, rank: 2 },
    ]);
    expect(votes.get("sub-y")).toEqual([
      { userId: "frank", displayName: "Frank", avatar: null, rank: 1 },
      { userId: "erin", displayName: "Erin", avatar: null, rank: 2 },
    ]);
  });

  it("returns distinct voters for a round", async () => {
    const voters = await getVotersByRoundId(tieRoundId);

    expect(voters.map((voter) => voter.userId)).toEqual([
      "alice",
      "bob",
      "dave",
      "erin",
      "frank",
    ]);
    expect(voters[3]).toEqual({
      userId: "erin",
      displayName: "Erin",
      avatar: null,
    });
  });

  it("returns no voters for a round without rankings", async () => {
    expect(await getVotersByRoundId(unrankedRoundId)).toEqual([]);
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
