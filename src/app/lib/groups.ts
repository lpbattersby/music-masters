import { and, desc, eq, getTableColumns, sql } from "drizzle-orm";
import { getDb } from "@/app/lib/db";
import { groups, memberships, type Group } from "@/app/lib/schema";

interface NewGroup {
  name: string;
  description: string;
  submissionWindowDays: number;
  votingWindowDays: number;
  createdBy: string;
}

export async function createGroup(input: NewGroup): Promise<Group> {
  const db = await getDb();
  const [group] = await db.insert(groups).values(input).returning();
  return group;
}

export async function createGroupWithOwner(input: NewGroup): Promise<Group> {
  const db = await getDb();
  return db.transaction(async (tx) => {
    const [group] = await tx.insert(groups).values(input).returning();
    await tx.insert(memberships).values({
      groupId: group.groupId,
      userId: input.createdBy,
    });
    return group;
  });
}

export async function getGroupById(id: string): Promise<Group | undefined> {
  const db = await getDb();
  return db.query.groups.findFirst({ where: eq(groups.groupId, id) });
}

export async function getGroupWithMembership(
  groupId: string,
  userId: string,
): Promise<{ group: Group; isMember: boolean } | undefined> {
  const db = await getDb();
  const [row] = await db
    .select({
      group: getTableColumns(groups),
      memberCount: sql<number>`COUNT(${memberships.userId})`,
    })
    .from(groups)
    .leftJoin(
      memberships,
      and(
        eq(memberships.groupId, groups.groupId),
        eq(memberships.userId, userId),
      ),
    )
    .where(eq(groups.groupId, groupId))
    .groupBy(groups.groupId);

  if (!row) return undefined;
  return { group: row.group, isMember: row.memberCount > 0 };
}

export async function getGroupsByUserId(userId: string): Promise<Group[]> {
  const db = await getDb();

  return db
    .select(getTableColumns(groups))
    .from(groups)
    .innerJoin(memberships, eq(groups.groupId, memberships.groupId))
    .where(eq(memberships.userId, userId))
    .orderBy(desc(groups.createdAt));
}

export async function isUserMemberOfGroup(
  groupId: string,
  userId: string,
): Promise<boolean> {
  const db = await getDb();
  const [membership] = await db
    .select({ userId: memberships.userId })
    .from(memberships)
    .where(
      and(eq(memberships.groupId, groupId), eq(memberships.userId, userId)),
    )
    .limit(1);

  return Boolean(membership);
}
