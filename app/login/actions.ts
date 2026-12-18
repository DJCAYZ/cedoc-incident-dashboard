"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { usersTable } from "@/db/schema";
import { createLoginSession, deleteLoginSession } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";

export type LoginState = { error?: string; username?: string } | undefined;

// Used when the username doesn't exist, so a wrong username takes as long as a
// wrong password and doesn't reveal which usernames exist.
const DUMMY_HASH =
  "scrypt$00000000000000000000000000000000$" + "0".repeat(128);

/** Only allow redirects back into this site. */
function safeNextPath(value: FormDataEntryValue | null) {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!username || !password) {
    return { error: "Enter your username and password.", username };
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.username, username))
    .limit(1);

  const passwordOk = await verifyPassword(password, user?.password_hash ?? DUMMY_HASH);

  if (!user || !passwordOk) {
    return { error: "Wrong username or password.", username };
  }
  if (!user.active) {
    return { error: "This account has been disabled. Contact CEDOC.", username };
  }

  await db.update(usersTable).set({ last_login_at: Date.now() }).where(eq(usersTable.id, user.id));
  await createLoginSession(user.id);

  redirect(safeNextPath(formData.get("next")));
}

export async function logout() {
  await deleteLoginSession();
  redirect("/login");
}
