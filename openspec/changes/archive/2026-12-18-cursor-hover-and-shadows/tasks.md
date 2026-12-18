## 1. Tokens y codegen (`@grana/ui-tokens`)

- [x] 1.1 Editar `packages/ui-tokens/src/theme.css`:
  - `--page` pasa a `#F1F3F6`;
  - sumar `--state-hover`, `--state-pressed`, `--card-hover` y `--fill-muted` en `:root` y en `.dark`, con los valores de design D2, D3 y D7;
  - `--muted` pasa a `var(--fill-muted)` en los dos bloques;
  - mapear esos cuatro tokens como `--color-*` en `@theme inline`;
  - darle a `--shadow-sm` el valor de D4;
  - sumar las cuatro `--shadow-button-*` de D5.

  Verificar con `grep`: cada token nuevo está en `theme.css`, y `--shadow-md`, `--shadow-lg` y `--shadow-xl` no cambiaron.
- [x] 1.2 Editar `packages/ui-tokens/scripts/codegen.mjs`:
  - leer los `--shadow-*` de `@theme inline` y emitirlos como `boxShadow` en `tokens.cjs`, con el texto CSS tal cual;
  - emitir `src/tokens.d.cts` con los tipos de `colors`, `borderRadius` y `boxShadow`, con los nombres como uniones literales;
  - comentar por qué las sombras no van a `tailwind.config.js` (D6).

  Correr `pnpm --filter @grana/ui-tokens codegen`. Verificar:
  - `tokens.cjs` tiene `boxShadow.sm`, `boxShadow['button-primary']`, `colors['state-hover']` y `colors['fill-muted']`;
  - `tokens.css` tiene `--state-hover` y `--page: #F1F3F6`.
- [x] 1.3 Actualizar `packages/ui-tokens/README.md`:
  - la tabla de exports suma `boxShadow` y `tokens.d.cts`;
  - explicar cómo usa el nativo una sombra, con `style={{ boxShadow }}`, y por qué no con una clase.

  Verificar leyendo el README contra el código.

## 2. Cursor en la web

- [x] 2.1 Agregar la regla de D1 en `apps/web/app/globals.css`, dentro de `@layer base`. Verificar: la regla está en el archivo y el build de 6.1 compila.
- [x] 2.2 Antes de tocar `Button`, buscar los `Button` que pueden deshabilitarse y están dentro de una fila o tarjeta clickeable: con D1, un click sobre ellos deshabilitados ya no llega a la fila. Verificar: los que aparezcan se suman a la revisión visual de 6.2.
- [x] 2.3 Editar `apps/web/components/ui/button.tsx` con la base y las variantes de D5:
  - la base suma `border border-transparent`;
  - salen `cursor-pointer` y `disabled:pointer-events-none`;
  - entra `disabled:cursor-default disabled:opacity-50 disabled:shadow-none`;
  - los hovers y estados de presionado van con `not-disabled:`;
  - `md` y `lg` devuelven en el padding el píxel del borde, para que ningún botón crezca;
  - las 6 pantallas que le dan al botón un color propio escriben su hover con el mismo prefijo `not-disabled:`, para que su color siga ganando: `pay-hero-card`, `invite-card`, `debt-section`, `eye-mask-toggle`, `category-row` y `subcategory-list`.

  Verificar: `pnpm --filter web lint` pasa, y el `grep` de `pointer-events-none` en el archivo no devuelve nada.
- [x] 2.4 Sacar el «prohibido» de los primitivos:
  - `switch.tsx`, `segmented.tsx`, `toggle-chip.tsx` e `input.tsx`: se borra;
  - `label.tsx`: `peer-disabled:cursor-default`;
  - `dropdown-menu.tsx`: `data-[disabled]:cursor-default`, y `data-[highlighted]:bg-state-hover`.

  Sacarles también el `cursor-pointer` que la regla global ya cubre. Verificar: `grep -n "not-allowed" apps/web/components/ui/*.tsx` no devuelve nada.
