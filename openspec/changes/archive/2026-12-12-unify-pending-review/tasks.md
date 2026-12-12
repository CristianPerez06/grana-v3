## 1. Lógica compartida (`@grana/recurrences`)

- [x] 1.1 Agregar `reviewInboxState` a `packages/recurrences/src/review-surface.ts` con los estados `hidden` / `failed` / `suggestion-only` / `count` y las reglas de combinación de design.md §1. Exportarlo desde `src/index.ts`
- [x] 1.2 Agregar la elección de la copy del nombre accesible (total + desglose, omitiendo lo que vale cero; «1 sugerencia para revisar»), para que las dos apps no armen el texto por su cuenta
- [x] 1.3 Cambiar `REVIEW_SCREEN_PATH` a `/activity/review` y hacer que `reviewBackHref` caiga en `/activity` sin `from`
- [x] 1.4 Tests en `packages/recurrences/__tests__/review-surface.test.ts`: un caso por cada scenario de tono, conteo, sólo sugerencias, falla parcial, actualización fallida con datos previos, falla de sugerencias y `reviewBackHref`

## 2. Copies (`@grana/i18n-messages`)

- [x] 2.1 Agregar en `es` y `en`: el título y subtítulo de «Por revisar», el rótulo «N por revisar» y su nombre accesible con desglose, «No se pudo leer» del botón, los títulos de sección (Vencimientos, Sugerencias), «todo al día» de la pantalla, y la falla de la sección de reintegros con reintentar. Reusar las keys existentes de reintegros y sugerencias para filas y acciones
- [x] 2.2 Quitar las keys que dejan de usarse (el aviso de una línea), comprobándolo con un `grep` en las dos apps

## 3. Web: pantalla «Por revisar»

- [x] 3.1 Extraer `PendingReimbursementsList` de `apps/web/lib/transactions/components/pending-reimbursements-block.tsx` (filas + estado por fila + `onResolved`). El bloque del detalle de cuenta queda como encabezado plegable + lista, y se comporta igual que hoy
- [x] 3.2 Extraer `RecurrenceSuggestionCard` de `recurrence-suggestion-banner.tsx`: cuerpo sin encabezado plegable, con «y N más» cuando `total_pending > 1` y `onResolved`
- [x] 3.3 Convertir `review-pending-screen.tsx` en la pantalla «Por revisar»: secciones Vencimientos → Reintegros a confirmar → Sugerencias, ocultar una sección vacía, falla por sección con reintentar (sugerencias: no se muestra), un único aviso de éxito en la pantalla y «todo al día» según `reviewInboxState`
- [x] 3.4 Crear `apps/web/app/(app)/activity/review/page.tsx` (shell de auth + `from`) y dejar `activity/recurring/review/page.tsx` como `redirect()` a la ruta nueva conservando `from`

## 4. Web: el botón en tres encabezados

- [x] 4.1 Crear `useReviewInbox()` en `apps/web/lib/recurrences/` con las tres `useQuery` con las mismas query keys que usan hoy la pantalla, el bloque y el banner (`retry: false` en las de plata, `staleTime` de 30 min en la de sugerencias)
- [x] 4.2 Reescribir `ReviewPendingButton` sobre `reviewInboxState`: prop `origin`, estados `count` (dorado/neutro), `suggestion-only` (ícono solo) y `failed` («No se pudo leer» / insignia «!» con tokens `error`). Escritorio con rótulo; debajo de `md`, ícono con insignia y área táctil de 44px
- [x] 4.3 Montarlo en `activity/_components/transactions-header.tsx` (`origin="transactions"`), en `dashboard/_components/dashboard-header.tsx` a la izquierda de «Nuevo movimiento» (`origin="dashboard"`, sin depender de la query del perfil) y en el header de `activity/recurring/page.tsx` a la izquierda de «Nueva recurrencia» (`origin="hub"`)
- [x] 4.4 Quitar `ReviewPendingAlert` del dashboard y del hub, y borrar el componente
- [x] 4.5 Quitar `RecurrenceSuggestionBannerContainer` y `PendingReimbursementsBlockContainer` de `activity/_components/transactions-content.tsx` y borrar los dos contenedores
- [x] 4.6 Actualizar los tests web: `review-pending-button.test.tsx` (tres estados nuevos, la falla ya no oculta), `review-pending-feed.test.tsx` (sin el aviso) y `review-surface-parity.test.ts`; agregar un test de la pantalla con las tres secciones y la falla de una

## 5. Nativo

- [x] 5.1 Crear `useReviewInbox()` nativo en `apps/mobile/lib/recurrences/` con las mismas query keys que usan hoy la pantalla, `PendingReimbursementsBlock` y `RecurrenceSuggestionBanner`
- [x] 5.2 Reescribir `apps/mobile/components/recurrences/ReviewPendingButton.tsx` sobre `reviewInboxState`, con prop `origin`, tokens `warning`/`slate`/`error` y `hitSlop` para los 44px
- [x] 5.3 Montarlo en `components/dashboard/DashboardHeader.tsx` (a la derecha del saludo, en la banda navy), en el header de la pestaña Actividad y en el de `activity/recurring/index.tsx` junto al «+»
- [x] 5.4 Quitar `ReviewPendingAlert` del dashboard y del hub, y borrar el componente; quitar `RecurrenceSuggestionBanner` y `PendingReimbursementsBlock` de `app/(app)/(tabs)/activity/index.tsx`
- [x] 5.5 Extraer la lista de filas de `PendingReimbursementsBlock` nativo (sin encabezado plegable ni aviso propio, con `onResolved`) y el cuerpo de `RecurrenceSuggestionBanner` como tarjeta
- [x] 5.6 Crear la pantalla `app/(app)/(tabs)/activity/review.tsx` con las tres secciones, igual que la web (orden, sección vacía oculta, falla por sección, aviso único, «todo al día»), y dejar `activity/recurring/review.tsx` como `<Redirect>` que conserva `from`
- [x] 5.7 Si un test de `apps/mobile/lib/` fija lo que se invalida después de confirmar un reintegro, una sugerencia o un vencimiento, confirmar que alcanza a las keys que lee el botón

## 6. Specs, mockups y verificación

- [x] 6.1 Revisar con `grep` que ningún componente o copy siga mencionando el aviso de una línea, el banner o el bloque del feed (web y nativo)
- [x] 6.2 Correr `pnpm verify` (lint, typecheck web y mobile, tests de todo el monorepo, `openspec:check`)
- [x] 6.3 Dejar los comandos de QA manual: web escritorio, web a ancho de teléfono y app nativa, para los casos de la tabla `docs/design/review-inbox/components/review-button.html`, más el header del inicio a 320px con fuente grande y el header del hub con dos botones
