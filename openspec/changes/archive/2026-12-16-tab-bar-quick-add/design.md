## Context

Hoy la barra inferior existe dos veces, con la misma forma: `apps/web/app/(app)/_components/app-shell.tsx` (bajo `md`) y `apps/mobile/components/layout/TabBar.tsx`. Las dos deciden dónde esconderse con una lista de lo que se esconde (`CHROMELESS_SECTIONS` + `CHROMELESS_SCREENS`, en `apps/web/lib/nav.ts` y en `TabBar.tsx`). El alta rápida es un botón flotante que cada pantalla monta por su cuenta (`QuickAddFab` en web y en nativo, sobre el primitivo `Fab` en web), y el detalle de cuenta y el de tarjeta le pasan la cuenta para preseleccionarla.

La lectura de tickets ya existe dentro del formulario (`ReceiptScanButton` en las dos apps). En web el selector de archivos es un `<input type="file">` escondido; en nativo, un chooser cámara/galería sobre `expo-image-picker`.

Referencia visual y medidas: `docs/design/tab-bar-quick-add/` (README § Medidas).

## Goals / Non-Goals

**Goals:**
- Una sola regla de visibilidad de la barra, que no haya que tocar al agregar una pantalla común.
- Foto abre el selector de imágenes también en Safari de iPhone.

**Non-Goals:**
- Construir el dictado.
- Sacar los `backLink` a Inicio de las secciones del menú.
- Compartir JSX entre plataformas: cada una dibuja su barra y su abanico con sus primitivos.

## Decisions

### 1. La visibilidad se decide con una lista de excepciones, no de secciones

`isChromeless` (web) y el cálculo de `chromeless` en `TabBar.tsx` (nativo) pasan a preguntar «¿es una pantalla de carga?». Web: un pathname que termina en `/new` o `/edit`, más una lista explícita (`/cards/[id]/periods/[periodId]/pay`, `/settings/password`, `/shared/settle`). Nativo: las de alta y edición ya viven en `(forms)` y no necesitan nada; la lista explícita queda en los pares `[padre, pantalla]` de hoy, reducida a `pay`, `currency`, `password` y `settle`. `CHROMELESS_SECTIONS` desaparece de los dos lados.

Por qué así: con la barra visible en casi todo, la lista corta es la de excepciones. Una pantalla común nueva muestra la barra sin tocar nada; una pantalla de carga nueva tiene que sumarse, y eso queda escrito en la spec.

### 2. Menú se marca por sección

La pestaña activa se calcula como hoy (prefix-match, la coincidencia más larga gana), con un paso más: si el pathname (web) o el primer segmento (nativo) es `accounts`, `cards`, `savings` o `settings`, la activa es Menú. Esa lista de secciones del menú vive una vez por app, junto a la que arma el menú (`AppMenu` en nativo, el sheet del shell en web), para que agregar una entrada al menú y marcarla salgan del mismo lugar.

### 3. El «+» no preselecciona nada

Escribir y Foto abren el alta sin cuenta en todas las pantallas. Decisión del usuario durante la implementación: el «+» está en toda la app y tiene que hacer siempre lo mismo; que dependiera de la pantalla lo volvía impredecible (y en nativo, los resúmenes de una tarjeta no cargan la tarjeta, así que la preselección quedaba a medias según el camino de entrada).

Así la barra no necesita saber nada de la pantalla: no hay contexto entre la pantalla y el «+». Los botones propios de cada detalle (escritorio, y «Registrar primer consumo» de una tarjeta nueva) siguen pasando la cuenta a `openCreate` / `presetAccount`.

### 4. Foto en web: el selector se abre desde el mismo toque

El botón Foto del abanico es un `<label>` que envuelve un `<input type="file" accept="image/*">` escondido. Al elegir una imagen, el abanico se cierra y se llama `openCreate({ scanFile })`. El drawer abre el formulario en Gasto y le pasa el archivo a `ReceiptScanButton`, que corre la misma lectura que cuando se toca «Escanear ticket» (su función `run(file)` pasa a poder arrancar con un archivo inicial).

