import { NextRequest, NextResponse } from "next/server"

const DEFAULT_REGION = "id"
const COUNTRY_SEGMENT = /^[a-z]{2}$/i

function stripCountryPrefix(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean)

  while (segments.length > 0 && COUNTRY_SEGMENT.test(segments[0])) {
    segments.shift()
  }

  return segments.length > 0 ? `/${segments.join("/")}` : "/"
}

function getDefaultRegionPath(pathname: string): string {
  const path = stripCountryPrefix(pathname)

  return path === "/" ? `/${DEFAULT_REGION}` : `/${DEFAULT_REGION}${path}`
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (pathname.includes(".")) {
    return NextResponse.next()
  }

  const targetPath = getDefaultRegionPath(pathname)
  const cacheIdCookie = request.cookies.get("_medusa_cache_id")
  const cacheId = cacheIdCookie?.value || crypto.randomUUID()

  const applyCacheCookie = (response: NextResponse) => {
    if (!cacheIdCookie) {
      response.cookies.set("_medusa_cache_id", cacheId, {
        maxAge: 60 * 60 * 24,
      })
    }

    return response
  }

  if (pathname !== targetPath) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = targetPath

    return applyCacheCookie(NextResponse.redirect(redirectUrl, 307))
  }

  return applyCacheCookie(NextResponse.next())
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|images|assets|png|svg|jpg|jpeg|gif|webp).*)",
  ],
}
