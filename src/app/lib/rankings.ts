import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/app/lib/db";
import { songRankings } from "@/app/lib/schema";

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
  await db.transaction(async (tx) => {
    await tx
      .delete(songRankings)
      .where(
        and(
          eq(songRankings.roundId, input.roundId),
          eq(songRankings.userId, input.userId),
        ),
      );

    if (input.submissionIds.length > 0) {
      await tx.insert(songRankings).values(
        input.submissionIds.map((submissionId, index) => ({
          submissionId,
          roundId: input.roundId,
          userId: input.userId,
          rank: index + 1,
        })),
      );
    }
  });
}
