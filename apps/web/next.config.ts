import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin('./lib/i18n/request.ts')

const nextConfig: NextConfig = {
  logging: {
    // The dev server prints every server action's arguments, which put the
    // typed password of the sign-in and password forms in the terminal.
    serverFunctions: false,
  },
  // The movements section was renamed Actividad and moved to /activity
  // (change `movements-become-activity`). Every old address keeps working: the
  // rest of the path and the query string carry over, so a saved
  // `/transactions/<id>?from=account:x` opens the same movement.
  async redirects() {
    return [
      { source: '/transactions', destination: '/activity', permanent: true },
      { source: '/transactions/:path*', destination: '/activity/:path*', permanent: true },
    ]
  },
}

export default withNextIntl(nextConfig)
