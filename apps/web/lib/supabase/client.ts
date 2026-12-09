import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@grana/backend'

import { withDataClient } from './interim-client'

export const createClient = () =>
  withDataClient(
    createBrowserClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    ),
  )
