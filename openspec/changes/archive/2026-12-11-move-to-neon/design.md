## Context

Motivo y alcance: ver `proposal.md`. Lecciones de la misma mudanza en Pinpoint: `docs/supabase-to-neon-lessons.md` (borrado al cerrar este change; queda en el historial de git) y, en el repo de Pinpoint, `openspec/changes/archive/2026-12-08-move-to-neon/`.

Cómo usa Grana a Supabase hoy, medido el 2026-12-08:

- **Base**: 26 tablas, 64 funciones, 76 policies y 25 triggers (3 de ellos constraint triggers) en `public`, escritos en 78 migraciones. Las policies usan `auth.uid()` (140 usos); no usan `auth.jwt()`, `auth.role()` ni `auth.email()`. Unas 20 columnas referencian `auth.users(id)`. Dos triggers sobre `auth.users` crean el profile y la Billetera al nacer una cuenta. No hay secuencias, ni `create extension`, ni storage, realtime, cron o edge functions.
- **Cliente**: `@grana/supabase` construye el cliente (`createClient`, tipo `GranaSupabaseClient`, usado en 54 archivos). Hay ~355 `.from()` y 32 `.rpc()` sobre 25 funciones, casi todos en `packages/`. `supabase.auth.getUser()` se llama 67 veces fuera de tests (36 en web, 25 en nativo, 6 en packages) solo para saber quién está logueado.
- **Web**: sesión por cookies con `@supabase/ssr` (`apps/web/lib/supabase/`), guardián en `proxy.ts`, identidad verificada con `getClaims` + JWKS en `lib/auth/guards.ts` y `app/_actions/_lib/auth.ts`.
- **Nativo**: sesión en `expo-secure-store` (`apps/mobile/lib/supabase.ts`), con `session-refresh` y `session-watch`.
- **Datos**: 17 MB, 10 cuentas confirmadas (3 activas en 30 días), todas con email y contraseña, ningún otro proveedor.

Lo que Pinpoint ya estableció sobre Neon y este diseño toma como dado: el sign-in es Better Auth administrado; la sesión es una cookie válida siete días que se renueva con el uso; `/token` la convierte en un JWT de 15 minutos con `sub` (UUID), `role: authenticated` y `email`; la API de datos es PostgREST y respeta RLS con `auth.uid()`; el rol sin pase se llama `anonymous`, no `anon`; Neon no otorga ningún permiso por defecto; una columna puede referenciar `neon_auth."user"(id)`; un pedido de sign-in sin `Origin` de una dirección confiable es rechazado.

## Goals / Non-Goals

**Goals:**

- El mismo producto sobre Neon, con cada regla de las specs todavía cierta (con las enmiendas de este change).
- Cada fila copiada, verificada por contenido y por saldo.
- Ningún dato financiero entregado a alguien que no probó ser dueño del email de la cuenta.
- Nada en un paquete compartido que una sola plataforma pueda cargar.

**Non-Goals:**

