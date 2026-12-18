# Guía de Neon — grana-v3

Grana guarda sus datos y sus cuentas en [Neon](https://neon.tech): Postgres para los datos, **Neon Auth** (Better Auth administrado) para entrar, registrarse y recuperar la contraseña, y la **API de datos** (PostgREST) por la que web y nativo leen y escriben. No hay base local ni CLI en el circuito: todo pasa por la consola de Neon.

Esta guía reemplaza a `SUPABASE_SETUP.md`, que describía el backend anterior. La mudanza y sus razones están en el change `move-to-neon` (archivado en `openspec/changes/archive/`).

## 1. El proyecto y sus ramas

El proyecto de Neon se llama **«Grana»**: ese nombre aparece en los emails que reciben las personas. Tiene dos ramas, cada una con su base, sus cuentas y sus direcciones:

| Rama          | Para qué                                     | Direcciones de confianza del sign-in    |
| ------------- | -------------------------------------------- | --------------------------------------- |
| `production`  | Todo: el sitio real, el build de las tiendas y el desarrollo local (web con `pnpm dev`, build de desarrollo nativo) | La del sitio y `http://localhost:3000` |
| `development` | Hoy no se usa                                 | La del sitio y `http://localhost:3000` |

**Hoy todo el trabajo va contra `production`**, hasta que se decida lo contrario: la app local, las migraciones y las pruebas a mano. Lo que se carga probando queda en datos reales.

Las ramas **no comparten personas**: una cuenta creada en `development` no existe en `production`.

En cada rama, la configuración es la misma:

- **Auth**: activado, con «Verify at sign up» por **código** y «cerrar sesiones al restablecer la contraseña».
- **API de datos**: activada con «Use Neon Auth», **sin** «Grant public schema access». Los permisos los da la migración base, tabla por tabla y función por función (ver § 4).

Una dirección de preview de Vercel puede iniciar sesión solo si se agrega a mano como dirección de confianza de la rama.

## 2. Variables de entorno

Ninguna app recibe una cadena de conexión a la base: hablan con la API de datos y con el sign-in, con el pase de la persona logueada.

**Web** — `apps/web/.env` (Next lo lee desde el directorio de la app, no desde la raíz). Copiá `apps/web/.env.example`:

| Variable                         | Qué es                                                    |
| -------------------------------- | --------------------------------------------------------- |
| `NEXT_PUBLIC_NEON_DATA_API_URL`  | Dirección de la API de datos de la rama, termina en `/rest/v1` |
| `NEON_AUTH_URL`                  | Dirección del sign-in de la rama, termina en `/auth`. Solo servidor |
| `NEON_AUTH_COOKIE_SECRET`        | Firma las cookies de sesión. Solo servidor, 32+ caracteres: `openssl rand -base64 32` |
| `RESEND_API_KEY`                 | Key de Resend (`grana-sign-in`, solo envío, limitada a `mail.heygrana.app`) para los mails del sign-in. Solo servidor, nunca con `NEXT_PUBLIC_`. Hace falta solo donde apunta el aviso de Neon (ver § 6) |
| `SIGN_IN_EMAIL_REPLY_TO`         | Casilla del equipo que recibe las respuestas a esos mails. Solo servidor |

**Nativo** — `apps/mobile/.env` para desarrollo; en EAS, las variables del entorno correspondiente (ver `apps/mobile/EAS_SETUP.md`). Copiá `apps/mobile/.env.example`:

| Variable                          | Qué es                                              |
| --------------------------------- | --------------------------------------------------- |
| `EXPO_PUBLIC_NEON_AUTH_URL`       | Dirección del sign-in de la rama                    |
| `EXPO_PUBLIC_NEON_DATA_API_URL`   | Dirección de la API de datos de la rama             |
| `EXPO_PUBLIC_WEB_ORIGIN`          | La dirección web que el teléfono presenta al sign-in, que solo responde a direcciones de confianza: `http://localhost:3000` para la app local, el sitio real para el build de las tiendas |

Las dos direcciones se copian de la consola de Neon, en la rama, desde las páginas de Auth y de la API de datos. Qué prefijo lleva cada variable y por qué está en `AGENTS.md`, fila «An env var's prefix says who can read it».

## 3. Arrancar una rama vacía

El esquema vive en `database/migrations/`, numerado. Una rama nueva se arma aplicando **todas, en orden**, desde el SQL Editor de la consola, en esa rama:

1. `0001_baseline.sql` — tablas, funciones, reglas de acceso, triggers y permisos.
2. `0002_seed_catalog.sql` — el catálogo: monedas, redes de tarjeta, bancos, categorías y subcategorías del sistema.
3. Las siguientes, en orden.

Después:

- **Refrescar la estructura de la API de datos** desde su página en la consola. La API guarda en caché qué tablas y funciones existen, y `NOTIFY pgrst, 'reload schema'` no alcanza en Neon.
- Correr `database/validate_schema.sql` en el SQL Editor. Si termina sin error, el esquema está completo; al final muestra un resumen.

La rama queda vacía pero usable: la primera persona que se registra recibe su profile y su Billetera (`ensure_user_bootstrap()`, que la app llama después de cada inicio de sesión).

Las 78 migraciones de la etapa Supabase están en `database/history/supabase-migrations/`. **No se aplican**: quedan como historia de por qué el esquema es como es.

## 4. Una migración nueva

1. Elegí el número contra **`main`**, no contra tu rama (`AGENTS.md`, «Migration numbers are picked against `main`»).
2. Si la migración agrega una tabla o una función que la app llama, incluí su `GRANT` a `authenticated`: Neon no otorga ningún permiso por defecto. Sin él, la pantalla que la usa falla con «permission denied». `validate_schema.sql` lo detecta para las tablas.
3. Una función que necesita saber quién está pidiendo usa `public.current_user_id()`, no `auth.uid()` directo: el rol `authenticated` no puede usar el schema `auth`, y el envoltorio además rechaza un pedido que llegó sin identidad (`PT503`, el cliente lo reenvía). Ver `database/migrations/0003_refuse_unread_pass.sql`.
4. Aplicala en `production` desde el SQL Editor y refrescá la estructura de la API de datos. Se aplica una sola vez.
5. Actualizá a mano `packages/backend/src/types.ts` para que coincida con el SQL aplicado, y corré `pnpm typecheck` y `pnpm typecheck:mobile`.

## 5. Herramientas de la carpeta `database/scripts/`

| Script                       | Para qué                                                         |
| ---------------------------- | ---------------------------------------------------------------- |
| `reset-people.sql`           | Deja una rama sin personas (solo esquema y catálogo). Sin vuelta atrás: en una rama que alguien usa, sacá antes un snapshot |
| `reset-onboarding.sql`       | Vuelve a mostrar el onboarding a una cuenta                      |
| `copy-from-supabase.sh`, `verify-copy.sql`, `cutover-from-supabase.md` | La copia de datos desde Supabase y su verificación, para el día del cambio |
| `audit-inicio-movimientos.sql` | Auditoría de consulta                                          |

Para borrar a **una** persona, alcanza con borrar su fila de `neon_auth."user"` (y sus filas de `neon_auth.session`, `account` y `verification`): todo lo suyo en `public` se borra en cascada. Dos casos lo frenan a propósito: si creó un hogar o tiene una liquidación.

## 6. Emails

Los códigos de alta y de recuperación (**6 dígitos**, vencen a los **5 minutos**) los manda Grana, en español y con su diseño, desde `Grana <no-responder@mail.heygrana.app>` (spec `sign-in-emails`). El camino: Neon Auth avisa con el evento `send.otp` a `https://<sitio>/api/webhooks/neon-auth`; la ruta comprueba la firma contra `NEON_AUTH_URL/.well-known/jwks.json` y manda el mail por Resend. Suscribirse al evento apaga el mail de Neon.

**El aviso se configura por rama**, en la consola de Neon: Auth → Settings → Webhooks, evento `send.otp`, timeout 5 s.

- `production`: activo, apuntando al sitio real. Se activa **después** de desplegar el código con `RESEND_API_KEY` y `SIGN_IN_EMAIL_REPLY_TO` cargadas en Vercel (Production): activado antes, no sale ningún mail y nadie se entera.
- `development` (hoy sin uso): apagado. Sale el mail en inglés de Neon. Neon no acepta `localhost`; para probar las plantillas contra esta rama hace falta un túnel HTTPS (`cloudflared tunnel --url http://localhost:3000`) y las dos variables en `apps/web/.env`.

**Si el envío falla, la app no se entera**: Neon reintenta hasta 3 veces y después igual contesta éxito, a propósito, para no revelar qué emails tienen cuenta. El motivo queda en los logs de Vercel de la ruta, con el prefijo `[sign-in-emails]`. **Para volver atrás**, desactivar el aviso en la rama: Neon vuelve a mandar su mail en el acto.

## 7. Lo que conviene saber

- **La base se duerme** sin uso en el plan gratis: la primera carga después de un rato tarda más.
- **El primer pedido de una conexión nueva a veces llega sin identidad.** La base lo rechaza en vez de responder vacío, y el cliente de `@grana/backend` lo reenvía. La explicación completa está en el `design.md` del change `move-to-neon`.
- **El sign-in solo responde a direcciones de confianza.** Un 403 al entrar desde un lugar nuevo (otro puerto, un preview) suele ser eso.
