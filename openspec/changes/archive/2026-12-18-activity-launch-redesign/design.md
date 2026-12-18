## Context

Ver proposal.md (Why). Estado actual relevante:

- **Lectura:**
  - La lista de Actividad se lee con la RPC `get_movements_page(p_filters jsonb, p_limit, p_offset)`, definida por última vez en `database/migrations/0004_movements_page_payer_and_share.sql`.
  - Filtra por una sola cuenta (`accountId`) y por `excludeShared`, `onlyShared` y `paidBy`.
  - No sabe nada de recurrencias, y no hay ninguna lectura que cuente resultados.
- **Marca de recurrente:**
  - En web se resuelve aparte, con `getRecurrenceLinkedTransactionIds` (`@grana/recurrences`) sobre los ids de la página.
  - En nativo no existe.
- **Estado de filtros:**
  - Vive una sola vez en `@grana/transactions` (`movement-filters-state.ts`, `filters.ts`, `activity-params.ts`, `filter-options.ts`).
  - Las opciones de cuenta ya incluyen las tarjetas (`type = 'credit'`).
- **Preferencia de compartidos:** la de «mostrar compartidos» vive en `localStorage` (`grana:tx:showShared`) en web y en SecureStore (`show_shared`) en nativo.
- **Categorías:** guardan un emoji en `categories.icon`. No hay mapa de íconos de línea.
- **Primitivos que ya existen:**
  - web: `Segmented`, `Popover`, `Drawer`, `DatePicker`;
  - nativo: `Segmented`, `Popover`, `BottomSheet`, `SelectSheet`, `DateField`;
  - la elección de categoría con entrada a subcategorías del alta de movimiento (`movement-form.tsx` en web, `form-pickers.tsx` en nativo);
  - los paneles actuales `MovementFilters` (web) y `MovementFiltersSheet` (nativo).

## Goals / Non-Goals

**Goals:**
- Que una sola definición de «qué movimientos cumplen estos filtros» sirva a la lista y al conteo.
- Que cada regla nueva de filtros (chips ↔ panel, varias cuentas, recurrencia, Actividad) se escriba una vez en `@grana/transactions`.
- Reutilizar los componentes existentes y crear solo la selección múltiple, como primitivo genérico.

**Non-Goals:**
- Fechas futuras en el calendario.
- Cambiar cómo se crean las categorías propias: siguen con emoji.
- Tocar el detalle de tarjeta (`/cards/[id]`) más allá de que usa la misma fila.

## Decisions

### 1. Una función SQL con los filtros, usada por la lista y por el conteo

**Decisión.** La migración `0005` hace tres cosas:
- extrae el `where` de `get_movements_page` a una función `public.movements_matching(p_filters jsonb) RETURNS SETOF public.transactions` (`STABLE`, `SECURITY INVOKER`, sin pasar por encima del RLS);
- redefine `get_movements_page` para que lea de ella;
- agrega `public.count_movements(p_filters jsonb) RETURNS bigint`, que cuenta sobre la misma función.

Las dos funciones públicas llevan su `GRANT EXECUTE … TO authenticated`.

**Por qué.** Si el conteo copiara el `where`, el número de «Ver N movimientos» podría diferir de lo que muestra la lista. Una sola función lo hace imposible.

**Descartado.** Contar con `select(…, { count: 'exact' })` sobre la RPC paginada: PostgREST no cuenta el resultado de una función `SETOF jsonb` de forma confiable con paginación.

### 2. Contrato de filtros: cambios compatibles hacia atrás

Cambios en `p_filters`:
- **`accountIds`** es un arreglo de uuids. Un movimiento coincide si **alguna** de esas cuentas participa, con la misma regla de participación que hoy (origen, destino, hijos de cuotas, contraparte del pago de resumen).
- La RPC sigue aceptando `accountId` (singular) y lo trata como un arreglo de uno, para que el código viejo funcione mientras la migración ya está en la base.
- **`recurringOnly`** es un booleano: `exists (select 1 from recurrence_instances ri where ri.confirmed_transaction_id = t.id)`. Es la misma relación que usa la marca de la fila, así que el filtro y la marca coinciden por construcción.
- `excludeShared`, `onlyShared` y `paidBy` no cambian en la base. Del lado del cliente, Actividad se proyecta así:

| Actividad | Proyección |
|---|---|
| Toda | sin flags |
| Solo mía | `excludeShared: true` |
| Compartida | `onlyShared: true` (+ `paidBy`) |

**Tipos.** `packages/backend/src/types.ts` se actualiza a mano: la firma de `count_movements`, y `movements_matching` solo si el cliente la llama (no la llama).

### 3. El estado de filtros en `@grana/transactions`

`MovementFiltersState` cambia así:
- `accountId` pasa a ser `accountIds: string[]`;
- se agrega `recurringOnly: boolean`;
- el par «compartido + preferencia» se reemplaza por `sharedScope: 'all' | 'mine' | 'shared'`. `paidBy` sigue y solo vale con `'shared'`.

Funciones puras nuevas, con tests:
- `quickChips(state, ctx)`: qué chips se ofrecen y cuáles están prendidos. `ctx` dice si hay tarjetas, si hay hogar y los ids de las tarjetas.
- `toggleQuickChip(state, chip, ctx)`.
- `paidWithSummary(state, options)`: el texto del campo cerrado, «Todas», «Todas las tarjetas», nombres + cantidad.

