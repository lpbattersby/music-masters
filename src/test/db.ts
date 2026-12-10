import { vi } from "vitest";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import * as schema from "@/app/lib/schema";
import { getDb } from "@/app/lib/db";

export const setupInMemoryDb = async () => {
  const client = createClient({ url: ":memory:" });
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
  vi.mocked(getDb).mockResolvedValue(db);
  return { client, db };
};
