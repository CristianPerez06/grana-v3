'use client'

import { RouteError } from '@/components/ui/route-error'
import { useRouteRetry } from '@/lib/use-route-retry'

type Props = {
  error: Error & { digest?: string }
  reset: () => void
}

export default function Error({ error, reset }: Props) {
  const retry = useRouteRetry(reset)
  return <RouteError error={error} onRetry={retry} />
}
