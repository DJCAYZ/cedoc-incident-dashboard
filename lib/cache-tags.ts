import { revalidateTag, updateTag } from "next/cache";

// Reads that screens poll (wall dashboard, incident board) and sign-in checks are
// kept in Next's data cache, so an always-on wall screen doesn't keep the
// database awake. Every write expires the matching tag right away.

/** Incidents, events, resources, directives, floods, water levels. */
export const DATA_TAG = "cedoc-data";
/** Sign-in sessions and the users they belong to. */
export const AUTH_TAG = "cedoc-auth";

/** Expire a tag now, so the next read goes to the database (read-your-own-writes). */
export function expireTag(tag: string) {
  try {
    updateTag(tag); // only allowed inside Server Actions
  } catch {
    revalidateTag(tag, { expire: 0 });
  }
}