- [x] 2.5 Sacar el «prohibido» de los sitios armados a mano:
  - `app/(app)/settings/_components/language-switcher.tsx:37`;
  - `app/(app)/cards/_components/wallet-filter-chips.tsx:57`;
  - `app/(app)/dashboard/_components/month-navigator.tsx:40`, que queda `opacity-30 pointer-events-none`;
  - `lib/transactions/components/quick-add-fan.tsx:119` y `:146`;
  - `lib/transactions/components/movement-filters.tsx:431`, `:455`, `:601` y `:908`.

  Verificar: `grep -rn "not-allowed" apps/web/app apps/web/components apps/web/lib` no devuelve nada.
- [x] 2.6 Revisar cada `cursor-pointer` que quede. Se buscan con `grep -rn "cursor-pointer" apps/web/app apps/web/components apps/web/lib`.
  - Si está sobre un `button`, un enlace o un elemento con rol de control, se borra.
  - Solo se queda en un clickeable sin rol.
  - Hay que revisar en especial los tres que hoy muestran la manito deshabilitados: `app/(app)/accounts/_components/account-row-menu.tsx:73` y `app/(app)/settings/_components/show-cents-toggle.tsx:18` y `:31`.

  Verificar: cada `cursor-pointer` que queda está sobre un elemento sin rol de control, y ninguno puede deshabilitarse sin llevar `disabled:cursor-default`.

## 3. Velo de hover y toque en la web

- [x] 3.1 Reemplazar los hovers grises de `apps/web/app`, `components` y `lib` según la tabla de D2:
  - incluye `globals.css`, por los días del calendario;
  - borrar `ROW_HOVER` y `--row-hover` de `lib/transactions/components/movement-form.tsx`;
  - sobre superficies navy, usar `bg-white/10`; hay que revisar `app/(app)/savings/_components/savings-headline.tsx`;
  - un control blanco opaco lleva `hover:bg-card-hover` (D3), y uno con relleno gris propio o con relleno al elegirlo lleva el velo encima, `hover:veil-hover`.

  Se encuentran con `grep -rnE "(hover|active|data-\[highlighted\]):bg-(page|border-soft|border|muted|surface-sunken|\[#FBFCFD\]|\[var\(--row-hover\)\])" apps/web/app apps/web/components apps/web/lib`, más `grep -n "rdp-day_button:hover" apps/web/app/globals.css`.

  Verificar: el primer `grep` no devuelve nada, el calendario usa `var(--state-hover)` y `pnpm --filter web lint` pasa.
- [x] 3.2 Escribir la prueba guardiana `apps/web/lib/__tests__/interaction-states.test.ts`, según D9. Verificar:
  - `pnpm test:web` pasa;
  - la prueba falla, nombrando el archivo, si se agrega a propósito un `hover:bg-page` o un `cursor-not-allowed` en un archivo de `app/`. Después se saca.

## 4. Tarjetas y botones armados a mano en la web

Para las tarjetas, el `className` que se le pasa a `Card` lleva solo layout y espaciado. Para los botones, se conserva el ancho y el alto de hoy. El `Button` ocupa todo el ancho por defecto, así que donde hoy no lo ocupa va `w-auto`.

- [x] 4.1 Pasar a `Card` las tarjetas de Ajustes y Cuentas:
  - `app/(app)/settings/loading.tsx:4`;
  - `app/(app)/settings/_components/settings-section.tsx:13`;
  - `app/(app)/accounts/_components/active-accounts-skeleton.tsx:9`;
  - `app/(app)/accounts/_components/accounts-hint.tsx:34`;
  - `app/(app)/accounts/_components/empty-accounts-state.tsx:9`;
  - `app/(app)/accounts/_components/account-section.tsx:21`, la lista de cuentas activas. La de archivadas conserva el recuadro punteado, sin sombra.

  Verificar: en esos archivos no queda `rounded-2xl` con `bg-card` fuera de un `Card`.
- [x] 4.2 Pasar a `Card` las tarjetas de Recurrencias:
  - `app/(app)/activity/recurring/loading.tsx:21`;
  - `app/(app)/activity/recurring/[id]/loading.tsx:15` y `:23`.

  Verificar igual que en 4.1.
