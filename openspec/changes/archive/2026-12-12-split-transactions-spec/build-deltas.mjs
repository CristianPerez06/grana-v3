#!/usr/bin/env node
/**
 * Builds this change's delta specs for the requirements that MOVE out of
 * `transactions`, from `split-map.tsv`. Every requirement block is copied
 * byte for byte; nothing is rewritten.
 *
 *   node build-deltas.mjs          write the deltas
 *   node build-deltas.mjs --check  write nothing; verify the deltas on disk
 *                                  still match the master spec and the map
 *
 * Re-run it if `openspec/specs/transactions/spec.md` changes before this
 * change is applied: the deltas are derived, the map is the decision.
 * The hand-written delta (`specs/project-conventions/`) is never touched.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..', '..', '..')
const SOURCE = 'transactions'
const HEADER = '### Requirement: '

/** Purpose of each capability this change creates. Existing ones keep theirs. */
const PURPOSE = {
  'account-detail':
    'Define la pantalla de detalle de una cuenta (`/accounts/[id]`): su encabezado y hero, la lista de movimientos de esa cuenta con las transferencias entrantes y la fila de saldo inicial, el saldo corriente por fila, los filtros propios de la pantalla y cómo carga y falla cada sección.',
  activity:
    'Define Actividad (`/activity`), la lista global de movimientos en web y nativo: qué muestra cada fila, cómo se pagina, el encabezado y la barra de acciones, los filtros y la búsqueda sobre todo el historial, los estados vacíos y de carga, y las rutas canónicas de la sección.',
  'movement-form':
    'Define el alta y la edición de un movimiento en web y nativo: el formulario único, su presentación como drawer o pantalla, el monto como protagonista, los selectores de tipo, cuenta y categoría, las secciones avanzadas, los aceleradores, el aviso de saldo negativo y los accesos rápidos para registrar.',
  'movement-detail':
    'Define la ficha de un movimiento en web y nativo: el hero con el monto, las acciones disponibles, los grupos de metadatos, las cuotas hermanas de una compra en cuotas y la pedagogía en contexto sobre tarjetas y reintegros pendientes.',
  reimbursements:
    'Define los reintegros y el cashback: cómo se declaran sobre un gasto, su vida como pendiente, recibido o cancelado, a dónde acreditan (cuenta o resumen de tarjeta), cómo protegen el vínculo con el gasto de origen y dónde se muestran y resuelven.',
  'recurring-rules':
    'Define la regla recurrente: cómo se crea, se edita, se pausa y se elimina; su calendario y las tres formas en que termina; el límite de vencimientos; el hub que proyecta lo que viene; cómo se nombra una regla; y las pantallas de regla en web y nativo.',
  'recurring-occurrences':
    'Define el vencimiento de una regla recurrente: cómo se genera y se identifica, y cómo se resuelve —confirmar, omitir, editar, vincular un movimiento ya cargado, desvincular, deshacer un pago—, incluida la pantalla «Vencimientos por revisar» y su aviso en web y nativo.',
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

const master = readFileSync(join(root, 'openspec/specs', SOURCE, 'spec.md'), 'utf8')
const blocks = parse(master)
const map = readFileSync(join(here, 'split-map.tsv'), 'utf8')
  .trim()
  .split('\n')
  .map((line) => {
    const [capability, numbers] = line.split('\t')
    return { capability, numbers: numbers.trim().split(/\s+/).map(Number) }
  })

const seen = new Set()
for (const { numbers } of map)
  for (const n of numbers) {
    if (seen.has(n)) throw new Error(`requirement ${n} is mapped twice`)
    if (n < 1 || n > blocks.length) throw new Error(`requirement ${n} does not exist`)
    seen.add(n)
  }
if (seen.size !== blocks.length)
  throw new Error(`map covers ${seen.size} of ${blocks.length} requirements`)

const files = new Map()
const removed = []
for (const { capability, numbers } of map) {
  if (capability === SOURCE) continue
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
  `specs/${SOURCE}/spec.md`,
  '## REMOVED Requirements\n\n' +
    removed
      .map(
        (b) =>
          `${HEADER}${b.title}\n\n**Reason**: Se muda sin cambios a la capability \`${b.capability}\`. La regla sigue vigente; solo cambia el archivo donde vive.\n\n**Migration**: Leerla en \`openspec/specs/${b.capability}/spec.md\`, con el mismo título y los mismos escenarios.\n`,
      )
      .join('\n'),
)

const check = process.argv.includes('--check')
let failed = false
for (const [path, content] of files) {
  const target = join(here, path)
  if (check) {
    if (!existsSync(target) || readFileSync(target, 'utf8') !== content) {
      console.error(`STALE: ${path} does not match the master spec + split-map.tsv`)
      failed = true
    }
  } else {
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, content)
  }
}

const total = { requirements: blocks.length, scenarios: blocks.reduce((s, b) => s + scenarios(b.text), 0) }
let sum = { requirements: 0, scenarios: 0 }
for (const { capability, numbers } of map) {
  const part = numbers.map((n) => blocks[n - 1])
  const bytes = Buffer.byteLength(part.map((b) => b.text).join(''))
  const sc = part.reduce((s, b) => s + scenarios(b.text), 0)
  sum.requirements += part.length
  sum.scenarios += sc
  console.log(`${capability.padEnd(24)} ${String(part.length).padStart(3)} reqs ${String(sc).padStart(3)} scen ${String(Math.round(bytes / 1000)).padStart(4)} KB moved`)
}
console.log(`total ${sum.requirements}/${total.requirements} reqs, ${sum.scenarios}/${total.scenarios} scen`)
if (sum.requirements !== total.requirements || sum.scenarios !== total.scenarios) failed = true
process.exit(failed ? 1 : 0)
