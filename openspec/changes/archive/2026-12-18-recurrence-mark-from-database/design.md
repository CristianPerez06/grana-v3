## Context

Hay tres lecturas que necesitan saber si un movimiento confirmó una ocurrencia de una regla (`recurrence_instances.confirmed_transaction_id = transactions.id`):

| Lectura | Cómo trae las filas hoy | Cómo averigua el ↻ hoy |
|---|---|---|
| Actividad, lista general (web y nativo) | RPC `get_movements_page` | `getRecurrenceLinkedTransactionIds(ids)`, una vez por página |
| Actividad, drill de categoría; detalle de cuenta (web y nativo) | `.select(TRANSACTION_SELECT)` | lo mismo, con todos los ids del drill o de lo visible |
| Sugerencia de recurrencias | `.select(...)` de seis meses | `.in('confirmed_transaction_id', <todos los ids>)` |

El `.in()` viaja en la dirección del pedido: con cientos de uuids pasa los ~15 KB y el servidor lo rechaza antes de contestar. La relación tiene FK (`recurrence_instances_confirmed_transaction_id_fkey`) y un índice único parcial sobre `confirmed_transaction_id`, así que cada movimiento tiene como mucho una ocurrencia confirmada.

## Goals / Non-Goals

**Goals:** que el dato viaje con la fila en las tres lecturas; borrar la consulta aparte y su clave de caché.

**Non-Goals:** cambiar qué cuenta como recurrente, el aspecto de la marca o el filtro «Solo recurrentes». Revisar las demás lecturas que usan `.in()` con listas de ids (`attachLinkedExpenses`, reintegros pendientes): están acotadas por lo que muestran y no son parte de este problema.

## Decisions

**1. La RPC devuelve `is_recurring` por fila (migración 0006).** Se agrega `'is_recurring', exists (select 1 from recurrence_instances ri where ri.confirmed_transaction_id = t.id)` al `jsonb_build_object` de `get_movements_page`. Es la misma condición que `movements_matching` usa para `recurringOnly`, y usa el mismo índice. Sigue siendo `SECURITY INVOKER`: el ↻ de una fila compartida cuya ocurrencia es del otro miembro se ve o no según RLS, igual que hoy.

**2. Las lecturas con `.select()` embeben la ocurrencia por la FK.** `TRANSACTION_SELECT` suma `recurrence_instance:recurrence_instances!recurrence_instances_confirmed_transaction_id_fkey(id)`. No necesita migración: el Data API ya resuelve embebidos por FK en este mismo select. Como el índice único es parcial, el Data API puede tratar la relación como uno-a-muchos y devolver un arreglo; el mapper acepta las dos formas (`null`, objeto o arreglo con largo > 0).

**3. Un solo campo en el modelo de vista: `FinancialMovement.isRecurring: boolean`.** `toFinancialMovement` lo deriva de `is_recurring` (RPC) o del embebido (select). `MovementList` en web y nativo deja de recibir `recurrenceLinkedIds` y lee `movement.isRecurring`. `movementMatchesFilters` deja de recibir `recurringIds` y lee el mismo campo, así el filtro en memoria del detalle de cuenta y la marca no pueden diferir.

**4. La sugerencia usa el mismo embebido.** `getTopRecurrenceSuggestion` agrega el embebido a su select y descarta las filas que lo traen. Si la lectura falla, devuelve `null`: ninguna sugerencia es mejor que una armada como si nada estuviera vinculado.

**5. Se borran `getRecurrenceLinkedTransactionIds`, `QUERY_KEYS.transactionsLinkedRecurrenceIds`, su invalidación y los `useQuery/useQueries` que la llamaban.** Confirmar o deshacer una ocurrencia ya invalida `['transactions', 'page']`, `category-lines` y el historial de la cuenta, que ahora traen la marca.

## Risks / Trade-offs

- **El código nuevo antes que la migración**: si la app nueva llega a una base sin la 0006, `is_recurring` falta en la RPC y el mapper lo lee como `false`. La lista funciona, sin ↻ en Actividad general, hasta aplicar la migración. No rompe nada. Por eso el orden es migración primero.
- **Forma del embebido**: depende de cómo el Data API detecte la relación (decisión 2). El mapper cubre las dos; un test lo fija.

## Migration Plan

1. Aplicar `0006_movements_page_is_recurring.sql` en el SQL Editor de `development` y refrescar el esquema del Data API.
2. Desplegar el código.
3. Al publicar, aplicar la 0006 en `production` y refrescar el esquema, antes o junto con el código.

Rollback: volver a aplicar `get_movements_page` de la 0005. El código nuevo sigue funcionando sin ↻ en la lista general.
