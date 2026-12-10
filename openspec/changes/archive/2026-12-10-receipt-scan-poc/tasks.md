## 1. Dependencias y configuración

- [x] 1.1 Instalar `expo-image-picker` y `expo-image-manipulator` con `pnpm expo install` en `apps/mobile` y agregar el plugin de `expo-image-picker` en `app.json` con los textos de permiso de cámara y fotos. Verificar con `pnpm install --frozen-lockfile` sin cambios pendientes y `pnpm typecheck:mobile` en verde.
- [x] 1.2 Agregar `EXPO_PUBLIC_RECEIPT_SCAN_URL` y `EXPO_PUBLIC_RECEIPT_SCAN_KEY` a `apps/mobile/.env.example`, y documentarlas en `apps/mobile/EAS_SETUP.md` (Fase 4) con la advertencia de que la clave queda en la app y el tope de gasto es la protección. Verificar leyendo ambos archivos.

## 2. Carga del borrador en el formulario compartido

- [x] 2.1 Agregar a `@grana/movement-form` el tipo `MovementFormPrefill` y el método `applyDraft(prefill)` en `useMovementForm`, que usa los setters existentes. Debe cargar monto, moneda, fecha, descripción, categoría/subcategoría y reintegro (encendido, pendiente, destino por defecto). No toca cuenta, cuotas, recurrencia, compartido ni sugerencia por historial. Verificar con un test en el paquete: después de `applyDraft` los campos cambian, la cuenta no, e `isDirty` es true. Correr `pnpm --filter @grana/movement-form test`.

## 3. Lógica del escaneo en la app nativa

- [x] 3.1 Crear `apps/mobile/lib/receipt-scan/catalog.ts` con `toCatalog(categories)`: solo gasto (`expense`/`both`) activas, subcategorías activas, dedupe por `canonical_name`, recortes a los límites del servicio. Verificar con tests en `apps/mobile/lib/receipt-scan/__tests__/`.
- [x] 3.2 Crear `apps/mobile/lib/receipt-scan/draft-to-prefill.ts` con las reglas de mapeo del diseño, decisión 2: vacío por ilegible o `error`, lleno y resaltado por `warning`, fecha que queda en hoy, moneda que la cuenta no opera, categoría inexistente, subcategoría sin categoría, reintegro, `notes`, `not_receipt` y `failed`. Verificar con un test por cada scenario de la spec `receipt-scan` que se pueda expresar sin pantalla. Correr `pnpm --filter mobile test`.
- [x] 3.3 Crear `apps/mobile/lib/receipt-scan/client.ts` con `scanReceipt({ uri, today, catalog })`: `FormData` con `image`, `today` y `categories`, header `x-receipt-key`, corte a los 100 s con `AbortController`, y cualquier respuesta que no sea 200 válida pasa a `failed`. No debe loguear la foto ni la respuesta. Exponer `isReceiptScanConfigured()`. Verificar con tests que simulan `fetch`: 200 ok, 401, error de red y timeout.

## 4. Pantalla

- [x] 4.1 Agregar los textos en `packages/i18n-messages/src/es.json` y `en.json`: «Escanear ticket», «Sacar foto», «Elegir de la galería», «Leyendo el ticket…», «No parece un ticket» y «No pude leerlo, completalo a mano». Verificar que las mismas claves existan en los dos archivos y que `pnpm typecheck:mobile` siga en verde.
- [x] 4.2 Crear `apps/mobile/components/transactions/ReceiptScanButton.tsx`: elegir entre cámara y galería, pedir permisos, achicar a 1568 px de ancho en JPEG, llamar a `scanReceipt` y devolver el resultado. Si la persona cancela o niega el permiso, no hace nada. Verificar con `pnpm typecheck:mobile` y `pnpm lint`.
- [x] 4.3 En `MovementForm.tsx`, montar el botón arriba del formulario solo en alta, pestaña Gasto y con configuración presente. También: estado de espera con Guardar y el botón deshabilitados, aviso de resultado, nota arriba, `applyDraft` en lectura buena, y resaltado por campo que se apaga cuando el valor cambia (monto, moneda, fecha, descripción, categoría, reintegro), usando los tokens del design system. Verificar con `pnpm typecheck:mobile` y `pnpm lint`.

