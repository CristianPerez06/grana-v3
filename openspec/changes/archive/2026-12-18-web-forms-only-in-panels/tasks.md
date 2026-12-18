## 1. Regla compartida y chequeo

- [x] 1.1 Sumar `isEditableWithMovementForm(type)` a `@grana/movement-form`, que es falso para `reimbursement` y `settlement`, con su test. Usarlo en el `buildMovementEditContext` de web y de la app, en lugar de la condición repetida a mano. Verificar: pasan el test del paquete, `pnpm typecheck` y `pnpm typecheck:mobile`.
- [x] 1.2 Escribir el chequeo automático en `apps/web/lib/__tests__/`: carpetas de ruta `new` o `edit` bajo `apps/web/app`, y literales que empiezan con `/` y terminan en `/new` o `/edit`, con o sin query string (design, decisión 8). Verificar: hoy falla, y nombra las 8 carpetas y los 7 literales del inventario.

## 2. Web: cada entrada abre su panel

- [x] 2.1 Hacer que «Cargar límite» (`card-limit-panel.tsx`) abra el panel de edición de la tarjeta (`useEditCardDrawer().openEdit`), y quede deshabilitado si falta el provider. Verificar: el chequeo deja de nombrar `card-limit-panel.tsx`, y pasa `pnpm typecheck`.
- [x] 2.2 Hacer que «Crear cuenta» del estado vacío use `CreateAccountButton`, con las instituciones que ya tiene el contenedor. Solo la copia del encabezado responde a `?nuevaCuenta=1`. Verificar: el chequeo deja de nombrar `empty-accounts-state.tsx`, y pasa `pnpm typecheck`.
- [x] 2.3 Dejar el lápiz del detalle de cuenta como botón deshabilitado mientras el panel no está listo, y sacar el `router.push` del menú de fila. Verificar: el chequeo deja de nombrar `account-detail-header.tsx` y `account-row-menu.tsx`.
- [x] 2.4 Mostrar «Editar» de un movimiento solo si su panel puede abrir (`canEdit && edit != null && editCategories != null`), y sacar el `router.push` a la página. Verificar: el chequeo deja de nombrar `detail-actions.tsx`, y pasan los tests del detalle.
- [x] 2.5 Quitar «+ Agregar moneda» de `account-detail-content.tsx` y el `revalidatePath('/accounts/new')` de `app/_actions/institutions.ts`. Verificar: el chequeo ya no nombra ningún literal.

## 3. Web: borrar las páginas

- [x] 3.1 Mudar los cinco formularios que viven dentro de las rutas junto a su panel (design, decisión 2) y actualizar sus imports, incluidas las rutas fijas de `category-invalidation.test.ts`. Verificar: pasan `pnpm typecheck` y `pnpm test:web`.
- [x] 3.2 Borrar las 8 carpetas de rutas, con sus `layout.tsx`, `loading.tsx` y `edit-chrome.tsx`. Verificar: el chequeo da verde, y `find apps/web/app -type d \( -name new -o -name edit \)` no devuelve nada.
- [x] 3.3 Sacar la prop `variant` y la rama de página de los siete formularios y de `MovementForm`, junto con `pageExit`, la vuelta después de guardar y lo que solo leía la página. Borrar el test «card full page Cancelar» de `discard-guard-panels.test.tsx`. Verificar: pasan `pnpm typecheck`, `pnpm test:web` y los tests de cobertura de descarte.
- [x] 3.4 Sacar `/(new|edit)$/` de `LOAD_SCREEN_PATTERNS` en `lib/nav.ts`, y los casos `…/new` de `nav.test.ts`. Verificar: pasa `nav.test.ts`.
- [x] 3.5 Actualizar los comentarios que mencionan las páginas de respaldo: los botones de alta, los drawers de edición, `edit-context.ts`, `movement-form.tsx`, `categories-header.tsx` y `onboarding-fork.tsx`. Verificar: `rg` de las 8 rutas en `apps/web` no devuelve código ni comentarios desactualizados.

## 4. App nativa: mismas correcciones

- [x] 4.1 Sumar a `CardLimitPanel` el botón «Cargar límite», que abre la pantalla de edición de la tarjeta en `(forms)` con la misma acción que usa el lápiz del encabezado. Verificar: pasa `pnpm typecheck:mobile`, y el ítem «Edit-limit CTA» queda tildado en `docs/mobile-web-parity.md`.
- [x] 4.2 Hacer que el `canEdit` del detalle nativo de movimiento use `isEditableWithMovementForm`. Verificar: pasan `pnpm typecheck:mobile` y los tests de mobile.

## 5. Quitar la gestión de monedas

- [x] 5.1 Antes de borrar, confirmar con la persona que la consulta de solo lectura en Neon (cuentas cash o bank con menos de dos monedas activas) devolvió vacío. Si devolvió algo, frenar y decidir.
- [x] 5.2 App: quitar la píldora, `canAddCurrency` y `goCurrency` del detalle de cuenta. Borrar `(tabs)/accounts/[id]/currency.tsx` y `AccountCurrenciesSkeleton.tsx`, y los mutators de monedas de `lib/accounts/mutations.ts`. Sacar `['accounts', 'currency']` de `LOAD_SCREENS` y su caso de `tab-bar-visibility.test.ts`. Verificar: pasan `pnpm typecheck:mobile` y los tests de mobile.
- [x] 5.3 Web: borrar las server actions `addCurrencyToAccount` y `deactivateCurrencyFromAccount`. Verificar: pasa `pnpm typecheck`.
- [x] 5.4 Paquetes: borrar las dos mutations de `@grana/accounts` y sus tests, y `addCurrencySchema` con su tipo de `@grana/validation`, junto con su fila del README. Verificar: pasan `pnpm test`, `pnpm typecheck` y `pnpm typecheck:mobile`.
- [x] 5.5 i18n: borrar de `es.json` y `en.json` las claves que solo usaba la gestión de monedas. Antes de borrar cada una, buscarla en las dos apps y en los paquetes. Verificar: pasa el test de claves i18n.

## 6. Documentación y cierre

- [x] 6.1 Sumar la regla a la línea de descarte de `AGENTS.md` (design, decisión 10). Verificar: pasa `pnpm check:doc-budgets`.
- [x] 6.2 Correr `pnpm verify` completo. Verificar: sale con código 0.
