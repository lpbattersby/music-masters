import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/app/lib/db";
import { songSubmissions, users, type SongSubmission } from "@/app/lib/schema";

export async function getSongSubmissionByRoundAndUser(
  roundId: string,
  userId: string,
): Promise<SongSubmission | undefined> {
  const db = await getDb();
  return db.query.songSubmissions.findFirst({
    where: and(
      eq(songSubmissions.roundId, roundId),
      eq(songSubmissions.userId, userId),
    ),
  });
}

export async function getSongSubmissionByRoundAndUrl(
  roundId: string,
  songUrl: string,
): Promise<SongSubmission | undefined> {
  const db = await getDb();
  return db.query.songSubmissions.findFirst({
    where: and(
      eq(songSubmissions.roundId, roundId),
      eq(songSubmissions.songUrl, songUrl),
    ),
  });
}

export interface SongWithSubmitter {
  submissionId: string;
  songUrl: string;
  userId: string;
  displayName: string;
  avatar: string | null;
}

export async function getSubmissionsByRoundId(
  roundId: string,
): Promise<SongWithSubmitter[]> {
  const db = await getDb();
  const rows = await db
    .select({
      submissionId: songSubmissions.submissionId,
      songUrl: songSubmissions.songUrl,
      userId: songSubmissions.userId,
      displayName: users.displayName,
      avatar: users.avatar,
    })
    .from(songSubmissions)
    .innerJoin(users, eq(songSubmissions.userId, users.userId))
    .where(eq(songSubmissions.roundId, roundId))
    .orderBy(asc(users.displayName));
  return rows;
}

export async function upsertSongSubmission(input: {
  roundId: string;
  userId: string;
  songUrl: string;
}): Promise<SongSubmission> {
  const db = await getDb();
  const [submission] = await db
    .insert(songSubmissions)
    .values(input)
    .onConflictDoUpdate({
      target: [songSubmissions.userId, songSubmissions.roundId],
      set: { songUrl: input.songUrl },
    })
    .returning();

  return submission;
}
