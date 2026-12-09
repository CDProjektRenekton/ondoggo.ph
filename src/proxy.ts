import { NextResponse, type NextRequest } from "next/server";

// A quick first check for admin pages: without a session cookie, go straight
// to sign-in. This is only a shortcut; every admin page and action still
// verifies the session against the database itself.

const OPEN = /^\/admin\/(login|setup|invite)(\/|$)/;

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (OPEN.test(pathname)) return NextResponse.next();
  if (request.cookies.has("__Host-odg_admin") || request.cookies.has("odg_admin")) return NextResponse.next();
  const url = new URL("/admin/login", request.url);
  if (pathname !== "/admin") url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: "/admin/:path*",
};