- [x] 4.3 Pasar a `Card` las tarjetas de Tarjetas:
  - `app/(app)/cards/_components/period-movements-pane.tsx:60`;
  - `app/(app)/cards/[id]/loading.tsx:14`, `:18` y `:26`;
  - `app/(app)/cards/_components/lifecycle-timeline.tsx:91` y `:151`;
  - `app/(app)/cards/[id]/periods/loading.tsx:12`;
  - `app/(app)/cards/[id]/periods/[periodId]/pay/loading.tsx:9`.

  Verificar igual que en 4.1.
- [x] 4.4 Pasar a `Card` las tarjetas de Compartido, Inicio y Ahorro:
  - `app/(app)/shared/settings/loading.tsx:12` y `:19`;
  - `app/(app)/shared/settings/_components/settings-form.tsx:83`, `:105`, `:137` y `:175`;
  - `app/(app)/shared/settle/loading.tsx:10`;
  - `app/(app)/shared/settle/_components/settle-form.tsx:182`;
  - `app/(app)/shared/setup/loading.tsx:2`;
  - `app/(app)/shared/(home)/_components/teaser-section.tsx:19`;
  - `app/(app)/dashboard/_components/spending-overview-container.tsx:134` y `:205`;
  - `lib/transactions/components/category-spending-overview.tsx:541`;
  - `app/(app)/savings/_components/savings-breakdown.tsx:325` y su esqueleto, `savings-skeletons.tsx:64`;
  - `lib/savings/components/savings-drawer.tsx:686`.

  Verificar: no queda ningún elemento fuera de `Card` cuyo `className` junte `rounded-2xl` y `bg-card`, salvo los exentos de D8: los recuadros punteados, las fichas que ya están dentro de una tarjeta y la burbuja de la guía. La búsqueda tiene que leer el `className` entero, no línea por línea: la de una sola línea no vio 11 tarjetas.
- [x] 4.5 Pasar a `Button` las acciones de Actividad y Recurrencias:

  | Archivo | Línea | Variante |
  |---|---|---|
  | `app/(app)/activity/[txId]/_components/detail/detail-actions.tsx` | 220 | `ghost` |
  | `app/(app)/activity/[txId]/_components/detail/detail-actions.tsx` | 232 | `secondary` |
  | `app/(app)/activity/[txId]/_components/detail/detail-actions.tsx` | 243 | `destructive` |
  | `app/(app)/activity/recurring/[id]/_components/recurrence-actions.tsx` | 119 | `secondary` |
  | `app/(app)/activity/recurring/[id]/_components/recurrence-actions.tsx` | 127 | `destructive` |
  | `app/(app)/activity/recurring/[id]/_components/recurrence-edit-drawer.tsx` | 404 | `secondary` |
  | `app/(app)/activity/recurring/[id]/_components/recurrence-edit-drawer.tsx` | 412 | `primary` |
  | `app/(app)/activity/recurring/_components/create-recurrence-modal.tsx` | 892 | `primary` |
  | `app/(app)/activity/_components/discard-changes-dialog.tsx` | 55 | `secondary` |
  | `app/(app)/activity/_components/discard-changes-dialog.tsx` | 63 | `destructive` |

  Verificar: en esos archivos no queda un `<button>` con un relleno de color escrito a mano, y `pnpm --filter web lint` pasa.
- [x] 4.6 Pasar a `Button` las acciones de los filtros, la guía y la calculadora:

  | Archivo | Línea | Variante |
  |---|---|---|
  | `lib/transactions/components/movement-filters.tsx` | 897 | `secondary` |
  | `lib/transactions/components/movement-filters.tsx` | 904 | `primary` |
  | `components/ui/coachmark-tour.tsx` | 212 | `secondary` |
  | `components/ui/coachmark-tour.tsx` | 220 | `primary` |
  | `components/ui/money-calculator-popover.tsx` | 167 | `primary` |

  Verificar igual que en 4.5.
