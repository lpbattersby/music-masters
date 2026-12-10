import { beforeEach, expect, it, vi } from "vitest";
import { saveRankingAction } from "./rankings";
import { getCurrentUser } from "@/app/lib/auth/dal";
import { getRoundForUser } from "@/app/lib/rounds";
import {
  getSongSubmissionByRoundAndUser,
  getSubmissionsByRoundId,
} from "@/app/lib/submissions";
import { saveRanking } from "@/app/lib/rankings";
import {
  makeForm,
  makeUser,
  TEST_GROUP_ID,
  TEST_ROUND_ID,
} from "@/test/factories";

vi.mock("@/app/lib/auth/dal", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/app/lib/rounds", () => ({ getRoundForUser: vi.fn() }));
vi.mock("@/app/lib/submissions", () => ({
  getSongSubmissionByRoundAndUser: vi.fn(),
  getSubmissionsByRoundId: vi.fn(),
}));
vi.mock("@/app/lib/rankings", () => ({ saveRanking: vi.fn() }));
vi.mock("next/navigation", async () => import("@/test/next-navigation"));

const SUB_ONE = "11111111-1111-4111-8111-111111111111";
const SUB_TWO = "22222222-2222-4222-8222-222222222222";
const SUB_UNKNOWN = "33333333-3333-4333-8333-333333333333";

const user = makeUser();
const votingRound = {
  roundId: TEST_ROUND_ID,
  groupId: TEST_GROUP_ID,
  name: "Round one",
  description: "Favourite tracks",
  roundNumber: 1,
  submissionDeadline: "2000-01-01",
  votingDeadline: "2099-01-03",
  createdAt: "2025-01-01T00:00:00.000Z",
};
const submissions = [
  {
    submissionId: SUB_ONE,
    roundId: votingRound.roundId,
    userId: "user-1",
    songUrl: "https://soundcloud.com/artist/one",
    displayName: "Alice",
    avatar: null,
  },
  {
    submissionId: SUB_TWO,
    roundId: votingRound.roundId,
    userId: "user-2",
    songUrl: "https://soundcloud.com/artist/two",
    displayName: "Bob",
    avatar: null,
  },
];
const form = (submissionIds: string[], roundId = votingRound.roundId) =>
  makeForm({ roundId, submissionIds });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getCurrentUser).mockResolvedValue(user);
  vi.mocked(getRoundForUser).mockResolvedValue(votingRound);
  vi.mocked(getSubmissionsByRoundId).mockResolvedValue(submissions);
  vi.mocked(getSongSubmissionByRoundAndUser).mockResolvedValue(undefined);
});

it("saves a ranking that covers every submission for a non-submitter", async () => {
  expect(await saveRankingAction(undefined, form([SUB_ONE, SUB_TWO]))).toEqual({
    message: "Rankings saved.",
  });
  expect(saveRanking).toHaveBeenCalledWith({
    roundId: votingRound.roundId,
    userId: user.userId,
    submissionIds: [SUB_ONE, SUB_TWO],
  });
});

it("requires ranking every song except the voter's own submission", async () => {
  vi.mocked(getSongSubmissionByRoundAndUser).mockResolvedValue(submissions[0]);

  expect(
    await saveRankingAction(undefined, form([SUB_ONE, SUB_TWO])),
  ).toHaveProperty("errors.submissionIds");
  expect(await saveRankingAction(undefined, form([SUB_ONE]))).toHaveProperty(
    "errors.submissionIds",
  );
  expect(saveRanking).not.toHaveBeenCalled();

  expect(await saveRankingAction(undefined, form([SUB_TWO]))).toEqual({
    message: "Rankings saved.",
  });
});

it("rejects rankings with missing, duplicated, or unknown submissions", async () => {
  expect(await saveRankingAction(undefined, form([]))).toHaveProperty(
    "errors.submissionIds",
  );
  expect(
    await saveRankingAction(undefined, form([SUB_ONE, SUB_ONE])),
  ).toHaveProperty("errors.submissionIds");
  expect(
    await saveRankingAction(undefined, form([SUB_ONE, SUB_UNKNOWN])),
  ).toHaveProperty("errors.submissionIds");
  expect(saveRanking).not.toHaveBeenCalled();
});

it("rejects rankings outside the voting window", async () => {
  vi.mocked(getRoundForUser).mockResolvedValue({
    ...votingRound,
    votingDeadline: "2000-01-02",
  });

  expect(
    await saveRankingAction(undefined, form([SUB_ONE, SUB_TWO])),
  ).toHaveProperty("errors.submissionIds");
  expect(saveRanking).not.toHaveBeenCalled();
});

it("does not save a ranking for a round the user cannot access", async () => {
  vi.mocked(getRoundForUser).mockResolvedValue(undefined);

  await expect(
    saveRankingAction(undefined, form([SUB_ONE, SUB_TWO])),
  ).rejects.toThrow("not-found");
  expect(saveRanking).not.toHaveBeenCalled();
});
