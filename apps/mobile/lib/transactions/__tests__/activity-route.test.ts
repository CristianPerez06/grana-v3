import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseActivityParams } from '@grana/transactions'
import { activityRoute, activityVisitKey } from '../activity-route'

// Spec `transactions` — «Actividad abre con los filtros que trae la dirección».
// The native tab stays mounted, so arriving twice with the same filters must
// still open a fresh visit seeded from them.

describe('activityRoute', () => {
  it('carries the filters and a visit mark the filter parser ignores', () => {
    const route = activityRoute({ month: '2026-11', shared: true }, 'v1')
    expect(route.pathname).toBe('/activity')
    expect(route.params).toMatchObject({ month: '2026-11', visit: 'v1' })
    expect(parseActivityParams(route.params)).toEqual({ month: '2026-11', shared: true })
  })

  it('two entries with the same filters are two visits', () => {
    const a = activityRoute({ shared: true }, 'v1').params
    const b = activityRoute({ shared: true }, 'v2').params
    expect(activityVisitKey(a, parseActivityParams(a))).not.toBe(
      activityVisitKey(b, parseActivityParams(b)),
    )
  })

  it('the same entry (back from a detail) is the same visit', () => {
    const a = activityRoute({ shared: true }, 'v1').params
    expect(activityVisitKey(a, parseActivityParams(a))).toBe(
      activityVisitKey({ ...a }, parseActivityParams({ ...a })),
    )
  })
})

// The screens can't be rendered in Node, so the wiring is read from source:
// every entry goes through `activityRoute`, and the feed is keyed by the visit.
describe('entries into Actividad', () => {
  const ROOT = path.resolve(__dirname, '../../..')
  const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8')

  it.each([
    'components/shared/SharedHero.tsx',
    'components/dashboard/SpentCard.tsx',
    'components/dashboard/SpendingOverviewContainer.tsx',
  ])('%s enters through activityRoute', (file) => {
    const source = read(file)
    expect(source).toMatch(/router\.push\(\s*activityRoute\(/)
    expect(source).not.toMatch(/pathname: '\/activity'/)
  })

  it('the feed is keyed by the visit', () => {
    expect(read('app/(app)/(tabs)/activity/index.tsx')).toMatch(/key=\{activityVisitKey\(raw, arrival\)\}/)
  })
})
