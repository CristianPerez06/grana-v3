## Why

La flechita ↻ que marca un movimiento recurrente hoy llega en un segundo pedido: la app trae la lista, junta los ids de todas las filas y le vuelve a preguntar a la base cuáles vienen de una recurrencia. La sugerencia de recurrencias hace lo mismo con seis meses de movimientos. Con cientos de ids, el pedido es tan largo que el servidor lo rechaza (el navegador lo muestra como error de «CORS»). Cuando eso pasa, el ↻ desaparece sin aviso y la sugerencia sigue como si ningún movimiento estuviera vinculado, así que puede proponer una regla que la persona ya tiene. La base ya sabe contestar esa pregunta: el filtro «Solo recurrentes» la resuelve adentro.

## What Changes

- Cada movimiento llega de la base con el dato «viene de una recurrencia», en la misma respuesta que el resto de la fila: Actividad (lista general y drill de categoría) y el detalle de cuenta, en web y en la app nativa.
- El ↻ aparece junto con la fila, sin el instante en que la lista ya está y la marca todavía no.
- La sugerencia de recurrencias descarta los movimientos ya vinculados con lo que trae cada movimiento, sin mandarle ids a la base.
- Se borra la consulta aparte (`getRecurrenceLinkedTransactionIds`) y su clave de caché en las dos apps.
- La migración `0006` agrega el dato a `get_movements_page`, sin cambiar lo que devolvía hasta ahora.

Lo que no cambia: qué cuenta como recurrente (el movimiento que confirmó una ocurrencia de una regla), cómo se ve la marca, ni el filtro «Solo recurrentes».

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `activity`: la marca ↻ viene con la fila, de la misma lectura que la trae, en Actividad y en el detalle de cuenta.
- `web-data-access`: la página global de movimientos devuelve, por fila, si viene de una recurrencia; ninguna lectura de listas pregunta por la marca con una lista de ids.
- `recurring-rules`: la sugerencia excluye lo ya vinculado sin mandar los ids de su historial.

## Impact

- Base: migración `0006_movements_page_is_recurring.sql` (reemplaza `get_movements_page`). Hay que aplicarla en `development` y en `production` desde el SQL Editor de Neon y refrescar el esquema del Data API en cada rama.
- `packages/transactions`: `TRANSACTION_SELECT`, `TransactionWithDetails`, `FinancialMovement` y su mapper.
- `packages/recurrences`: `getTopRecurrenceSuggestion`; se borra `getRecurrenceLinkedTransactionIds`.
- `packages/backend/src/types.ts`: sin cambios de firma (la RPC devuelve `jsonb`).
- Web: contenedores de lista de Actividad y del detalle de cuenta, `MovementList`, `query-keys.ts`, `invalidation.ts`.
- Nativo: pantalla de Actividad, `MovementsSection`, `MovementList`, `lib/recurrences/queries.ts`.
