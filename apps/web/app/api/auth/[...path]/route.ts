import { neonAuth } from '@/lib/backend/auth'

/**
 * The sign-in service, proxied through this site.
 *
 * The browser asks here for its Data API pass (`/api/auth/token`), and the
 * service's cookies come back on this site's address, where they are
 * first-party. Account operations do not come through here: server actions
 * call the service directly from the server (`lib/backend/server.ts`).
 */
type Context = { params: Promise<{ path: string[] }> }

export async function GET(request: Request, context: Context) {
  return neonAuth().handler().GET(request, context)
}

export async function POST(request: Request, context: Context) {
  return neonAuth().handler().POST(request, context)
}
