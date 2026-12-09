import { createGranaClient, type Database, type GranaDbClient } from '@grana/backend'
import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * TEMPORARY — change `move-to-neon`, between groups 3 and 4.
 *
 * Reads and writes already go through `@grana/backend`'s client, while sign-in
 * is still Supabase's. So the data client is pointed at Supabase's own
 * PostgREST, with the Supabase session's access token as its pass, and the
 * Supabase auth client rides along as `.auth` for the call sites that still
 * sign in, read the user, or sign out. Group 4 replaces this whole folder with
 * `lib/backend/`, where the pass comes from Neon and `.auth` is gone.
 *
 * Without a session the pass is the publishable key, exactly what supabase-js
 * sent: a request with nobody signed in behaves as it did before.
 */
export type InterimClient = GranaDbClient & { auth: SupabaseClient<Database>['auth'] }

export function withDataClient(supabase: SupabaseClient<Database>): InterimClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  const db = createGranaClient({
    url: `${url}/rest/v1`,
    headers: { apikey: key },
    getToken: async () => {
      const { data } = await supabase.auth.getSession()
      return data.session?.access_token ?? key
    },
  })
  return Object.assign(db, { auth: supabase.auth })
}
