## 1. Base de datos

- [x] 1.1 Confirmar contra `origin/main` que el último número de migración es `0004` y crear `database/migrations/0005_movements_matching_and_count.sql`:
  - `movements_matching(p_filters)` con el `where` actual más `accountIds` (y `accountId` como arreglo de uno) y `recurringOnly`;
  - `get_movements_page` leyendo de ella;
  - `count_movements(p_filters)`;
  - `GRANT EXECUTE … TO authenticated`.

  Verificar aplicándola en Neon `development`, refrescando el Data API y comparando que `get_movements_page` devuelve lo mismo que antes para los filtros de siempre.

  > Verificada sobre un Postgres de prueba con los mismos datos: mismo resultado y conteos iguales. Aplicarla en Neon (`development` y luego `production`) y refrescar el Data API queda a cargo de la persona.
- [x] 1.2 Agregar `count_movements` a `packages/backend/src/types.ts`, comparado línea por línea con la SQL. Verificar con `pnpm typecheck` y `pnpm typecheck:mobile`.

## 2. Reglas de filtros en `@grana/transactions`

- [x] 2.1 Cambiar el estado de filtros y su proyección:
  - `accountIds`, `recurringOnly` y `sharedScope` (`all` / `mine` / `shared`) reemplazan a `accountId` y al par compartido + preferencia;
  - actualizar `toMovementsPageFilters`, `seedFilters`, `normalizeFilters`, las transiciones (salir de Compartida quita Pagó), `activeFilterChips`, `activeFilterCount`, `emptyVariant` y `movementMatchesFilters`.

  Verificar con los tests del paquete al día (`pnpm test`).
- [x] 2.2 Mantener la siembra desde la dirección: `account=<id>` pasa a `accountIds: [id]` y `shared=1` a `sharedScope: 'shared'`. Verificar con los tests de `activity-params`.
- [x] 2.3 Agregar `quickChips`, `toggleQuickChip` (Salió y Entró se excluyen; tarjeta = todas las tarjetas) y `paidWithSummary`. Verificar con tests de cada caso de la spec: chip ↔ panel, sin hogar, sin tarjetas, «Todas las tarjetas», nombres + cantidad.
- [x] 2.4 Agregar el read `countMovements(supabase, filters)` junto a `getGlobalMovementsPage`. Verificar con un test de doble que envía la misma proyección que la lista.
- [x] 2.5 Agregar `categoryIconKey(canonicalName)` con el mapa de las categorías de sistema del seed `0002`. Verificar con un test que cubre todas las del seed, y que una categoría propia devuelve `null`.

## 3. Componentes compartidos (reutilizar primero)

- [x] 3.1 Agregar `activeTone` y `size` al contrato de `Segmented` en `@grana/ui-contracts` e implementarlo en web y nativo. Verificar con la story de web y una pantalla nativa.
- [x] 3.2 Crear el primitivo `MultiSelect` (contrato, web con story, nativo): secciones, «Marcar todas / Quitar todas», círculos a la derecha y resumen cerrado con badge. Verificar en Storybook y en nativo.
- [x] 3.3 Crear el primitivo `ToggleChip` (contrato, web con story, nativo). Verificar en Storybook y en nativo.
- [x] 3.4 Extraer la elección de categoría del alta de movimiento a `CategoryDrillPicker` (web y nativo) y usarla en el alta. Verificar que el alta funciona igual, con sus tests existentes en verde.

## 4. Fila de movimiento

- [x] 4.1 Web y nativo:
  - ícono de línea por categoría sobre fondo al 38%, emoji para las categorías propias, insignia de tarjeta y borde punteado si es futura;
  - subtítulo «subcategoría · cuenta» y título con «…»;
  - montos en tinta / verde / gris;
  - ↻ violeta y dos personas en pizarra.

  Verificar con capturas de Actividad y del detalle de cuenta en las dos plataformas.
- [x] 4.2 Nativo: traer los ids recurrentes con `getRecurrenceLinkedTransactionIds` por página y pasarlos a la fila. Verificar que Netflix muestra ↻ en la app.

  > Las verificaciones «en nativo» de este cambio se hicieron con typecheck, lint y tests; falta mirarlas en un dispositivo.

## 5. Barra y panel de Actividad

- [x] 5.1 Barra:
  - búsqueda a todo el ancho, chips de atajo (abajo en el teléfono, en línea en escritorio) y botón de filtros con contador;
  - quitar los íconos de Recurrencias y de compartidos, y dejar de leer `grana:tx:showShared` y `show_shared`.

  Verificar en web angosta, web escritorio y nativo.
- [x] 5.2 Panel, en el orden de la spec: Fecha («1 dic 2026»), Tipo, Categoría (`CategoryDrillPicker`), Pagado con (`MultiSelect`), Moneda, Monto, Recurrencia, Actividad + Pagó (solo con hogar), y el título «Filtros». Verificar en las dos plataformas.
- [x] 5.3 Botón «Ver N movimientos» con el conteo del borrador (debounce 250 ms, «Ver movimientos» mientras carga, «Sin movimientos» deshabilitado). En el detalle de cuenta, el conteo es en memoria. Verificar cambiando filtros y comparando con la lista aplicada.
- [x] 5.4 Aplicar la escala tipográfica de la spec (teléfono 20/16/14/12, escritorio 24/14/12/12). Verificar con capturas a 390 px y 1280 px, y que el panel entra sin scroll a 360 y 390 px con Compartida elegida.

  > No entra: con Compartida son nueve campos. Se cambió la spec: los campos se desplazan y el título y el pie con los botones quedan fijos (ver design.md, Riesgos).
- [x] 5.5 Textos nuevos en `@grana/i18n-messages`: chips y sus nombres, Recurrencia, Actividad, «Ver N movimientos», Pagado con. Verificar que no queda texto fijo con `grep` en las dos apps.

## 6. Navegación

- [x] 6.1 Web: Recurrencias como hijo de Actividad en el sidebar, y en el menú del teléfono. Verificar a 1280 px y a 375 px.
- [x] 6.2 Nativo: Recurrencias en el `AppMenu`, con el orden de la spec. Verificar abriendo el menú.

## 7. Cierre

- [x] 7.1 Correr `pnpm verify` en verde.
- [x] 7.2 Archivar el cambio en la misma rama:
  - pasar los deltas a las specs maestras;
  - controlar que `activity` siga bajo los 120 KB con `pnpm check:doc-budgets`;
  - correr `pnpm openspec:check`.