## 5. Paquete compartido

- [x] 5.1 Crear `packages/receipt-scan` (`@grana/receipt-scan`) y mover ahí desde `apps/mobile/lib/receipt-scan/` los tipos, `toCatalog`, `draftToPrefill` y `parseScanResponse`, más un `postScan({ endpoint, headers, body, fetchImpl, timeoutMs })` genérico, con sus tests. Registrarlo como dependencia de las dos apps y en el alias de `apps/mobile/vitest.config.ts`; se resuelve por el workspace, como los paquetes recientes (`movement-form`, `recurrences`). Verificar con `pnpm --filter @grana/receipt-scan test` y los dos typecheck.
- [x] 5.2 Dejar `apps/mobile/lib/receipt-scan/client.ts` como capa delgada: `receiptScanConfig()` y `scanReceipt()`, que arma el `FormData` de React Native y llama a `postScan`. Ajustar sus imports y los del botón nativo. Verificar con `pnpm --filter mobile test` y `pnpm typecheck:mobile`.

## 6. Web

- [x] 6.1 Crear `apps/web/app/api/receipt-scan/route.ts`. `GET` responde `{ enabled }`. `POST` exige sesión (401 sin llamar al servicio), reenvía el `multipart` al servicio con `x-receipt-key` desde `RECEIPT_SCAN_URL`/`RECEIPT_SCAN_KEY` y devuelve la respuesta sin loguearla; `maxDuration` 120. Agregar las variables a `apps/web/.env.example`. Verificar con `pnpm typecheck` y `pnpm lint`.
- [x] 6.2 Crear `apps/web/lib/receipt-scan/client.ts` con `downsizePhoto(file)` (`createImageBitmap` + canvas a 1568 px de ancho, JPEG 0,85) y `scanReceipt(...)`, que manda a `/api/receipt-scan` por `postScan`. Verificar con `pnpm typecheck`.
- [x] 6.3 Crear `apps/web/lib/transactions/components/receipt-scan-button.tsx` con un `input` de archivo oculto (`accept="image/*"`), el estado de espera «Leyendo el ticket…» y el resultado por callback, usando el primitivo `Button`. Cancelar el selector no hace nada. Verificar con `pnpm typecheck` y `pnpm lint`.
- [x] 6.4 En `movement-form.tsx` de la web, igual que en la nativa: botón arriba del monto solo en alta, pestaña Gasto y con `enabled`; Guardar deshabilitado durante la espera; avisos y nota; `applyDraft`; y el resaltado por campo que se apaga al cambiar el valor, con los mismos tokens `warning`. Verificar con `pnpm typecheck`, `pnpm lint` y `pnpm test:web`.

## 7. Verificación

- [x] 7.1 Correr `pnpm verify` en verde (parte nativa).
- [x] 7.2 Correr `pnpm verify` en verde de nuevo con la parte web, salvo `check:unarchived`, que pasa recién al archivar.
- [x] 7.3 Pedirle a la persona usuaria que pruebe la web a ancho de teléfono con `RECEIPT_SCAN_URL` y `RECEIPT_SCAN_KEY` en `apps/web/.env`. Casos: el ticket de COTO (borrador completo), una foto que no es ticket, el servicio caído (fallo), cerrar el selector sin elegir, la pestaña Ingreso y la edición sin botón. Registrar el resultado en el change.
- [x] 7.4 Pedirle a la persona usuaria que cree las variables en EAS y en `.env`, y que pruebe en el dispositivo con `expo run` o un build nuevo. Mismos casos que en la web, más cancelar la cámara y negar el permiso. Registrar el resultado en el change antes de archivar.
