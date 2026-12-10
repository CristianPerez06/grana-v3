## Context

El servicio de lectura ya está publicado y verificado en `https://grana-receipt-reader.vercel.app`, en un repositorio aparte (`grana-receipt-reader`, NestJS). Su contrato es:

- `POST /receipts/extract`, `multipart/form-data`, con el header `x-receipt-key`.
- Campos: `image` (jpeg/png/webp), `today` (`YYYY-MM-DD`) y `categories`. Este último es un JSON `[{ slug, name, subcategories: [{ slug, name }] }]`: hasta 100 categorías, 60 subcategorías por categoría y textos de 1 a 80 caracteres.
- Responde 200 con uno de tres resultados:
  - `{ status: "ok", draft, issues }`: `draft` trae `total`, `currency`, `date`, `merchant`, `category`, `subcategory`, `reimbursement`, `unreadable_fields` y `notes`. `issues` es una lista de `{ field, severity: "error" | "warning", message }`.
  - `{ status: "not_receipt" }`.
  - `{ status: "failed", failureKind }`.
- Responde 401 si la clave no coincide y 400 si el pedido está mal armado.
- Del lado del servicio: 30 s por intento más 2 reintentos (hasta unos 92 s en el peor caso), costo registrado en los logs de Vercel y tope de USD 5 por mes en el workspace de Anthropic.

Del lado de Grana:

- El alta nativa es `apps/mobile/app/(app)/(forms)/transactions/new.tsx`. Monta `components/transactions/MovementForm.tsx` sobre el hook compartido `useMovementForm` (`@grana/movement-form`).
- El hook guarda cada campo en su propio estado. Compara contra la primera foto del estado para saber si hay cambios sin guardar (`isDirty`).
- Las categorías llegan por `getAllCategories` con `canonical_name` en categorías y subcategorías.
- La app lee su configuración de variables `EXPO_PUBLIC_*`, inyectadas por EAS en el build y por `apps/mobile/.env` en desarrollo.

## Goals / Non-Goals

**Goals:**

- Que el borrador entre al formulario por el mismo camino que una edición a mano. Así valida, guarda y cuenta como cambio sin guardar igual que siempre.
- Que la traducción del borrador a valores del formulario sea una función pura y testeada, separada de la pantalla.

**Non-Goals:**

- Tocar el servicio de lectura: su contrato se toma tal cual está publicado.
- Reutilizar el escaneo desde otras pantallas que no sean el alta de gasto.
- Medir la calidad de la lectura dentro de la app: eso se mira en los logs del servicio.

## Decisions

### 1. El borrador se carga en el formulario abierto, no remontándolo

Se agrega al hook `useMovementForm` un `applyDraft(prefill)`, que usa los setters que ya existen: monto, moneda, fecha, descripción, categoría/subcategoría y reintegro. No se toca la cuenta, las cuotas, la recurrencia ni el compartido, y no se lanza la sugerencia de categoría por historial.

Por qué así: la persona puede haber elegido una cuenta antes de escanear, y esa elección se conserva. Además, la foto inicial del estado sigue siendo la de un formulario vacío, de modo que el borrador cuenta como cambio sin guardar.

La alternativa era pasar el borrador como valores iniciales y remontar el formulario. Se descartó porque borra la cuenta elegida, y porque el borrador pasaría a ser el estado «limpio».

`prefill` usa los tipos del formulario (montos como texto, ids de categoría, `'ARS' | 'USD'`), no los del servicio. Para el formulario, el escaneo es una forma más de cargar valores. En la web el método existe pero no se usa.

### 2. La traducción del borrador vive en un paquete nuevo, `@grana/receipt-scan`

Lo usan las dos apps, así que va en `packages/` (AGENTS.md § What goes where), sin dependencias de plataforma:

- `toCatalog(categories)`: arma el campo `categories` con las categorías de gasto activas (tipo `expense` o `both`) y sus subcategorías activas. Deduplica por `canonical_name`, gana la primera, y respeta los límites del servicio.
- `draftToPrefill(response, { categories, accountCurrencies })`: devuelve `{ prefill, highlighted, note }` o el aviso a mostrar.
- `parseScanResponse(json)` y `postScan(...)`: el envío genérico. Recibe la dirección, los headers y el `FormData` ya armado, corta la espera a los 100 s con `AbortController` y convierte en `failed` todo lo que no sea una respuesta 200 válida.

Cada app arma su propio `FormData`, porque la foto se adjunta distinto. El navegador usa un `Blob`. La app nativa NO puede usar el `{ uri, name, type }` clásico de React Native: Expo reemplaza el `fetch` global por `expo/fetch`, que lo rechaza («Unsupported FormDataPart implementation», visto en el teléfono). La foto se achica y se guarda en memoria como base64, y se adjunta como una parte que expone `bytes()`, `name` y `type`, el formato que `expo/fetch` sí acepta. Así no hace falta sumar `expo-file-system` ni recompilar la app. También elige su propio destino: la app nativa va directo al servicio con la clave, y la web va a su propio servidor (decisión 6).

Reglas de mapeo, que son la spec en código:

- Un campo nombrado en `unreadable_fields` o con un aviso `error` queda vacío y resaltado.
- Un campo con un aviso `warning` se llena y queda resaltado.
- Nombres del servicio y campo del formulario:
  - `total` → `amount`
  - `currency` → `currency`
  - `date` → `date`
  - `merchant` → `description`
  - `category` y `subcategory` → `category`
  - `reimbursement` → `reimbursement`
