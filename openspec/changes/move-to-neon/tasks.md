Las tareas marcadas **(usuario)** necesitan la consola de Neon, Supabase, Vercel o Expo, un dispositivo, o una cadena de conexión. Las hace el usuario, o las hace el agente con lo que el usuario le pase en el momento. Ninguna cadena de conexión ni contraseña se escribe en un archivo del repo.

## 1. Prueba en un proyecto descartable de Neon

- [x] 1.1 **(usuario)** Crear un proyecto descartable en Neon con sign-in y API de datos activados, con «confirmar email» encendido y `localhost` como dirección de confianza. Verificar: la consola muestra la dirección de sign-in y la de la API de datos.
- [x] 1.2 Precargar la cuenta de prueba «Cristian Perez Aero» en `neon_auth` con su `id`, email y la huella de contraseña de Supabase, e intentar entrar con la contraseña de siempre. Verificar: queda escrito en `design.md` § Resultados de la prueba si el login funcionó, con el pedido y la respuesta.
- [x] 1.3 Precargar una cuenta con su `id` y email, sin contraseña y con el email marcado como confirmado, y entrar por «olvidé mi contraseña». Verificar: queda escrito si se pudo fijar la contraseña y entrar, y que el `sub` del pase es el `id` precargado.
- [x] 1.4 Registrar una cuenta nueva con confirmación por código. Verificar: quedan escritos el largo del código, cuánto dura, el texto del email, la respuesta al entrar con el email sin confirmar y la respuesta al registrarse con un email ya usado.
- [x] 1.5 Intentar crear un trigger `AFTER INSERT` sobre `neon_auth."user"` y una columna con clave foránea hacia ella. Verificar: queda escrito si cada uno se pudo crear y si el trigger corre en un signup real.
- [x] 1.6 Sobre una tabla de prueba con un trigger, correr `ALTER TABLE … DISABLE TRIGGER USER`, cargar filas y volver a prenderlo. Verificar: queda escrito si el dueño de la tabla puede hacerlo sin ser superusuario.
- [x] 1.7 Confirmar que `auth.uid()` existe y devuelve el `sub` del pase en una consulta por la API de datos, y que un pedido sin pase corre con el rol `anonymous`. Verificar: las dos respuestas quedan escritas.
- [x] 1.8 Comparar los resultados con `specs/` y `design.md`: elegir el camino A, B o C para las cuentas existentes y el mecanismo de creación de profile y Billetera. Si algo contradice lo escrito, corregir los artefactos con `/opsx:update` antes de seguir. Verificar: `design.md` nombra el camino y el mecanismo elegidos y `openspec validate move-to-neon --strict` pasa.

## 2. Proyecto real y esquema

- [ ] 2.1 **(usuario)** Crear el proyecto de Neon de Grana con las ramas `production` y `development`, sign-in y API de datos en ambas. `production` confía solo en la dirección del sitio; `development` también en `localhost`. Llamarlo «Grana»: ese nombre aparece en los emails. Postgres 17. Activar la API de datos con «Use Neon Auth», sin «Grant public schema access», y «Verify at sign up» con código, más «cerrar sesiones al restablecer la contraseña», en las dos. Verificar: cada rama muestra sus dos direcciones y su lista de direcciones de confianza.
- [ ] 2.2 **(usuario)** Volcar el esquema de `public` de Supabase con `pg_dump --schema-only --schema=public`. Verificar: el archivo contiene 26 tablas, 64 funciones, 98 policies y 25 triggers.
- [ ] 2.3 Mover `supabase/` a `database/`: `migrations/` pasa a `database/history/supabase-migrations/` con un `README.md` que dice que nunca se aplicaron a Neon; `validate_schema.sql` y `scripts/` se mueven tal cual; `templates/` se borra; `validate_schema_transition.sql` se borra si ya no valida nada vigente. Verificar: `git status` muestra los archivos como movidos y `ls supabase` falla.
- [ ] 2.4 Escribir `database/migrations/0001_baseline.sql` a partir del volcado: referencias a `auth.users` → `neon_auth."user"`; sin permisos para `anon` ni para roles de Supabase; un `GRANT` explícito a `authenticated` por tabla y por función RPC; `public.ensure_user_bootstrap()` (definer, idempotente) en lugar de los dos triggers sobre `auth.users`; `public.current_user_id()` (definer) y su uso en las 7 funciones invoker que hoy llaman a `auth.uid()`. Verificar: el archivo no contiene `auth.users`, `anon`, `service_role` ni `supabase_`, y ninguna función invoker contiene `auth.uid()`.
- [ ] 2.5 Agregar a `database/validate_schema.sql` la aserción de que toda tabla de `public` tiene algún permiso para `authenticated`, y actualizar las que nombran `auth.users` o sus triggers. Verificar: quitando a mano el `GRANT` de una tabla en `development`, el script falla nombrándola.
- [ ] 2.6 **(usuario)** Aplicar `0001_baseline.sql` en `development` desde el SQL Editor y refrescar la estructura en la página de la API de datos. Verificar: `validate_schema.sql` pasa y los conteos de tablas, funciones, policies y triggers coinciden con los de 2.2.

