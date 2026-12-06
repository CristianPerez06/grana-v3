## Context

Hoy el bloque de vencimientos por revisar es un componente por plataforma, que lee y además muestra y resuelve las filas:

- **Web:** `PendingRecurrencesBlockContainer` (lectura en el cliente con TanStack, manejo de "no se pudo leer" vía `reviewFeedState`) envuelve `PendingRecurrencesBlock` (encabezado plegable, líneas de trabadas, filas con edición inline y warning de saldo negativo, aviso de éxito). Se monta en `dashboard-content.tsx` y `transactions-content.tsx`. El hub (`transactions/recurring/page.tsx`) lo alimenta desde el servidor.
- **Nativo:** `PendingRecurrencesBlock` hace todo en un solo componente (query `['recurrences','pending']`, plegado, trabadas, filas, aviso de éxito). Se monta en el inicio y en Movimientos. El hub nativo no lo monta.
- **Compartido:** `@grana/recurrences/review-surface.ts` tiene `REVIEW_BLOCK_STARTS_OPEN`, `reviewUrgency`, `resolutionPreview`, `reviewFeedState`, `materializationOutcome` y `stuckRules`. El test de paridad `apps/web/lib/recurrences/__tests__/review-surface-parity.test.ts` lee el código de los dos bloques.
- La ficha de una regla ya resuelve "volver a donde estabas" con un parámetro `from` en la URL (`from=transaction:<id>`).

Las maquetas de referencia están en `docs/design/review-pending-screen/`.

## Goals / Non-Goals

**Goals:**
- Un aviso de una línea, igual en las tres pantallas y en las dos plataformas, que comparte la lectura con la pantalla nueva.
- La pantalla nueva reusa las filas de hoy tal como están, sin reescribirlas.
- La decisión del tono del aviso (destacado o neutro) vive una sola vez, en `@grana/recurrences`.

**Non-Goals:**
- Cerrar las diferencias que ya existen entre las filas web y nativas (edición inline y warning de saldo negativo, que nativo no tiene). La spec ya las registra como diferidas.
- Cambiar la lectura de pendientes, la materialización o las mutaciones.

## Decisions

### 1. Las filas se extraen del bloque, no se reescriben

El cuerpo del bloque (lista de filas, estados de edición, aviso de éxito y "todo al día") pasa a ser el contenido de la pantalla. En web: `PendingRecurrencesBlock` se convierte en `PendingRecurrencesList` y pierde el `<button>` plegable, `isOpen` y las líneas de trabadas. `PendingRecurrencesBlockContainer` pasa a ser el contenedor de la pantalla y conserva `reviewFeedState` y el aviso de "no pudimos actualizar". En nativo se hace el mismo corte en `components/recurrences/`. Así la lógica de confirmar, omitir y vincular no se toca, y el cambio es de presentación.

### 2. El aviso es un componente propio por plataforma, que lee el mismo query

`ReviewPendingAlert` en web (`apps/web/lib/recurrences/components/`) y en nativo (`apps/mobile/components/recurrences/`). Usa la misma clave de query que la pantalla (web `QUERY_KEYS.recurrencesPendingInstances`, nativo `['recurrences','pending']`), así que el inicio, Movimientos, el hub y la pantalla comparten caché: al resolver en la pantalla y volver, el aviso ya está actualizado por las invalidaciones que existen hoy, sin agregar ninguna.

Según `reviewFeedState`:
- `loading`: **esqueleto del mismo alto que el aviso** (`SkeletonBlock` en nativo), para que la pantalla no salte cuando aparece. Va en línea con la regla de esqueletos de nativo y con la de chrome siempre visible.
- `unreadable`: el `RecurrenceFailureNotice` existente.
- `empty`: nada.
- `list`: el aviso. Si la lista viene de caché y el último refresco falló, se muestra igual: la pantalla ya avisa del refresco fallido.

### 3. El tono se decide en `@grana/recurrences`

Se agrega `reviewAlertTone(pending, today): 'due' | 'upcoming'` en `review-surface.ts`. Devuelve `'due'` si alguna ocurrencia tiene `due_date <= today`. Reusa la misma comparación que `reviewUrgency` (`overdue` o `due_today`), así que el aviso y la urgencia de las filas no pueden contradecirse. `today` se inyecta (`getTodayAR`), nunca el reloj del servidor.

### 4. Se borran `REVIEW_BLOCK_STARTS_OPEN` y `stuckRules`

