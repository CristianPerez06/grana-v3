import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * AL TOCAR, EL VELO; LA SOMBRA, DEL TOKEN.
 *
 * Dos reglas del spec `ui-foundations` que nada más vigila en la app nativa:
 *
 * 1. Un estado de toque no es un gris de la paleta. `page`, `border-soft`,
 *    `border`, `muted` y `surface-sunken` son casi el color del fondo, así que
 *    la fila tocada parece un agujero en vez de responder. Va el velo
 *    translúcido: `active:bg-state-pressed`.
 * 2. Ninguna superficie lleva `shadow-sm` de NativeWind. Esa clase conserva una
 *    sola capa y es otro valor que el de la web: la sombra de una tarjeta es la
 *    del `Card`, que la dibuja por `style` desde `@grana/ui-tokens`. Ya pasó:
 *    las tarjetas de Hogar tenían su propia constante con `shadow-sm`.
 *
 * Ni el typecheck ni el lint ven una clase, y un estado de toque solo se ve con
 * el dedo. No se pueden montar las pantallas en Node, así que se lee el código.
 */

const ROOT = path.resolve(__dirname, '../..')
const SCAN_DIRS = ['app', 'components'].map((dir) => path.join(ROOT, dir))

function sourceFiles(dir: string): string[] {
  const found: string[] = []
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === '__tests__' || entry.startsWith('.')) continue
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) found.push(...sourceFiles(full))
    else if (/\.(ts|tsx)$/.test(entry)) found.push(full)
  }
  return found
}

const FILES = SCAN_DIRS.flatMap(sourceFiles).map((file) => ({
  name: path.relative(ROOT, file),
  lines: readFileSync(file, 'utf8').split('\n'),
}))

function offenders(pattern: RegExp): string[] {
  return FILES.flatMap(({ name, lines }) =>
    lines.flatMap((line, i) => (pattern.test(line) ? [`${name}:${i + 1}  ${line.trim()}`] : [])),
  )
}

describe('estados de toque y sombras (spec ui-foundations)', () => {
  it('recorre la app', () => {
    // Una ruta que dejara de resolver convertiría las dos pruebas en un verde mudo.
    expect(FILES.length).toBeGreaterThan(100)
    expect(FILES.some((file) => file.name === path.join('components', 'ui', 'Button.tsx'))).toBe(true)
  })

  it('ningún estado de toque usa un gris de la paleta', () => {
    expect(
      offenders(/(?<![\w-])active:bg-(page|border-soft|border|muted|surface-sunken)(\/\d+)?(?![\w-])/),
    ).toEqual([])
  })

  it('ninguna superficie usa la sombra `shadow-sm` de NativeWind', () => {
    expect(offenders(/(?<![\w-])shadow-sm(?![\w-])/)).toEqual([])
  })
})