Alternativa descartada: abrir el drawer y después hacer `click()` en el input del formulario. Safari de iPhone solo abre el selector dentro del gesto del usuario; tras la animación del drawer ese gesto ya se perdió y el selector no se abre.

`openCreate` cambia de firma: de `(accountId?)` a `(options?: { accountId?, scanFile? })`; un alta nueva ya arranca en Gasto, así que no hace falta pedir la pestaña. Los llamados existentes se actualizan.

La disponibilidad de Foto reusa la query `['receiptScanEnabled']` que ya consulta el formulario.

### 5. Foto en nativo: la pantalla de alta lanza el escaneo al terminar de presentarse

Foto hace `router.push({ pathname: '/activity/new', params: { scan: '1' } })`. Con `scan=1` la pantalla arranca en Gasto y, cuando terminó de presentarse (el `transitionEnd` del modal de `(forms)`), dispara el chooser de `ReceiptScanButton` (que expone un `autoStart` o un trigger imperativo). Esperar ese momento no es opcional: `ReceiptScanButton` ya documenta que lanzar el picker mientras un `Modal` de RN todavía se mueve falla en iOS.

La disponibilidad sale del mismo chequeo de configuración que usa hoy el botón (`EXPO_PUBLIC_RECEIPT_SCAN_URL`/`KEY`).

### 6. El abanico en nativo es un `Modal` transparente que redibuja el «×»

El tab bar se dibuja fuera del contenedor de pantallas, así que un velo hecho dentro de la barra no puede tapar la pantalla. El abanico se abre en un `Modal` transparente (`statusBarTranslucent`, `navigationBarTranslucent`, igual que el `AppMenu`) con el velo, los tres botones y un «×» dibujado exactamente donde está el «+»: la posición se mide con `measureInWindow` del «+» al abrir. En web, el velo es un overlay `fixed` con `z-index` entre la barra y el «+», y el abanico cuelga del propio «+».

### 7. Medidas compartidas en `@grana/ui-contracts`

Los dos lados dibujan lo mismo con primitivos distintos. Las props públicas (`QuickAddFanProps`: `onWrite`, `onPhoto`, `photoEnabled`, `disabled`) y las medidas (diámetro del «+» 60, borde 5, botones 52, radio 108, ángulos 145/90/35) viven en `@grana/ui-contracts`, así una diferencia de tamaño entre web y nativo no puede pasar por descuido. Los colores salen de los tokens, como siempre.

### 8. Espacio al final del contenido

El «+» sobresale 30px por encima de la barra, sobre el contenido. En web, `--tab-bar-inset` (que hoy ya reservan el contenedor del shell) suma esa saliente, y se publica también en las rutas que antes eran chromeless. En nativo, una constante `TAB_BAR_OVERHANG` exportada junto al `TabBar` se suma al padding inferior del contenido de cada pantalla con barra; las que tenían padding para el botón flotante (`pb-28`, `pb-32`) lo reemplazan por esa constante.

## Risks / Trade-offs

- [Una pantalla de carga nueva que nadie suma a la excepción muestra la barra debajo del formulario] → la barra ya se esconde con el teclado abierto, que es cuando molesta; la spec obliga a sumarla y queda en los dos `nav`.
- [En nativo, pantallas de las secciones del menú que nunca tuvieron barra pueden quedar con contenido tapado por ella o con un padding inferior doble] → tarea explícita de recorrer cada pantalla de `accounts`, `cards`, `savings`, `settings` y Hogar, en las dos apps.
- [`openCreate` cambia de firma] → los llamados son pocos y TypeScript los marca todos.
- [El escaneo automático en nativo depende del momento exacto en que termina la presentación del modal] → si el chooser no aparece, la persona tiene el botón «Escanear ticket» visible en el formulario; se prueba en iPhone y Android reales antes de cerrar.