- Plantillas de email propias (#217).
- Convivencia de los dos backends.
- Cambios de esquema más allá de lo que la mudanza obliga.
- Renombrar cosas que no nombran a Supabase.

## Decisions

**La primera tarea es una prueba en un proyecto descartable de Neon, y su resultado puede reescribir este documento.** Se hace antes de tocar código porque tres decisiones dependen de cómo se comporta un servicio que no controlamos. Cada punto deja su resultado escrito en la sección «Resultados de la prueba» de este archivo:

1. Pegar la huella de contraseña de Supabase (bcrypt) en la cuenta precargada y entrar con la contraseña de siempre. Se espera que falle.
2. Precargar una fila en `neon_auth."user"` con el `id` y el email actuales, sin contraseña, y entrar por «olvidé mi contraseña».
3. Alta con confirmación por código: largo del código, cuánto dura, cómo se ve el email, qué responde el servicio al entrar con el email sin confirmar y al registrarse con un email ya usado.
4. Si se puede poner un trigger sobre `neon_auth."user"`.
5. Si el dueño de las tablas puede apagar sus triggers durante una carga (`ALTER TABLE … DISABLE TRIGGER USER`).

Si un resultado contradice una regla escrita en `specs/`, los artefactos se corrigen con `/opsx:update` antes de seguir. Las tareas del grupo 1 terminan en ese control.

**Cuentas existentes: se conserva el identificador, y cada persona elige contraseña una vez.** La prueba descartó copiar la huella de contraseña de Supabase y confirmó que se puede precargar una cuenta sin contraseña (ver «Resultados de la prueba», 1.2 y 1.3). Cada cuenta se precarga en `neon_auth` con su `id`, email, nombre y el email ya confirmado. La persona entra una vez por «olvidé mi contraseña»: el código que recibe es la prueba de que el email es suyo. Como el `id` es el mismo, ningún `user_id` copiado se reescribe.

**La persona sigue siendo un UUID y las reglas de acceso no se reescriben.** Neon provee `auth.uid()`. Toda columna que hoy referencia `auth.users(id)` pasa a referenciar `neon_auth."user"(id)` con la misma regla de borrado. `profiles.id` también.

**El profile y la Billetera los crea una función que la app llama al entrar.** Neon no deja poner triggers sobre `neon_auth."user"` (prueba 1.5). `public.ensure_user_bootstrap()`, `SECURITY DEFINER` e idempotente, crea lo que falte para `auth.uid()`; web y nativo la llaman después de cada inicio de sesión exitoso, antes de leer el profile. Las cuentas migradas ya traen su profile y su Billetera copiados y no reciben otros.

**`auth.uid()` dentro de una función invoker pasa por un envoltorio.** En Neon el rol `authenticated` no puede usar el schema `auth` (prueba 1.7), así que las 7 funciones `SECURITY INVOKER` que lo llaman fallarían. La migración base crea `public.current_user_id()`, `SECURITY DEFINER`, y esas funciones lo usan en su lugar. Las policies y las funciones definer siguen con `auth.uid()`.

**El esquema se escribe una vez para Neon, partiendo de un volcado y no de las 78 migraciones.** `database/migrations/0001_baseline.sql` nace de `pg_dump --schema-only --schema=public` del proyecto de Supabase, editado a mano en tres cosas: referencias a `auth.users` → `neon_auth."user"`; permisos del rol `anon` y de los roles propios de Supabase eliminados; un `GRANT` explícito a `authenticated` por tabla y por función, porque Neon no otorga ninguno. Un volcado refleja lo que la base realmente tiene, incluidas las columnas que hoy van adelantadas respecto de `main`; fusionar 78 archivos a mano invitaría errores que nadie vería. La numeración de migraciones vuelve a empezar después de las dos de arranque.

**El catálogo entra como una foto, en su propia migración.** El volcado de estructura no trae filas, y sin monedas, redes, bancos, categorías y subcategorías del sistema no se puede crear ni una cuenta. `database/migrations/0002_seed_catalog.sql` las trae tal como estaban en Supabase el 2026-12-08 (3 monedas, 7 redes, 29 bancos, 20 categorías y 82 subcategorías del sistema: las filas sin dueño), con sus mismos `id`, porque los datos de cada persona apuntan a ellos. No se repiten las 10 migraciones de catálogo viejas: se reescribieron entre sí y repetirlas es frágil. Así quedan dos caminos que no se pisan: **arrancar de cero** es aplicar las migraciones de `database/migrations/` en orden, y deja una app vacía pero usable; **la mudanza** aplica lo mismo y después copia solo los datos de las personas (`database/scripts/cutover-from-supabase.md`), salteando las filas sin dueño de esas cinco tablas.

**La Billetera nueva se fecha en la zona horaria de su dueño.** `ensure_user_bootstrap()` toma el «hoy» de `profiles.financial_timezone` en lugar de `current_date` (UTC, que fechaba al día siguiente una cuenta abierta a las 22 h en Argentina). Hoy todos los profiles nacen con Buenos Aires; elegir otra zona al registrarse es un cambio aparte.

**Las 78 migraciones viejas quedan en el repo como historia.** Se mueven a `database/history/supabase-migrations/` con un `README.md` que dice que nunca se aplicaron a Neon. `AGENTS.md` y las specs citan números de migración (`0051`, `0052`, `0057`, `0063`, `0071`, `0075`) para explicar por qué existe una regla; esos comentarios son memoria del proyecto y un volcado no los conserva.

**`supabase/` pasa a ser `database/`.** Contiene `migrations/`, `history/`, `validate_schema.sql` y `scripts/`. `supabase/templates/` se borra: las plantillas dejan de usarse y #217 las recupera del historial de git. `validate_schema_transition.sql` se borra si ya no valida nada vigente.

**`@grana/supabase` pasa a ser `@grana/backend`.** Construye el cliente de la API de datos con `@neon/postgrest-js`, que es el mismo constructor de consultas que envolvía supabase-js, así que `.from()` y `.rpc()` no cambian de forma. Recibe de cada app una función `getToken` que devuelve el JWT vigente. El tipo `GranaSupabaseClient` se renombra a `GranaDbClient`. `types.ts` y `paging.ts` se mudan sin cambios.

**La base rechaza un pedido cuya identidad no leyó, y el cliente lo reenvía.** En Neon, el primer pedido de una conexión nueva a veces llega como `authenticated` con `auth.uid()` vacío. Sin protección, RLS esconde todo y no da ningún error: se vería como un saldo en cero, o como un primer login que no puede crear el profile (pasó en la prueba web de `development`). Pinpoint lo encontró después de su mudanza (#315) y lo resolvió así.

La migración `0003_refuse_unread_pass.sql` hace que `current_user_id()` lance `PT503` cuando el rol es `authenticated` y no hay identidad, y reescribe las 69 policies y las 11 funciones que leían `auth.uid()` para que pasen por ella. El cliente de `@grana/backend` reenvía cada segundo, hasta 10, el pedido rechazado; ese pedido se deshizo entero, así que reenviar una escritura es seguro. `proxy.ts` usa el mismo reenvío para su lectura del profile.

No se agregó una pregunta previa de «¿quién soy?», porque esa pregunta y el pedido real pueden viajar por conexiones distintas.

Causa encontrada en Grana el 2026-12-09, probada con `psql` sobre `development`:
- La extensión `pg_session_jwt` 0.5.0 se inicializa en la primera llamada a `auth.uid()` de cada conexión.
- Si esa primera llamada ocurre dentro de una función `SECURITY DEFINER`, la inicialización falla (`cannot set parameter "request.jwt.claims" within security-definer function`) y la función devuelve null durante toda esa transacción.
- La transacción siguiente en la misma conexión ya anda. Por eso alcanza con un reenvío.
- Confirmado también a través de la API de datos, con una función de prueba que se borró al terminar. Se cerraron las conexiones de la API seis veces y se mandaron 4 ráfagas de 12 pedidos después de cada cierre. En los 72 pedidos que estrenaron una conexión, `auth.uid()` dio null dentro de una función `SECURITY DEFINER`; en los 216 pedidos siguientes por esas mismas conexiones, dio la identidad.
- En esos primeros pedidos, la API ya había escrito el pase en `request.jwt.claims` antes de entrar a la función. Leído desde adentro de la función `SECURITY DEFINER`, aparecía vacío. O sea: el pase llega, y es la inicialización de la extensión dentro de esa función la que no logra usarlo.

Arreglarlo de raíz requeriría llamar `auth.uid()` fuera de una función así. El rol `authenticated` no tiene permiso sobre el schema `auth`, que es de Neon, y la API de datos no deja ejecutar nada antes de cada pedido.

Medido contra la API de `development` con 60 pedidos en ráfagas de 12:
- sin reenvío, 12 rechazados;
- con reenvío, los 60 correctos.

**Mientras el inicio de sesión siga en Supabase, el cliente nuevo apunta a Supabase.** Los grupos 3 a 5 no se hacen en un día, y web y nativo tienen que compilar y andar entre uno y otro. Entre el grupo 3 y los grupos 4 y 5, web (`lib/supabase/interim-client.ts`) y nativo (`lib/interim-client.ts`) arman el cliente de `@grana/backend` contra la API de Supabase, con el pase de la sesión de Supabase, y le cuelgan el cliente de sign-in de Supabase como `.auth` para las pantallas que todavía lo usan. Los grupos 4 y 5 los borran.

**«Quién está logueado» se le pregunta al cliente, no al servicio.** El cliente de `@grana/backend` expone `getUserId()`, que lee el `sub` del JWT que ya tiene en caché. Reemplaza las 67 llamadas a `supabase.auth.getUser()`, que hoy hacen un viaje de red cada una. La autorización no depende de ese valor: la decide RLS con el JWT.

**Web: la integración de Neon para Next.js hace dos trabajos y nada más.** La ruta `app/api/auth/[...path]`, a la que el navegador le pide su pase para la API de datos, y el guardián (`proxy.ts`) que renueva la sesión y manda al login a quien no la tiene. Las operaciones de cuenta (entrar, registrarse, códigos, contraseñas) usan un cliente Better Auth simple dentro de acciones de servidor, que reenvía las cookies del navegador y copia de vuelta las que el servicio responde. Motivo, aprendido en Pinpoint: la integración reescribe los rechazos del servicio y pierde los que los formularios necesitan distinguir («email ya usado» y «código incorrecto» salen como un mismo error genérico). Un secreto nuevo, solo de servidor, firma las cookies: `NEON_AUTH_COOKIE_SECRET`.

**Web: las pantallas de código y de contraseña nueva dejan de operar desde el navegador.** Hoy `otp-verify-form`, `reset-password` y `change-password-form` llaman a Supabase desde el cliente, y la spec explica que es para esquivar una carrera entre `signOut` y el re-render. Esa carrera desaparece: recuperar la contraseña ya no crea ninguna sesión. Pasan a acciones de servidor con el mismo resultado tipado que `loginAction`.

**Recuperar la contraseña son tres llamadas, y el código viaja entre pantallas.** Pedir el código en la pantalla de email; comprobarlo en la pantalla de código; gastarlo, junto con la contraseña nueva, en la tercera pantalla. Entre la segunda y la tercera la app guarda email y código: en web, en una cookie `httpOnly` de vida corta que escribe la acción de servidor; en nativo, en memoria. Nunca en una URL. En Neon se activa «cerrar sesiones al restablecer la contraseña». Se van el chequeo de `amr=otp` y `hasRecoveryClaim`.

**Cambiar la contraseña es una sola operación del servicio.** Recibe la actual y la nueva y cierra las otras sesiones en el mismo pedido. Se va el cliente descartable (`lib/supabase/verification-client.ts`, `apps/mobile/lib/supabase-verification.ts`) y, con él, el estado «la contraseña cambió pero las otras sesiones no se cerraron».

**Nativo: cliente Better Auth simple, y la cookie la guarda la app.** `createAuthClient` de `better-auth/client` con el plugin de código por email, fijado a la versión menor que corre Neon. Su `fetch` hace tres cosas: manda `Origin` con la dirección del sitio web, guarda la cookie de sesión en `expo-secure-store`, y la devuelve como encabezado `cookie` con el manejo de cookies de la plataforma apagado. Los pedidos a la API de datos llevan `cache-control: no-store` y `pragma: no-cache`, porque iOS reutiliza respuestas viejas. El pase en caché se olvida cada vez que cambia la cuenta logueada. Se parte del archivo de Pinpoint `apps/mobile/lib/backend.ts`. No se usa `@neon/neon-js` (asume un navegador) ni `@better-auth/expo` (espera una mitad de servidor que Neon no corre).

**`session-refresh` se reemplaza por la caché del pase; `session-watch` se conserva.** El pase dura 15 minutos y se pide de nuevo un minuto antes de vencer. La pregunta «¿mi sesión sigue en pie?» sigue distinguiendo «el servicio dice que no existe» (cerrar sesión) de «no pude preguntar» (no tocar nada).

**Las operaciones de cuenta viven una sola vez, en `@grana/backend`.** Entrar, registrarse, confirmar y reenviar códigos, recuperar y cambiar la contraseña, cerrar sesión y preguntar si la sesión sigue en pie (`auth-operations.ts`). Reciben el cliente de sign-in que arma cada app —en web, el del servidor con el puente de cookies; en nativo, el que guarda la sesión en `expo-secure-store`— y devuelven un resultado, nunca tiran por un rechazo. Así `ensure_user_bootstrap()` corre después de cada inicio de sesión porque vive dentro de `signIn`, y no porque cada app se acordó. Si falla, la sesión se cierra y la persona ve el error genérico: entrar sin profile dejaría pantallas que no pueden dibujarse. Mismo patrón que `@pinpoint/auth`.

**Las claves del catálogo de mensajes no cambian; cambia el mapeo.** `lib/supabase/errors.ts` pasa a traducir los códigos de Better Auth (`INVALID_EMAIL_OR_PASSWORD`, `USER_ALREADY_EXISTS`, `EMAIL_NOT_VERIFIED`, `INVALID_OTP`, `OTP_EXPIRED`, `TOO_MANY_ATTEMPTS`, HTTP 429) a las mismas claves `auth.errors.*` de hoy, y vive en `@grana/backend` para que web y nativo compartan uno solo.

**Los datos se copian tabla por tabla con `\copy`, con los triggers de usuario apagados.** Se pensó en `pg_dump --data-only`, pero tres tablas del catálogo mezclan filas del sistema (que ya trae `0002`) con filas de personas, y `pg_dump` no filtra filas; `\copy` con una consulta sí. El orden de carga sigue las claves foráneas, todo en una transacción (`database/scripts/copy-from-supabase.sh`). Los triggers de Grana validan invariantes y algunos reescriben filas (reabrir un vencimiento, devolver una ocurrencia a los datos de su regla): cargando datos ya válidos no deben correr. Se apagan por tabla, se carga, se prenden, y se verifica que no quedó ninguno apagado. Orden: primero las cuentas en `neon_auth`, después `public`.

**La copia se verifica tres veces.** Cantidad de filas por tabla; una huella md5 del contenido de cada tabla; y el saldo de cada cuenta por moneda (`get_account_balance_sums`) comparado antes y después. El tercero es el que importa en una app de finanzas: es el número que la persona ve.

**`production` y `development` son ramas separadas de Neon, cada una con sus cuentas.** `production` confía solo en la dirección real del sitio. `development` también en `localhost`. Una dirección de preview de Vercel puede iniciar sesión si se agrega a mano como dirección de confianza de la rama: así se probó esta rama contra `production` el 2026-12-09.

**Las apps reciben dos direcciones públicas y un secreto de servidor.** Web: `NEXT_PUBLIC_NEON_DATA_API_URL`, `NEON_AUTH_URL` y `NEON_AUTH_COOKIE_SECRET`. Nativo: `EXPO_PUBLIC_NEON_AUTH_URL`, `EXPO_PUBLIC_NEON_DATA_API_URL` y `EXPO_PUBLIC_WEB_ORIGIN`. Ninguna app recibe una cadena de conexión a la base. Las cadenas de conexión que usa `pg_dump` las tiene solo quien hace la copia, y no se escriben en ningún archivo del repo.

## Risks / Trade-offs

- [Una cuenta precargada con una huella de contraseña vieja rompe su login con un error interno (prueba 1.2)] → La precarga nunca escribe `neon_auth.account`; `verify-copy.sql` comprueba que ninguna cuenta migrada tiene fila ahí antes de que su dueño elija contraseña.
- [El email dice que el código dura 10 minutos y la base lo vence a los 5] → La app dice 5, que es lo medido. Se vuelve a medir en el ensayo.
- [Registrarse con un email ya usado no da error ni manda mail] → La pantalla del código lo explica siempre; se verifica en el ensayo, cuando todo funciona.
- [Escribir en `neon_auth` a mano no está documentado por Neon] → La prueba lo confirma en un proyecto descartable; en producción se verifica con una consulta que cada una de las 10 cuentas puede entrar y ve sus filas.
- [Un permiso faltante se ve como una consulta rota («permission denied for table …»)] → `validate_schema.sql` gana una aserción: toda tabla y toda función RPC de `public` tiene su `GRANT` a `authenticated`.
- [La API de datos guarda en caché la estructura de la base] → Después de cada cambio de esquema se refresca en la consola, en cada rama. Queda escrito en `AGENTS.md` junto a «cómo se aplica una migración».
- [El manejo de la cookie en el teléfono es nuestro] → Se copia el de Pinpoint, ya probado en iOS y Android, y es lo primero que se verifica en un dispositivo.
- [Emails en inglés alrededor de pantallas en español] → Aceptado hasta #217.
- [El remitente compartido de Neon tiene tope de envíos] → Aceptable para 10 cuentas. Antes del cambio se prueba que un código llega a una dirección externa.
- [El código dura 5 minutos; el de Supabase duraba más] → Todo texto de la app que nombre la duración se corrige.
- [La base se duerme sin uso y la primera carga tarda más] → Aceptado en el plan gratis.
- [Entre el merge y el cambio, lo que se cargue en el sitio viejo va a Supabase] → La copia de datos y el cambio de configuración se hacen en la misma sesión, avisando antes a las personas activas.
- [`types.ts` se mantiene a mano y cambia de librería de tipos] → `pnpm typecheck` y `pnpm typecheck:mobile` después de mudarlo; el contenido no cambia.

## Migration Plan

1. Prueba en el proyecto descartable. Hecha: ver «Resultados de la prueba».
2. Proyecto real de Neon con ramas `production` y `development`. Esquema base aplicado en `development`; `validate_schema.sql` pasa.
3. Código contra `development`: paquete, web, nativo, tests. `pnpm verify` pasa.
4. Ensayo completo de la copia sobre `development`, con las tres verificaciones.
5. Configuración puesta en Vercel (Production y Preview) y en el entorno `production` de Expo, antes del merge.
6. Cambio: esquema en `production`, cuentas precargadas, copia de datos, verificaciones, merge, deploy web, build nativo.
7. Verificación posterior: una consulta confirma que cada cuenta tiene sus filas; cada persona activa confirma que ve sus datos.
8. Se quitan las variables de Supabase y se pausa el proyecto. Se borra una semana después.

Los pasos 1 a 5 son tareas de este change. Los pasos 6 a 8 ocurren después del merge, así que no pueden ser tareas de un change que se archiva antes: viven en `database/scripts/cutover-from-supabase.md` y como checklist en el ticket #218. El ensayo del paso 4 se hace siguiendo ese mismo archivo.

**Vuelta atrás:** hasta el paso 8 Supabase sigue intacto. Revertir es revertir el merge y restaurar las variables viejas; lo que se haya cargado en Neon en el medio se pierde, por eso la ventana es corta y avisada.

## Open Questions

- Si `validate_schema_transition.sql` sigue validando algo vigente o se borra. Se decide al mover la carpeta; no cambia nada más.

## Resultados de la prueba

Proyecto descartable `grana-test` en Neon, Postgres 18.7, 2026-12-09. Pedidos hechos con `curl` y `psql` desde la laptop, con `Origin: http://localhost:3000`.

- **1.2 — La huella de Supabase no sirve.** Se precargó la cuenta de prueba con una huella bcrypt `$2a$10$`, el formato exacto de Supabase, generada para una contraseña conocida. Entrar con la contraseña correcta y con una equivocada devuelven lo mismo: HTTP 500 sin cuerpo. Neon no reconoce el formato y, en vez de rechazar, falla. Consecuencia: **nunca se copia una huella de Supabase a Neon**; una cuenta con una huella vieja no puede ni equivocarse de contraseña. Descartado copiar huellas.
- **1.3 — La precarga sin contraseña funciona. Elegida.** `neondb_owner` puede insertar en `neon_auth."user"` y `neon_auth.account` (no está documentado; `has_table_privilege` da INSERT y UPDATE, y el insert funciona). Se precargó la cuenta con su `id` y email de Supabase, `emailVerified = true` y sin fila en `account`. Entrar con cualquier contraseña devuelve 401 `INVALID_EMAIL_OR_PASSWORD`. Pedir el código de recuperación funciona, comprobarlo (`/email-otp/check-verification-otp`) responde `success` **sin crear sesión**, y fijar la contraseña (`/email-otp/reset-password`) crea la fila `credential` que faltaba. Después se entra con la contraseña nueva, y el pase lleva `sub` igual al `id` precargado, `role: authenticated`, `email`, y dura 15 minutos.
- **1.4 — Alta con confirmación.**
  - El código tiene **6 dígitos** y dura **5 minutos**, tanto el de alta como el de recuperación.
  - Registrarse no crea sesión. **Confirmar el código sí crea sesión** (`/email-otp/verify-email` devuelve cookie): la app la descarta para cumplir «después de confirmar, iniciá sesión».
  - Entrar sin haber confirmado: 403 `EMAIL_NOT_VERIFIED`.
  - **Registrarse con un email que ya tiene cuenta no da error**: responde 200 con un usuario inventado (otro `id`, `emailVerified: false`) y no manda ningún email. Es protección contra enumeración y choca con el escenario «Email ya registrado» de la spec `auth`; ver «Decisiones tomadas tras la prueba».
  - Código equivocado: 400 `INVALID_OTP`. Al tercer intento equivocado: 403 `TOO_MANY_ATTEMPTS`.
  - Contraseña corta: 400 `PASSWORD_TOO_SHORT`.
  - El email llega en inglés, firmado «Neon Auth on behalf of <nombre del proyecto>», con el nombre del proyecto como título y saludo «Hello <email>». **Dice que el código vence en 10 minutos**, pero la fila de `neon_auth.verification` vence a los 5. La app dice 5, que es lo medido, y el proyecto real se llama «Grana» porque ese nombre aparece en el mail.
- **1.5 — No se pueden poner triggers sobre `neon_auth."user"`** («permission denied for table user»: `neondb_owner` no tiene el privilegio TRIGGER, y el dueño es `neon_auth`). **Sí se puede** crear una columna con clave foránea hacia `neon_auth."user"(id)` con `on delete cascade`.
- **1.6 — El dueño de una tabla puede apagar y prender sus triggers** (`ALTER TABLE … DISABLE/ENABLE TRIGGER USER`) sin ser superusuario. Una carga con el trigger apagado pasó, y el trigger quedó prendido (`tgenabled = 'O'`) al final.
- **1.7 — Acceso y rol.**
  - Sin pase, la API de datos responde 401 `PGRST302` antes de llegar a la base.
  - Con pase, RLS con `user_id = auth.uid()` en una policy funciona.
  - **Una función `SECURITY INVOKER` que llama a `auth.uid()` falla** con «permission denied for schema auth», sea SQL o PL/pgSQL: el rol `authenticated` no tiene USAGE sobre el schema `auth`, y `neondb_owner` no puede otorgárselo (el dueño es `cloud_admin`). Las policies no fallan porque se resuelven al crearlas. **Una función `SECURITY DEFINER` sí puede**, y devuelve el `uid` de quien llama. En Grana hay 7 funciones invoker que llaman a `auth.uid()`: `delete_movement_unlinking_seed`, `detach_household_classifications`, `recurrence_link_candidates`, `recurrence_link_movement`, `recurrence_unlink_movement`, `unshare_movement`, `write_reserve`. Las 10 definer que lo llaman funcionan.
  - `NOTIFY pgrst, 'reload schema'` no refresca la estructura que conoce la API de datos: hace falta el botón de la consola, como dicen las lecciones de Pinpoint.
  - Los roles de Neon son `anonymous` y `authenticated`; `neondb_owner` tiene BYPASSRLS.

## Decisiones tomadas tras la prueba

- **Registrarse con un email que ya tiene cuenta se ve igual que con uno nuevo.** Decidido por el usuario el 2026-12-09: la pantalla del código dice siempre que, si el email ya tiene cuenta, no va a llegar código y hay que iniciar sesión o recuperar la contraseña. Se verifica de nuevo en el ensayo, con todo funcionando.

- **Cuentas existentes: precarga sin contraseña.** Se precargan con `id`, email, nombre y `emailVerified = true`, sin fila en `neon_auth.account`. Cada persona entra una vez por «olvidé mi contraseña». No se reescribe ninguna fila de datos.
- **Profile y Billetera: función llamada por la app, no trigger.** `public.ensure_user_bootstrap()`, `SECURITY DEFINER`, idempotente, crea el profile (tomando nombre y email de `neon_auth."user"`) y la Billetera de `auth.uid()` si faltan. Web y nativo la llaman después de cada inicio de sesión exitoso y antes de leer el profile.
- **`auth.uid()` dentro de funciones: un envoltorio definer.** La migración base crea `public.current_user_id()`, `SECURITY DEFINER`, `search_path = ''`, que devuelve `auth.uid()`, con EXECUTE solo para `authenticated`. Las funciones invoker usan ese envoltorio en vez de `auth.uid()`. Las policies y las funciones definer siguen usando `auth.uid()` directo.
