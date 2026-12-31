import { NextResponse, type NextRequest } from "next/server";

/**
 * English lives at the plain addresses it always had and Spanish under /es. Inside the app
 * both are the same pages under app/[lang], so a plain address is served from /en here.
 */
export function proxy(req: NextRequest) {
  const url = req.nextUrl.clone();
  const [, first] = url.pathname.split("/");
  if (first === "es") return NextResponse.next();
  if (first === "en") {
    // One address per page: /en/how is /how.
    url.pathname = url.pathname.replace(/^\/en(?=\/|$)\/*/, "/");
    return NextResponse.redirect(url, 308);
  }
  url.pathname = `/en${url.pathname}`;
  return NextResponse.rewrite(url);
}

export const config = { matcher: ["/((?!api/|_next/).*)"] };