## 3. Paquete `@grana/backend`

- [ ] 3.1 Renombrar `packages/supabase` a `packages/backend` (`@grana/backend`) y actualizar `transpilePackages`, los `paths` de `tsconfig.base.json` y de cada app, y las dependencias de los 9 paquetes y las 2 apps que lo consumen. Verificar: `grep -r "@grana/supabase"` no devuelve nada fuera de `openspec/changes/archive/` y `database/history/`.
- [ ] 3.2 Reemplazar `createClient` por un constructor sobre `@neon/postgrest-js` que recibe la dirección de la API de datos y una función `getToken`, y expone `getUserId()` leyendo el `sub` del pase. Renombrar el tipo `GranaSupabaseClient` a `GranaDbClient` en los 54 archivos que lo usan. Verificar: un test del paquete comprueba que cada pedido lleva el pase y que `getUserId()` devuelve `null` sin pase.
- [ ] 3.3 Mudar `types.ts` y `paging.ts` sin cambiar su contenido y ajustar los tipos de la librería nueva. Verificar: `pnpm typecheck` y `pnpm typecheck:mobile` pasan.
- [ ] 3.4 Mover el mapeo de errores de `apps/web/lib/supabase/errors.ts` al paquete, traduciendo los códigos del servicio nuevo a las mismas claves `auth.errors.*`. Verificar: un test cubre cada rechazo que exige la spec `auth` y el caso desconocido cae a `auth.errors.generic`.
- [ ] 3.5 Reemplazar las 6 llamadas a `supabase.auth.getUser()` de `packages/` por `getUserId()`. Verificar: `grep -r "auth\.getUser" packages` no devuelve nada y `pnpm test` pasa para esos paquetes.
- [ ] 3.6 Adaptar los dobles de test del cliente en los ~55 archivos que los usan al cliente nuevo. Verificar: `pnpm test` pasa en todo el monorepo.

## 4. Web

- [ ] 4.1 Agregar la integración de Neon para Next.js: la ruta `app/api/auth/[...path]` y un módulo de servidor que la construye con `NEON_AUTH_URL` y `NEON_AUTH_COOKIE_SECRET`. Verificar: con sesión, `GET /api/auth/token` devuelve un pase; sin sesión, no.
- [ ] 4.2 Reemplazar `apps/web/lib/supabase/` por `apps/web/lib/backend/`: cliente de navegador que pide el pase al propio sitio, lo conserva hasta un minuto antes de vencer y comparte un solo pedido entre queries simultáneas; y cliente de servidor para RSC y acciones. Verificar: un test comprueba que cinco queries simultáneas piden un único pase.
- [ ] 4.3 Reescribir el guardián (`proxy.ts` y su módulo) sobre la sesión de Neon: protección de rutas, redirect al wizard, cookie de idioma. Quitar el chequeo de `amr` y `jwks.ts`. Verificar: los tests del guardián cubren cada escenario de "Las rutas protegidas…" y "El middleware redirige al wizard…", incluido que `/api/auth/*` no se redirige.
- [ ] 4.4 Reescribir `lib/auth/guards.ts` y `app/_actions/_lib/auth.ts` sobre la sesión nueva. Verificar: `requireUserId` redirige a `/login` sin sesión y devuelve el `id` con sesión.
- [ ] 4.5 Pasar `loginAction`, `signupAction`, `logout` y `requestPasswordResetAction` a un cliente Better Auth simple que reenvía las cookies del navegador y copia de vuelta las que el servicio responde. Después de un inicio de sesión exitoso, la acción llama a `ensure_user_bootstrap()`. Verificar: cada acción devuelve el resultado tipado que exige la spec para éxito, credenciales incorrectas, email ya usado (que se ve igual que uno nuevo) y email sin confirmar; y una cuenta nueva tiene profile y Billetera al llegar al wizard.
- [ ] 4.6 Convertir la verificación de código y el reenvío (`otp-verify-form`, `signup/verify`, `forgot-password/verify`) en acciones de servidor. La de recovery guarda email y código en una cookie `httpOnly` de vida corta. La de signup descarta la sesión que Neon crea al confirmar. La pantalla de verificación de signup muestra siempre la línea para quien ya tiene cuenta. Verificar: tras tipear un código de recovery válido, la URL no contiene el código y `document.cookie` no lo muestra.
- [ ] 4.7 Reescribir `/reset-password` sobre el código en curso: sin código muestra la card de inválido; con código fija la contraseña, borra la cookie y muestra la card de éxito. Verificar: los escenarios de "Fijar el password nuevo con el código de recovery" pasan a mano en `development`.
- [ ] 4.8 Reescribir `change-password-form` como una sola operación con la contraseña actual, y borrar `lib/supabase/verification-client.ts`. Agregar a `changePasswordSchema` el rechazo de una contraseña nueva igual a la actual. Verificar: un test del schema cubre el caso y los escenarios de "Cambio de contraseña…" pasan a mano en `development`.
- [ ] 4.9 Reemplazar las 36 llamadas a `supabase.auth.getUser()` de `apps/web` por la identidad de la sesión o `getUserId()`. Verificar: `grep -r "supabase" apps/web --include='*.ts' --include='*.tsx'` no devuelve nada.
- [ ] 4.10 Actualizar `apps/web/.env.example`, `apps/web/package.json` (salen `@supabase/ssr` y `@supabase/supabase-js`) y los valores de relleno de `.github/workflows/ci.yml`. Verificar: `pnpm build` pasa con los valores de relleno de CI.

