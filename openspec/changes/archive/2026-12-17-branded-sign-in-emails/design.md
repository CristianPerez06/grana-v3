## Context

Ver proposal.md — Why. Lo que condiciona el enfoque, tomado de la documentación de Neon Auth (webhooks, actualizada el 2026-12-14; customize-emails, 2026-12-04), **sin probar todavía**:

- Suscribirse a `send.otp` hace que Neon no mande su mail. El aviso es **bloqueante**: el pedido de alta o de recuperación espera la respuesta. Cada intento tiene un tope de `timeout_seconds` (1–10, por defecto 5). Neon hace como máximo 3 intentos, sin espera entre ellos y con un tope total de 15 s. Reintenta ante 5xx, 429, 408 y errores de red; ante otro 4xx no reintenta.
- **Si los 3 intentos fallan, Neon igual contesta 200** al alta o a la recuperación, a propósito (para no revelar qué emails tienen cuenta). La app no puede enterarse. Esto contradice lo que suponía el issue («el alta o la recuperación fallan con un error»).
- Payload: `event_id`, `event_type`, `timestamp`, `user` (`email`, y `name`/`id` si la cuenta existe), `event_data` (`otp_code`, `otp_type` ∈ `email-verification` | `forget-password` | `sign-in`, `user_exists`, `expires_at`). **No hay campo de idioma** ni de metadata del usuario.
- Firma: un JWS separado (EdDSA/Ed25519) en `Neon-Better-Auth-Signature`, `kid` en `Neon-Better-Auth-Signature-Kid`, timestamp en ms en `Neon-Better-Auth-Timestamp`. La clave pública sale de `<NEON_AUTH_BASE_URL>/.well-known/jwks.json`. Lo firmado es `header . base64url(timestamp + "." + base64url(cuerpo crudo))`.
- La URL del aviso **tiene que ser HTTPS y pública**: Neon rechaza `localhost`, IPs y redirecciones. Se configura **por rama**.
- Ya existe `apps/web/app/api/auth/[...path]` (el puente del sign-in), así que el endpoint nuevo no puede vivir debajo de `/api/auth/`.

## Goals / Non-Goals

**Goals:** recibir el aviso, comprobar que es de Neon, armar el mail y mandarlo por Resend, sin duplicados ante reintentos y sin que la key salga del servidor.

**Non-Goals:** una cola o reintentos propios (alcanzan los de Neon), guardar los mails enviados, mails en inglés.

## Decisions

**1. El endpoint vive en la web: `apps/web/app/api/webhooks/neon-auth/route.ts`.** La web ya es el único servidor de Grana y ya tiene el patrón de una ruta que usa una clave solo de servidor (`app/api/receipt-scan`). El nativo no tiene servidor y no lo necesita: el mail lo dispara Neon. Se descarta una Neon Function: sería otro lugar donde desplegar y donde poner secretos, para una sola ruta.

**2. La firma se verifica con `node:crypto`, sin dependencias.** Se baja el JWKS de `${NEON_AUTH_URL}/.well-known/jwks.json` (`NEON_AUTH_URL` ya existe y ya apunta a la rama; verificado: en `development` responde con una clave Ed25519), se guarda en memoria del proceso y se vuelve a bajar ante un `kid` desconocido, como mucho una vez por minuto. Se rechaza con 401 un aviso sin firma, con firma inválida o con más de 5 minutos. Se lee el cuerpo crudo antes de parsearlo. La verificación es una función pura con tests (firma válida, alterada, vieja, `kid` desconocido), probada con un par de claves generado en el test.

**3. Sin duplicados: la clave de idempotencia de Resend es el `event_id`.** Un reintento de Neon trae el mismo `Neon-Better-Auth-Event-Id`. Mandándolo como `Idempotency-Key` a Resend, el segundo intento no genera un segundo mail. Así no hace falta guardar nada (la web corre sin estado en Vercel).

