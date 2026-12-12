## 1. Scrim compartido

- [x] 1.1 Agregar `--scrim` (`:root`) y `--color-scrim` (`@theme`) en `packages/ui-tokens/src/theme.css` y correr el codegen; verificar que `tokens.cjs` y el CSS de mobile traen `scrim`.
- [x] 1.2 Web: reemplazar el `bg-[rgba(11,26,43,0.30)]` de `drawer.tsx` y `dialog.tsx` por `bg-scrim`. Verificar que `grep -rn "11,26,43,0.30" apps/web/components` no devuelve nada y que en Storybook el Drawer y el Dialog oscurecen a ~60%.
- [x] 1.3 Nativa: llevar `Drawer.tsx`, `BottomSheet.tsx`, `MonthSheet.tsx` y `MovementFiltersSheet.tsx` al token (`bg-scrim`, o `tokens.colors.scrim.DEFAULT` donde `className` no aplique). Verificar con `grep -rn "11,26,43,0.30" apps/mobile` vacío y `pnpm typecheck:mobile`.

## 2. Botón de vencimientos

- [x] 2.1 Textos del botón: reusa `recurrences.pending.alert` y `recurrences.pending.count`, sin keys nuevas. Verificar con los tests de catálogos de `@grana/i18n-messages`.
- [x] 2.2 Web: crear `ReviewPendingButton` en `apps/web/lib/recurrences/components/`, con el mismo query y estado que `ReviewPendingAlert`:
  - `null` mientras carga o sin nada;
  - `null` también si la lectura falla (decisión del PO: en Actividad, error y nada se tratan igual);
  - destacado o neutro según `reviewAlertTone`;
  - ícono + rótulo desde `md`, ícono + insignia sobre navy debajo de `md`;
  - nombre accesible completo y área táctil de 44px.

  Verificar con un test de render de los cuatro estados.
- [x] 2.3 Nativa: crear `ReviewPendingButton` en `apps/mobile/components/recurrences/`, con los mismos estados, ícono + insignia, `hitSlop` hasta 44px y `accessibilityLabel` completo. Verificar con `pnpm typecheck:mobile` y un test de `lib/` si el mapeo de estado a tono se extrae.

## 3. Encabezado de Actividad

- [x] 3.1 Web: en `transactions-header.tsx`, pasar `actions` con `ReviewPendingButton` + `RegisterMovementButton` y quitar el `descriptionExtras` «Ver recurrencias». En `transactions-content.tsx`, quitar `ReviewPendingAlert`. Verificar en el navegador: el botón aparece a la izquierda de «Registrar movimiento» y, sin vencimientos, la barra de filtros arranca a la misma altura.
- [x] 3.2 Nativa: en `app/(app)/(tabs)/activity/index.tsx`, pasar `actions={<ReviewPendingButton />}` al `PageHeader` y quitar `ReviewPendingAlert` del contenido. Verificar con `pnpm typecheck:mobile` y la prueba manual de la sección 6.

## 4. Barra de filtros con búsqueda siempre visible

- [x] 4.1 Web: agregar `searchMode: 'inline' | 'expandable'` (por defecto `'expandable'`) a `MovementFilters`. En `'inline'`, el campo ocupa el ancho libre, con botón de limpiar, sin «Cancelar», y conserva el debounce. Actividad lo pasa desde `movement-filters-container.tsx`. Verificar con un test de `MovementFilters` en los dos modos y comprobando que el detalle de cuenta no cambia.
- [x] 4.2 Nativa: en la pantalla de Actividad, reemplazar el ícono de búsqueda que se despliega por un campo siempre visible con el borde y radio de `ToolbarIconButton`, seguido de Recurrencias, Compartidos y Filtros. Verificar con `pnpm typecheck:mobile`.

## 5. Una card por día

- [x] 5.1 Web: agregar `dayCards` (por defecto `false`) a `MovementList`. Cada grupo se envuelve en `Card`, con el rótulo encima y `gap` entre grupos. `MovementListContainer` deja de envolver la lista en su tarjeta y pone el esqueleto de la página siguiente después de la última card. Verificar con un test: tres días dan tres cards, y dos páginas del mismo día dan una sola card.
- [x] 5.2 Nativa: misma opción en `apps/mobile/components/movements/MovementList.tsx`, activada solo por la pantalla de Actividad. Verificar con `pnpm typecheck:mobile` y comprobando que el detalle de cuenta sigue en una sola superficie.

- [x] 5.3 Esqueleto de la carga inicial con la misma forma (web y nativa): `MovementListSkeleton` gana `dayCards`, con una barra en el lugar de la fecha y debajo una card con filas. Actividad lo activa en `loading.tsx`, `MovementListContainer` y la pantalla nativa. El rótulo real pasa a `leading-4` para que la barra y la fecha midan lo mismo. El esqueleto de la página siguiente (`MovementListSkeletonNextPage`) tiene la misma forma: barra de fecha más card.

## 6. Cierre

- [x] 6.1 Correr `pnpm verify` en verde (todo pasa salvo `check:unarchived`, que se resuelve al archivar).
- [x] 6.2 Prueba manual en las dos superficies mobile (web a ancho de teléfono y app nativa) y en escritorio, con un usuario con vencimientos vencidos, otro solo con futuros y otro sin vencimientos:
  - el botón aparece con el tono correcto y lleva a la pantalla de revisión;
  - «Volver» regresa a Actividad;
  - la lista no salta al cargar;
  - la búsqueda está a la vista;
  - cada día es su card, y mientras carga, el esqueleto ya muestra el lugar de la fecha arriba de cada card;
  - el fondo de los paneles queda bien oscuro.
