#!/usr/bin/env node
/**
 * Builds this change's delta specs for the requirements that MOVE out of
 * `cards` and `dashboard`, from `split-map.tsv`. Every requirement block is
 * copied byte for byte; nothing is rewritten.
 *
 *   node build-deltas.mjs          write the deltas
 *   node build-deltas.mjs --check  write nothing; verify the deltas on disk
 *                                  still match the master specs and the map
 *
 * `split-map.tsv` has one line per destination: source capability, destination
 * capability, and the 1-based positions of the source's requirements that go
 * there. A line whose destination equals its source lists what stays.
 *
 * Re-run it if a source master spec changes before this change is applied: the
 * deltas are derived, the map is the decision. The hand-written delta
 * (`specs/project-conventions/`) is never touched.
 *
 * Adapted from the one in `archive/2026-12-12-split-transactions-spec/`, which
 * handled a single source.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..', '..', '..')
const HEADER = '### Requirement: '

/** Purpose of each capability this change creates. Existing ones keep theirs. */
const PURPOSE = {
  'card-payment':
    'Define el pago de un resumen de tarjeta en web y nativo: la pantalla de pago, las patas que saldan la deuda en pesos y en dólares, la cotización y la pesificación de los dólares, el impuesto de sellos y los impuestos sobre consumos en dólares, la cuenta sugerida, el registro atómico en la base y cómo se deshace un pago.',
  'card-wallet':
    'Define la pantalla de tarjetas (`/cards`): el wallet con el hero de pago mensual, cómo carga y falla cada sección desde el primer paint, y el estilo visual que sigue el handoff `docs/design/cards/`.',
  'card-detail':
    'Define la ficha de una tarjeta y de sus resúmenes en web y nativo: el resumen actual y el próximo con sus acciones, los movimientos y las cuotas en curso, qué período se muestra primero, la señal de fechas estimadas, la lista de todos los resúmenes y el detalle de un resumen.',
  'dashboard-balance':
    'Define la card de saldo del dashboard: el disponible total bimoneda, el desglose «Dónde está» por cuenta, el «Resumen del mes» con Tenías, Entró y Se fué, y cómo se abren Entró y Se fué por concepto.',
  'dashboard-spending':
    'Define la card «Cuánto gastaste» del dashboard: el gasto propio del mes descompuesto en Gastaste, Ya se pagó y Por pagar, y la tira de ritmo que lo compara con los ingresos del mes.',
  'dashboard-commitments':
    'Define la card de compromisos del dashboard: los resúmenes de tarjeta y los gastos fijos del mes próximo (lente COMPROMISO), los vencidos aparte, y el detalle que se abre en una zona de alto fijo.',
}

function parse(markdown) {
  const start = markdown.indexOf('\n' + HEADER)
  const body = markdown.slice(start + 1)
  const blocks = []
  let from = 0
  while (from < body.length) {
    const next = body.indexOf('\n' + HEADER, from)
    const end = next === -1 ? body.length : next + 1
    const text = body.slice(from, end)
    const title = text.slice(HEADER.length, text.indexOf('\n'))
    blocks.push({ title, text })
    from = end
  }
  return blocks
}

const scenarios = (text) => (text.match(/^#### Scenario:/gm) ?? []).length

const map = readFileSync(join(here, 'split-map.tsv'), 'utf8')
  .trim()
  .split('\n')
  .map((line) => {
    const [source, capability, numbers] = line.split('\t')
    return { source, capability, numbers: numbers.trim().split(/\s+/).map(Number) }
  })

const sources = [...new Set(map.map((m) => m.source))]
const files = new Map()
let failed = false

for (const source of sources) {
  const master = readFileSync(join(root, 'openspec/specs', source, 'spec.md'), 'utf8')
  const blocks = parse(master)
  const lines = map.filter((m) => m.source === source)

  const seen = new Set()
  for (const { numbers } of lines)
    for (const n of numbers) {
      if (seen.has(n)) throw new Error(`${source}: requirement ${n} is mapped twice`)
      if (n < 1 || n > blocks.length) throw new Error(`${source}: requirement ${n} does not exist`)
      seen.add(n)
    }
  if (seen.size !== blocks.length)
    throw new Error(`${source}: map covers ${seen.size} of ${blocks.length} requirements`)

  const removed = []
  for (const { capability, numbers } of lines) {
    if (capability === source) continue
    const moved = numbers.map((n) => blocks[n - 1])
    for (const block of moved) removed.push({ ...block, capability })
    const purpose = PURPOSE[capability]
    const isNew = !existsSync(join(root, 'openspec/specs', capability, 'spec.md'))
    if (isNew && !purpose) throw new Error(`new capability ${capability} has no Purpose`)
    const head = isNew ? `## Purpose\n\n${purpose}\n\n` : ''
    const text = moved.map((b) => b.text.replace(/\n*$/, '\n')).join('\n')
    files.set(`specs/${capability}/spec.md`, `${head}## ADDED Requirements\n\n${text}`)
  }
  files.set(
    `specs/${source}/spec.md`,
    '## REMOVED Requirements\n\n' +
      removed
        .map(
          (b) =>
            `${HEADER}${b.title}\n\n**Reason**: Se muda sin cambios a la capability \`${b.capability}\`. La regla sigue vigente; solo cambia el archivo donde vive.\n\n**Migration**: Leerla en \`openspec/specs/${b.capability}/spec.md\`, con el mismo título y los mismos escenarios.\n`,
        )
        .join('\n'),
  )

  const total = { requirements: blocks.length, scenarios: blocks.reduce((s, b) => s + scenarios(b.text), 0) }
  const sum = { requirements: 0, scenarios: 0 }
  console.log(`== ${source}`)
  for (const { capability, numbers } of lines) {
    const part = numbers.map((n) => blocks[n - 1])
    const bytes = Buffer.byteLength(part.map((b) => b.text).join(''))
    const sc = part.reduce((s, b) => s + scenarios(b.text), 0)
    sum.requirements += part.length
    sum.scenarios += sc
    const verb = capability === source ? 'stays' : 'moved'
    console.log(`${capability.padEnd(24)} ${String(part.length).padStart(3)} reqs ${String(sc).padStart(3)} scen ${String(Math.round(bytes / 1000)).padStart(4)} KB ${verb}`)
  }
  console.log(`total ${sum.requirements}/${total.requirements} reqs, ${sum.scenarios}/${total.scenarios} scen`)
  if (sum.requirements !== total.requirements || sum.scenarios !== total.scenarios) failed = true
}

const check = process.argv.includes('--check')
for (const [path, content] of files) {
  const target = join(here, path)
  if (check) {
    if (!existsSync(target) || readFileSync(target, 'utf8') !== content) {
      console.error(`STALE: ${path} does not match the master specs + split-map.tsv`)
      failed = true
    }
  } else {
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, content)
  }
}

process.exit(failed ? 1 : 0)
