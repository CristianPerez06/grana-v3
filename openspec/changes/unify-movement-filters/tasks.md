## 1. Paquete compartido

- [x] 1.1 Crear `packages/transactions/src/movement-filters-state.ts` y exportarlo desde `src/index.ts`. Debe contener:
  - el tipo `MovementFiltersState`, mudado del nativo;
  - `emptyFilters` y `seedFilters(params, today)`;
  - las transiciones `setCategory`, `setSubcategory`, `setShared`, `setPaidBy`, `clearSheetFilters` y `clearFiltersAndSearch`.

  Verificar con tests en `packages/transactions/__tests__/movement-filters-state.test.ts`, que cubran la siembra desde la dirección y cada regla de transición.
- [x] 1.2 Agregar `adaptFiltersForQuery(state, { showShared })`, que recorta la búsqueda y nunca manda `month`, y `movesTheQuery(prev, next, view)`. Verificar con tests: búsqueda con espacios, búsqueda solo de espacios, «Compartido» sobre ocultar compartidos, y un cambio que no mueve la consulta.
- [x] 1.3 Agregar `activeFilterChips(state, options)` y `activeFilterCount(state, options)`, con `currencyIsLens` y `showAccountFilter`. Verificar con tests:
  - el orden de los chips;
  - el chip que quita cada filtro;
  - el conteo con fechas, «Compartido» y «Pagó»;
  - la moneda como lente.
- [x] 1.4 Agregar las lecturas derivadas `wholeMonth(state)`, `isPureCategoryDrill(state)` y `emptyVariant(state, options)`. Verificar con tests: mes entero contra un rango parcial, drill con y sin otros filtros, y la variante de Actividad contra la del detalle de cuenta.
- [x] 1.5 Agregar `movementMatchesFilters(movement, state, { accountId, lens })` para el detalle de cuenta. Verificar con tests: `__none__`, moneda como lente sobre un cambio de moneda en la misma cuenta, y búsqueda recortada.

## 2. App nativa

- [x] 2.1 Pasar la tab Actividad (`activity/index.tsx`) a usar el paquete para siembra, proyección, reinicio de página, chips, conteo, drill y estado vacío, y borrar `lib/transactions/feed-filters.ts`. Verificar con `pnpm typecheck:mobile`, `pnpm lint:mobile` y los tests de `apps/mobile`; los de `feed-filters-seed` se mudan o se reescriben contra el paquete.
- [x] 2.2 Pasar el detalle de cuenta nativo a `movementMatchesFilters`, `activeFilterChips` y `emptyVariant`, y dejar en `lib/accounts/movement-filters.ts` solo lo propio de esa pantalla. Verificar con typecheck y tests de mobile.
- [x] 2.3 Agregar «Sin subcategoría» al selector de subcategoría de `MovementFiltersSheet`, con su chip. Verificar con typecheck, y que las claves i18n existan en `es.json` y `en.json`.

## 3. Web

- [x] 3.1 Reescribir `apps/web/lib/transactions/filters-state.ts` como envoltorio del estado compartido. Debe guardar solo `limit` y `showShared` aparte, y quitar `month`, `dateMode`, `customRange` y las acciones de mes. Verificar con `pnpm typecheck`; los tests del reducer quedan solo para el límite y la preferencia.
- [x] 3.2 Pasar Actividad web (`movement-filters-container.tsx`, `movement-list-container.tsx` y `transactions-shell.tsx`) al paquete para chips, conteo, drill y estado vacío. Verificar con typecheck y los tests de web.
- [x] 3.3 Pasar el detalle de cuenta web a `movementMatchesFilters`, `activeFilterChips` y `emptyVariant`, con la moneda como lente. Verificar con typecheck y los tests de web.
- [x] 3.4 Hacer que el panel web (`components/movement-filters.tsx`) trabaje sobre un borrador, con `onApply` y `onClearAll`: copia al abrir, «Aplicar» lleva el borrador a la lista y cierra, cerrar sin aplicar descarta, y la búsqueda sigue siendo inmediata. Verificar con un test del componente: elegir sin aplicar no cambia los filtros, y Aplicar sí.

## 4. Cierre

- [x] 4.1 Verificación completa: `pnpm lint`, `pnpm lint:mobile`, `pnpm typecheck`, `pnpm typecheck:mobile`, `pnpm test` y `pnpm openspec:check`. Correr `pnpm build` en un worktree aparte.
- [ ] 4.2 Prueba a mano del usuario, en web (escritorio y ancho de teléfono) y en nativo:
  - el panel espera a «Aplicar»;
  - «Sin subcategoría» funciona en el celular;
  - los chips y el número del botón coinciden en las dos apps con los mismos filtros;
  - la lista expandida no se achica ante un cambio que no la mueve.
- [ ] 4.3 Archivar el change en la rama: sincronizar los specs y verificar con `pnpm openspec:check`.
