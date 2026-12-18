## Context

El servicio de lectura (`grana-receipt-reader`, NestJS en Vercel) controla el acceso con una sola pieza: `ReceiptKeyGuard` compara el header `x-receipt-key` con `RECEIPT_POC_KEY`. La web le pasa la clave desde su ruta `/api/receipt-scan`, que ya exige una sesión. La app nativa le pega directo y lleva la clave en `EXPO_PUBLIC_RECEIPT_SCAN_KEY`.

Las dos apps ya tienen a mano el pase de sesión de la persona, que es un token de Neon Auth que dura 15 minutos. La app nativa lo obtiene con `getToken` en `apps/mobile/lib/backend-core.ts`, y el navegador con `getToken` en `apps/web/lib/backend/client.ts`, que lo pide a `/api/auth/token`. La Data API de cada rama de Neon solo acepta pases emitidos para esa rama.

## Goals / Non-Goals

**Goals:**
- Que el servicio decida a quién atender con la sesión de la persona, y que el mismo paso descuente el cupo diario.
- Un solo camino para las dos apps: cada dispositivo le habla directo al servicio con el pase.
- Un solo despliegue del servicio que atienda a `development` y a `production`, cada rama con su propio contador.

**Non-Goals:**
- Comprobar que el pedido viene de la app original (App Attest / Play Integrity).

## Decisions

### El servicio le pide a la Data API de Grana que consuma un lugar del cupo, con el pase de la persona

El servicio no verifica el pase por su cuenta. Llama a la función `claim_receipt_scan()` de la Data API con `Authorization: Bearer <pase>`, y esa sola llamada resuelve las dos cosas:

- Si el pase es inválido, está vencido o es de otra rama, la Data API lo rechaza (401). El servicio responde 401 sin leer.
- Si el pase es bueno, la función suma una lectura para esa persona y ese día y devuelve si entró en el tope. Si devuelve `false`, el servicio responde el tope alcanzado sin leer.

Así el servicio no necesita verificar firmas ni un almacenamiento propio para el contador, y el tope queda guardado donde viven las demás reglas. La alternativa era verificar el pase en el servicio contra las claves públicas de Neon y llevar el contador en otro almacén, como Redis. Eran dos piezas nuevas para lograr lo mismo.

### A qué rama le pregunta: la que nombra la app, si está en la lista del servicio

Cada app manda también `x-grana-data-api` con la dirección de su Data API: `config.neon.dataApiUrl` en la nativa y `NEXT_PUBLIC_NEON_DATA_API_URL` en la web. El servicio solo acepta direcciones que estén en su variable `GRANA_DATA_API_URLS`, que tiene la de `production` y la de `development`. Cualquier otra dirección recibe 401.

Nombrar la rama no da ningún acceso de más: un pase de `development` mandado a la dirección de `production` lo rechaza la Data API de producción. Con esto alcanza un solo despliegue del servicio, y en local se sigue usando la misma dirección del servicio.

### El contador: una tabla cerrada y una función que la consume

La migración nueva se numera contra `main`; hoy la última es `0006`, así que le toca la `0007` (era `0005` hasta que main sumó la `0005` y la `0006` de Actividad; todavía no se había aplicado en Neon). La migración crea:

- La tabla `receipt_scan_usage (user_id uuid, day date, reads int, PRIMARY KEY (user_id, day))`, con RLS activado. Cada persona puede leer solo su propia fila (una política de lectura y `GRANT SELECT`, que además pide `validate_schema.sql` para toda tabla). Nadie la escribe directo.
- La función `claim_receipt_scan() RETURNS boolean`, `SECURITY DEFINER`, con `search_path` vacío y `GRANT EXECUTE … TO authenticated`. Lee quién llama con `public.current_user_id()`. Hace un upsert atómico que suma 1 solo si `reads < 5` y devuelve si sumó. El 5 vive en la función.
- El día es `(now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date`. Esto se aparta a propósito de la regla de recibir «hoy» como parámetro: un tope no puede creerle a la fecha que manda la app, porque alcanzaría con cambiarla para resetear el cupo. La zona va escrita en la función, así que el reloj UTC de la base no corre el borde.

Hay que agregar la entrada de la función en `packages/backend/src/types.ts`, porque es contrato público, aunque ninguna app la llame.

### Cómo viaja «tope alcanzado»

El servicio responde HTTP 429 con `{ "status": "limit_reached" }`. `postScan` en `@grana/receipt-scan` convierte un 429 en una variante nueva de `ScanResponse`, `{ status: 'limit_reached' }`. Los dos formularios suman `'limit_reached'` al aviso que muestran, con la clave `transactions.receipt_scan.limit_reached`.

