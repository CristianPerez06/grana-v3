## 1. Lógica compartida, copy y tokens

- [x] 1.1 Agregar `reviewAlertTone(pending, today)` en `packages/recurrences/src/review-surface.ts` y exportarlo. Tests en `packages/recurrences/__tests__/review-surface.test.ts`: vencido → `due`, hoy → `due`, todo futuro → `upcoming`, una vencida y una futura → `due`. Verificar con `pnpm test`.
- [x] 1.2 Borrar `REVIEW_BLOCK_STARTS_OPEN`, `stuckRules` y `StuckRule` del paquete y del `index.ts`, junto con sus tests. Verificar con un `grep` en `apps/` y `packages/` que no queden usos (los dos bloques se ajustan en 2 y 3).
- [x] 1.3 En `@grana/i18n-messages` (es y en), agregar `recurrences.pending.alert` (plural), `all_clear_title` y `back`; renombrar `stuck_rebuilding` a una clave sin "trabada"; borrar `stuck` y `stuck_unnamed`. Verificar con la suite de claves i18n en `pnpm test`.
- [x] 1.4 Agregar el token `--warning-border` (`#EAD9A8`) en `packages/ui-tokens/src/theme.css` y en `packages/ui-tokens/src/tokens.cjs` (lo que lee nativo), y verificar que el `pnpm typecheck:mobile` pase.

## 2. Web

- [x] 2.1 Convertir `PendingRecurrencesBlock` en la lista de la pantalla: sacar el botón plegable, `isOpen` y las líneas de trabadas; dejar el aviso de reconstrucción una sola vez arriba de la lista; reemplazar el `#EAD9A8` inline por el token. El estado vacío muestra «Todo al día» con un botón Volver. Verificar con `pnpm typecheck` y `pnpm lint`.
- [x] 2.2 Crear `ReviewPendingAlert` en `apps/web/lib/recurrences/components/`: lee `QUERY_KEYS.recurrencesPendingInstances`, usa `reviewFeedState` (esqueleto mientras carga, `RecurrenceFailureNotice` si falla, nada si está vacío), muestra el tono según `reviewAlertTone`, tiene área táctil de 44px con `::after` y recibe `from` para armar `/transactions/recurring/review?from=…`. Verificar con `pnpm typecheck`.
- [x] 2.3 Crear `app/(app)/transactions/recurring/review/page.tsx` (shell de servidor con auth) y su contenido cliente: `PageHeader` con título, descripción y `backLink` derivado de `from` (`dashboard`, `transactions`, y el hub por defecto), y la lista de 2.1. Verificar abriendo la ruta con `?from=dashboard` y sin `from`.
- [x] 2.4 Reemplazar el bloque por `ReviewPendingAlert` en `dashboard-content.tsx` (`from=dashboard`), `transactions-content.tsx` (`from=transactions`) y `recurring/page.tsx` (`from=hub`), y sacar del hub las lecturas de servidor que solo alimentaban el bloque. Verificar con `pnpm typecheck` y `pnpm build`.

## 3. Nativo

- [x] 3.1 Separar `PendingRecurrencesBlock` en la lista de la pantalla (sin plegado ni trabadas, con el aviso de reconstrucción una sola vez y «Todo al día» con Volver) y `ReviewPendingAlert` en `apps/mobile/components/recurrences/`: query `['recurrences','pending']`, `SkeletonBlock` mientras carga, `RecurrenceFailureNotice` si falla, tono por `reviewAlertTone` con tokens `warning`/`warning-bg`/`warning-border` o slate, y `hitSlop` con un comentario sobre la diferencia con web. Verificar con `pnpm typecheck:mobile`.
- [x] 3.2 Crear `app/(app)/transactions/recurring/review.tsx` con `FormScreen`: título, descripción y un Volver que navega al destino que da `from` (no `router.back()`). Verificar con `pnpm typecheck:mobile`.
- [x] 3.3 Montar el aviso en `app/(app)/dashboard.tsx`, `app/(app)/transactions/index.tsx` y `app/(app)/transactions/recurring/index.tsx` en lugar del bloque, con su `from`. Verificar con `pnpm typecheck:mobile` y el test de cableado de invalidaciones de mobile.

## 4. Paridad y verificación

- [x] 4.1 Actualizar `apps/web/lib/recurrences/__tests__/review-surface-parity.test.ts`: sacar las aserciones de plegado y trabadas, y fijar que el aviso de las dos plataformas usa `reviewAlertTone` y que ninguna superficie vuelve a mostrar filas fuera de la pantalla. Verificar con `pnpm test`.
- [x] 4.2 Correr `pnpm verify` y dejarlo en verde.
- [x] 4.3 Darle al usuario los pasos de QA manual en web de escritorio, web en celular y la app nativa: el aviso dorado y el neutro en las tres pantallas, entrar y volver desde cada una, resolver el último y ver «Todo al día», y confirmar que el aviso desaparece al volver.