- Los avisos de `cuit` y `payment` se ignoran, porque no hay campo que señalar.
- Fecha vacía: no se toca (queda hoy) y se resalta.
- Moneda que la cuenta no opera: no se llenan ni monto, ni moneda, ni reintegro, y se resalta la moneda.
- Subcategoría ilegible o fuera de su categoría: se descarta solo la subcategoría y se resalta la categoría.

### 3. Foto en la app nativa: `expo-image-picker` y `expo-image-manipulator`

`expo-image-picker` cubre la cámara y la galería con sus permisos. `expo-image-manipulator` achica a 1568 px de ancho y exporta JPEG con calidad 0,85.

El picker ya entrega la imagen con la orientación aplicada. El servicio igual corrige la orientación EXIF, así que no hace falta más.

Una foto de celular achicada así queda muy por debajo del límite de unos 4,5 MB de Vercel. Las dos librerías traen código nativo, así que hace falta un build nuevo por EAS (ver Migration Plan). Se instalan con `pnpm expo install` para que coincidan con el SDK 57.

### 4. Configuración por `EXPO_PUBLIC_RECEIPT_SCAN_URL` y `EXPO_PUBLIC_RECEIPT_SCAN_KEY`

Si falta cualquiera de las dos, el botón no se muestra, como pide la spec. La clave queda dentro del bundle: es una decisión ya tomada para el PoC. La protección real es el tope de gasto del workspace, y antes de publicar en las tiendas la clave se reemplaza por la sesión de Grana. El riesgo se documenta en `EAS_SETUP.md` junto a las otras variables.

### 5. Estado del escaneo y resaltado en el formulario de cada app, no en el hook

El hook solo sabe cargar valores. En la pantalla viven el estado de la espera, el aviso de resultado, la nota y el conjunto de campos resaltados.

Cada campo resaltado se apaga cuando su valor cambia respecto del cargado; se compara contra el valor del hook, sin enganchar cada input.

El escaneo se dispara desde un componente `ReceiptScanButton` en cada app. En la nativa vive en `components/transactions/`; en la web, junto a `movement-form.tsx` en `lib/transactions/components/`. Durante la espera, Guardar queda deshabilitado. Los dos se ven igual: el botón arriba del monto, los mismos avisos y el mismo resaltado con los tokens `warning`. Así se cumple la regla de las dos superficies móviles.

### 6. En la web, la foto pasa por el servidor de Grana

La web agrega `app/api/receipt-scan/route.ts`:
- `POST`: exige sesión (`supabase.auth.getUser()`) y responde 401 sin llamar al servicio si no la hay. Si la hay, reenvía el `multipart` al servicio con la clave, que lee de `RECEIPT_SCAN_URL` y `RECEIPT_SCAN_KEY`, variables solo del servidor y nunca `NEXT_PUBLIC_*`. Devuelve la respuesta tal cual, sin guardarla ni loguearla. `maxDuration` de 120 s, por encima de la espera del cliente.
- `GET`: responde `{ enabled }` según estén o no las dos variables. El formulario lo consulta con TanStack Query para decidir si muestra el botón.

Por qué así: la clave no llega al navegador, la sesión de Grana protege el gasto y el servicio de lectura no cambia. Llamar al servicio desde el navegador exigiría abrirle CORS y publicar la clave en la página.

### 7. Foto en la web: `<input type="file" accept="image/*">` y achicado con canvas

Un `input` oculto, que el botón abre. En un teléfono, el navegador ofrece cámara o galería. Se achica con `createImageBitmap`, que aplica la orientación EXIF, más un `canvas` a 1568 px de ancho y `toBlob('image/jpeg', 0.85)`. Sin librerías nuevas.

Si el navegador no puede decodificar la imagen (por ejemplo, un HEIC en un navegador de escritorio que no lo soporta), cuenta como lectura fallida.

## Risks / Trade-offs

- [La clave viaja dentro de la app nativa y alguien podría extraerla] → Tope de USD 5 por mes en el workspace de Anthropic, distribución solo interna y rotación de la clave si se filtra. Reemplazo por sesión antes de las tiendas.
- [El servicio en Vercel tarda en arrancar en frío y suma segundos a la primera lectura] → La espera de 100 s lo absorbe. Si molesta, se ve en los logs de latencia.
- [Si la persona escanea después de escribir, el escaneo pisa monto, fecha, descripción, categoría y reintegro] → Es lo que dice la spec. El botón está arriba del formulario, donde se usa antes de escribir.
- [Dos categorías con el mismo `canonical_name` (una propia y una del sistema)] → Se manda la primera. El resultado puede caer en la otra, y la persona lo ve antes de guardar.
- [El reintegro se carga con el destino por defecto del formulario; en una tarjeta podría corresponder «resumen»] → La persona lo cambia antes de guardar. Adivinar el destino queda fuera de la prueba, igual que la cuenta.

## Migration Plan

Web (primero, sin build):

1. Crear `RECEIPT_SCAN_URL` y `RECEIPT_SCAN_KEY` en `apps/web/.env` y, para el deploy, en el proyecto de Vercel de Grana. Lo hace la persona usuaria.
2. Rollback: borrar las dos variables. El botón desaparece.

App nativa:

1. Crear `EXPO_PUBLIC_RECEIPT_SCAN_URL` y `EXPO_PUBLIC_RECEIPT_SCAN_KEY` en el entorno `production` de EAS y en `apps/mobile/.env`. Lo hace la persona usuaria con `eas env:create`.
2. Generar un build nuevo con `eas build --profile production`. Por las librerías nativas, Metro solo no alcanza. Lo corre la persona usuaria.
3. Rollback: borrar las dos variables y generar un build. El botón desaparece y el alta queda como antes, sin datos que migrar.