- [x] 4.7 Pasar a `Button` las acciones de Cuentas y Tarjetas:

  | Archivo | Línea | Variante |
  |---|---|---|
  | `app/(app)/accounts/_components/bank-selector.tsx` | 265 | `secondary` |
  | `app/(app)/accounts/_components/bank-selector.tsx` | 272 | `primary` |
  | `app/(app)/cards/_components/deactivate-block-dialog.tsx` | 21 | `primary` |
  | `app/(app)/cards/[id]/_components/card-header-actions.tsx` | 125 | `secondary` |
  | `app/(app)/cards/[id]/_components/card-header-actions.tsx` | 133 | `destructive`, para archivar y para eliminar |
  | `app/(app)/cards/[id]/periods/[periodId]/_components/edit-dates-sheet.tsx` | 121 | `secondary` |
  | `app/(app)/cards/[id]/periods/[periodId]/_components/edit-dates-sheet.tsx` | 128 | `primary` |
  | `app/(app)/cards/[id]/periods/[periodId]/_components/revert-payment-action.tsx` | 139 | `secondary` |
  | `app/(app)/cards/[id]/periods/[periodId]/_components/revert-payment-action.tsx` | 147 | `destructive` |
  | `app/(app)/cards/[id]/periods/[periodId]/(overview)/page.tsx` | 207 | `<Button asChild><Link>`: `primary`, o `destructive` si el resumen está `vencido` |

  Verificar igual que en 4.5. Además, el `grep` de `bg-red-6` en `(overview)/page.tsx` no devuelve nada.
- [x] 4.8 Pasar a `Card` las 15 tarjetas de la segunda pasada de D8, que tenían la esquina escrita a mano o más redondeada. Las que tienen otra esquina la conservan en el `className` del `Card`:
  - `app/(app)/activity/recurring/_components/recurring-tabs.tsx:104` y `:108`;
  - `app/(app)/activity/recurring/_components/upcoming-card.tsx:41`;
  - `app/(app)/activity/[txId]/_components/detail/detail-hero.tsx:34`, con `asChild`;
  - `app/(app)/activity/[txId]/_components/detail/glance.tsx:22`, la ficha `Tile`, con `asChild`;
  - `app/(app)/accounts/[id]/_components/account-detail-content.tsx:72`, con `asChild`;
  - `app/(app)/accounts/[id]/_components/pending-reimbursements-account-container.tsx:33`;
  - `app/(app)/accounts/[id]/loading.tsx:32`;
  - `app/(app)/settings/categories/_components/category-list.tsx:32`, `:55` y `:75`. Se borra la constante `panelClass`;
  - `app/(app)/settings/categories/loading.tsx:6`;
  - `app/(app)/settings/categories/[id]/subcategories/_components/subcategory-list.tsx:38`;
  - `app/(app)/settings/categories/[id]/subcategories/loading.tsx:11`;
  - `app/(app)/savings/_components/savings-headline.tsx:184`, Ahorro sin nada guardado.

  Verificar: `pnpm typecheck` pasa, y la prueba de 4.9 no encuentra tarjetas fuera de su lista de excepciones.
- [x] 4.9 Escribir la prueba guardiana `apps/web/lib/__tests__/card-and-button-primitives.test.ts`, según D9. Verificar:
  - pasa con el código de hoy;
  - falla, nombrando archivo y línea, si se plantan a propósito en un archivo de `app/` dos tarjetas y tres acciones armadas a mano: una esquina de 18px, clases juntadas con `cn()`, una constante del archivo y un `Link`;
  - deja pasar, en ese mismo archivo, un recuadro punteado y el relleno de un estado elegido;
  - falla si una excepción de la lista deja de existir.

  Después se saca lo plantado.

## 5. App nativa

- [x] 5.1 En `apps/mobile/components/ui/Card.tsx`, sacar `shadow-sm` y dibujar la sombra con `style={{ boxShadow: boxShadow.sm }}`, tomada del codegen y combinada con el `style` que reciba. Verificar: `pnpm typecheck:mobile` pasa.
  - `@grana/ui-tokens` pasa de `devDependencies` a `dependencies` del nativo, porque ahora la app lo lee mientras corre. El lockfile se actualizó con `pnpm install`.
  - Las tarjetas de Hogar usaban una constante propia, `CARD`, con el `shadow-sm` de NativeWind: 7 lugares en `app/(app)/(tabs)/home/` y `components/shared/`. Pasan a `Card`, y la constante se borra.
