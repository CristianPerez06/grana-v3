import type { GranaDbClient } from '@grana/backend'

/**
 * Client-agnostic Data API handle for query functions (web-data-access spec):
 * read queries take this as their first parameter instead of creating a
 * client internally, so the same function runs against the browser client
 * (`lib/supabase/client.ts`), the server client (`lib/supabase/server.ts`) or
 * mobile's native client.
 */
export type DbClient = GranaDbClient
