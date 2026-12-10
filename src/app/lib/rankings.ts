import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/app/lib/db";
import { getGroupById } from "@/app/lib/groups";
import { songRankings, songSubmissions, users } from "@/app/lib/schema";

export interface RoundResult {
  submissionId: string;
  songUrl: string;
  userId: string;
  displayName: string;
  points: number;
  voteCount: number;
}

export interface SubmissionVote {
  userId: string;
  displayName: string;
  avatar: string | null;
  rank: number;
}

export interface RoundVoter {
  userId: string;
  displayName: string;
  avatar: string | null;
}

function bordaPoints(votes: SubmissionVote[], ranked: Map<string, number>) {
  return votes.reduce((t, v) => t + ranked.get(v.userId)! - v.rank + 1, 0);
}

export async function getResultsByRoundId(
  roundId: string,
): Promise<RoundResult[]> {
  const db = await getDb();
  const submissions = await db
    .select({
      submissionId: songSubmissions.submissionId,
      songUrl: songSubmissions.songUrl,
      userId: songSubmissions.userId,
      displayName: users.displayName,
    })
    .from(songSubmissions)
    .innerJoin(users, eq(songSubmissions.userId, users.userId))
    .where(eq(songSubmissions.roundId, roundId));

  const votesBySubmission = await getVotesByRoundId(roundId);
  const rankedCountByUser = new Map<string, number>();
  for (const votes of votesBySubmission.values()) {
    for (const vote of votes) {
      rankedCountByUser.set(
        vote.userId,
        (rankedCountByUser.get(vote.userId) ?? 0) + 1,
      );
    }
  }

  const results = submissions.map((submission) => {
    const votes = votesBySubmission.get(submission.submissionId) ?? [];
    const points = bordaPoints(votes, rankedCountByUser);
    return { ...submission, points, voteCount: votes.length };
  });

  return results.sort(
    (a, b) =>
      b.points - a.points ||
      b.voteCount - a.voteCount ||
      a.submissionId.localeCompare(b.submissionId),
  );
}

export async function getVotesByRoundId(
  roundId: string,
): Promise<Map<string, SubmissionVote[]>> {
  const db = await getDb();
  const rows = await db
    .select({
      submissionId: songRankings.submissionId,
      userId: songRankings.userId,
      displayName: users.displayName,
      avatar: users.avatar,
      rank: songRankings.rank,
    })
    .from(songRankings)
    .innerJoin(users, eq(songRankings.userId, users.userId))
    .where(eq(songRankings.roundId, roundId))
    .orderBy(asc(songRankings.submissionId), asc(songRankings.rank));

  const votes = new Map<string, SubmissionVote[]>();
  for (const row of rows) {
    const submissionVotes = votes.get(row.submissionId) ?? [];
    submissionVotes.push({
      userId: row.userId,
      displayName: row.displayName,
      avatar: row.avatar,
      rank: row.rank,
    });
    votes.set(row.submissionId, submissionVotes);
  }

  return votes;
}

export async function getVotersByRoundId(
  roundId: string,
): Promise<RoundVoter[]> {
  const db = await getDb();
  const rows = await db
    .select({
      userId: songRankings.userId,
      displayName: users.displayName,
      avatar: users.avatar,
    })
    .from(songRankings)
    .innerJoin(users, eq(songRankings.userId, users.userId))
    .where(eq(songRankings.roundId, roundId))
    .orderBy(asc(users.displayName));

  const voters = new Map<string, RoundVoter>();
  for (const row of rows) {
    voters.set(row.userId, {
      userId: row.userId,
      displayName: row.displayName,
      avatar: row.avatar,
    });
  }

  return [...voters.values()];
}

export function pickWinner(results: RoundResult[]): RoundResult | undefined {
  return results.find((result) => result.voteCount > 0);
}

export async function getRoundChooserFromResults(
  groupId: string,
  results: RoundResult[],
): Promise<string | undefined> {
  const winner = pickWinner(results);

  if (winner) {
    return winner.userId;
  }

  const group = await getGroupById(groupId);
  return group?.createdBy;
}

export async function getRoundChooser(
  groupId: string,
  roundId: string,
): Promise<string | undefined> {
  return getRoundChooserFromResults(
    groupId,
    await getResultsByRoundId(roundId),
  );
}

export async function getRankingByRoundAndUser(
  roundId: string,
  userId: string,
): Promise<string[]> {
  const db = await getDb();
  const rows = await db
    .select({ submissionId: songRankings.submissionId })
    .from(songRankings)
    .where(
      and(eq(songRankings.roundId, roundId), eq(songRankings.userId, userId)),
    )
    .orderBy(asc(songRankings.rank));

  return rows.map((row) => row.submissionId);
}

export async function saveRanking(input: {
  roundId: string;
  userId: string;
  submissionIds: string[];
}): Promise<void> {
  const db = await getDb();
  const submissionIds = [...new Set(input.submissionIds)];
  await db.transaction(async (tx) => {
    await tx
      .delete(songRankings)
      .where(
        and(
          eq(songRankings.roundId, input.roundId),
          eq(songRankings.userId, input.userId),
        ),
      );

    if (submissionIds.length > 0) {
      await tx.insert(songRankings).values(
        submissionIds.map((submissionId, index) => ({
          submissionId,
          roundId: input.roundId,
          userId: input.userId,
          rank: index + 1,
        })),
      );
    }
  });
}
