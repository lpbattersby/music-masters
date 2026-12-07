import { beforeEach, expect, it, vi } from "vitest";
import { saveRankingAction } from "./rankings";
import { getCurrentUser } from "@/app/lib/auth/dal";
import { isUserMemberOfGroup } from "@/app/lib/groups";
import { getRoundById } from "@/app/lib/rounds";
import {
  getSongSubmissionByRoundAndUser,
  getSubmissionsByRoundId,
} from "@/app/lib/submissions";
import { saveRanking } from "@/app/lib/rankings";

vi.mock("@/app/lib/auth/dal", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/app/lib/groups", () => ({ isUserMemberOfGroup: vi.fn() }));
vi.mock("@/app/lib/rounds", () => ({ getRoundById: vi.fn() }));
vi.mock("@/app/lib/submissions", () => ({
  getSongSubmissionByRoundAndUser: vi.fn(),
  getSubmissionsByRoundId: vi.fn(),
}));
vi.mock("@/app/lib/rankings", () => ({ saveRanking: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not-found");
  },
}));

const user = {
  userId: "user-1",
  username: "alice",
  displayName: "Alice",
};
const votingRound = {
  roundId: "a825e838-94ab-4b52-bf4a-abdd267d405b",
  groupId: "3a982625-7b6e-4bf1-93b0-f12656c7ad13",
  name: "Round one",
  description: "Favourite tracks",
  roundNumber: 1,
  submissionDeadline: "2000-01-01",
  votingDeadline: "2099-01-03",
  createdAt: "today",
};
const submissions = [
  {
    submissionId: "11111111-1111-4111-8111-111111111111",
    roundId: votingRound.roundId,
    userId: "user-1",
    songUrl: "https://soundcloud.com/artist/one",
    displayName: "Alice",
  },
  {
    submissionId: "22222222-2222-4222-8222-222222222222",
    roundId: votingRound.roundId,
    userId: "user-2",
    songUrl: "https://soundcloud.com/artist/two",
    displayName: "Bob",
  },
];
const form = (submissionIds: string[], roundId = votingRound.roundId) => {
  const data = new FormData();
  data.set("roundId", roundId);
  submissionIds.forEach((submissionId) =>
    data.append("submissionIds", submissionId),
  );
  return data;
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getCurrentUser).mockResolvedValue(user);
  vi.mocked(getRoundById).mockResolvedValue(votingRound);
  vi.mocked(isUserMemberOfGroup).mockResolvedValue(true);
  vi.mocked(getSubmissionsByRoundId).mockResolvedValue(submissions);
  vi.mocked(getSongSubmissionByRoundAndUser).mockResolvedValue(undefined);
});

it("saves a ranking that covers every submission for a non-submitter", async () => {
  expect(
    await saveRankingAction(
      undefined,
      form([
        "11111111-1111-4111-8111-111111111111",
        "22222222-2222-4222-8222-222222222222",
      ]),
    ),
  ).toEqual({
    message: "Rankings saved.",
  });
  expect(saveRanking).toHaveBeenCalledWith({
    roundId: votingRound.roundId,
    userId: user.userId,
    submissionIds: [
      "11111111-1111-4111-8111-111111111111",
      "22222222-2222-4222-8222-222222222222",
    ],
  });
});

it("requires ranking every song except the voter's own submission", async () => {
  vi.mocked(getSongSubmissionByRoundAndUser).mockResolvedValue(submissions[0]);

  expect(
    await saveRankingAction(
      undefined,
      form([
        "11111111-1111-4111-8111-111111111111",
        "22222222-2222-4222-8222-222222222222",
      ]),
    ),
  ).toHaveProperty("errors.submissionIds");
  expect(
    await saveRankingAction(
      undefined,
      form(["11111111-1111-4111-8111-111111111111"]),
    ),
  ).toHaveProperty("errors.submissionIds");
  expect(saveRanking).not.toHaveBeenCalled();

  expect(
    await saveRankingAction(
      undefined,
      form(["22222222-2222-4222-8222-222222222222"]),
    ),
  ).toEqual({ message: "Rankings saved." });
});

it("rejects rankings with missing, duplicated, or unknown submissions", async () => {
  expect(await saveRankingAction(undefined, form([]))).toHaveProperty(
    "errors.submissionIds",
  );
  expect(
    await saveRankingAction(
      undefined,
      form([
        "11111111-1111-4111-8111-111111111111",
        "11111111-1111-4111-8111-111111111111",
      ]),
    ),
  ).toHaveProperty("errors.submissionIds");
  expect(
    await saveRankingAction(
      undefined,
      form([
        "11111111-1111-4111-8111-111111111111",
        "33333333-3333-4333-8333-333333333333",
      ]),
    ),
  ).toHaveProperty("errors.submissionIds");
  expect(saveRanking).not.toHaveBeenCalled();
});

it("rejects rankings outside the voting window", async () => {
  vi.mocked(getRoundById).mockResolvedValue({
    ...votingRound,
    votingDeadline: "2000-01-02",
  });

  expect(
    await saveRankingAction(
      undefined,
      form([
        "11111111-1111-4111-8111-111111111111",
        "22222222-2222-4222-8222-222222222222",
      ]),
    ),
  ).toHaveProperty("errors.submissionIds");
  expect(saveRanking).not.toHaveBeenCalled();
});

it.each(["missing-round", "non-member"])(
  "does not save a %s ranking",
  async (kind) => {
    if (kind === "missing-round") {
      vi.mocked(getRoundById).mockResolvedValue(undefined);
    } else {
      vi.mocked(isUserMemberOfGroup).mockResolvedValue(false);
    }

    await expect(
      saveRankingAction(
        undefined,
        form([
          "11111111-1111-4111-8111-111111111111",
          "22222222-2222-4222-8222-222222222222",
        ]),
      ),
    ).rejects.toThrow("not-found");
    expect(saveRanking).not.toHaveBeenCalled();
  },
);
