## 1. Probar el aviso `send.otp` en `development` — descartado

Decidido el 2026-12-17: no se prueba en `development` (exigía un túnel y la consola de Neon para una prueba aparte). Se despliega y se prueba en `production`, porque hoy solo el equipo usa Grana y volver atrás es apagar el aviso en Neon. Lo único verificado de antemano: `${NEON_AUTH_URL}/.well-known/jwks.json` responde en `development` con una clave Ed25519 (`kid` presente), así que el endpoint toma la clave de ahí. Si la firma de un aviso real no verifica, el endpoint lo registra en los logs con el motivo (sin el código).

## 2. Texto de los mails y de las pantallas

- [x] 2.1 Agregar `auth.emails.*` (asunto, título, texto, aviso de vencimiento a 5 minutos, «si no pediste esto, ignorá este mail», por cada uno de los dos mails) y la línea «si no llega» de las pantallas de código en `packages/i18n-messages`, `es` y `en`. Verificación: el chequeo de paridad de catálogos pasa.

## 3. El endpoint

- [x] 3.1 Escribir la verificación de la firma como función pura en `apps/web/lib/sign-in-emails/` (JWKS en memoria, refresco ante `kid` desconocido, tope de 5 minutos). Verificación: tests con un par Ed25519 generado en el test — válida, cuerpo alterado, timestamp viejo, sin headers, `kid` desconocido.
- [x] 3.2 Escribir las dos plantillas (`{ subject, html, text }`, tabla con estilos en línea, código de 6 dígitos grande y copiable, sin links) a partir de las de `f167d38a`. Verificación: tests que comprueban que el código y «5 minutos» aparecen y que no hay ningún `href` en el HTML.
- [x] 3.3 Escribir el envío a Resend por `fetch` con `Idempotency-Key` = `event_id`, `reply_to` desde `SIGN_IN_EMAIL_REPLY_TO` y tope de 4 s. Verificación: tests con `fetch` simulado — pedido armado correcto, error de Resend → falla, tiempo excedido → falla.
- [x] 3.4 Crear `apps/web/app/api/webhooks/neon-auth/route.ts` que una 3.1–3.3: 401 con firma inválida; 2xx sin mandar para `sign-in` y para `forget-password` con `user_exists === false`; 500 si Resend falla o falta configuración, con un log sin el código ni el email completo. Verificación: tests de la ruta para cada caso.
- [x] 3.5 Agregar `RESEND_API_KEY` y `SIGN_IN_EMAIL_REPLY_TO` vacías a `apps/web/.env.example`, con el comentario de que son solo de servidor. Verificación: `grep -rn 'NEXT_PUBLIC_RESEND\|EXPO_PUBLIC_RESEND' apps` no encuentra nada.

## 4. La línea «si no llega» en las pantallas de código

- [x] 4.1 Mostrarla en `/signup/verify` y en la verificación de recuperación de la web, y en `signup-verify` y `recovery-verify` del nativo, en el mismo commit. Verificación: `grep` de la clave nueva encuentra las cuatro pantallas; revisar la web a ancho de teléfono y el nativo.

## 5. Prueba de punta a punta en `production`

No son tareas de este change: las hace el usuario después del merge (decidido el 2026-12-17) y van en el cuerpo del PR.

1. Con el código desplegado y `RESEND_API_KEY` + `SIGN_IN_EMAIL_REPLY_TO` cargadas en Vercel (Production), activar `send.otp` en la rama `production` de Neon apuntando a `https://<sitio real>/api/webhooks/neon-auth`, timeout 5 s. Verificación: la consola de Neon lo muestra activo.
2. Hacer un alta, una recuperación y un reenvío, desde la web y desde el nativo. Verificación: llegan los mails de Grana, en español, sin links; NO llega el de Neon; el código funciona; responder el mail llega al Gmail del equipo. Si algo falla: apagar el aviso en Neon y revisar los logs de Vercel de la ruta.
3. Revisar los mails en Gmail web, un cliente de escritorio y el teléfono.
4. Qué queda verificado por tests y qué a mano: anotado en el PR.

## 6. Documentación

- [x] 6.1 Actualizar `NEON_SETUP.md` § 2 (las dos variables) y § 6 (cómo salen los mails ahora, cómo se activa y desactiva el aviso por rama, y el túnel para `development`). Actualizar la sección «Sign-in emails» de `AGENTS.md`. Verificación: `pnpm check:doc-budgets` pasa.
- [x] 6.2 Escribir en el PR los pasos de despliegue del design (Migration Plan), para que el usuario cargue la key en Vercel y active el aviso en `production` después del despliegue. Verificación: el PR los lista.

## 7. Cierre

- [x] 7.1 Correr `pnpm verify`. Verificación: pasa.