- [x] 5.2 Editar `apps/mobile/components/ui/Button.tsx` con las variantes nativas de D5:
  - la base suma `border border-transparent`;
  - el secundario pasa a `bg-card border-border`;
  - cada variante lleva su estado `active:`;
  - las sombras van por `style`, desde `boxShadow`;
  - deshabilitado no lleva sombra;
  - `md` y `lg` devuelven el píxel del borde, como en la web;
  - el `className` del contrato llega al `Pressable`, y un ancho del que llama (`w-auto`, `flex-1`) reemplaza el ancho completo por defecto.

  Verificar: `pnpm typecheck:mobile` pasa.
- [x] 5.3 En `apps/mobile/components/ui/SkeletonBlock.tsx`, cambiar `bg-border-soft` por `bg-fill-muted` y actualizar el comentario que explica el color. Verificar: `pnpm typecheck:mobile` pasa.
- [x] 5.4 Pasar a `<Button variant="secondary">` los dos botones con borde armados a mano:
  - `components/transactions/PendingReimbursementsList.tsx:155`, «Cancelar» reintegro;
  - `components/recurrences/RecurrenceSuggestionCard.tsx:135`, «Descartar».

  Verificar: `pnpm typecheck:mobile` pasa.
- [x] 5.5 Cambiar a `active:bg-state-pressed` los toques grises que quedan en `apps/mobile`:
  - `app/(app)/(tabs)/cards/[id]/periods/index.tsx:97`;
  - `components/cards/PayCardPeriodForm.tsx:736` y `:761`;
  - `components/recurrences/RecurrenceRuleCard.tsx:98`;
  - `components/accounts/PendingReimbursementsBlock.tsx:36`;
  - `components/categories/CategoryRow.tsx:214`;
  - `components/categories/SubcategoryList.tsx:138` y `:144`;
  - `components/accounts/AccountRowMenu.tsx:160`.

  Verificar: `grep -rnE "active:bg-(page|border-soft|border|muted|surface-sunken)\b" apps/mobile/app apps/mobile/components` no devuelve nada.
- [x] 5.6 Escribir la prueba guardiana `apps/mobile/lib/__tests__/pressed-states.test.ts`, según D9. Verificar:
  - `pnpm test` pasa;
  - la prueba falla, nombrando el archivo, si se agrega a propósito un `active:bg-page` en un archivo de `components/`. Después se saca.
- [x] 5.7 Completar los primitivos nativos para que los botones y las tarjetas de 5.8 y 5.9 pasen sin cambiar de aspecto (D8):
  - `Button` acepta un ícono al lado del texto. Las clases de texto del `className` van al texto y las demás al `Pressable`. Un ancho, un radio, un tamaño o un peso de quien lo usa reemplazan los propios. Anuncia su rol y su estado, y mientras carga muestra la ruedita al lado del texto;
  - `Card` deja que quien lo usa cambie el radio.

  Verificar: `pnpm typecheck:mobile` pasa.
- [x] 5.8 Pasar a `Card` las tarjetas nativas armadas a mano:
  - `components/accounts/AccountSection.tsx:39`, la lista de cuentas activas. La de archivadas conserva el recuadro punteado, sin sombra;
  - `components/transactions/detail/MovementDetailView.tsx:335` y su esqueleto, `MovementDetailSkeleton.tsx:39`;
  - `components/savings/SavingsHeadline.tsx:117`, Ahorro sin nada guardado;
  - `components/savings/SavingsLedger.tsx:58`, el pie de Ahorro.

  Verificar: `pnpm typecheck:mobile` pasa.
- [x] 5.9 Pasar a `Button` los botones nativos armados a mano:

  | Archivo | Línea | Variante |
  |---|---|---|
  | `app/(app)/(tabs)/accounts/index.tsx` | 47 | `primary` |
  | `app/(app)/(tabs)/settings/categories/index.tsx` | 50 | `primary` |
  | `app/(app)/(tabs)/settings/categories/[id]/subcategories/index.tsx` | 67 | `primary` |
  | `components/cards/CardsHeader.tsx` | 57 | `primary`, con el ícono `+` |
  | `components/movements/MovementList.tsx` | 113 | `primary` |
  | `components/accounts/BankSelector.tsx` | 303 | `secondary` |
  | `components/accounts/BankSelector.tsx` | 306 | `primary` |
  | `components/movements/MovementFiltersSheet.tsx` | 492 | `secondary` |
  | `components/movements/MovementFiltersSheet.tsx` | 495 | `primary` |
  | `components/transactions/MovementForm.tsx` | 1468 | `primary`, con `loading` |
  | `components/recurrences/RecurrenceForm.tsx` | 448 | `primary`, con `loading` |
  | `components/recurrences/RecurrenceEditForm.tsx` | 425 | `primary`, con `loading` |

  Verificar: `pnpm typecheck:mobile` y `pnpm lint:mobile` pasan, y no quedan importaciones sin uso.
