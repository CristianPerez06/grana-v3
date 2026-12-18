## 1. Base

- [x] 1.1 Escribir `database/migrations/0006_movements_page_is_recurring.sql`: reemplaza `get_movements_page` igual que en la 0005 y suma `'is_recurring', exists (…)` al `jsonb_build_object`; cabecera con el porqué, el rollback (re-aplicar la 0005) y el recordatorio de refrescar el esquema; mantiene `REVOKE/GRANT`. Verificar comparando el diff contra la función de la 0005: solo cambia esa línea y la cabecera.
- [x] 1.2 Pedirle a la persona que aplique la 0006 en `development` y refresque el esquema del Data API; verificar con una llamada a `get_movements_page` desde Actividad que las filas traen `is_recurring`.

## 2. Modelo compartido (`@grana/transactions`)

- [x] 2.1 Agregar el embebido `recurrence_instance:recurrence_instances!recurrence_instances_confirmed_transaction_id_fkey(id)` a `TRANSACTION_SELECT`, y `is_recurring?: boolean` + `recurrence_instance?` (objeto, arreglo o null) a `TransactionWithDetails`. Verificar con `pnpm typecheck` y `pnpm typecheck:mobile`.
- [x] 2.2 Agregar `isRecurring: boolean` a `BaseMovement` y derivarlo en `toFinancialMovement` (y en las filas sintéticas de saldo inicial, siempre `false`). Verificar con tests del mapper: `is_recurring` true/false/ausente, embebido null, objeto, arreglo vacío y arreglo con un elemento.
- [x] 2.3 Quitar `recurringIds` del contexto de `movementMatchesFilters` y leer `movement.isRecurring`; actualizar sus tests en `movement-filters-state.test.ts`. Verificar con `pnpm test` del paquete.

## 3. Sugerencia (`@grana/recurrences`)

- [x] 3.1 En `getTopRecurrenceSuggestion`, sumar el embebido al select del historial, descartar las filas vinculadas con ese dato, y devolver `null` si la lectura del historial falla; quitar el `.in('confirmed_transaction_id', …)`. Verificar con un test con cliente falso: una fila vinculada no cuenta como evidencia y no se arma ningún pedido con lista de ids.
- [x] 3.2 Borrar `getRecurrenceLinkedTransactionIds` del paquete y de su `index.ts`. Verificar con `pnpm typecheck` y `pnpm typecheck:mobile` una vez hechos los grupos 4 y 5.

## 4. Web

- [x] 4.1 `MovementList`: quitar la prop `recurrenceLinkedIds` y pasar `isRecurrent={movement.isRecurring}`.
- [x] 4.2 Actividad (`movement-list-container.tsx`) y detalle de cuenta (`movement-list-account-container.tsx`): borrar los `useQueries`/`useQuery` del ↻ y la prop.
- [x] 4.3 Borrar `QUERY_KEYS.transactionsLinkedRecurrenceIds`, su invalidación en `invalidation.ts` y el re-export en `lib/recurrences/queries.ts`. Verificar 4.1–4.3 con `pnpm typecheck`, `pnpm lint` y `pnpm test:web`.

## 5. Nativo

- [x] 5.1 `components/movements/MovementList.tsx`: quitar `recurrenceLinkedIds` y leer `movement.isRecurring`.
- [x] 5.2 Pantalla de Actividad (`app/(app)/(tabs)/activity/index.tsx`) y `components/accounts/MovementsSection.tsx`: borrar las consultas del ↻; borrar el wrapper en `lib/recurrences/queries.ts`. Verificar 5.1–5.2 con `pnpm typecheck:mobile` y los tests de `apps/mobile`.

## 6. Verificación

- [x] 6.1 Con la 0006 aplicada, abrir Actividad (lista general y drill de una categoría) y el detalle de una cuenta en web a ancho de escritorio y de teléfono: los movimientos recurrentes muestran ↻ desde el primer momento y no hay ningún pedido a `recurrence_instances` con `confirmed_transaction_id=in.(…)`. Dejar los comandos para que la persona lo compruebe en la app nativa.
- [x] 6.2 Correr `pnpm verify` y `pnpm openspec:check`.
