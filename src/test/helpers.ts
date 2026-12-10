import type { LibSQLDatabase } from "drizzle-orm/libsql";
import { getDb } from "@/app/lib/db";
import * as schema from "@/app/lib/schema";
import {
  users,
  groups,
  memberships,
  rounds,
  songSubmissions,
  songRankings,
} from "@/app/lib/schema";

export async function resetDatabase(
  db: LibSQLDatabase<typeof schema>,
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(songRankings);
    await tx.delete(songSubmissions);
    await tx.delete(rounds);
    await tx.delete(memberships);
    await tx.delete(groups);
    await tx.delete(users);
  });
}

export async function resetDb(): Promise<void> {
  await resetDatabase(await getDb());
}
