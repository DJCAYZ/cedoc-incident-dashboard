"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { usersTable } from "@/db/schema";
import { deleteAllSessionsForUser, expireAuthCache, requireAdmin, ROLES, type Role } from "@/lib/auth";
import { generatePassword, hashPassword, MIN_PASSWORD_LENGTH } from "@/lib/password";

export type UserFormState =
  | { error?: string; created?: { username: string; password: string } }
  | undefined;

const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/;

export async function listUsers() {
  await requireAdmin();
  return db
    .select({
      id: usersTable.id,
      username: usersTable.username,
      display_name: usersTable.display_name,
      role: usersTable.role,
      active: usersTable.active,
      created_at: usersTable.created_at,
      last_login_at: usersTable.last_login_at,
    })
    .from(usersTable)
    .orderBy(usersTable.display_name);
}

export async function createUser(_prev: UserFormState, formData: FormData): Promise<UserFormState> {
  await requireAdmin();

  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const displayName = String(formData.get("display_name") ?? "").trim();
  const role = String(formData.get("role") ?? "encoder") as Role;
  const typedPassword = String(formData.get("password") ?? "");

  if (!USERNAME_PATTERN.test(username)) {
    return { error: "Username must be 3–32 characters: lowercase letters, numbers, dot, dash or underscore." };
  }
  if (!displayName) return { error: "Enter the person's name." };
  if (!ROLES.includes(role)) return { error: "Pick a role." };
  if (typedPassword && typedPassword.length < MIN_PASSWORD_LENGTH) {
    return { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters, or leave it blank to generate one.` };
  }

  const existing = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.username, username)).limit(1);
  if (existing.length > 0) return { error: `The username "${username}" is already taken.` };

  const password = typedPassword || generatePassword();
  await db.insert(usersTable).values({
    username,
    display_name: displayName,
    role,
    password_hash: await hashPassword(password),
    active: true,
    created_at: Date.now(),
  });

  revalidatePath("/admin/users");
  return { created: { username, password } };
}

export async function setUserActive(userId: number, active: boolean) {
  const admin = await requireAdmin();
  if (userId === admin.id && !active) throw new Error("You can't disable your own account.");

  await db.update(usersTable).set({ active }).where(eq(usersTable.id, userId));
  if (!active) await deleteAllSessionsForUser(userId);
  expireAuthCache();
  revalidatePath("/admin/users");
}

export async function setUserRole(userId: number, role: Role) {
  const admin = await requireAdmin();
  if (!ROLES.includes(role)) throw new Error("Unknown role.");
  if (userId === admin.id) throw new Error("You can't change your own role.");

  await db.update(usersTable).set({ role }).where(eq(usersTable.id, userId));
  expireAuthCache();
  revalidatePath("/admin/users");
}

/** Sets a new random password, signs the user out everywhere, and returns the password once. */
export async function resetUserPassword(userId: number): Promise<string> {
  await requireAdmin();
  const password = generatePassword();
  await db.update(usersTable).set({ password_hash: await hashPassword(password) }).where(eq(usersTable.id, userId));
  await deleteAllSessionsForUser(userId);
  revalidatePath("/admin/users");
  return password;
}
