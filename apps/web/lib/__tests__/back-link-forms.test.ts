import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * NO HAND-DRAWN «VOLVER» (#301, finding 33).
 *
 * The statement payment drew a chevron with a small grey label, and the
 * subcategories layout drew `← {label}` above its own PageHeader: two shapes
 * spec `page-header` does not allow. Pinned from source.
 */

const app = path.resolve(__dirname, '../../app/(app)')
const read = (file: string) => readFileSync(path.join(app, file), 'utf8')

describe('«Volver» forms', () => {
  it('the statement payment uses the bold line of a page with its own header', () => {
    const source = read('cards/[id]/periods/[periodId]/pay/page.tsx')
    expect(source).not.toContain('ChevronLeft')
    expect(source).toContain('text-[13px] font-extrabold text-text-muted')
  })

  it('the subcategories use PageHeader’s back link', () => {
    expect(read('settings/categories/[id]/subcategories/layout.tsx')).not.toContain('←')
    expect(
      read('settings/categories/[id]/subcategories/_components/subcategories-header.tsx'),
    ).toContain("backLink={{ href: '/settings/categories'")
  })
})