## 5. Nativo

- [ ] 5.1 Reemplazar `apps/mobile/lib/supabase.ts` por el módulo de sign-in y datos: cliente Better Auth simple fijado a la versión que corre Neon, cookie de sesión guardada en `expo-secure-store`, `Origin` con la dirección del sitio, manejo de cookies de la plataforma apagado. Partir de `apps/mobile/lib/backend.ts` de Pinpoint. Verificar: `pnpm typecheck:mobile` pasa y un test de `lib/` cubre el guardado y el borrado de la cookie.
- [ ] 5.2 Construir el cliente de datos con `getToken` sobre esa sesión, con `cache-control: no-store` y `pragma: no-cache` en cada pedido, y olvidando el pase cada vez que cambia la cuenta logueada. Verificar: un test comprueba que tras cerrar sesión el próximo pedido no lleva el pase anterior.
- [ ] 5.3 Reemplazar `session-refresh` por la renovación del pase y adaptar `session-watch` a la respuesta del servicio nuevo: sesión inexistente cierra la sesión; un pedido fallido no hace nada. Verificar: los tests de `session-watch` cubren los cuatro escenarios de "El celular se entera de una sesión cerrada…".
- [ ] 5.4 Reemplazar el aviso de inicio y cierre de sesión que daba `onAuthStateChange` por uno propio, y adaptar `app/index.tsx`, `app/_layout.tsx` y `app/(app)/_layout.tsx`. Quitar `hasRecoveryClaim`. Verificar: los escenarios de "El gate de mobile…" pasan en un dispositivo.
- [ ] 5.5 Reescribir las pantallas de `(auth)` —login, signup, `signup-verify`, forgot-password, `recovery-verify`, `new-password`— sobre el cliente nuevo, con el código de recovery guardado en memoria entre pantallas, la sesión que crea confirmar el alta descartada, la línea fija para quien ya tiene cuenta en `signup-verify`, y `ensure_user_bootstrap()` después de cada inicio de sesión. Verificar: cada flujo completo funciona en un dispositivo contra `development`.
- [ ] 5.6 Reescribir la pantalla de cambio de contraseña como una sola operación y borrar `lib/supabase-verification.ts`. Verificar: tras cambiarla, la app sigue en la misma sesión.
- [ ] 5.7 Reemplazar las 25 llamadas a `supabase.auth.getUser()` de `apps/mobile`. Verificar: `grep -r "supabase" apps/mobile --include='*.ts' --include='*.tsx'` no devuelve nada.
- [ ] 5.8 Actualizar `apps/mobile/.env.example`, `package.json` y el alias de test de `expo-secure-store` si hace falta. Verificar: `pnpm test` pasa para `apps/mobile`.
- [ ] 5.9 **(usuario)** Probar en un iPhone y en un Android contra `development`: entrar, cerrar la app y reabrirla, volver después de más de 15 minutos en segundo plano, y cerrar sesión y entrar con otra cuenta. Verificar: en ningún caso aparecen datos de la cuenta anterior ni respuestas viejas.

## 6. Código de 6 dígitos y textos

- [ ] 6.1 Cambiar el schema de código de `@grana/validation` a 6 dígitos y el largo del campo en las cuatro pantallas de verificación, web y nativo. Verificar: los tests del schema cubren 5, 6, 7 y 8 dígitos.
- [ ] 6.2 Revisar los catálogos de `@grana/i18n-messages` en los dos idiomas: todo texto que nombre el largo del código o cuánto dura dice 6 dígitos y 5 minutos (lo medido en 1.4, aunque el email de Neon diga 10). Agregar la línea fija de `signup-verify` en los dos idiomas. Verificar: `grep -n "8 díg\|8 dig\|8-digit"` sobre los catálogos no devuelve nada.

