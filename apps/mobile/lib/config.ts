/**
 * The native app's configuration, read once. Expo inlines `EXPO_PUBLIC_*`
 * values only when it sees them as literal property accesses, so each one is
 * read as such. None is secret: the Data API needs a pass issued to a signed-in
 * person, and the sign-in address is public.
 */
function required(name: string, value: string | undefined): string {
  if (value === undefined || value.trim() === '') {
    throw new Error(
      `Missing required configuration: ${name}\n` +
        'Copy apps/mobile/.env.example to apps/mobile/.env and fill it in.',
    )
  }
  return value
}

export const config = {
  neon: {
    authUrl: required('EXPO_PUBLIC_NEON_AUTH_URL', process.env.EXPO_PUBLIC_NEON_AUTH_URL),
    dataApiUrl: required('EXPO_PUBLIC_NEON_DATA_API_URL', process.env.EXPO_PUBLIC_NEON_DATA_API_URL),
    origin: required('EXPO_PUBLIC_WEB_ORIGIN', process.env.EXPO_PUBLIC_WEB_ORIGIN),
  },
} as const
