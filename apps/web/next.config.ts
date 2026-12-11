import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin('./lib/i18n/request.ts')

const nextConfig: NextConfig = {
  logging: {
    // The dev server prints every server action's arguments, which put the
    // typed password of the sign-in and password forms in the terminal.
    serverFunctions: false,
  },
}

export default withNextIntl(nextConfig)
