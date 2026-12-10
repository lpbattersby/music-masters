import { afterAll, beforeAll, expect, it, vi } from "vitest";
import * as schema from "./schema";
import {
  getSongSubmissionByRoundAndUrl,
  getSongSubmissionByRoundAndUser,
  upsertSongSubmission,
} from "./submissions";
import { setupInMemoryDb } from "@/test/db";
import { TEST_ROUND_ID } from "@/test/factories";

vi.mock("./db", () => ({ getDb: vi.fn() }));

const { client, db } = await setupInMemoryDb();
const roundId = TEST_ROUND_ID;

beforeAll(async () => {
  await db.insert(schema.users).values({
    userId: "owner",
    username: "alice",
    displayName: "Alice",
    passwordHash: "hash",
  });
  await db.insert(schema.groups).values({
    groupId: "group-1",
    name: "Music",
    createdBy: "owner",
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
      roundId: "round-2",
      groupId: "group-1",
      name: "Round two",
      description: "More tracks",
      roundNumber: 2,
      submissionDeadline: "2099-02-01",
      votingDeadline: "2099-02-03",
    },
  ]);
});

afterAll(() => client.close());

it("replaces a user's song for the same round without creating another row", async () => {
  const first = await upsertSongSubmission({
    roundId,
    userId: "owner",
    songUrl: "https://soundcloud.com/artist/first",
  });
  const replacement = await upsertSongSubmission({
    roundId,
    userId: "owner",
    songUrl: "https://soundcloud.com/artist/replacement",
  });

  expect(replacement.submissionId).toBe(first.submissionId);
  expect(await getSongSubmissionByRoundAndUser(roundId, "owner")).toMatchObject(
    {
      submissionId: first.submissionId,
      songUrl: "https://soundcloud.com/artist/replacement",
    },
  );
});

it("finds a submission by round and song URL", async () => {
  await upsertSongSubmission({
    roundId,
    userId: "owner",
    songUrl: "https://soundcloud.com/artist/duplicate",
  });

  expect(
    await getSongSubmissionByRoundAndUrl(
      roundId,
      "https://soundcloud.com/artist/duplicate",
    ),
  ).toMatchObject({
    userId: "owner",
    songUrl: "https://soundcloud.com/artist/duplicate",
  });
  expect(
    await getSongSubmissionByRoundAndUrl(
      roundId,
      "https://soundcloud.com/artist/other",
    ),
  ).toBeUndefined();
  expect(
    await getSongSubmissionByRoundAndUrl(
      "round-2",
      "https://soundcloud.com/artist/duplicate",
    ),
  ).toBeUndefined();
});

it("allows a user to submit once in each round", async () => {
  const otherRound = await upsertSongSubmission({
    roundId: "round-2",
    userId: "owner",
    songUrl: "https://soundcloud.com/artist/second-round",
  });

  expect(otherRound.roundId).toBe("round-2");
  expect(await getSongSubmissionByRoundAndUser("round-2", "owner")).toEqual(
    otherRound,
  );
  await expect(
    getSongSubmissionByRoundAndUser(roundId, "another-user"),
  ).resolves.toBeUndefined();
});