Sin plegado y sin líneas de trabadas, ninguno de los dos tiene consumidor. Se borran junto con sus tests en `packages/recurrences/__tests__/review-surface.test.ts` y las aserciones del test de paridad que los nombran. Dejar una función exportada sin uso invitaría a reponer el aviso desde otra pantalla sin que la spec lo pida. Las claves de i18n `pending.stuck*`, `pending.title` y `pending.subtitle` siguen o se van según su uso: `title` y `subtitle` pasan a ser el encabezado de la pantalla, y `stuck` y `stuck_unnamed` se borran. `stuck_rebuilding` se renombra a una clave que no hable de trabadas, porque sigue usándose para el aviso de reconstrucción.

### 5. Volver usa el parámetro `from`, igual que la ficha de la regla

El aviso navega a `/transactions/recurring/review?from=<dashboard|transactions|hub>`. La pantalla traduce `from` a un destino: `dashboard → /dashboard`, `transactions → /transactions`, `hub` o ausente o desconocido → `/transactions/recurring`. Es el mismo patrón que ya usa la ficha de la regla, funciona igual si se abre la URL directo y no depende del historial del navegador. La traducción vive una sola vez en `@grana/recurrences` (`reviewScreenHref`, `reviewBackHref`).

En nativo, «Volver» hace `router.back()` cuando hay historial y usa `from` solo cuando no lo hay (un deep link). Al implementar se vio que navegar a una ruta fija dejaría la pantalla de por revisar apilada en el stack de Movimientos cuando se entra desde el inicio. En cambio, `back()` devuelve a la pantalla anterior, incluso si estaba en otra tab. Es el mismo patrón que ya usan el hub y la ficha de la regla en nativo.

Desde el inicio hay una excepción. La pantalla vive en el stack de Movimientos, así que volver cruzando de pestaña con `back()` la dejaba arriba de ese stack, y el siguiente toque en Movimientos la volvía a abrir. Por eso, cuando `from=dashboard`, «Volver» primero la saca del stack de Movimientos (con `dismiss`, o reemplazándola por el feed si no hay nada debajo) y después navega al inicio. Se encontró en la prueba manual.

### 6. Rutas

- **Web:** `app/(app)/transactions/recurring/review/page.tsx` es un shell de servidor fino (auth) que monta el contenedor cliente. `RecurrencesHeader` ya se dibuja solo en la raíz del hub, así que la pantalla nueva dibuja su propio `PageHeader` (título, descripción, `backLink` derivado de `from`). Las rutas estáticas le ganan a `[id]` en Next.
- **Nativo:** `app/(app)/transactions/recurring/review.tsx` con `FormScreen`, porque las filas web tienen inputs y en nativo aparece la hoja de candidatos. Expo Router también prioriza la ruta estática sobre `[id].tsx`.
- **Hub web:** `recurring/page.tsx` deja de leer `getPendingRecurrenceInstances` y `getAccounts` en el servidor para el bloque, y monta el aviso.

### 7. Copy y tokens

- Nuevas claves en `recurrences.pending.*`: `alert` (`{count, plural, one {# vencimiento por revisar} other {# vencimientos por revisar}}`), `all_clear_title` («Todo al día»), `back` («Volver») y la clave renombrada de reconstrucción. Se mantiene `all_clear` como cuerpo. El plural se resuelve con el helper de mobile (Hermes no tiene `Intl.PluralRules`).
- El borde dorado `#EAD9A8`, que hoy va inline en web, pasa a token (`--warning-border` en `@grana/ui-tokens`) y lo usan el aviso web y el nativo. El aviso nativo deja de copiar el hex.
- Área táctil de 44px: el aviso es una fila de ancho completo y más de 44px de alto en las dos plataformas, así que toda la fila es el área táctil y no hacen falta `::after` ni `hitSlop`.

## Risks / Trade-offs

- **Un atraso largo de una sola regla deja de nombrarse.** El aviso de recurrencia trabada nació porque una regla estuvo atrasada tres meses sin que nadie lo notara (#96). El usuario decidió quitarlo, y lo que queda para avisar es el aviso dorado en el inicio y la urgencia de cada fila. Si vuelve a pasar, la alternativa ya discutida es una etiqueta chica en las filas, no las líneas de antes.
- **Un toque más para resolver.** Antes se podía confirmar sin salir de Movimientos; ahora hay que entrar a la pantalla. Es el costo aceptado de que el bloque no ocupe espacio.
- **Otros requirements siguen diciendo "bloque de vencimientos por revisar"** (por ejemplo, la confirmación de pagos y la proyección del hub). Se leen como la pantalla nueva; no se reescriben en este cambio para no tocar requirements cuyo comportamiento no cambia.
