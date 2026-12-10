import { eq } from "drizzle-orm";
import bcrypt from "bcrypt";
import { getDb } from "@/app/lib/db";
import { memberships, users, type User } from "@/app/lib/schema";

export async function createUser(input: {
  username: string;
  displayName: string;
  password: string;
}): Promise<User> {
  const db = await getDb();
  const hashedPassword = await bcrypt.hash(input.password, 10);
  const [user] = await db
    .insert(users)
    .values({
      username: input.username,
      displayName: input.displayName,
      passwordHash: hashedPassword,
    })
    .returning();
  return user;
}

export async function getUserByUsername(
  username: string,
): Promise<User | undefined> {
  const db = await getDb();
  return db.query.users.findFirst({ where: eq(users.username, username) });
}

export async function updateProfile(
  userId: string,
  input: { displayName: string; avatar: string | null },
): Promise<void> {
  const db = await getDb();
  await db
    .update(users)
    .set({ displayName: input.displayName, avatar: input.avatar })
    .where(eq(users.userId, userId));
}

export type GroupMember = Omit<User, "passwordHash">;

export async function getMembersByGroupId(
  groupId: string,
): Promise<GroupMember[]> {
  const db = await getDb();
  return db
    .select({
      userId: users.userId,
      username: users.username,
      displayName: users.displayName,
      avatar: users.avatar,
      createdAt: users.createdAt,
    })
    .from(users)
    .innerJoin(memberships, eq(users.userId, memberships.userId))
    .where(eq(memberships.groupId, groupId));
}
