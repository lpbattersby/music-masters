import { beforeEach, expect, it, vi } from "vitest";
import { getIronSession } from "iron-session";
import { getUserByUsername } from "../users";
import { getGroupById, isUserMemberOfGroup } from "../groups";
import { getCurrentUser, getCurrentUserGroup, verifySession } from "./dal";
import { getSession, sessionOptions } from "./session";
import { makeGroup, makeUser } from "@/test/factories";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("iron-session", () => ({ getIronSession: vi.fn() }));
vi.mock("../users", () => ({ getUserByUsername: vi.fn() }));
vi.mock("../groups", () => ({
  getGroupById: vi.fn(),
  isUserMemberOfGroup: vi.fn(),
}));
vi.mock("next/navigation", async () => import("@/test/next-navigation"));

const user = makeUser();
const group = makeGroup({ groupId: "2" });

beforeEach(() => {
  vi.resetAllMocks();
  const session = {
    username: "alice",
    isLoggedIn: true,
    save: vi.fn(),
    destroy: vi.fn(),
    updateConfig: vi.fn(),
  };
  vi.mocked(getIronSession).mockResolvedValue(session);
  vi.mocked(getUserByUsername).mockResolvedValue(user);
  vi.mocked(getGroupById).mockResolvedValue(group);
});

it.each([
  { username: "", isLoggedIn: false },
  { username: "alice", isLoggedIn: false },
  { username: "", isLoggedIn: true },
])("redirects unauthenticated or incomplete sessions: %j", async (session) => {
  vi.mocked(getIronSession).mockResolvedValue({
    ...session,
    save: vi.fn(),
    destroy: vi.fn(),
    updateConfig: vi.fn(),
  });
  await expect(verifySession()).rejects.toThrow("redirect:/");
});

it("returns only public current-user fields", async () => {
  expect(await verifySession()).toEqual({ username: "alice" });
  expect(await getCurrentUser()).toEqual({
    userId: "1",
    username: "alice",
    displayName: "Alice",
    avatar: null,
  });
});

it("redirects sessions whose user no longer exists", async () => {
  vi.mocked(getUserByUsername).mockResolvedValue(undefined);
  await expect(getCurrentUser()).rejects.toThrow("redirect:/login");
});

it("returns not-found for missing groups", async () => {
  vi.mocked(getGroupById).mockResolvedValue(undefined);
  await expect(getCurrentUserGroup("2")).rejects.toThrow("not-found");
});

it.each([false, true])(
  "allows authenticated group access with membership %s",
  async (isMember) => {
    vi.mocked(isUserMemberOfGroup).mockResolvedValue(isMember);
    expect(await getCurrentUserGroup("2")).toEqual({ group, isMember });
    expect(isUserMemberOfGroup).toHaveBeenCalledWith("2", "1");
  },
);

it("reads session secrets at access time and defaults to signed out", () => {
  try {
    vi.stubEnv("SESSION_PASSWORD", undefined);
    expect(sessionOptions.password).toBe("");
    vi.stubEnv("SESSION_PASSWORD", "test-secret");
    expect(sessionOptions.password).toBe("test-secret");
    expect(sessionOptions.cookieOptions?.secure).toBe(true);
  } finally {
    vi.unstubAllEnvs();
  }
});

it("initializes signed-out session defaults", async () => {
  const session = {
    username: "stale",
    isLoggedIn: false,
    save: vi.fn(),
    destroy: vi.fn(),
    updateConfig: vi.fn(),
  };
  vi.mocked(getIronSession).mockResolvedValue(session);

  expect(await getSession()).toMatchObject({ username: "", isLoggedIn: false });
});
