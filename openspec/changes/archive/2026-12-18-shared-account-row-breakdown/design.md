## Context

`getCurrentAccount` (`@grana/shared`) ya baja, uno por uno, cada split compartido con el movimiento al que pertenece (`collectDebtInputs`). `deriveCurrentAccount` (`@grana/money-logic`) arma con ellos una `LedgerEntry` por movimiento (`id` = id del movimiento, `date` = fecha de impacto, `label`, `amountForA`, `payerId`), y `deriveMonthlyAccounts` las agrupa por mes en `youPaid`, `theyPaid` y `reimbursements`. Hoy cada grupo guarda solo `{ amountForA, count }`: los movimientos se suman y se descartan.

Los splits de una compra en cuotas viven en las cuotas hijas, así que cada `LedgerEntry` de cuota ya es la cuota, con su monto y su vencimiento. Falta solo saber qué número de cuota es: `transactions.installment_n` / `installments_total`, que hoy no se piden.

## Goals / Non-Goals

**Goals:**
- Que la lista desplegada salga del mismo cálculo que el total y la cantidad de la fila, así no pueden diferir.
- Sin consultas nuevas ni migraciones.

**Non-Goals:**
- Cambiar la regla de qué mes le toca a cada movimiento.
- Tocar Actividad o el detalle del movimiento.

## Decisions

### 1. Cada grupo del mes guarda sus movimientos, en `@grana/money-logic`

`MonthlyGroup` pasa a ser `{ amountForA, count, items }`, con `items: MonthlyItem[]` y `MonthlyItem = { id, date, label, amountForA, installment: { n, total } | null }`. `deriveMonthlyAccounts` agrega el ítem en el mismo punto donde hoy suma el monto y la cantidad, así que `count === items.length` y la suma de `items` es `amountForA` por construcción. Un test lo fija. Los ítems se ordenan por `date` y luego por `id`, para que el orden sea estable.

Se elige guardar los ítems en el cálculo, y no traerlos al tocar, porque los datos ya están en memoria: la lista abre al instante y es imposible que una segunda consulta vea otros movimientos que la primera.

### 2. El número de cuota viaja con el split

`collectDebtInputs` suma `installment_n, installments_total` a su `select` de `transactions`. `ProjectableSplit` y `LedgerEntry` ganan `installment: { n, total } | null` (null si no es una cuota). El tipo a mano de `packages/backend/src/types.ts` ya tiene las dos columnas.

### 3. El estado «qué lista está abierta» vive en `MonthRows`

Cada plataforma tiene su `MonthRows` (web: `account-parts.tsx`; nativa: `CurrentAccountParts.tsx`). Como en pantalla hay un solo `MonthRows` montado a la vez (la cuenta del mes en curso, o el único mes abierto en «Meses anteriores»), un `useState<'you' | 'they' | 'reimb' | null>` dentro de él alcanza para «una sola lista abierta». Al plegar un mes, el componente se desmonta y su lista queda plegada. Al cambiar de moneda, la web ya remonta la sección con `key={currency}`; la nativa necesita la misma `key`.

### 4. La fila desplegable y sus líneas, una por plataforma

La fila con lista se vuelve un botón con `aria-expanded` (web) o un `Pressable` con `accessibilityState={{ expanded }}` (nativa), con el texto de la cantidad en `slate` y una flecha. Las líneas van en un bloque blanco dentro de la fila, como en el boceto. Cada línea mide al menos 44px de alto.
- Web: `<Link href={`/activity/${id}?from=shared`}>` (o `from=shared-months`).
- Nativa: `router.push(`/activity/${id}?from=shared`)`.

El detalle del movimiento ya decide adónde lleva «Volver» según `from` (`account:<id>`, `card:<id>`, `activity…`; web `backFor` en `global-transaction-detail.tsx`, nativa `onBack` en `activity/[txId]/index.tsx`). Sin `from`, la web vuelve a `/activity` y la nativa hace `router.back()` entre pestañas, que puede no volver al Hogar. Se suman dos valores: `shared` → la cuenta, `shared-months` → «Meses anteriores». Mientras se ve el detalle, la pestaña o el menú marcan Actividad, porque el detalle vive ahí; es lo mismo que pasa hoy al abrir un movimiento desde una cuenta o una tarjeta.

El formato de la fecha corta y el de «cuota {n} de {total}» salen de `@grana/shared`, más dos claves nuevas en `shared.cuenta_corriente` (`installment`, y `breakdown_label` para el lector de pantalla).

## Risks / Trade-offs

- [Un mes con muchos gastos hace una lista larga] → Es lo que la persona pidió ver. La pantalla scrollea, y la lista solo existe mientras está abierta.
- [La respuesta de `getCurrentAccount` crece: lleva cada movimiento del historial] → Son datos que ya viajan por dentro del cálculo; solo dejan de descartarse. Los textos son cortos. Si alguna vez pesa, se podría guardar solo el mes en curso, sin cambiar lo que la persona ve.
- [Mientras se ve el detalle, la navegación marca Actividad y no Hogar] → Es lo que ya pasa desde cuentas y tarjetas, y «Volver» regresa a la cuenta. Si molesta en la prueba, se anota en `findings.md`.
