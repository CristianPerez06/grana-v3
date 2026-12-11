import { useQuery } from '@tanstack/react-query'
import { db, storedAccount } from '../backend'

export type MenuIdentity = {
  name: string | null
  email: string | null
}

/**
 * Name and email of the signed-in user, for the "logged in as" block at the top
 * of the `AppMenu` sheet.
 *
 * Web shows the same thing in its sidebar and its menu sheet. Native carries it
 * so parity does not break from this side — see decision 4 of
 * `openspec/changes/mirror-native-chrome-on-web-mobile/design.md`.
 *
 * Distinct from `useProfileFirstName` in `lib/dashboard/queries.ts`, which
 * exists for the greeting and deliberately returns only the first name.
 */
export function useMenuIdentity() {
  return useQuery<MenuIdentity>({
    queryKey: ['profile', 'menu-identity'] as const,
    queryFn: async () => {
      // The account the phone keeps beside its session: no network for the email.
      const user = await storedAccount()
      if (!user) return { name: null, email: null }

      const { data } = await db
        .from('profiles')
        .select('full_name')
        .eq('id', user.id)
        .maybeSingle()

      const fullName = (data?.full_name as string | undefined)?.trim()
      return { name: fullName || null, email: user.email ?? null }
    },
  })
}