**4. Respuestas.** 2xx cuando Resend acepta, o cuando no corresponde mandar nada (`otp_type` = `sign-in`, o `forget-password` con `user_exists === false`). 401 ante una firma inválida (no se reintenta). 500 cuando Resend falla o la configuración falta (Neon reintenta). El pedido a Resend tiene un tope de 4 s, para quedar por debajo de los 5 s por intento de Neon.

**5. Resend por `fetch`, sin SDK.** Es un solo `POST https://api.resend.com/emails` con `from`, `to`, `reply_to`, `subject`, `html` y `text`. Una dependencia para eso no vale lo que pesa.

**6. Plantillas en TypeScript, texto en los catálogos.** `apps/web/lib/sign-in-emails/` exporta una función por mail que devuelve `{ subject, html, text }`. El HTML es una tabla con estilos en línea (lo único que leen bien Gmail, Outlook y los clientes de teléfono), con los colores del mock viejo de Supabase (`f167d38a`) pasados a 6 dígitos y 5 minutos. Los hex van escritos en la plantilla y no como tokens: un cliente de mail no lee variables CSS. El texto sale de `packages/i18n-messages` bajo `auth.emails.*`, en `es` y en `en` (el chequeo de paridad lo exige), y la plantilla usa siempre `es`. La versión en texto plano va siempre, porque mejora la entrega. Se descarta React Email: suma dependencias y un paso de render para dos mails de cinco líneas.

**7. Variables de entorno, solo de servidor.** `RESEND_API_KEY` (la key `grana-sign-in`) y `SIGN_IN_EMAIL_REPLY_TO` (el Gmail del equipo: no se escribe en el repo). El remitente es fijo en el código. Van a `apps/web/.env.example` vacías, a `NEON_SETUP.md` § 2, y a Vercel solo en Production. Ninguna lleva `NEXT_PUBLIC_`.

**8. Cada rama de Neon.** `production`: el aviso apunta a `https://<sitio real>/api/webhooks/neon-auth`, con `timeout_seconds: 5`, y se activa recién cuando el código está desplegado (si se activa antes, los mails no salen y nadie se entera). `development`: el aviso queda apagado y sigue el mail en inglés de Neon, lo cual alcanza para trabajar. Neon no acepta `localhost`: quien quiera probar las plantillas contra `development` necesita un túnel HTTPS hacia `localhost:3000`.

## Risks / Trade-offs

- [El aviso `send.otp` está en beta y la documentación puede no coincidir con lo que hace] → Se prueba directo en `production` después del despliegue (decidido el 2026-12-17: hoy solo el equipo usa Grana). El endpoint registra en los logs por qué rechaza un aviso (sin firma, firma inválida, `kid` desconocido, viejo), para diagnosticar con el primer alta real; si no anda, se apaga el aviso y Neon vuelve a mandar su mail.
- [Un fallo de envío es invisible para la persona] → La línea fija en las pantallas de código (spec `auth`), el log en el sitio y el botón de reenviar que ya existe.
- [Activar el aviso en `production` antes del despliegue deja a todos sin mail, en silencio] → El orden del Migration Plan, y comprobar con un alta real inmediatamente después.
- [Ataque de pedidos al endpoint] → Sin firma válida no se manda nada; Resend limita además por su lado.
- [Que Vercel responda lento la primera vez (arranque en frío) y se pase de los 5 s] → El reintento de Neon cubre un intento lento, y la idempotencia evita el mail doble. Si en la prueba se ve justo, se sube `timeout_seconds` a 8.

## Migration Plan

1. Mergear y desplegar con `RESEND_API_KEY` y `SIGN_IN_EMAIL_REPLY_TO` cargadas en Vercel (Production).
2. Activar el aviso `send.otp` en la rama `production` de Neon, apuntando al sitio real.
3. Hacer un alta y una recuperación reales y revisar los mails.

Para volver atrás: desactivar el aviso en la rama `production` (`enabled: false`). Neon vuelve a mandar su mail en el acto, sin desplegar nada.
