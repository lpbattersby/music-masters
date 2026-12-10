import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import { getSession } from "@/app/lib/auth/session";
import { getUserByUsername } from "../users";
import { getGroupById, isUserMemberOfGroup } from "../groups";
import { notFound } from "next/navigation";

/**
 * The Data Access Layer from the Next.js authentication guide.
 *
 * `server-only` turns importing this from a Client Component into a build
 * error, and React's `cache` unseals the cookie once per render however many
 * components ask for it.
 */
const readSession = cache(async () => {
  return getSession();
});

/** Redirects a signed-out visitor. Call it wherever the data needs protecting. */
export const verifySession = cache(async () => {
  const session = await readSession();

  if (!session.isLoggedIn || !session.username) {
    redirect("/");
  }

  return { username: session.username };
});

export const getCurrentUser = cache(async () => {
  "use cache: private";
  const { username } = await verifySession();
  const user = await getUserByUsername(username);

  if (!user) {
    redirect("/login");
  }

  return {
    userId: user.userId,
    username: user.username,
    displayName: user.displayName,
    avatar: user.avatar,
  };
});

export async function getCurrentUserGroup(groupId: string) {
  const user = await getCurrentUser();
  const group = await getGroupById(groupId);

  if (!group) {
    notFound();
  }

  const isMember = await isUserMemberOfGroup(groupId, user.userId);

  return { group, isMember };
}
