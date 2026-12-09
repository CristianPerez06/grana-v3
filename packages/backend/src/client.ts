import { NeonPostgrestClient } from '@neon/postgrest-js'

import { recognisingFetch } from './recognition'
import { userIdOfToken } from './token'
import type { Database } from './types'

/**
 * The current pass for the Data API — a short-lived JWT naming the person — or
 * `null` when nobody is signed in.
 *
 * Supplied by each app, because how it is obtained depends on where the session
 * lives: the browser asks its own site, which holds the session cookie; the
 * phone asks the sign-in service with the cookie it keeps in secure storage.
 * Each caches the pass until shortly before it expires, so this is cheap to call
 * on every request.
 */
export type GetToken = () => Promise<string | null>

/**
 * The Data API client every read and write goes through.
 *
 * A PostgREST client — the same query builder supabase-js wrapped — so
 * `.from()`, `.select()`, `.rpc()` and the rest keep the shape every query in
 * the packages was written against. On top of it, `getUserId()`.
 */
export type GranaDbClient = NeonPostgrestClient<Database> & {
  /**
   * Who is signed in, read from the `sub` of the pass this client already
   * holds — no trip to the network. `null` when nobody is.
   *
   * It is for writing the owner into a row and for asking "is anybody here".
   * It authorises nothing: the database decides what the caller may see and
   * do, from the same pass, through row-level security.
   */
  getUserId(): Promise<string | null>
}

export interface DataApiConfig {
  /** The Data API address, ending in `/rest/v1`. */
  url: string
  getToken: GetToken
  /**
   * The `fetch` requests go out through, when the platform's own needs telling
   * something first — the phone's tells iOS not to answer from its cache.
   */
  fetch?: typeof fetch
  /** Headers every request carries. */
  headers?: Record<string, string>
}

/**
 * Build the Data API client for either platform.
 *
 * Nothing here knows about cookies or secure storage: the pass arrives through
 * `getToken`. After a quiet spell the first request waits until the database
 * recognises the pass it carries — see `recognition.ts` for why that is not a
 * given.
 */
export function createGranaClient(config: DataApiConfig): GranaDbClient {
  const client = new NeonPostgrestClient<Database>({
    dataApiUrl: config.url,
    options: {
      global: {
        fetch: recognisingFetch({
          url: config.url,
          getToken: config.getToken,
          ...(config.fetch ? { fetch: config.fetch } : {}),
          ...(config.headers ? { headers: config.headers } : {}),
        }),
        ...(config.headers ? { headers: config.headers } : {}),
      },
    },
  })

  return Object.assign(client, {
    getUserId: async () => userIdOfToken(await config.getToken()),
  })
}
