"use server";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { usersTable } from "@/db/schema";
import { deleteAllSessionsForUser, requireUser } from "@/lib/auth";
import { hashPassword, MIN_PASSWORD_LENGTH, verifyPassword } from "@/lib/password";

export type ChangePasswordState = { error?: string; success?: boolean } | undefined;

export async function changePassword(_prev: ChangePasswordState, formData: FormData): Promise<ChangePasswordState> {
  const me = await requireUser();

  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("new") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (next.length < MIN_PASSWORD_LENGTH) {
    return { error: `The new password must be at least ${MIN_PASSWORD_LENGTH} characters.` };
  }
  if (next !== confirm) return { error: "The new passwords don't match." };

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, me.id)).limit(1);
  if (!user || !(await verifyPassword(current, user.password_hash))) {
    return { error: "Your current password is wrong." };
  }

  await db.update(usersTable).set({ password_hash: await hashPassword(next) }).where(eq(usersTable.id, me.id));
  // Sign out other browsers/devices, keep this one.
  await deleteAllSessionsForUser(me.id, { keepCurrent: true });

  return { success: true };
}
