## 1. Base compartida

- [x] 1.1 Agregar a `@grana/ui-contracts` el tipo `QuickAddFanProps` y las medidas del «+» y del abanico (design § 7); verificar con `pnpm typecheck` y `pnpm typecheck:mobile`
- [x] 1.2 Agregar al catálogo de `@grana/i18n-messages` (es y en) las claves de «Nuevo», «Menú», «Escribir», «Dictar», «Foto», y las etiquetas accesibles «Registrar movimiento» / «Cerrar» del «+»; verificar que los tests de catálogo pasan (`pnpm test`)

## 2. Web: visibilidad de la barra y pestaña activa

- [x] 2.1 Reemplazar en `apps/web/lib/nav.ts` las listas `CHROMELESS_SECTIONS`/`CHROMELESS_SCREENS` por la regla de pantallas de carga (design § 1) y agregar el cálculo de «Menú activo» para las secciones del menú (design § 2); cubrir con tests de `nav` las rutas `/accounts`, `/accounts/[id]`, `/cards/[id]/periods`, `/settings/categories`, `/shared/settings` (barra visible) y `/accounts/new`, `/cards/[id]/edit`, `/cards/[id]/periods/[p]/pay`, `/settings/password`, `/shared/settle` (sin barra)
- [x] 2.2 Publicar `--tab-bar-inset` con la saliente del «+» en toda ruta con barra (design § 8); verificar a 375px que la última fila de `/accounts`, `/cards/[id]` y `/settings` no queda tapada

## 3. Web: barra de cinco posiciones y abanico

- [x] 3.1 Rehacer la `TabBar` del shell: cinco posiciones, Menú como pestaña con ícono de hamburguesa, «+» elevado con etiqueta «Nuevo»; verificar a 375px contra `docs/design/tab-bar-quick-add/web/tab-bar-quick-add.html`
- [x] 3.2 Construir el abanico web (velo, «+» → «×», Dictar apagado, Escribir, Foto como `<label>` con input de imagen, cierre con velo/«×»/Escape, sin animación con `prefers-reduced-motion`); verificar con un test de componente que Escribir llama `openCreate`, Dictar no hace nada y Escape cierra
- [x] 3.3 Escribir y Foto abren el drawer sin cuenta en toda pantalla (design § 3): sin contexto entre la pantalla y el «+»; los botones propios del detalle de cuenta y de tarjeta siguen pasando la cuenta
- [x] 3.4 Cambiar `openCreate` a `(options?: { accountId?, scanFile? })` (sin `tab`: un alta nueva ya arranca siempre en Gasto), hacer que el drawer arranque en Gasto y que `ReceiptScanButton` pueda arrancar con un archivo inicial (design § 4); actualizar todos los llamados y verificar con `pnpm typecheck` y un test del formulario que con `scanFile` arranca la lectura
- [x] 3.5 Deshabilitar el «+» mientras `useMovementDrawer()` es `null` y Foto cuando `['receiptScanEnabled']` no es `true`; verificar ambos estados en el test del abanico

## 4. Web: sacar el botón flotante

- [x] 4.1 Quitar `QuickAddFab` del dashboard, Actividad, Hogar, detalle de cuenta y detalle de tarjeta, y los paddings que reservaban lugar para él; borrar `apps/web/lib/transactions/components/quick-add-fab.tsx` y `apps/web/components/ui/fab.tsx` (y su story); verificar con `grep -rn "QuickAddFab\|ui/fab" apps/web` sin resultados y `pnpm lint`

## 5. Nativo: visibilidad del tab bar y pestaña activa

- [x] 5.1 Reemplazar en `TabBar.tsx` el cálculo `chromeless` por la regla de pantallas de carga (`pay`, `currency`, `password`, `settle`) y marcar Menú en `accounts`/`cards`/`savings`/`settings` (design § 1 y § 2); mover la lógica a un módulo puro de `apps/mobile/lib/` con su test
- [x] 5.2 Exportar `TAB_BAR_OVERHANG` y aplicarlo al padding inferior de cada pantalla con tab bar; reemplazar los `pb-28`/`pb-32` que reservaban el botón flotante y quitar el padding de safe-area que ahora pinta el tab bar en las secciones del menú; verificar con una lectura de cada pantalla de `accounts`, `cards`, `savings`, `settings` y `home`

## 6. Nativo: tab bar de cinco posiciones y abanico

- [x] 6.1 Rehacer el `TabBar`: cinco posiciones, Menú como pestaña con ícono de hamburguesa (sin círculo verde), «+» elevado con etiqueta «Nuevo»; verificar con `pnpm typecheck:mobile`
- [x] 6.2 Construir el abanico nativo en un `Modal` transparente que redibuja el «×» sobre el «+» medido con `measureInWindow` (design § 6), con Dictar apagado y sin animación si el sistema pide reducir movimiento
- [x] 6.3 Escribir y Foto empujan `/activity/new` sin `presetAccount` en toda pantalla (design § 3)
- [x] 6.4 Soportar `scan=1` en `/activity/new`: arrancar en Gasto y disparar el chooser de `ReceiptScanButton` al terminar la presentación del modal (design § 5); Foto apagado cuando el servicio no está configurado
- [x] 6.5 Borrar `apps/mobile/components/transactions/QuickAddFab.tsx` y quitarlo del dashboard, Actividad, Hogar, detalle de cuenta y de tarjeta; verificar con `grep -rn QuickAddFab apps/mobile` sin resultados

## 7. Verificación

- [x] 7.1 Correr `pnpm verify` y dejarlo en verde (todo verde salvo `check:unarchived`, que pasa al archivar)
- [x] 7.2 Revisar en web a 375px y en escritorio: barra en dashboard, Actividad, Hogar, Cuentas, detalle de cuenta, Tarjetas, detalle de tarjeta, Ahorro y Ajustes; sin barra en edición de tarjeta, pago de resumen, contraseña y saldar; Foto abre el selector en Safari de iPhone; escritorio sin cambios (validado por el usuario)
- [x] 7.3 Pedirle al usuario la prueba en la app nativa (iPhone y Android) de la misma lista, más Foto con el escaneo automático; anotar el resultado (validado por el usuario en iPhone y Android)
- [x] 7.4 Actualizar `AGENTS.md` donde nombra el botón flotante y los tabs (§ Web ↔ Mobile, módulo `web-app-shell`), y renombrar `docs/design/tab-bar-quick-add-b/` a `docs/design/tab-bar-quick-add/`