`activeFilterChips` deja de emitir los chips que ya tienen atajo. `activeFilterCount` cuenta igual venga el filtro del chip o del panel.

**Dirección.** `activity-params.ts` sigue aceptando `account=<id>`, que se convierte en `accountIds: [id]`, y `shared=1`, que se convierte en `sharedScope: 'shared'`. Los links que hoy existen (Hogar «Ver todos», detalle de cuenta) no cambian.

### 4. El conteo en el cliente

El panel arma la proyección del **borrador** con la misma `toMovementsPageFilters`, y pide `count_movements` con TanStack Query:
- la clave es la proyección;
- el pedido espera 250 ms sin cambios antes de salir;
- `placeholderData` conserva el número anterior.

Mientras no hay número, el botón dice «Ver movimientos». Un read compartido, `countMovements(supabase, filters)`, vive en `@grana/transactions` junto a `getGlobalMovementsPage`. El detalle de cuenta cuenta en memoria con `movementMatchesFilters`.

### 5. Ícono por categoría

`@grana/transactions` exporta `categoryIconKey(canonicalName): CategoryIconKey | null`, un mapa puro de los nombres canónicos de sistema (seed `0002`) a claves de ícono (`'cart'`, `'utensils'`, `'home'`, …). Cada app traduce la clave a su componente de `lucide-react` o `lucide-react-native` en un único archivo.

- Si una categoría de sistema no está en el mapa, se usa `Tag`.
- Una categoría propia (`user_id` no nulo) devuelve `null` y la fila muestra su emoji.
- El fondo es el color de la categoría al 38% (`${color}61`).

### 6. Reutilizar antes que crear

| Necesidad | Se usa | Cambio |
|---|---|---|
| Selectores Moneda / Recurrencia / Actividad / Pagó | `Segmented` (web y nativo) | Contrato: `activeTone?: 'neutral' \| 'slate'` y opción neutra. La opción neutra elegida se ve blanca y resaltada; las demás elegidas, en pizarra. Un `size: 'sm'` para «Pagó». Nada más. |
| Categoría con subcategorías | La elección del alta de movimiento | Se extrae a `CategoryDrillPicker`, en `apps/web/lib/transactions/components/` y `apps/mobile/components/transactions/`, y la usan el alta y el panel. Mismo contrato en `@grana/ui-contracts`. |
| Fechas Desde / Hasta | `DatePicker` (web), `DateField` (nativo) | Formato «1 dic 2026» y forma de input con ícono. |
| Hoja del panel | El `MovementFilters` sheet (web) y `MovementFiltersSheet` (nativo) | Se reordena el contenido. Mismo `FormSheetBody`. |
| Botones de ícono | `ToolbarIconButton` (nativo) y su equivalente web | Sin cambio. |
| Cartel al pasar el mouse | `title` + `aria-label` en web | Sin componente nuevo. |
| **Pagado con (selección múltiple)** | No hay nada que sirva | **Nuevo primitivo `MultiSelect`** en `components/ui/` de cada app, con contrato `MultiSelectProps` en `@grana/ui-contracts`: secciones, «Marcar todas / Quitar todas», círculo a la derecha, resumen cerrado. Genérico: no sabe de cuentas. En web, story de Storybook. |
| Chip de atajo | No hay nada que sirva | **Nuevo `ToggleChip`** en `components/ui/` de cada app, con contrato compartido: ícono o texto, prendido o apagado, etiqueta accesible. Reutilizable fuera de Actividad. |

### 7. Marca de recurrente en nativo

La pantalla nativa reutiliza `getRecurrenceLinkedTransactionIds` igual que la web: una consulta por página y un `Set` pasado a la fila. No se agrega la marca a la RPC; queda así, como en web.

### 8. Navegación

- **Sidebar web:** `PRIMARY_NAV` admite un hijo por ítem (`children`), y Actividad lleva a Recurrencias.
- **Menús del teléfono:** se agrega Recurrencias al `MENU_SECTIONS` de web y nativo, y al `AppMenu`.

## Risks / Trade-offs

- **[Riesgo]** Deploy en dos pasos: la base cambia antes que el código. → **Mitigación:** la `0005` acepta `accountId` y `accountIds`, y no quita nada que el código viejo use.
- **[Riesgo]** El conteo suma una consulta por cada cambio en el panel. → **Mitigación:** debounce de 250 ms, y la consulta usa los mismos índices que la lista y no trae filas.
- **[Trade-off]** Quien tenía guardado «ocultar compartidos» vuelve a verlos. Es lo acordado: «Solo mía» es un filtro y no una preferencia (ver proposal, BREAKING).
- **[Riesgo, confirmado al aplicar]** El panel en un teléfono no entra sin scroll: con Compartida son nueve campos. → **Decisión:** los campos se desplazan y el título y el pie con los botones quedan fijos.

## Migration Plan

1. Tomar el número contra `main`: el último es `0004`, así que va `0005_movements_matching_and_count.sql`.
2. Aplicarla en el SQL Editor de Neon, primero en `development`, y refrescar el esquema del Data API.
3. Actualizar `types.ts` y correr `pnpm typecheck` y `pnpm typecheck:mobile`.
4. Al salir el código, aplicarla en `production` y refrescar el Data API.
5. **Rollback:** la versión de `get_movements_page` de la `0004` sigue en el repositorio. Para volver atrás se reaplica esa función y se borran `count_movements` y `movements_matching`.
