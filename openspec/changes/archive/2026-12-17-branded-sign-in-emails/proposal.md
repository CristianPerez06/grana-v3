## Why

Desde la mudanza a Neon (#218), los dos mails del sign-in —el código para confirmar la cuenta y el código para recuperar la contraseña— salen con el texto fijo de Neon, en inglés, firmados «Neon Auth on behalf of Grana» y desde un remitente compartido. Son los dos momentos en que la confianza es más frágil: el primer mensaje que alguien recibe de Grana y el que le llega cuando perdió el acceso. Un mail genérico en otro idioma parece phishing y contradice el pilar de personalidad propia. Ticket #217.

## What Changes

- Los dos mails salen **en español, con el diseño de Grana**, desde `Grana <no-responder@mail.heygrana.app>`, enviados por Resend. Si la persona responde, la respuesta llega al Gmail del equipo.
- El mail muestra el **código de 6 dígitos** y dice que vence a los **5 minutos**. Nunca trae un link.
- Grana se suscribe al aviso `send.otp` de Neon Auth: Neon deja de mandar su mail y le pasa el código a un endpoint del sitio web, que comprueba que el aviso viene de Neon y manda el mail. Esto cubre a la web y a la app nativa por igual: el mail lo dispara Neon, no la app.
- Reenviar el código manda otro mail con la misma plantilla.
- Si alguien pide recuperar la contraseña con un email que no tiene cuenta, no se manda nada (como hoy).
- **El mail sale siempre en español.** Neon no dice en qué idioma está la persona, y antes de confirmar la cuenta Grana todavía no sabe nada de ella. (Decidido el 2026-12-17.)
- **Cuando el envío falla, la persona no ve un error.** Neon lo oculta a propósito —contestaría igual con un email registrado o no— así que la app no se entera. La pantalla del código suma una línea fija: si en un par de minutos no llegó, revisá spam o pedí otro. (Decidido el 2026-12-17.) El fallo queda registrado en los logs del sitio para que el equipo lo vea.

No se hace en este change: mails en inglés, cualquier otro mail de Grana (bienvenida, avisos), un panel de mails enviados, ni cambiar el largo o la duración del código (los fija Neon).

## Capabilities

### New Capabilities
- `sign-in-emails`: qué mails manda Grana durante el sign-in, cómo se ven, desde dónde salen, cuándo no se manda nada y qué pasa si el envío falla.

### Modified Capabilities
- `auth`: las pantallas de verificación de código (alta y recuperación) muestran una línea fija sobre qué hacer si el código no llega.

## Impact

- **Web**: un endpoint nuevo que recibe el aviso de Neon y manda el mail; las plantillas; dos variables de entorno solo de servidor (`RESEND_API_KEY` y la dirección de respuesta). Ninguna con `NEXT_PUBLIC_`.
- **Nativo**: solo la línea nueva en las dos pantallas de código. El envío no pasa por la app.
- **Catálogos i18n**: el texto de los mails y la línea nueva, en `es` y `en`.
- **Neon**: el aviso `send.otp` se configura por rama. En `production` apunta al sitio real; en `development`, solo mientras se prueba (Neon rechaza `localhost`).
- **Vercel**: la API key de Resend como variable de producción.
- **Docs**: `NEON_SETUP.md` § Emails y la sección de variables; la sección «Sign-in emails» de `AGENTS.md`.
- **Riesgo**: el aviso `send.otp` está en beta. La primera tarea lo prueba en `development`; si no se comporta como dice la documentación, el change se frena.