### Un solo pedido, armado en el paquete compartido

`postScan` deja de recibir `endpoint` y `headers` sueltos y pasa a recibir:

- `serviceUrl`: la dirección del servicio.
- `dataApiUrl`: la Data API de la app.
- `getToken`: la función que ya usa cada app para la Data API.

Con eso arma `POST <serviceUrl>/receipts/extract` con `Authorization` y `x-grana-data-api`. Si `getToken` devuelve `null`, la lectura cuenta como fallida sin llamar al servicio. Así la regla de cómo se autentica el pedido vive una sola vez. A cada app le queda armar el `FormData` con la foto, porque eso depende de la plataforma.

- **Nativa:** `apps/mobile/lib/backend.ts` expone `getToken`. `receiptScanConfig()` depende solo de `EXPO_PUBLIC_RECEIPT_SCAN_URL`.
- **Web:** `apps/web/lib/backend/client.ts` expone `getToken`. La dirección del servicio pasa a ser `NEXT_PUBLIC_RECEIPT_SCAN_URL`, y el botón aparece si está configurada: se borra el `GET` que lo consultaba. Se borra `apps/web/app/api/receipt-scan/route.ts`.

### El servicio acepta navegadores solo de los sitios de Grana (CORS)

Un navegador no deja que una página le mande a otro dominio un pedido con `Authorization` si ese dominio no lo autoriza antes. El servicio responde a esa consulta previa (`OPTIONS`) con permiso solo para los orígenes de su variable `ALLOWED_ORIGINS`: `https://heygrana.app` y `http://localhost:3000`. Permite los headers `authorization`, `x-grana-data-api` y `content-type`, y el método `POST`. La app nativa no es un navegador, así que no pasa por esta consulta.

CORS no es lo que protege al servicio: un `curl` lo saltea. Lo protege la sesión. CORS solo evita que otra página use el navegador de la persona para gastarle el cupo.

### Pedidos que la Data API pide reenviar

Si la Data API contesta 503 con `PT503`, el servicio reintenta hasta 3 veces, una por segundo, como hace el cliente de `@grana/backend`. Si sigue fallando, responde con error y la app muestra «No pude leerlo».

## Risks / Trade-offs

- [Cada lectura suma una llamada a la Data API, unos cientos de milisegundos] → Es poco al lado de los 3 a 4 segundos que tarda la lectura.
- [Si la Data API no responde, no se puede escanear] → En ese caso la app entera tampoco funciona; el escaneo no suma una dependencia que la persona note aparte.
- [Al sacar la clave del servicio, los builds nativos viejos dejan de escanear] → Hasta ahora la distribución fue interna, así que alcanza con instalar el build nuevo. Por eso la clave se saca recién al final del rollout.
- [Una cuenta nueva por día podría saltear el tope] → Queda el tope mensual de gasto del workspace de Anthropic como techo.
- [Los despliegues de prueba de la web en Vercel tienen direcciones que cambian y no estarán en `ALLOWED_ORIGINS`, así que ahí no se puede escanear] → Se prueba en `localhost` o en producción. Si hace falta, se suma una dirección fija de prueba a la lista.

## Migration Plan

1. Aplicar la migración en `development` y refrescar el schema de la Data API.
2. Desplegar el servicio en modo transición: acepta la clave **o** la sesión. Con la sesión aplica el tope; con la clave se comporta como hoy. Cargar `GRANA_DATA_API_URLS` con las dos ramas y `ALLOWED_ORIGINS` con los sitios de Grana.
3. Pasar la web y la app nativa a la sesión en la rama de trabajo y probar contra `development`.
4. Aplicar la migración en `production` y refrescar el schema. Cargar `NEXT_PUBLIC_RECEIPT_SCAN_URL` en Vercel para la web, mergear y desplegar.
5. Armar y distribuir un build nativo nuevo, sin `EXPO_PUBLIC_RECEIPT_SCAN_KEY`.
6. Sacar el modo clave del servicio y borrar `RECEIPT_POC_KEY` (servicio), `RECEIPT_SCAN_URL` y `RECEIPT_SCAN_KEY` (web en Vercel) y `EXPO_PUBLIC_RECEIPT_SCAN_KEY` (EAS).

Para volver atrás antes del paso 6, alcanza con volver a desplegar la versión anterior de las apps: el servicio sigue aceptando la clave.
