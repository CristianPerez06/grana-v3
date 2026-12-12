## 0. Antes de empezar

- [x] 0.1 Crear la rama de trabajo `feature/247-activity-open-history-infinite-scroll` desde `main` (hoy el árbol está en `main`) y verificar con `git branch --show-current`

## 1. Reglas compartidas (`@grana/transactions`)

- [x] 1.1 `seedFilters(params)` deja de recibir el mes actual: sin `params.month` las fechas quedan en `null`; con mes, Desde/Hasta de ese mes. Actualizar `packages/transactions/__tests__/movement-filters-state.test.ts`: sin parámetros → sin fechas, sin chips y contador 0; con `month` del mes en curso → chip de mes y contador 1. Verificar con `pnpm --filter @grana/transactions test`
- [x] 1.2 `emptyVariant`/`clearEmptyState`: en Actividad las fechas cuentan como filtro, igual que en el detalle de cuenta; quitar la opción `surface` si deja de distinguir algo. Tests: fechas de un mes entero sin otros filtros → variante `filter`; limpiar → sin fechas. Verificar con el mismo comando
- [x] 1.3 `getGlobalMovementsPage` devuelve, además de lo que devuelve hoy, si quedan filas sin el tope de 500 y el desplazamiento de la página siguiente, sin cambiar lo que usa el detalle de cuenta. Test con un cliente de prueba que devuelve `limit + 1` filas en un offset alto. Verificar con `pnpm --filter @grana/transactions test` y `pnpm typecheck`

## 2. Web — scroll infinito y entrada sin fechas

- [x] 2.1 `transactions-shell.tsx` siembra con `seedFilters(arrival)`; `query-keys.ts` deja la clave de la página sin límite. `filters-state.ts` conserva `limit` e `incrementLimit` porque los usa el «Cargar más» del detalle de cuenta, que no cambia; Actividad deja de leerlos. Verificar con `pnpm test:web`
- [x] 2.2 `movement-list-container.tsx` pasa a `useInfiniteQuery` con páginas de 50 por desplazamiento; un elemento al final de la lista, observado con `IntersectionObserver`, pide la siguiente; esqueleto de filas mientras carga y reintentar si falla; se quita «Cargar más». `movement-filters-container.tsx` lee la misma consulta infinita. Verificar con `pnpm typecheck` y `pnpm lint`
- [x] 2.3 Estado vacío web: sin variante de mes vacío; la bienvenida sigue saliendo de `hasAnyTransaction` sin filtros. Verificar con `pnpm test:web`

## 3. Nativo — scroll infinito y entrada sin fechas

- [x] 3.1 `app/(app)/(tabs)/activity/index.tsx` siembra con `seedFilters(arrival)`, pasa a `useInfiniteQuery` con la clave sin límite, quita el estado `limit` y «cargar más», y pide la página siguiente desde `onScroll` del `KeyboardAwareScrollView` cerca del final, con `SkeletonBlock` mientras carga y reintentar si falla. Verificar con `pnpm typecheck:mobile`
- [x] 3.2 Estado vacío nativo con dos variantes (sin resultados / bienvenida), sin mes vacío. Verificar con `pnpm typecheck:mobile` y `pnpm test`

## 4. Calendario acotado

- [x] 4.1 Web (`lib/transactions/components/movement-filters.tsx`): Desde con `max = min(Hasta, hoy)` y Hasta con `min = Desde, max = hoy`, con `hoy = getTodayAR()`. Verificar con `pnpm test:web` (`movement-filters-draft.test.tsx` si alcanza) y en Storybook o en el navegador que los días futuros aparecen deshabilitados
- [x] 4.2 Nativo: `DateField` suma `min?`/`max?` y los pasa como `minimumDate`/`maximumDate`, con un comentario sobre la diferencia iOS/Android; `MovementFiltersSheet.tsx` deja de corregir fechas a mano y pasa los mismos límites que web. Verificar con `pnpm typecheck:mobile`

## 5. Cierre

- [x] 5.1 `pnpm verify` pasa completo
- [x] 5.2 Darle al usuario los pasos para verificar a mano las tres superficies (web de escritorio, web a ancho de teléfono, app nativa): entrar sin parámetros (sin chip ni contador, arriba los movimientos del mes en curso), bajar hasta el primer movimiento, calendario con futuros deshabilitados y Desde/Hasta que no se cruzan, y un atajo del dashboard con mes que muestra su chip. La app la corre el usuario
- [x] 5.3 Al archivar, en `openspec/specs/transactions/spec.md`, actualizar la referencia a «El módulo global de movimientos permite búsqueda y filtros» (requisito del encabezado de Actividad) con el nombre nuevo, «… sobre todo el historial», y correr `pnpm openspec:check`
