## Context

Ver `proposal.md` para el porqué. Referencia visual: `docs/design/activity/` (los mocks no son autoritativos; se implementa con los primitivos y tokens reales).

Estado actual relevante:

- **El aviso de vencimientos** es `ReviewPendingAlert`, que existe en web y en la app nativa. Lo comparten el inicio, Actividad y el hub, y toma su estado de `reviewFeedState` / `reviewAlertTone` (`@grana/recurrences`). Mientras carga, dibuja un bloque gris de 62px que después desaparece si no hay nada.
- **El encabezado web de Actividad** (`transactions-header.tsx`) tiene dos piezas:
  - un enlace «Ver recurrencias» en `descriptionExtras`, que la spec prohíbe;
  - `RegisterMovementButton`, oculto por debajo de `md`.
- **El header nativo** (`PageHeader`) ya acepta `actions`, pero Actividad no le pasa ninguna.
- **La barra de filtros:**
  - en web es `MovementFilters`, compartida con el detalle de cuenta: la búsqueda es un ícono que se despliega;
  - en la app nativa, la barra está escrita en la pantalla de Actividad con `ToolbarIconButton`.
- **`MovementList`** (web y nativa) agrupa por día dentro de una sola superficie. `MovementListContainer` envuelve todo en una tarjeta. La agrupación se calcula sobre las filas ya concatenadas de todas las páginas cargadas.
- **El scrim** está escrito a mano como `rgba(11,26,43,0.30)` en seis lugares:
  - web: `drawer.tsx`, `dialog.tsx`;
  - nativa: `Drawer.tsx`, `BottomSheet.tsx`, `MonthSheet.tsx`, `MovementFiltersSheet.tsx`.

## Goals / Non-Goals

**Goals:**
- El encabezado de Actividad no cambia de alto ni corre nada al resolverse la lectura de vencimientos.
- Una sola definición del color del scrim para web y nativa.

**Non-Goals:**
- Cambiar el aviso de una línea del inicio y del hub.
- Tocar el aviso de reintegros o la sugerencia de recurrencia.
- Cambiar el detalle de cuenta o el resumen de tarjeta, salvo lo que hereden sin quererlo de un primitivo compartido; eso se evita con opciones que solo activa Actividad.

## Decisions

**1. Un componente nuevo, `ReviewPendingButton`, al lado de `ReviewPendingAlert`, en web y nativa.**
- Consume exactamente el mismo estado: `useQuery` con `QUERY_KEYS.recurrencesPendingInstances`, más `reviewFeedState` y `reviewAlertTone`. Así comparte el caché con el aviso y con la pantalla de revisión, y resolver allá actualiza el botón al volver.
- Devuelve `null` en `loading`, en `empty` y en `unreadable`. Decisión del PO (2026-12-12): en Actividad, una lectura fallida se trata igual que no tener nada. El inicio, el hub y la pantalla de revisión siguen informando la falla con `RecurrenceFailureNotice`. Se descartó avisarla con un toast: la app no usa toasts, y crear uno en las dos plataformas solo para esto no se justifica.
- Con `list` y `refreshFailed` (había datos y falló la actualización) se muestran los datos que ya se habían leído.
- Se descartó agregar una variante `as="button"` a `ReviewPendingAlert`: los dos difieren en todo lo visual y en el estado de carga (uno reserva alto, el otro no), así que una variante solo agregaría ramas.

**2. Forma por ancho, resuelta dentro del botón.**
- Web: un solo componente con clases responsivas. En `md` y hacia arriba muestra ícono y rótulo («2 por revisar») con la superficie clara. Por debajo de `md` muestra ícono e insignia sobre el header navy (`navy-soft` / `navy-border`), con su área táctil de 44px vía `::after`, como `Button`.
- Nativa: siempre ícono e insignia, con `hitSlop` para llegar a 44px.
- Tonos:
  - destacado: `warning`, `warning-bg`, `warning-border`;
  - neutro: `slate`.

**3. Textos.**
- Nombre accesible: reusa `recurrences.pending.alert` («N vencimientos por revisar»).
- Rótulo corto de escritorio: reusa `recurrences.pending.count` («{count} por revisar»), que ya existía con ese texto exacto para la pantalla de revisión. Se descartó la key nueva `button_short` que preveía el plan: «por revisar» no varía con el número, así que no necesita plural.
- No hay keys nuevas.

**4. Encabezado.**
- Web: `TransactionsHeader` pasa `actions` con `ReviewPendingButton` + `RegisterMovementButton` en un contenedor `flex items-center gap-2`, y deja de pasar `descriptionExtras`.
- Nativa: la pantalla pasa `actions={<ReviewPendingButton />}` a su `PageHeader`.
- El `ReviewPendingAlert` sale de `TransactionsContent` (web) y de la pantalla nativa.

**5. Card por día como opción de `MovementList`: `dayCards`, por defecto `false`, en web y nativa.**
- Con `dayCards`, cada grupo se envuelve en el primitivo `Card` con su rótulo encima, y los grupos se separan con `gap`.
- `MovementListContainer` (web) deja de envolver la lista en su tarjeta cuando pasa `dayCards`, y el esqueleto de la página siguiente va después de la última card, con su barra de fecha arriba como un día del esqueleto inicial.
- La agrupación sigue sobre el arreglo concatenado, así que una página nueva que continúa un día ya visible se suma a su card sin trabajo extra.
- Se descartó hacerlo el comportamiento por defecto: el detalle de cuenta y el resumen de tarjeta ya viven dentro de una tarjeta, y anidarían cards.

**6. Búsqueda siempre visible como opción de `MovementFilters` (web): `searchMode: 'inline' | 'expandable'`, por defecto `'expandable'`.**
- Actividad pasa `'inline'`: el campo ocupa el `flex-1` de la fila, con un botón para limpiar cuando hay texto, y a la derecha quedan los otros tres íconos. No hay botón «Cancelar».
- En nativa, la barra vive en la pantalla, así que el cambio es local: un campo con el mismo borde y radio que `ToolbarIconButton`.
- En ambos, el campo mantiene el debounce de 300ms existente.

**7. Scrim como token.**
- En `packages/ui-tokens/src/theme.css` se agrega `--scrim: rgba(11, 26, 43, 0.62)` en `:root` y `--color-scrim: var(--scrim)` en `@theme`. Se corre el codegen para regenerar `tokens.cjs` y el CSS de mobile.
- Web usa `bg-scrim` en `drawer.tsx` y `dialog.tsx`, y mantiene `backdrop-blur-[2px]`.
- Nativa: las cuatro hojas pasan de `style={{ backgroundColor: … }}` a `className="bg-scrim"`. Si un `Pressable`/`Animated.View` no admite `className` en ese lugar, se lee `tokens.colors.scrim.DEFAULT`, nunca un literal.
- `.dark` no necesita override: el scrim es igual en los dos temas.

## Risks / Trade-offs

- [Que el botón aparezca después de cargar puede pasar desapercibido] → Mitigación: el tono dorado y la insignia lo destacan. El inicio sigue mostrando el aviso de una línea, que es donde la spec ubica el aviso «para enterarse».
- [El scrim más oscuro también cambia diálogos de confirmación y hojas chicas de toda la app] → Mitigación: es intencional (decisión del PO de aplicarlo al sistema actual). Se verifica abriendo cada uno en web y en la app nativa.
- [`MovementFilters` y `MovementList` ganan una opción cada uno] → Mitigación: las dos tienen por defecto el comportamiento actual, así que los otros consumidores no cambian.
