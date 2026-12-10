import { beforeEach, expect, it, vi } from "vitest";
import { submitSongAction } from "./submissions";
import { getCurrentUser } from "@/app/lib/auth/dal";
import { getRoundForUser } from "@/app/lib/rounds";
import {
  getSongSubmissionByRoundAndUrl,
  upsertSongSubmission,
} from "@/app/lib/submissions";
import {
  makeForm,
  makeUser,
  TEST_GROUP_ID,
  TEST_ROUND_ID,
} from "@/test/factories";

vi.mock("@/app/lib/auth/dal", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/app/lib/rounds", () => ({ getRoundForUser: vi.fn() }));
vi.mock("@/app/lib/submissions", () => ({
  getSongSubmissionByRoundAndUrl: vi.fn(),
  upsertSongSubmission: vi.fn(),
}));
vi.mock("next/navigation", async () => import("@/test/next-navigation"));

const user = makeUser();
const round = {
  roundId: TEST_ROUND_ID,
  groupId: TEST_GROUP_ID,
  name: "Round one",
  description: "Favourite tracks",
  roundNumber: 1,
  submissionDeadline: "2099-01-01",
  votingDeadline: "2099-01-03",
  createdAt: "2025-01-01T00:00:00.000Z",
};
const form = (songUrl = "https://soundcloud.com/artist/song") =>
  makeForm({ roundId: round.roundId, songUrl });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getCurrentUser).mockResolvedValue(user);
  vi.mocked(getRoundForUser).mockResolvedValue(round);
});

it("saves the signed-in member's song and redirects to the group", async () => {
  await expect(submitSongAction(undefined, form())).rejects.toThrow(
    `redirect:/groups/${round.groupId}`,
  );
  expect(upsertSongSubmission).toHaveBeenCalledWith({
    roundId: round.roundId,
    userId: user.userId,
    songUrl: "https://soundcloud.com/artist/song",
  });
});

it.each([
  "not a URL",
  "https://example.com/song",
  "http://soundcloud.com/artist/song",
])("rejects an invalid SoundCloud URL: %s", async (songUrl) => {
  expect(await submitSongAction(undefined, form(songUrl))).toHaveProperty(
    "errors.songUrl",
  );
  expect(upsertSongSubmission).not.toHaveBeenCalled();
});

it("rejects a song another member already submitted in the round", async () => {
  vi.mocked(getSongSubmissionByRoundAndUrl).mockResolvedValue({
    submissionId: "submission-1",
    userId: "other-user",
    roundId: round.roundId,
    songUrl: "https://soundcloud.com/artist/song",
  });

  expect(await submitSongAction(undefined, form())).toEqual({
    errors: { songUrl: ["This song has already been chosen."] },
  });
  expect(upsertSongSubmission).not.toHaveBeenCalled();
});

it("allows a member to resubmit their own song", async () => {
  vi.mocked(getSongSubmissionByRoundAndUrl).mockResolvedValue({
    submissionId: "submission-1",
    userId: user.userId,
    roundId: round.roundId,
    songUrl: "https://soundcloud.com/artist/song",
  });

  await expect(submitSongAction(undefined, form())).rejects.toThrow(
    `redirect:/groups/${round.groupId}`,
  );
  expect(upsertSongSubmission).toHaveBeenCalledOnce();
});

it("rejects submissions after the deadline", async () => {
  vi.mocked(getRoundForUser).mockResolvedValue({
    ...round,
    submissionDeadline: "2000-01-01",
  });

  expect(await submitSongAction(undefined, form())).toHaveProperty(
    "errors.songUrl",
  );
  expect(upsertSongSubmission).not.toHaveBeenCalled();
});

it("does not save a submission for a round the user cannot access", async () => {
  vi.mocked(getRoundForUser).mockResolvedValue(undefined);

  await expect(submitSongAction(undefined, form())).rejects.toThrow(
    "not-found",
  );
  expect(upsertSongSubmission).not.toHaveBeenCalled();
});
