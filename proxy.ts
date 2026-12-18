import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Must match SESSION_COOKIE in lib/auth.ts (kept separate so the proxy
// doesn't pull in database code).
const SESSION_COOKIE = "cedoc_session";

// Fast, optimistic check only: is there a session cookie at all?
// The real check (valid, not expired, account active, role) happens in
// lib/auth.ts on every page render and server action.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);

  if (pathname === "/login") {
    return NextResponse.next();
  }

  if (!hasSession) {
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") loginUrl.searchParams.set("next", pathname + search);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  // Everything except Next.js internals and static files (map data, images, icons).
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|map/|.*\\.(?:png|jpg|jpeg|svg|ico|json|geojson)$).*)"],
};