## 7. Ensayo de la copia en `development`

- [ ] 7.1 Escribir `database/scripts/cutover-from-supabase.md` con el procedimiento de copia: precarga de cuentas según el camino elegido, apagado de triggers, carga con `pg_dump --data-only`, encendido, y las tres verificaciones. Verificar: el procedimiento se puede seguir sin esta conversación.
- [ ] 7.2 Escribir `database/scripts/verify-copy.sql`: filas por tabla, huella md5 del contenido de cada tabla, saldo por cuenta y moneda, y que ninguna cuenta precargada tenga fila en `neon_auth.account`. Verificar: corrido contra Supabase devuelve una salida que se puede comparar línea por línea con la de Neon.
- [ ] 7.3 **(usuario)** Ejecutar el ensayo completo sobre `development`. Verificar: las tres comparaciones dan idénticas y ningún trigger de `public` quedó apagado.
- [ ] 7.4 **(usuario)** Entrar en `development` con la cuenta de prueba por el camino elegido. Verificar: ve sus cuentas, movimientos y saldos, y tiene una sola `Billetera` por defecto.
- [ ] 7.5 Pedir un código de recuperación desde `development` a una dirección externa. Verificar: el email llega.
- [ ] 7.6 **(usuario)** Con todo funcionando en `development`, registrarse con un email que ya tiene cuenta, en web y en nativo. Verificar: la app va a la pantalla del código, muestra la línea para quien ya tiene cuenta, no llega ningún email, y la cuenta existente sigue entrando con su contraseña.
- [ ] 7.7 Medir de nuevo cuánto dura un código (`expiresAt` de `neon_auth.verification`). Verificar: si no son 5 minutos, corregir los textos de 6.2.

## 8. Documentación del repo

- [ ] 8.1 Reemplazar `SUPABASE_SETUP.md` por `NEON_SETUP.md` y actualizar `README.md`. Verificar: una persona puede configurar un entorno local siguiéndolo.
- [ ] 8.2 Actualizar `AGENTS.md`: Repo Layout, la sección de plantillas de email, las filas «Migrations are the schema truth», «Migration numbers…» y «Supabase is online-only…» (cómo se aplica una migración en Neon, en qué orden de ramas, y que hay que refrescar la estructura de la API de datos), y la fila de `auth` en Modules. Verificar: `grep -n -i supabase AGENTS.md` solo devuelve menciones históricas.
- [ ] 8.3 Actualizar el `context` de `openspec/config.yaml`. Verificar: ya no dice que el backend es Supabase.
- [ ] 8.4 Verificar que `.agents/skills/` y `.claude/skills/` no nombran pasos de Supabase que ya no existen. Verificar: `grep -rli supabase .claude/skills .agents/skills` revisado archivo por archivo.

## 9. Cierre en la rama, antes del merge

- [ ] 9.1 Completar `database/scripts/cutover-from-supabase.md` con los pasos del día del cambio, que ocurren después del merge y por eso no son tareas de este change: avisar a las personas activas; esquema, cuentas y datos en `production`; las tres comparaciones; merge, deploy web y build nativo; la consulta que confirma que cada una de las 10 cuentas tiene su profile, su `Billetera` y la misma cantidad de movimientos; quitar las variables de Supabase; pausar el proyecto y borrarlo una semana después; borrar el proyecto descartable de Neon. Incluir cómo volver atrás. Verificar: cada paso dice cómo se comprueba, y el ensayo de 7.3 se hizo siguiendo este mismo archivo.
- [ ] 9.2 Copiar esa lista como checklist en un comentario del ticket #218. Verificar: el comentario está en el ticket.
- [ ] 9.3 **(usuario)** Cargar las variables nuevas en Vercel (Production y Preview) y en el entorno `production` de Expo. Verificar: las tres variables de web y las tres de nativo están en cada entorno.
- [ ] 9.4 Corregir de palabra, en las specs maestras, los requirements que nombran «Supabase» solo como «la base» o «el cliente» sin cambio de comportamiento, y reescribir el `Purpose` de `auth` y de `db-access-boundary`. Verificar: `grep -rn -i supabase openspec/specs` solo devuelve menciones históricas.
- [ ] 9.5 Comentar en #217 dónde quedaron las plantillas (`supabase/templates/` en el último commit de `main` anterior a este change) y el largo y la duración del código medidos en 1.4. Verificar: el comentario está en el ticket.
- [ ] 9.6 Borrar `docs/supabase-to-neon-lessons.md`. Verificar: el archivo no existe y nada en el repo lo enlaza.
- [ ] 9.7 `pnpm verify` y `pnpm openspec:check` en la rama. Verificar: los dos pasan.
