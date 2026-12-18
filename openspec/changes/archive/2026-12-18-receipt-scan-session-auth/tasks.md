## 1. Base de datos

- [x] 1.1 Confirmar contra `origin/main` el próximo número libre en `database/migrations/` y escribir la migración con `receipt_scan_usage` (RLS activado, solo lectura de la fila propia) y `claim_receipt_scan()` (`SECURITY DEFINER`, `search_path` vacío, `current_user_id()`, día en hora argentina, tope 5, `GRANT EXECUTE … TO authenticated`); verificar leyendo que no use `auth.uid()` y que el upsert no pase de 5
- [x] 1.2 Agregar `claim_receipt_scan` (sin argumentos, devuelve `boolean`) en `packages/backend/src/types.ts`, comparado línea a línea con el SQL; `pnpm typecheck` y `pnpm typecheck:mobile` pasan
- [ ] 1.3 (Usuario; se saltea: se fue directo a `production`, ver 7.3) Aplicar la migración en el SQL Editor de `development`, refrescar el schema de la Data API y correr `database/validate_schema.sql`; verificar llamando a la función 6 veces con una cuenta de prueba: 5 `true` y después `false`

## 2. Servicio de lectura (repo `grana-receipt-reader`, en su propia rama)

- [x] 2.1 Sumar `GRANA_DATA_API_URLS` y `ALLOWED_ORIGINS` a `src/config.ts` (listas separadas por comas, sin barra final) y hacer `RECEIPT_POC_KEY` opcional durante la transición; verificar con un test de `loadConfig`
- [x] 2.2 Reemplazar `ReceiptKeyGuard` por un guard que acepte la sesión (`Authorization: Bearer` + `x-grana-data-api` de la lista → `POST <dataApi>/rpc/claim_receipt_scan`, 401 → 401, `false` → 429 `{ status: 'limit_reached' }`, `PT503` → hasta 3 reintentos) o, mientras exista, la clave; verificar con tests de cada salida usando un `fetch` falso
- [x] 2.3 Habilitar CORS en `src/main.ts` solo para `ALLOWED_ORIGINS`, método `POST`, headers `authorization`, `x-grana-data-api` y `content-type`; verificar con un test de que un `OPTIONS` desde `https://heygrana.app` recibe permiso y uno desde otro origen no
- [x] 2.4 Verificar que un pedido rechazado no llega a llamar al modelo (test del controller) y que no se loguea ni el pase ni la foto
- [ ] 2.5 (Usuario) Cargar `GRANA_DATA_API_URLS` y `ALLOWED_ORIGINS` en Vercel, mergear y desplegar; verificar que un pedido con la clave sigue funcionando y uno sin nada da 401

## 3. Paquete compartido

- [x] 3.1 Cambiar `postScan` para que reciba `serviceUrl`, `dataApiUrl` y `getToken` y arme él la dirección, `Authorization` y `x-grana-data-api`; sin pase devuelve `failed` sin llamar; verificar con casos nuevos en `packages/receipt-scan/__tests__/post.test.ts`
- [x] 3.2 Sumar `{ status: 'limit_reached' }` a `ScanResponse` y mapear HTTP 429 a esa variante en `postScan`; verificar con un caso en el mismo test
- [x] 3.3 Agregar `transactions.receipt_scan.limit_reached` en `es.json` («Ya usaste las 5 lecturas de hoy. Mañana podés escanear de nuevo; mientras tanto, cargá el gasto a mano.») y en `en.json`; verificar que los tests de catálogos de i18n pasan

## 4. Web

- [x] 4.1 Exportar `getToken` desde `apps/web/lib/backend/client.ts`
- [x] 4.2 En `apps/web/lib/receipt-scan/client.ts`, leer `NEXT_PUBLIC_RECEIPT_SCAN_URL` (el botón aparece si está), borrar `fetchReceiptScanEnabled` y llamar a `postScan` con la dirección, `NEXT_PUBLIC_NEON_DATA_API_URL` y `getToken`; ajustar `movement-form.tsx` y `tab-bar.tsx` donde consultaban si estaba habilitado; verificar con `pnpm typecheck` y los tests de la web
- [x] 4.3 Borrar `apps/web/app/api/receipt-scan/route.ts`; `grep -rn 'api/receipt-scan' apps/web` no devuelve nada
- [x] 4.4 Mostrar el aviso `limit_reached` en `movement-form.tsx` (el formulario queda como estaba); verificar con un test o el typecheck del union de avisos
- [x] 4.5 En `apps/web/.env.example`, reemplazar `RECEIPT_SCAN_URL`/`RECEIPT_SCAN_KEY` por `NEXT_PUBLIC_RECEIPT_SCAN_URL`; `grep -rn 'RECEIPT_SCAN_KEY\|[^_]RECEIPT_SCAN_URL' apps/web` no devuelve nada

## 5. App nativa

- [x] 5.1 Exponer `getToken` desde `apps/mobile/lib/backend.ts`
- [x] 5.2 En `apps/mobile/lib/receipt-scan/client.ts`, `receiptScanConfig()` depende solo de `EXPO_PUBLIC_RECEIPT_SCAN_URL`, y `scanReceipt` llama a `postScan` con la dirección, `config.neon.dataApiUrl` y `getToken`; verificar con `apps/mobile/lib/receipt-scan/__tests__/client.test.ts`
- [x] 5.3 Mostrar el aviso `limit_reached` en `MovementForm.tsx` y `ReceiptScanButton.tsx`, igual que en la web y en el mismo commit
- [x] 5.4 Sacar `EXPO_PUBLIC_RECEIPT_SCAN_KEY` de `.env.example`, `global.d.ts` y comentarios; `grep -rn RECEIPT_SCAN_KEY apps/mobile` no devuelve nada

## 6. Documentación

- [x] 6.1 Actualizar `apps/mobile/EAS_SETUP.md` § 4.1: cuatro variables, sin la clave, y reemplazar la nota «Sobre la clave del escaneo» por cómo se protege ahora el servicio
- [x] 6.2 Actualizar la fila de variables de entorno en `AGENTS.md`: sacar la excepción de la clave del escaneo en la app nativa y los ejemplos de `RECEIPT_SCAN_KEY`/`app/api/receipt-scan`, que ya no existen
- [x] 6.3 Actualizar el `Purpose` de `openspec/specs/receipt-scan/spec.md` al archivar: las dos apps hablan directo con el servicio usando la sesión, con tope diario

## 7. Verificación y rollout

- [x] 7.1 `pnpm verify` pasa
- [ ] 7.2 (Usuario; se hace contra `production`, ver 7.3) Contra `development`: escanear en web y en nativo funciona; la sexta lectura del día muestra el aviso en las dos; un `curl` sin pase al servicio da 401
- [ ] 7.3 (Usuario) Aplicar la migración en `production`, refrescar el schema, cargar `NEXT_PUBLIC_RECEIPT_SCAN_URL` en Vercel, mergear y desplegar la web; armar un build nativo sin la clave y verificar con `grep` sobre el bundle que no aparece
- [ ] 7.4 (Usuario) Cuando el build nuevo esté instalado: sacar el modo clave del servicio (2ª PR en `grana-receipt-reader`) y borrar `RECEIPT_POC_KEY`, `RECEIPT_SCAN_URL`, `RECEIPT_SCAN_KEY` y `EXPO_PUBLIC_RECEIPT_SCAN_KEY` de Vercel y EAS; verificar que un pedido con la clave vieja da 401
