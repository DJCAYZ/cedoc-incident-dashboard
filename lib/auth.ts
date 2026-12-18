import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { unstable_cache } from "next/cache";
import { and, eq, lt, ne } from "drizzle-orm";
import { db } from "@/db";
import { usersTable, userSessionsTable } from "@/db/schema";
import { AUTH_TAG, expireTag } from "@/lib/cache-tags";

export const SESSION_COOKIE = "cedoc_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type Role = "admin" | "encoder";
export const ROLES: Role[] = ["admin", "encoder"];

export type CurrentUser = {
  id: number;
  username: string;
  display_name: string;
  role: Role;
};

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

// Secure cookies are only accepted over HTTPS, but the Docker/LAN setup is
// plain HTTP. Vercel and dev tunnels terminate HTTPS and say so in this header.
async function isHttps() {
  const h = await headers();
  return h.get("x-forwarded-proto") === "https" || !!process.env.VERCEL;
}

export async function createLoginSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;

  // Housekeeping: drop this user's expired sessions.
  await db
    .delete(userSessionsTable)
    .where(and(eq(userSessionsTable.user_id, userId), lt(userSessionsTable.expires_at, now)));

  await db.insert(userSessionsTable).values({
    id: hashToken(token),
    user_id: userId,
    expires_at: expiresAt,
    created_at: now,
  });

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: await isHttps(),
    sameSite: "lax",
    path: "/",
    expires: new Date(expiresAt),
  });
}

export async function deleteLoginSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.delete(userSessionsTable).where(eq(userSessionsTable.id, hashToken(token)));
    expireTag(AUTH_TAG);
  }
  cookieStore.delete(SESSION_COOKIE);
}

/** Log a user out everywhere, optionally keeping the current browser's session. */
export async function deleteAllSessionsForUser(userId: number, { keepCurrent = false } = {}) {
  const token = keepCurrent ? (await cookies()).get(SESSION_COOKIE)?.value : undefined;
  await db
    .delete(userSessionsTable)
    .where(
      token
        ? and(eq(userSessionsTable.user_id, userId), ne(userSessionsTable.id, hashToken(token)))
        : eq(userSessionsTable.user_id, userId)
    );
  expireTag(AUTH_TAG);
}

/** Call after changing a user's role or active flag, so cached sign-ins pick it up now. */
export function expireAuthCache() {
  expireTag(AUTH_TAG);
}

const SESSION_NOT_FOUND = "CEDOC_SESSION_NOT_FOUND";

// Session lookups are cached (by token hash) so polling screens don't hit the
// database on every request. Signing out, disabling a user, resetting or
// changing a password, and changing a role all expire AUTH_TAG immediately.
// Unknown tokens throw, and errors are never cached.
const lookupSession = unstable_cache(
  async (tokenHash: string) => {
    const rows = await db
      .select({
        id: usersTable.id,
        username: usersTable.username,
        display_name: usersTable.display_name,
        role: usersTable.role,
        active: usersTable.active,
        expires_at: userSessionsTable.expires_at,
      })
      .from(userSessionsTable)
      .innerJoin(usersTable, eq(userSessionsTable.user_id, usersTable.id))
      .where(eq(userSessionsTable.id, tokenHash))
      .limit(1);
    if (!rows[0]) throw new Error(SESSION_NOT_FOUND);
    return rows[0];
  },
  ["auth-session-v1"],
  { tags: [AUTH_TAG], revalidate: 3600 }
);

/** The logged-in user, or null. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  let row: Awaited<ReturnType<typeof lookupSession>>;
  try {
    row = await lookupSession(hashToken(token));
  } catch (error) {
    if (error instanceof Error && error.message === SESSION_NOT_FOUND) return null;
    throw error;
  }
  if (!row.active || row.expires_at <= Date.now()) return null;

  return {
    id: row.id,
    username: row.username,
    display_name: row.display_name,
    role: row.role === "admin" ? "admin" : "encoder",
  };
});

/** For pages and server actions: the logged-in user, or a redirect to /login. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** For server actions that only CEDOC admins may run. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "admin") {
    throw new Error("Only CEDOC admins can do this.");
  }
  return user;
}
