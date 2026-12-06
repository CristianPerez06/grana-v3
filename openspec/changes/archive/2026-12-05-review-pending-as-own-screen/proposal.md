## Why

El bloque «Vencimientos por revisar» aparece arriba de Inicio, Movimientos y el hub de recurrencias. Ya arranca plegado, pero plegado sigue mostrando una línea por cada recurrencia trabada, y esas líneas no se pueden cerrar. Con muchas recurrencias atrasadas, el bloque ocupa media pantalla en cada visita y molesta más de lo que ayuda.

## What Changes

- En **Inicio, Movimientos y el hub de recurrencias**, en web y en la app nativa, el bloque se reemplaza por un **aviso de una sola línea**: «N vencimientos por revisar». Al tocarlo se abre la pantalla nueva. El aviso es **dorado** si algún vencimiento es de hoy o anterior, y **neutro** si todos vencen más adelante. Si no hay nada por revisar, no aparece. El hub nativo, que hoy no muestra nada, pasa a mostrar el aviso.
- **Pantalla nueva «Vencimientos por revisar»** (`/transactions/recurring/review`), en web y en nativo. Tiene las mismas filas y acciones que el bloque (Confirmar, «Ya lo tengo cargado», Omitir, editar antes de confirmar, aviso de saldo negativo) y, una sola vez, el aviso de «todavía estamos recuperando vencimientos anteriores». No tiene nada plegable.
- **Volver** lleva a la pantalla desde la que entraste. Si entraste directo por la dirección, lleva al hub.
- Después de resolver el último vencimiento, la pantalla muestra **«Todo al día»** con un botón para volver. La pantalla no se vacía ni te saca sola.
- Si la lectura falla, en el lugar del aviso se muestra el aviso de error que ya existe: no poder leer no es lo mismo que no tener nada.
- **BREAKING (comportamiento):** se quita el aviso de **recurrencia trabada** («"X" está trabada desde el…»). No aparece en el aviso ni en la pantalla nueva. Lo que avisa de un atraso es el color dorado del aviso y la urgencia de cada fila («Vencido hace 86 días»).
- Se quita el bloque plegable con su encabezado y su estado de plegado.

**Qué NO se hace:**

- No se agrupan las filas por recurrencia ni se cambia el orden de la lista.
- No se tocan la lógica de confirmar, vincular u omitir, ni la materialización de vencimientos.
- No se agrega un contador sobre el botón de Recurrencias ni sobre la tab.
- El banner de sugerencia de recurrencia sigue donde está.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `transactions`: el requirement de los vencimientos por revisar pasa a describir el aviso y la pantalla propia, y pierde el aviso de recurrencia trabada y el plegado. El requirement nativo del feed deja de describir el bloque plegable. El requirement de nombres de reglas pierde el escenario del aviso de trabada.
- `shared-recurrences`: el sello «Compartido» se muestra en la pantalla «Vencimientos por revisar», no en un bloque de Movimientos e Inicio.

## Impact

- **Web:** `apps/web/lib/recurrences/components/pending-recurrences-block*.tsx`; montajes en `dashboard-content.tsx`, `transactions-content.tsx` y `transactions/recurring/page.tsx`; ruta nueva `transactions/recurring/review/`; `recurrences-header.tsx`.
- **Nativo:** `apps/mobile/components/recurrences/PendingRecurrencesBlock.tsx`; montajes en `app/(app)/dashboard.tsx`, `app/(app)/transactions/index.tsx` y `app/(app)/transactions/recurring/index.tsx`; pantalla nueva `app/(app)/transactions/recurring/review.tsx`.
- **Compartido:** `@grana/recurrences` (`review-surface.ts`: sale `REVIEW_BLOCK_STARTS_OPEN` y `stuckRules`, entra el tono del aviso), `@grana/i18n-messages` (copy del aviso y de «Todo al día»), `@grana/ui-tokens` (borde dorado como token).
- **Tests:** `packages/recurrences/__tests__/review-surface.test.ts` y `apps/web/lib/recurrences/__tests__/review-surface-parity.test.ts`.
- Sin migraciones ni cambios en la base.
- Maquetas de referencia en `docs/design/review-pending-screen/`.
