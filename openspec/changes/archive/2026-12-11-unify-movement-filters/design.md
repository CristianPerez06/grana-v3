## Context

Hoy hay dos máquinas de filtros:

- **Web:** `apps/web/lib/transactions/filters-state.ts` es un reducer con `customRange`, `dateMode`, `limit` y `showShared` dentro del estado. A eso se suma:
  - el conteo y los chips, armados dentro de `components/movement-filters.tsx`;
  - el drill y el estado vacío, en cada contenedor de lista (`activity/` y `accounts/[id]/`);
  - el filtrado en memoria del detalle de cuenta, en `movement-list-account-container.tsx`.
- **Nativo:** `apps/mobile/lib/transactions/feed-filters.ts` son funciones puras sobre `MovementFiltersState`, con `dateFrom`/`dateTo`; `showShared` llega como preferencia aparte. A eso se suma:
  - los chips, armados en `activity/index.tsx` y en el detalle de cuenta;
  - el filtrado en memoria en `lib/accounts/movement-filters.ts`, que no entiende el marcador `__none__`.

Las dos usan los mismos tipos de `@grana/transactions` (`MovementFilters`, `ActivityParams`, `wholeMonthOf`, `resolveMonthRange`, `movementMatchesText`).

## Goals / Non-Goals

**Goals:**
- Una sola implementación pura en `@grana/transactions` para todo lo que la propuesta enumera, con tests en el paquete.
- Que web y nativo sean consumidores finos, en Actividad y en el detalle de cuenta.
- Que el panel trabaje sobre un borrador en las dos apps.

**Non-Goals:**
- Compartir JSX o el panel: cada plataforma dibuja el suyo.
- Cambiar la RPC, el contrato `MovementFilters` o la forma de filtrar de cada superficie.

## Decisions

**1. Un módulo `movement-filters-state.ts` en `@grana/transactions`, con la forma del nativo.**

El estado compartido es `MovementFiltersState`, que se muda del nativo al paquete:

```ts
{ query, type, accountId, categoryId, subcategoryId, currency,
  amountMin, amountMax, dateFrom, dateTo, shared, paidBy }
```

- Las fechas son un par plano, como en nativo: Actividad no tiene selector de mes y el detalle de cuenta tampoco.
- `month`, `dateMode` y las acciones `setMonth`/`prevMonth`/`nextMonth` de la web desaparecen.
- Se eligió la forma del nativo porque ya es la de «funciones puras sobre un objeto». La web la adopta envolviéndola en su reducer.

**2. La página y la preferencia de compartidos quedan fuera del estado de filtros.**

- `limit` y `showShared` no son filtros: el primero es paginación y el segundo una preferencia guardada.
- El paquete expone `movesTheQuery(prev, next, view)`: dice si la proyección cambió, y con eso cada app decide si vuelve el límite al inicial.
- La web guarda `limit` y `showShared` en su contexto, junto al estado de filtros, y no dentro de él.
- `adaptFiltersForQuery(state, { showShared })` es la proyección única: recorta la búsqueda y nunca manda `month`.

**3. Transiciones como funciones puras.**

- `setCategory` borra la subcategoría.
- `setSubcategory` sin categoría no cambia nada.
- `setShared(false)` se lleva `paidBy`, y `setPaidBy` sin `shared` no cambia nada.
- `clearSheetFilters` borra todo menos la búsqueda (es «Limpiar todo» del panel y de la fila de chips).
- `clearFiltersAndSearch` borra todo.
- `clearEmptyState` es la acción del estado vacío: con filtros borra filtros y búsqueda; con solo búsqueda borra solo la búsqueda, así el mes queda.
- En las tres limpiezas, la moneda queda si es la lente de la cuenta.
- `normalizeFilters` aplica las dos dependencias a un estado entero: es lo que pasa el borrador del panel antes de aplicarse.
- `seedFilters(params, today)` arma el estado al entrar: fechas del mes que llega o del actual.

**4. Chips y conteo como descriptores, con el texto puesto por cada app.**

`activeFilterChips(state, options)` devuelve en orden fijo `{ key, clear }`, más el id que hace falta para nombrarlo:
- `key` es uno de `dateRange · type · account · category · subcategory · currency · shared · paidBy · amountMin · amountMax`, en ese orden (el que ya tenía el nativo);
- `clear` es la transición que lo quita.

El conteo del botón es `activeFilterCount(state, options)` y sale de la misma lista. `options` dice lo que cambia por superficie:
- `currencyIsLens`: en una cuenta bimoneda, la moneda es la lente ARS | USD; no cuenta, no tiene chip y «Limpiar todo» no la toca;
- `showAccountFilter`.

El texto de cada chip lo pone cada app, con su traductor y su catálogo. Ya está así hoy; lo que se comparte es cuáles hay, en qué orden y qué quita cada uno.

**5. Lecturas derivadas compartidas.**
- `wholeMonth(state)`: el mes que cubren exactamente las fechas.
- `isPureCategoryDrill(state)`.
- `emptyVariant(state, options)`: devuelve `'filter' | 'search' | 'none'`. Unas fechas que cubren un mes entero no cuentan como filtro en Actividad; en el detalle de cuenta, cualquier fecha cuenta.
- `filtersSkipRows(state)`: si los filtros saltean filas del detalle de cuenta, y entonces el saldo corriente se oculta. La moneda y las fechas no lo ocultan.
- La web deja de mostrar la búsqueda como chip: la búsqueda tiene su propio control, como en el nativo, y así las dos apps muestran los mismos chips.

**6. Un solo criterio de coincidencia en memoria para el detalle de cuenta.**

`movementMatchesFilters(movement: FinancialMovement, state, { accountId, lens })` reemplaza los dos `applyAccountFilters`.
- Respeta `__none__`.
- El nativo ya construye `movementById`; filtra sobre `FinancialMovement` y vuelve a sus filas.

**7. El panel trabaja sobre un borrador, en las dos apps.**
- Al abrir, el panel copia el estado vigente.
- Los controles editan la copia; «Aplicar» llama a `onApply(next)` y cierra.
- Cerrar de cualquier otra forma descarta la copia.
- El nativo ya funciona así. En la web, `MovementFilters` deja de despachar cada cambio por el `controller`: el panel recibe `onApply` y `onClearAll`.
- La búsqueda está fuera del panel y se sigue aplicando al instante, con su debounce.
- Excepción: el catálogo de subcategorías depende de la categoría del borrador, así que el panel avisa ese cambio para pedir las opciones, sin tocar la lista. El nativo ya lo hace con `onDraftCategoryChange`.

**8. Orden de la migración: primero el paquete con tests, después nativo, después web.**

El nativo es casi un mudarse de lugar. La web cambia más: el reducer pasa a ser un envoltorio y el panel pasa a usar borrador. Así cada paso queda verificable.

## Risks / Trade-offs

- **[Cambia el comportamiento del panel en la web]:** quien está acostumbrado a ver la lista moverse mientras elige ahora tiene que tocar «Aplicar». → Lo decidió el usuario y queda escrito en el spec. El botón ya se llama «Aplicar».
- **[La clave de cache de la lista web cambia]:** la proyección deja de incluir `month` y recorta la búsqueda. → No es visible: la primera carga después de actualizar pide los datos de nuevo.
- **[Los tests web del reducer pierden cobertura en el traslado]:** → Las pruebas se mudan al paquete y las del contexto web quedan solo para el envoltorio (límite y preferencia).