- [x] 5.10 Escribir la prueba guardiana `apps/mobile/lib/__tests__/card-and-button-primitives.test.ts`, según D9. Verificar:
  - pasa con el código de hoy;
  - falla, nombrando archivo y línea, si se plantan a propósito en un archivo de `components/` dos tarjetas y dos `Pressable` armados a mano;
  - deja pasar, en ese mismo archivo, un recuadro punteado y el relleno de un estado elegido.

  Después se saca lo plantado.

## 6. Verificación

- [x] 6.1 `pnpm verify` pasa: lint, typecheck de la web y del nativo, pruebas y build.
  - Antes del archivo pasa `pnpm verify:code`, la mitad de código. La mitad de documentación falla a propósito mientras el change no esté archivado (`check:unarchived`), así que `pnpm verify` entero se vuelve a correr después de archivar.
- [x] 6.2 Revisión visual a cargo del usuario. No se corre la app: se le dan los comandos de la web (`pnpm dev`), del catálogo (`pnpm storybook`) y de la app nativa sobre el development build. Hay que revisar:
  - **Cursor, en escritorio.**
    - Tiene que aparecer la manito en botones, chips, ítems de menú, pestañas, desplegables y casillas.
    - Tiene que aparecer la flecha en lo deshabilitado: «Guardar» sin cambios, una opción deshabilitada de un segmentado, un interruptor deshabilitado, «Reactivar» en el menú de una cuenta y lo que haya sumado 2.2. También sobre los fondos oscuros y sobre la etiqueta «Fecha».
    - No puede aparecer el «prohibido» en ningún lado.
  - **Hover.** Una fila dentro de un día de Actividad, un ítem de la barra lateral, «Ver las otras N» de Recurrencias, los ítems del menú ⋮ y los días del calendario. Se tiene que notar sobre el blanco y sobre el gris.
  - **Botones.** Cada variante, también deshabilitada, sobre el fondo y dentro de una tarjeta, en Storybook y en una pantalla real. Dos variantes lado a lado miden lo mismo.
  - **Fondo y tarjetas.** Inicio, Actividad, Cuentas, Tarjetas y Ajustes. La barra lateral sigue blanca.
  - **Esqueletos.** Con la red lenta del navegador, el detalle de una cuenta y Actividad muestran sus esqueletos visibles sobre el fondo.
  - **Web a ancho de teléfono.** Lo mismo, sin hover.
  - **App nativa, en iOS y en Android:**
    - el fondo;
    - la sombra de las tarjetas, incluida la de un día de Actividad, que recorta su contenido;
    - los botones y su respuesta al tocar;
    - el velo en las filas de Categorías y en el menú de una cuenta;
    - los esqueletos.
  - **Lo que se pierda sobre el fondo nuevo.** Por ejemplo, la pista de un segmentado o un chip gris. Pasa a `bg-fill-muted` y se vuelve a mirar.
  - **Segunda pasada (D8).** Las tarjetas tienen sombra y conservan su esquina, y los botones miden lo mismo que antes.
    - En la web: Recurrencias, el detalle de un movimiento, el detalle de una cuenta, Categorías, Subcategorías y Ahorro sin nada guardado.
    - En el celular: los formularios de movimiento y de recurrencia, con el «Guardar» también mientras guarda; el «+» de Cuentas, Tarjetas, Categorías y Subcategorías; los filtros de Movimientos; el alta de un banco propio; la lista de movimientos vacía; la lista de cuentas; el detalle de un movimiento; y Ahorro.

  Verificar: el usuario confirma cada punto. Confirmado el 2026-12-18, en las dos pasadas.
