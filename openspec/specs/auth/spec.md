# auth Specification

## Purpose

Define los flujos de autenticación de Grana sobre Neon Auth (Better Auth administrado): alta de usuario con confirmación por un código de 6 dígitos enviado por email, inicio de sesión, recuperación de contraseña, cambio de contraseña desde el área autenticada (con verificación de la actual y cierre de las demás sesiones), y reenvío de códigos con cooldown. Las operaciones viven una sola vez en `@grana/backend`; web las corre en acciones de servidor con la sesión en cookies, y nativo con la sesión guardada en `expo-secure-store`. También cubre cómo una cuenta anterior a la mudanza recupera el acceso a sus datos.

## Requirements

### Requirement: Registro de usuario con confirmación de email

El sistema SHALL permitir que un visitante anónimo cree una cuenta ingresando nombre completo, email, password y confirmación de password. Al enviar el formulario con éxito el sistema SHALL crear la cuenta en el servicio de autenticación con ese nombre, SHALL gatillar el email de confirmación con un código, y SHALL navegar a la pantalla de verificación de código con el email cargado. El usuario SHALL NOT poder iniciar sesión hasta confirmar el email.

El registro MUST NOT revelar si un email ya tiene una cuenta: con un email registrado, el formulario se comporta igual que con uno nuevo. Razón: el servicio de autenticación de Neon no distingue los dos casos, a propósito, para que nadie pueda averiguar qué emails usan Grana. Decidido el 2026-12-09.

La confirmación SHALL hacerse exclusivamente tipeando el código en la app (web o mobile), nunca por click en un link. La app MUST NOT exponer ninguna ruta que procese un link de confirmación.

#### Scenario: Signup exitoso (web)

- **WHEN** un usuario anónimo envía `/signup` con un nombre completo válido (2–60 caracteres), un email válido, un password de al menos 8 caracteres con al menos una letra y un número, y una confirmación que coincide
- **THEN** el sistema crea la cuenta con ese nombre
- **AND** el servicio envía el email de confirmación con un código
- **AND** el sistema navega a `/signup/verify` con el email en estado
- **AND** no se crea ninguna sesión

#### Scenario: Signup exitoso (mobile)

- **WHEN** un usuario anónimo envía el formulario de signup en mobile con campos válidos
- **THEN** la app crea la cuenta con ese nombre
- **AND** el servicio envía el email de confirmación con un código
- **AND** la app navega a la pantalla `signup-verify` con el email en estado
- **AND** no se crea ninguna sesión

#### Scenario: Email ya registrado

- **WHEN** un usuario anónimo envía el signup con un email que ya tiene una cuenta
- **THEN** el sistema navega a la pantalla de verificación de signup igual que con un email nuevo, sin revelar que el email ya está registrado
- **AND** no se envía ningún email
- **AND** la pantalla de verificación muestra siempre una línea fija: si el email ya tiene una cuenta no va a llegar ningún código, y lo que corresponde es iniciar sesión o recuperar el password

#### Scenario: Falla de validación en signup

- **WHEN** un usuario anónimo envía el signup con al menos un campo inválido (p. ej. password menor a 8 caracteres, confirmación que no coincide)
- **THEN** el formulario muestra mensajes de error localizados por campo
- **AND** no se hace ningún pedido al servicio de autenticación
- **AND** no se envía ningún email

### Requirement: Verificación del código OTP de signup

El sistema SHALL ofrecer una pantalla dedicada de verificación donde el usuario ingresa el código de 6 dígitos recibido por email. Si la verificación es exitosa, el sistema SHALL dejar al usuario sin sesión y SHALL navegar al login mostrando un mensaje one-shot de "tu cuenta fue confirmada, iniciá sesión".

La pantalla recibe el email del usuario por estado in-app (no por query string sensible). Si por algún motivo el email no está disponible, la pantalla SHALL ofrecer un input de email antes del input de código.

La pantalla SHALL ofrecer siempre un link «Volver a iniciar sesión», en web y en nativo: quien no recibe el código (porque el email ya tenía cuenta, o porque se equivocó de email) MUST NOT quedar sin salida. Agregado el 2026-12-11, al probar el registro con un email ya registrado.

#### Scenario: Verificación exitosa (web)

- **WHEN** un usuario ingresa un código de 6 dígitos válido en la pantalla `/signup/verify`
- **THEN** el email de la cuenta queda confirmado
- **AND** el usuario queda sin sesión
- **AND** el sistema navega a `/login` mostrando "tu cuenta fue confirmada, iniciá sesión"

#### Scenario: Verificación exitosa (mobile)

- **WHEN** un usuario ingresa un código de 6 dígitos válido en la pantalla `signup-verify` de la app mobile
- **THEN** el email de la cuenta queda confirmado
- **AND** el usuario queda sin sesión
- **AND** la app navega a `(auth)/login` con un mensaje one-shot "tu cuenta fue confirmada, iniciá sesión"

#### Scenario: Código inválido o expirado

- **WHEN** el servicio rechaza el código por incorrecto o por vencido
- **THEN** la pantalla muestra el mensaje localizado correspondiente en el área del formulario
- **AND** no se navega fuera de la pantalla
- **AND** no se crea sesión

#### Scenario: Falla de validación de formato del código

- **WHEN** un usuario envía la pantalla de verify con un código que no es exactamente 6 dígitos numéricos
- **THEN** el formulario muestra un error de validación localizado en el campo del código
- **AND** no se hace ningún pedido al servicio de autenticación

#### Scenario: Volver al login sin haber recibido el código

- **WHEN** un usuario está en la pantalla de verificación de signup y toca «Volver a iniciar sesión»
- **THEN** la app navega al login
- **AND** no se hace ningún pedido al servicio de autenticación

### Requirement: Verificación del código OTP de recovery

El sistema SHALL ofrecer una pantalla dedicada de verificación de código para el flujo de recovery. Un código correcto NO SHALL iniciar sesión: SHALL habilitar la pantalla de ingreso de password nuevo, y nada más. El código SHALL gastarse recién al fijar el password nuevo.

Entre la pantalla de código y la de password nuevo la app SHALL conservar el email y el código sin exponerlos: MUST NOT viajar en la URL ni quedar legibles para el código de la página en web.

Como la de signup, la pantalla SHALL ofrecer siempre un link «Volver a iniciar sesión», en web y en nativo.

#### Scenario: Verificación exitosa de recovery (web)

- **WHEN** un usuario ingresa un código de 6 dígitos válido en la pantalla `/forgot-password/verify`
- **THEN** el sistema navega a `/reset-password`
- **AND** no se crea ninguna sesión
- **AND** la URL no contiene el código ni el email

#### Scenario: Verificación exitosa de recovery (mobile)

- **WHEN** un usuario ingresa un código de 6 dígitos válido en la pantalla `recovery-verify` de la app mobile
- **THEN** la app navega a `new-password`
- **AND** no se crea ninguna sesión

#### Scenario: Código de recovery inválido o expirado

- **WHEN** el servicio rechaza el código de recovery por incorrecto o por vencido
- **THEN** la pantalla muestra el mensaje localizado correspondiente
- **AND** no se navega fuera de la pantalla
- **AND** no se crea sesión

#### Scenario: Abandonar después de tipear el código

- **WHEN** un usuario tipea un código de recovery válido y cierra la app antes de elegir un password nuevo
- **THEN** sigue sin sesión
- **AND** el password de la cuenta no cambió

#### Scenario: Volver al login desde la verificación de recovery

- **WHEN** un usuario está en la pantalla de verificación de recovery y toca «Volver a iniciar sesión»
- **THEN** la app navega al login
- **AND** el password de la cuenta no cambió

### Requirement: Reenvío del código OTP con cooldown

Las pantallas de verificación de código (tanto signup como recovery, en web y mobile) SHALL ofrecer un botón de "reenviar código". El botón SHALL estar deshabilitado durante un cooldown de 60 segundos contados desde el último envío (que incluye el envío que disparó la navegación a la pantalla). Durante el cooldown el botón SHALL mostrar los segundos restantes en su label. Tras finalizar el cooldown, el botón se reactiva.

El cooldown lo lleva el cliente. Si el servicio rechaza el reenvío por demasiados pedidos (porque el cliente perdió el estado y reintentó antes), el sistema SHALL mostrar el mensaje localizado de rate limit y NO SHALL navegar.

Reenviar SHALL emitir un código nuevo del mismo tipo que el de la pantalla: de confirmación de cuenta en signup, de recuperación en recovery.

#### Scenario: Cooldown visible al aterrizar en la pantalla de verificación

- **WHEN** un usuario aterriza en una pantalla de verificación (signup o recovery) tras un envío exitoso
- **THEN** el botón "reenviar código" aparece deshabilitado
- **AND** su label muestra los segundos restantes hasta el siguiente envío permitido

#### Scenario: Reenvío exitoso tras finalizar el cooldown

- **WHEN** el cooldown llega a cero y el usuario hace click/tap en "reenviar código"
- **THEN** el servicio envía un código nuevo del tipo de esa pantalla
- **AND** el cooldown se reinicia y el botón vuelve a quedar deshabilitado por 60 segundos

#### Scenario: Reenvío rechazado por rate limit del server

- **WHEN** el usuario fuerza un reenvío y el servicio lo rechaza por demasiados pedidos
- **THEN** la pantalla muestra el mensaje localizado de rate limit
- **AND** no se reinicia el cooldown (el usuario igual ve el contador del intento anterior)
- **AND** no se navega fuera de la pantalla

### Requirement: Reenvío del código de confirmación desde el login

El formulario de login SHALL detectar que el servicio rechazó el inicio de sesión porque el email no está confirmado y SHALL renderizar, en lugar del mensaje genérico, una acción inline ("reenviar código de confirmación") en el área del formulario. Al activarla, el sistema SHALL pedir un código de confirmación nuevo para ese email y SHALL navegar a la pantalla de verificación de signup con el email pre-rellenado.

Esto aplica en ambas plataformas. No SHALL existir una ruta dedicada de re-confirmación; el login es el único entry point para este flujo.

#### Scenario: Login con cuenta no confirmada ofrece resend (web)

- **WHEN** un usuario envía `/login` con credenciales de una cuenta cuyo email no está confirmado
- **THEN** el formulario muestra un mensaje + un botón "reenviar código de confirmación"
- **AND** el botón usa la key localizada `auth.login.resend_confirmation_code`

#### Scenario: Login con cuenta no confirmada ofrece resend (mobile)

- **WHEN** un usuario envía el form de login en mobile con credenciales de una cuenta cuyo email no está confirmado
- **THEN** la pantalla muestra un mensaje + un botón "reenviar código de confirmación"

#### Scenario: Click en "reenviar" dispara resend y navega (web)

- **WHEN** un usuario clickea el botón "reenviar código de confirmación" tras un login fallido por email sin confirmar
- **THEN** el servicio envía un código de confirmación nuevo al email que el usuario acababa de ingresar
- **AND** el sistema navega a `/signup/verify` con ese email cargado
- **AND** el cooldown de 60 segundos arranca al aterrizar en la pantalla

#### Scenario: Tap en "reenviar" dispara resend y navega (mobile)

- **WHEN** un usuario tapea el botón "reenviar código de confirmación" tras un login fallido por email sin confirmar
- **THEN** el servicio envía un código de confirmación nuevo a ese email
- **AND** la app navega a la pantalla `signup-verify` con el email cargado en estado
- **AND** el cooldown arranca

### Requirement: Schema de validación del código OTP

`packages/validation` SHALL exportar un schema de Yup que valida que un código OTP es un string de exactamente 6 caracteres, todos dígitos numéricos. La longitud es la que emite el servicio de autenticación de Neon, que no la deja configurar. El schema SHALL ser reutilizable y SHALL ser usado por todas las pantallas de verificación (signup y recovery, web y mobile) tanto en el cliente como — donde aplique — en server actions.

#### Scenario: Código válido

- **WHEN** el schema recibe el string `"482193"`
- **THEN** la validación pasa

#### Scenario: Código con letras es rechazado

- **WHEN** el schema recibe el string `"48a193"`
- **THEN** la validación falla con un error localizable

#### Scenario: Código de longitud incorrecta es rechazado

- **WHEN** el schema recibe un string de 5 o 7 dígitos
- **THEN** la validación falla con un error localizable

#### Scenario: Un código del largo anterior es rechazado

- **WHEN** el schema recibe un string de 8 dígitos
- **THEN** la validación falla con un error localizable

### Requirement: Login con email y password

El sistema SHALL permitir que un usuario confirmado inicie sesión ingresando email y password. Si tiene éxito el sistema SHALL redirigir a la pantalla principal autenticada (en web `/dashboard`, en mobile la ruta `(app)/dashboard`). Si falla el formulario SHALL mostrar un mensaje en el área del formulario, sin usar querystring.

La persistencia de sesión varía por plataforma: web usa cookies HTTP-only del propio sitio; mobile guarda la sesión en `expo-secure-store`.

Una sesión SHALL durar siete días desde su último uso: usar la app reinicia esos siete días, y pasarlos sin usarla lleva al login.

En mobile la sesión SHALL seguir sirviendo sola, sin que la persona haga nada, mientras la app está al frente. Cuando la app vuelve al frente, lo que ve la persona SHALL cargar con un acceso vigente, renovado en el acto si el anterior venció. Si una renovación no llega al servicio de autenticación, la sesión SHALL mantenerse abierta y la renovación SHALL volver a intentarse mientras la app siga al frente.

Si el servicio rechaza el inicio de sesión porque el email no está confirmado, el formulario SHALL mostrar un mensaje específico + una acción inline para reenviar el código de confirmación, según el requirement "Reenvío del código de confirmación desde el login".

#### Scenario: Login exitoso (web)

- **WHEN** un usuario confirmado envía `/login` con credenciales correctas
- **THEN** se setea una cookie de sesión del propio sitio
- **AND** el usuario es redirigido a `/dashboard`

#### Scenario: Credenciales inválidas (web)

- **WHEN** un usuario envía `/login` con un email desconocido o un password incorrecto
- **THEN** el sistema muestra un único mensaje genérico localizado ("credenciales inválidas") en el área del formulario
- **AND** no se crea ninguna sesión
- **AND** la URL NO incluye `?error=...`

#### Scenario: Email todavía no confirmado (web)

- **WHEN** un usuario envía `/login` con credenciales de una cuenta cuyo email no está confirmado
- **THEN** el sistema muestra el mensaje localizado `auth.errors.email_not_confirmed_with_resend` + un botón inline de reenviar (ver requirement "Reenvío del código de confirmación desde el login")

#### Scenario: Mensaje one-shot post confirmación (web)

- **WHEN** un usuario llega a `/login` después de confirmar su cuenta vía la pantalla de verificación
- **THEN** la página muestra una notificación de éxito "tu cuenta fue confirmada, iniciá sesión"
- **AND** la notificación se descarta en la próxima navegación

#### Scenario: Login exitoso (mobile)

- **WHEN** un usuario confirmado envía el formulario de login en mobile con credenciales correctas
- **THEN** la sesión queda guardada en `expo-secure-store`
- **AND** la app redirige a `(app)/dashboard`

#### Scenario: Credenciales inválidas (mobile)

- **WHEN** un usuario envía el formulario de login en mobile con email desconocido o password incorrecto
- **THEN** la pantalla muestra el mensaje de error mapeado en el área del formulario
- **AND** no se crea ninguna sesión
- **AND** la app permanece en `(auth)/login`

#### Scenario: Email todavía no confirmado (mobile)

- **WHEN** un usuario envía el formulario de login en mobile con credenciales de una cuenta cuyo email no está confirmado
- **THEN** la pantalla muestra el mensaje `auth.errors.email_not_confirmed_with_resend` + un botón inline de reenviar (ver requirement "Reenvío del código de confirmación desde el login")

#### Scenario: Mensaje one-shot post confirmación (mobile)

- **WHEN** un usuario llega a la pantalla de login en mobile después de confirmar su cuenta vía la pantalla de verificación
- **THEN** la pantalla muestra una notificación de éxito "tu cuenta fue confirmada, iniciá sesión"
- **AND** la notificación se descarta en la próxima navegación

#### Scenario: Persistencia de sesión entre reinicios (mobile)

- **WHEN** un usuario autenticado en mobile cierra completamente la app y la vuelve a abrir
- **THEN** la app encuentra la sesión guardada en `expo-secure-store`
- **AND** muestra `(app)/dashboard` sin pasar por la pantalla de login

#### Scenario: Volver a la app después de más de una hora (mobile)

- **WHEN** un usuario autenticado manda la app de mobile a segundo plano
- **AND** la vuelve a traer al frente más de una hora después
- **THEN** sigue con la sesión iniciada, sin pasar por la pantalla de login
- **AND** la pantalla en la que estaba carga sus datos sin error

#### Scenario: Volver a la app sin conexión (mobile)

- **WHEN** un usuario autenticado trae la app de mobile al frente después de que su acceso venció
- **AND** no hay conexión
- **THEN** sigue con la sesión iniciada
- **AND** el acceso se renueva solo cuando vuelve la conexión, sin que toque nada

#### Scenario: Siete días sin usar la app

- **WHEN** un usuario autenticado no abre la app ni el sitio durante más de siete días
- **AND** vuelve a abrirlo
- **THEN** ve el inicio de sesión

### Requirement: Logout desde el área autenticada

El sistema SHALL ofrecer una forma de cerrar sesión desde el área autenticada. Al activarla el sistema SHALL invalidar la sesión en el servicio de autenticación y redirigir al área no autenticada.

En mobile, cada vez que la sesión se cierra —con el botón, desde otro dispositivo o porque el servicio de autenticación dice que ya no existe— la app SHALL olvidar todos los datos de la persona que tenía en memoria, incluido el acceso a la base que tenía guardado, de modo que quien inicie sesión después no vea nada de la cuenta anterior ni lea con el acceso de la anterior.

En web, el control vive como botón en el header de toda ruta bajo `(app)/`. En mobile, el control vive como botón dentro de la pantalla de dashboard (no hay header global por ahora).

#### Scenario: Logout desde el dashboard (web)

- **WHEN** un usuario autenticado clickea el botón de logout en el header
- **THEN** la sesión queda invalidada en el servicio de autenticación
- **AND** el usuario es redirigido a `/login`
- **AND** la navegación posterior a `/dashboard` redirige de vuelta a `/login`

#### Scenario: Logout desde el dashboard (mobile)

- **WHEN** un usuario autenticado en mobile toca el botón "Cerrar sesión" dentro de `(app)/dashboard`
- **THEN** la sesión queda invalidada en el servicio de autenticación
- **AND** la app redirige a `(auth)/login`
- **AND** `expo-secure-store` queda sin sesión guardada para el próximo arranque

#### Scenario: Otra cuenta inicia sesión en el mismo celular (mobile)

- **WHEN** un usuario cierra sesión en mobile, por el botón o porque se cerró desde otro dispositivo
- **AND** otra cuenta inicia sesión sin que la app se haya cerrado
- **THEN** ninguna pantalla muestra saldos, movimientos ni otros datos de la cuenta anterior, ni siquiera por un momento
- **AND** ninguna lectura de la cuenta nueva se hace con el acceso de la anterior

### Requirement: Las rutas protegidas redirigen a usuarios no autenticados

El sistema SHALL redirigir cualquier request no autenticado que apunte a una ruta bajo `/dashboard`, a cualquier ruta futura bajo el grupo `(app)/`, o a cualquier ruta bajo `/onboarding/` hacia `/login`. La lista de prefijos protegidos SHALL incluir `/onboarding` además de los del grupo `(app)/`.

#### Scenario: Acceso anónimo al dashboard

- **WHEN** un usuario sin sesión navega a `/dashboard`
- **THEN** el middleware emite un redirect a `/login`

#### Scenario: Acceso anónimo al onboarding

- **WHEN** un usuario sin sesión navega a `/onboarding/welcome`
- **THEN** el middleware emite un redirect a `/login`

### Requirement: El middleware redirige al wizard cuando el onboarding no fue completado

El sistema SHALL hacer que el guardián de rutas de `apps/web`, además de proteger rutas autenticadas, consulte `profiles.onboarding_completed_at` y redirija al wizard cuando corresponda:

- Si la request va dirigida a una ruta del grupo `(app)/` (cualquiera bajo `/dashboard`, `/accounts`, `/cards`, etc.) y el usuario está autenticado pero `onboarding_completed_at IS NULL`, el guardián SHALL emitir un redirect a `/onboarding/welcome`.
- Si la request va dirigida a `/onboarding/*` y el usuario está autenticado, el guardián SHALL dejar pasar la request independientemente del valor de `onboarding_completed_at` (un usuario que ya completó el onboarding puede revisitar `/done` o `/welcome` sin ser redirigido).
- Si la request va dirigida a `/onboarding/*` y el usuario NO está autenticado, el guardián SHALL emitir un redirect a `/login` (las rutas de onboarding requieren sesión).
- Si la request va dirigida al grupo `(auth)/` (`/login`, `/signup`, etc.), a las rutas del propio sitio que atienden el sign-in (`/api/auth/*`), o a rutas públicas, el guardián NO SHALL aplicar el redirect de onboarding, independientemente del estado del usuario.
- Si la lectura del perfil falla (la base sigue rechazando el pedido después de los reintentos, la red, el pase que no llega) o no devuelve fila, el guardián NO SHALL redirigir al wizard: deja pasar la request, y las lecturas de la pantalla deciden qué se muestra. Solo un perfil leído que dice `onboarding_completed_at IS NULL` manda al wizard.

#### Scenario: Una lectura fallida del perfil no manda al wizard (web)

- **WHEN** un usuario autenticado que completó el onboarding navega a `/dashboard`
- **AND** la lectura de `profiles` falla o vuelve sin fila
- **THEN** el guardián deja pasar la request sin redirigir a `/onboarding/welcome`

#### Scenario: Usuario autenticado sin onboarding accede al dashboard (web)

- **WHEN** un usuario autenticado con `onboarding_completed_at IS NULL` navega a `/dashboard`
- **THEN** el guardián emite un redirect a `/onboarding/welcome`

#### Scenario: Usuario con onboarding completo accede a /onboarding/done (web)

- **WHEN** un usuario autenticado con `onboarding_completed_at IS NOT NULL` navega a `/onboarding/done`
- **THEN** el guardián deja pasar la request — `/done` se renderiza normalmente

#### Scenario: Usuario sin sesión accede a /onboarding/perfil (web)

- **WHEN** un usuario sin sesión navega a `/onboarding/initial-balance`
- **THEN** el guardián emite un redirect a `/login`

#### Scenario: Usuario sin onboarding accede a /login (web)

- **WHEN** un usuario autenticado con `onboarding_completed_at IS NULL` navega a `/login`
- **THEN** el guardián NO emite redirect de onboarding (la ruta `/login` queda accesible)
- **AND** la lógica de login puede operar normalmente

#### Scenario: El pedido del pase de datos no se redirige (web)

- **WHEN** el navegador de un usuario autenticado con `onboarding_completed_at IS NULL` le pide al sitio su pase para leer datos
- **THEN** el guardián deja pasar el pedido sin redirigirlo al wizard

### Requirement: El gate de mobile redirige al wizard cuando el onboarding no fue completado

El sistema SHALL implementar en mobile (`apps/mobile/`) un mecanismo equivalente al guardián web para asegurar que un usuario autenticado con `profiles.onboarding_completed_at IS NULL` no pueda acceder a las pantallas del área protegida (grupo `(app)/`). Como Expo Router no expone middleware HTTP, el mecanismo SHALL apoyarse en tres puntos del flujo de navegación:

- **Splash gate** (`app/index.tsx`): después de resolver si hay una sesión guardada, el splash SHALL leer `profiles.onboarding_completed_at` y elegir el destino: si NULL → `(onboarding)/welcome`; si NOT NULL → `(app)/dashboard`; sin sesión → `(auth)/login`.
- **Layout gate** (`app/(app)/_layout.tsx`): al entrar al grupo `(app)/`, el layout SHALL re-chequear `profiles.onboarding_completed_at`; si NULL, ejecutar `router.replace('/(onboarding)/welcome')`. Esto cubre el caso post-login donde la app empuja al usuario a `(app)/dashboard` sin pasar por el splash.
- **Al iniciar sesión** (`app/_layout.tsx`): cuando la app se entera de que alguien inició sesión, SHALL consultar `onboarding_completed_at` antes de elegir destino para minimizar el flash de pantalla equivocada — si NULL, redirige directamente a `(onboarding)/welcome`; si NOT NULL, a `(app)/dashboard`.

Recuperar el password no crea ninguna sesión, así que ninguno de los tres puntos distingue una "sesión de recovery": no existe.

Los tres puntos SHALL decidir con la misma regla (`apps/mobile/lib/landing.ts`), y esa regla SHALL mandar al wizard solo cuando el perfil se leyó y dice `onboarding_completed_at IS NULL`. Si la lectura falla (la base sigue rechazando el pedido después de los reintentos, la red, la sesión que todavía no está lista al arrancar) o vuelve sin fila, el destino SHALL ser `(app)/dashboard`, igual que en web: una lectura fallida no dice nada del onboarding, y tratarla como "sin terminar" mandaba al wizard a personas que ya lo habían completado (#297).

#### Scenario: Una lectura fallida del perfil no manda al wizard (mobile)

- **WHEN** un usuario que completó el onboarding abre la app con una sesión guardada
- **AND** la lectura de `profiles.onboarding_completed_at` falla o vuelve sin fila
- **THEN** la app lo lleva a `(app)/dashboard`, no a `(onboarding)/welcome`

#### Scenario: Arranque en frío con sesión y onboarding incompleto (mobile)

- **WHEN** un usuario abre la app mobile en frío con una sesión guardada en SecureStore y `profiles.onboarding_completed_at IS NULL`
- **THEN** `app/index.tsx` encuentra la sesión
- **AND** lee `profiles.onboarding_completed_at`, ve NULL
- **AND** emite `<Redirect href="/(onboarding)/welcome" />`

#### Scenario: Arranque en frío con sesión y onboarding completado (mobile)

- **WHEN** un usuario abre la app mobile en frío con una sesión guardada y `profiles.onboarding_completed_at` no es NULL
- **THEN** `app/index.tsx` encuentra la sesión y lee `onboarding_completed_at` no-NULL
- **AND** emite `<Redirect href="/(app)/dashboard" />`

#### Scenario: Signup nuevo cae en el wizard sin tocar dashboard (mobile)

- **WHEN** un usuario completa signup + verify e inicia sesión por primera vez
- **THEN** la app consulta `onboarding_completed_at`, ve NULL
- **AND** ejecuta `router.replace('/(onboarding)/welcome')` (no `/(app)/dashboard`)
- **AND** el usuario nunca ve un frame de `(app)/dashboard`

#### Scenario: Usuario navega manualmente al área (app) sin haber completado (mobile)

- **WHEN** un usuario con `onboarding_completed_at IS NULL` llega de algún modo a una ruta bajo `(app)/` (p. ej. por un deep link futuro o un bug de navegación)
- **THEN** el layout gate en `app/(app)/_layout.tsx` detecta `onboarding_completed_at IS NULL` al montarse
- **AND** ejecuta `router.replace('/(onboarding)/welcome')`

#### Scenario: Recovery session no dispara redirect a onboarding (mobile)

- **WHEN** un usuario tipea un código de recovery válido en la app mobile
- **THEN** sigue sin sesión y ve `(auth)/new-password`
- **AND** ningún gate lo redirige al wizard ni al dashboard
- **AND** después de completar el reset e iniciar sesión, los gates evalúan onboarding

#### Scenario: Usuario sin sesión accede al área (app) (mobile)

- **WHEN** un usuario sin sesión abre la app
- **THEN** `app/index.tsx` no encuentra ninguna sesión guardada
- **AND** emite `<Redirect href="/(auth)/login" />` sin consultar `profiles`

### Requirement: Los server actions devuelven un resultado tipado, nunca querystrings de error

Cada server action de auth —iniciar sesión, registrarse, pedir un código de recuperación, verificar un código, reenviarlo, fijar el password nuevo y cambiar el password— SHALL devolver un objeto con shape `{ ok: true } | { ok: false, fieldErrors?, formError? }`. Los actions SHALL NOT redirigir a `/login?error=...` para reportar fallas. Los paths de éxito PUEDEN redirigir (p. ej. `loginAction` → `/dashboard`).

Todas las operaciones de cuenta de `apps/web` SHALL pasar por un server action: el navegador MUST NOT hablarle directamente al servicio de autenticación para ninguna de ellas.

#### Scenario: loginAction devuelve formError ante credenciales inválidas

- **WHEN** se invoca `loginAction` con credenciales que el servicio de autenticación rechaza
- **THEN** devuelve `{ ok: false, formError: '<mensaje localizado de invalid_credentials>' }`
- **AND** NO llama a `redirect('/login?error=...')`

#### Scenario: signupAction devuelve fieldErrors ante falla de validación

- **WHEN** se invoca `signupAction` con input que falla la validación de Yup en el server
- **THEN** devuelve `{ ok: false, fieldErrors: { email?: '...', password?: '...', ... } }`
- **AND** no hace ningún pedido al servicio de autenticación

#### Scenario: Verificar un código devuelve formError ante un código incorrecto

- **WHEN** se invoca el action de verificación con un código que el servicio rechaza
- **THEN** devuelve `{ ok: false, formError: '<mensaje localizado de código incorrecto>' }`
- **AND** la URL no cambia

### Requirement: Schemas de validación unificados compartidos entre cliente y server

El sistema SHALL definir los schemas de Yup en `lib/validation/auth.ts` y usarlos tanto en el formulario del cliente (`react-hook-form` + `yupResolver`) como en el server action correspondiente (revalidando el input). Las reglas de validación SHALL NOT estar duplicadas.

#### Scenario: La validación del cliente coincide con la del server

- **WHEN** un desarrollador cambia el mínimo de password en `lib/validation/auth.ts` de 8 a 10
- **THEN** tanto el envío del form del cliente como la validación del server action rechazan passwords menores a 10 caracteres
- **AND** no hace falta tocar ningún otro archivo para mantenerlos alineados

### Requirement: El route group de auth tiene un layout dedicado

Las rutas/pantallas del grupo `(auth)` (`login`, `signup`, `signup-verify`/`signup/verify`, `forgot-password`, `recovery-verify`/`forgot-password/verify`, `reset-password`/`new-password`) SHALL compartir un shell de auth dedicado, distinto del shell del grupo `(app)`, en ambas plataformas. El shell SHALL renderizar una **tarjeta centrada minimalista**: el `GranaLogo` (wordmark navy + badge esmeralda) centrado arriba, el título, el subtítulo opcional y el contenido de la pantalla (formulario y links) debajo. El shell SHALL NOT renderizar el header navy de borde curvo (eliminado en este rediseño) ni el header de logout propio del shell de `(app)`.

- **Web:** sobre `bg-page`, una tarjeta blanca centrada vertical y horizontalmente; bajo `sm` se muestra sin borde ni sombra y a todo el ancho (se funde con el fondo), y en `sm` o mayor se muestra como tarjeta con hairline (`border-border`) + sombra suave.
- **Mobile (app):** a ancho de teléfono el shell es siempre cardless — contenido centrado directamente sobre `bg-page`, sin borde ni sombra, dentro de un `KeyboardAvoidingView` + `ScrollView` para que el teclado no tape el formulario.

#### Scenario: Las rutas de auth usan el shell de auth dedicado

- **WHEN** un usuario navega a cualquier ruta/pantalla del grupo `(auth)`
- **THEN** se renderiza dentro del shell de auth (contenido centrado con el `GranaLogo` arriba), sin header de logout

#### Scenario: Dashboard usa el shell de app

- **WHEN** un usuario autenticado navega a `/dashboard`
- **THEN** la página se renderiza dentro del layout `(app)` (header con logout, sin el shell de auth)

#### Scenario: El shell de auth muestra la marca Grana

- **WHEN** se renderiza cualquier ruta/pantalla del grupo `(auth)`
- **THEN** el `GranaLogo` aparece dentro del shell, por encima del título
- **AND** no se renderiza ningún header navy de borde curvo

#### Scenario: Responsive de la tarjeta en web (web)

- **WHEN** se renderiza una ruta de `(auth)` en web en un viewport bajo `sm`
- **THEN** el contenido se muestra a todo el ancho, sin borde ni sombra de tarjeta
- **WHEN** se renderiza en un viewport `sm` o mayor
- **THEN** el contenido se muestra dentro de una tarjeta blanca con hairline y sombra suave

#### Scenario: El shell mobile es cardless y centrado (mobile)

- **WHEN** se renderiza una pantalla de `(auth)` en la app mobile
- **THEN** el contenido se muestra centrado sobre `bg-page`, sin borde ni sombra de tarjeta
- **AND** queda envuelto en `KeyboardAvoidingView` + `ScrollView`, de modo que abrir el teclado no tapa el formulario

### Requirement: La UI muestra una marca visual cuando las fechas de un período son estimadas

El sistema SHALL renderizar un indicador visual (iconito 📅 o equivalente discreto) en las fechas de cualquier período con `is_estimated=true`. El indicador SHALL aparecer en:

- La card del listado de tarjetas (footer con las fechas).
- El hero del detalle de tarjeta.
- La sección "Períodos" del detalle.
- El historial de resúmenes.
- El detalle de período.

El indicador SHALL desaparecer cuando `is_estimated` pase a `false` (lo cual ocurre al confirmar las fechas via pago de resumen o edición manual).

#### Scenario: Período estimado por rolling automático muestra fechas marcadas como estimadas

- **WHEN** el sistema crea un período por rolling automático (`is_estimated=true`) y el usuario abre el detalle de la tarjeta
- **THEN** las fechas de ese período se muestran con un iconito 📅 al lado

#### Scenario: Confirmar fechas al pagar el resumen elimina el indicador

- **WHEN** el usuario paga el primer resumen y carga manualmente las fechas del próximo período (no acepta los sugeridos por la app)
- **THEN** el nuevo `card_periods` queda con `is_estimated=false`
- **AND** la UI ya no muestra el iconito en esas fechas

---

### Requirement: El selector de "cuenta de pago" en el flujo de pago de resumen lista las cuentas cash y bank con ARS

El sistema SHALL mostrar en el selector de "cuenta de pago" del formulario de pago de resumen todas las cuentas `cash` y `bank` activas del usuario que tengan ARS habilitada. El sistema SHALL excluir las cuentas `credit` y las cuentas `bank` con función `ahorro` (cuando ese flag exista).

#### Scenario: El selector lista todas las cash/bank con ARS

- **WHEN** un usuario con 3 cuentas (1 cash, 2 bank), todas con ARS habilitada, abre el flujo de pago de resumen
- **THEN** el campo "Cuenta de pago" muestra un selector con las 3 cuentas como opciones

#### Scenario: La Billetera default es una opción seleccionable

- **WHEN** un usuario que solo tiene la cuenta `Billetera` abre el flujo de pago de resumen
- **THEN** el campo "Cuenta de pago" ofrece la `Billetera` como opción seleccionable

### Requirement: Cambio de contraseña desde el área autenticada

El sistema SHALL permitir que un usuario autenticado cambie su contraseña sin salir de la sesión, desde la ruta `/settings/password` (web) y `/(app)/settings/password` (mobile). La única precondición es tener sesión activa. La prueba de identidad la aporta la **contraseña actual**, que el formulario SHALL pedir como primer campo.

El formulario SHALL tener exactamente tres campos —contraseña actual, contraseña nueva y confirmación— y SHALL validarse con `changePasswordSchema` de `@grana/validation`, que extiende `resetSchema` con `currentPassword` (requerido), conserva `passwordRules` (≥8 caracteres, ≥1 letra, ≥1 número) para la contraseña nueva y rechaza una contraseña nueva idéntica a la actual. La validación local SHALL correr antes de cualquier pedido al servicio de autenticación.

El cambio SHALL ser **una sola operación** del servicio de autenticación, que recibe la contraseña actual y la nueva. Esa operación SHALL rechazar el cambio si la actual no es correcta, y si la acepta SHALL cerrar todas las demás sesiones de la cuenta. El sistema MUST NOT verificar la contraseña actual iniciando una sesión aparte. La sesión sobre la que el usuario está parado SHALL sobrevivir al cambio.

Razón de pedir la actual: una sesión abierta no prueba quién tiene el dispositivo en la mano. Sin ese campo, quien encuentre un celular desbloqueado podría dejar afuera a su dueño.

Al completarse el cambio, el formulario SHALL desmontarse y ser reemplazado por una card de éxito en el mismo lugar, con un CTA de vuelta a `/settings`. El sistema NO SHALL navegar de vuelta en silencio: el cambio de contraseña no deja rastro visible en el destino. La card SHALL confirmar el cambio e informar que se cerró la sesión en los otros dispositivos, sin prometer efecto instantáneo: un dispositivo que ya tenía un acceso vigente puede seguir leyendo unos minutos, hasta que ese acceso vence.

Los errores SHALL renderizarse según su naturaleza: la contraseña actual incorrecta SHALL renderizarse **a nivel de campo** sobre "Contraseña actual"; el resto (contraseña nueva rechazada por débil, demasiados intentos, genérico) SHALL renderizarse a nivel formulario con el mensaje del mapeo compartido.

El caso de contraseña actual incorrecta SHALL usar copy propio de esta pantalla (`settings.security.change_password.errors.current_incorrect`), NO el mensaje del mapeo compartido para credenciales incorrectas. Ese mensaje dice "Email o contraseña incorrectos" / "Incorrect email or password", redactado para el login: acá no hay email en juego y el error pertenece a un campo puntual, así que nombrar el email confundiría sobre qué corregir.

Todo el texto visible de las dos pantallas SHALL provenir de los catálogos i18n bajo `settings.security.*`, incluidos los labels del toggle de visibilidad de `PasswordField` (`toggleLabelShow` / `toggleLabelHide`), que de no pasarse caerían a defaults hardcodeados en el componente.

#### Scenario: Cambio exitoso conservando la sesión (web)

- **WHEN** un usuario autenticado en `/settings/password` envía el formulario con su contraseña actual correcta y una contraseña nueva válida que coincide con la confirmación
- **THEN** la contraseña de la cuenta pasa a ser la nueva
- **AND** el formulario se desmonta y en su lugar aparece la card de éxito con un CTA a `/settings`
- **AND** el usuario sigue autenticado: navegar a `/dashboard` no redirige a `/login`

#### Scenario: Cambio exitoso conservando la sesión (mobile)

- **WHEN** un usuario autenticado en `/(app)/settings/password` envía el formulario con datos válidos
- **THEN** la contraseña de la cuenta pasa a ser la nueva
- **AND** la app NO navega a `(auth)/login`
- **AND** la pantalla muestra la card de éxito con el CTA de vuelta a `/(app)/settings`

#### Scenario: Contraseña actual incorrecta

- **WHEN** un usuario envía el formulario con una contraseña actual que no es la suya
- **THEN** el error se muestra **sobre el campo "Contraseña actual"**, no en el bloque de error del formulario
- **AND** el texto es el de `settings.security.change_password.errors.current_incorrect`, que no menciona el email
- **AND** la contraseña de la cuenta queda sin cambios
- **AND** ninguna sesión se cierra

#### Scenario: La verificación no altera la sesión en curso

- **WHEN** el servicio comprueba la contraseña actual, la acepte o la rechace
- **THEN** la sesión activa del usuario no fue reemplazada: en web las cookies de sesión siguen siendo las mismas y en mobile el contenido de `expo-secure-store` no cambió
- **AND** si el cambio es rechazado por cualquier motivo, el usuario sigue en la misma sesión con la que entró a la pantalla

#### Scenario: La contraseña nueva es igual a la actual

- **WHEN** un usuario envía el formulario con una contraseña nueva idéntica a la que tipeó como actual
- **THEN** el formulario muestra el mensaje localizado de `same_password`
- **AND** el formulario sigue montado y no se muestra la card de éxito
- **AND** no se hace ningún pedido al servicio de autenticación

#### Scenario: La revocación de las otras sesiones falla

- **WHEN** el servicio responde con un error a la operación de cambio, que incluye cerrar las otras sesiones
- **THEN** el formulario muestra el error a nivel formulario
- **AND** no aparece la card de éxito ni se afirma que las otras sesiones se cerraron

#### Scenario: La confirmación no coincide

- **WHEN** un usuario envía el formulario con `password !== confirmPassword`
- **THEN** el error de validación localizado aparece en el campo de confirmación
- **AND** no se hace ningún pedido al servicio de autenticación

#### Scenario: Otro dispositivo pierde la sesión

- **WHEN** un usuario con sesión abierta en dos dispositivos cambia la contraseña en uno de ellos
- **THEN** el otro dispositivo llega al inicio de sesión
- **AND** el dispositivo donde se hizo el cambio sigue autenticado

#### Scenario: Reintentos con la contraseña actual equivocada topan el rate limit

- **WHEN** un usuario tantea varias veces seguidas una contraseña actual incorrecta y el servicio lo rechaza por demasiados intentos
- **THEN** el formulario muestra el mensaje localizado de rate limit a nivel formulario
- **AND** la pantalla no se rompe ni muestra el error crudo del servicio

#### Scenario: La pantalla no exige sesión de recovery

- **WHEN** un usuario con una sesión iniciada con su contraseña abre la pantalla de cambio de contraseña
- **THEN** el formulario de tres campos se renderiza directamente
- **AND** NO se muestra la card de "inválido o expirado" que sí gatea la pantalla de recovery

### Requirement: El celular se entera de una sesión cerrada desde otro dispositivo

La app de mobile SHALL preguntarle al servicio de autenticación si su sesión sigue en pie cuando la app se abre, cuando vuelve al frente desde segundo plano y cada 5 minutos mientras está al frente. Sin sesión iniciada, la app MUST NOT preguntar.

Cuando el servicio responde que la sesión ya no existe, la app SHALL cerrar su sesión y mostrar el inicio de sesión, igual que si la persona hubiera cerrado sesión en el celular. Una sesión cerrada desde otro dispositivo SHALL llegar por eso al inicio de sesión en el celular en menos de 5 minutos con la app abierta, y en el acto la próxima vez que se abra o vuelva al frente.

Cualquier otro resultado SHALL dejar a la persona con la sesión iniciada: sin conexión, un pedido que no responde a tiempo, o una respuesta del servicio que no dice que la sesión ya no existe. La app MUST NOT cerrar la sesión de nadie porque no pudo preguntar.

Razón: cambiar o restablecer la contraseña cierra las demás sesiones. La web valida con el servidor en cada página y lo nota enseguida; el celular seguía funcionando hasta que vencía su pase de acceso, hasta una hora, y una contraseña muchas veces se cambia porque un celular se perdió o se prestó. Cinco minutos acercan esa promesa a la verdad con un pedido chico que solo corre con la app al frente.

#### Scenario: Volver al celular después de que se cambió la contraseña en otro lado

- **WHEN** la app de mobile está en segundo plano
- **AND** la persona restablece o cambia su contraseña desde otro dispositivo
- **AND** la app vuelve al frente
- **THEN** la app muestra el inicio de sesión

#### Scenario: El celular está abierto cuando se cambia la contraseña en otro lado

- **WHEN** la app de mobile está abierta
- **AND** la persona cambia su contraseña desde otro dispositivo
- **THEN** la app muestra el inicio de sesión en menos de 5 minutos, sin que nadie toque nada

#### Scenario: Abrir el celular sin conexión

- **WHEN** la app de mobile se abre o vuelve al frente sin conexión
- **THEN** la persona sigue con la sesión iniciada

#### Scenario: La sesión sigue en pie

- **WHEN** la app pregunta y la sesión sigue en pie
- **THEN** nada cambia en pantalla

### Requirement: Los errores del servicio de autenticación se muestran localizados

El sistema SHALL traducir los rechazos del servicio de autenticación a claves del catálogo i18n bajo `auth.errors.*`, con un único mapeo compartido por web y mobile. Las claves del catálogo SHALL ser las mismas que antes de la mudanza a Neon; lo que cambia es de qué código del servicio sale cada una. Un rechazo que el mapeo no conoce SHALL caer al mensaje genérico. La app MUST NOT mostrar nunca el texto crudo del servicio.

El mapeo SHALL distinguir, como mínimo: credenciales incorrectas, email ya registrado, email sin confirmar, código incorrecto, código vencido y demasiados intentos.

#### Scenario: Un rechazo conocido se mapea

- **WHEN** el servicio rechaza un inicio de sesión por credenciales incorrectas
- **THEN** la pantalla muestra el mensaje localizado bajo la clave `auth.errors.invalid_credentials`

#### Scenario: Un rechazo desconocido cae al genérico

- **WHEN** el servicio devuelve un rechazo que no está en el mapeo
- **THEN** la pantalla muestra el mensaje localizado bajo la clave `auth.errors.generic`
- **AND** no muestra el texto que devolvió el servicio

#### Scenario: Web y mobile muestran el mismo mensaje

- **WHEN** el mismo rechazo ocurre en web y en la app mobile
- **THEN** las dos muestran el mensaje de la misma clave del catálogo

### Requirement: Una cuenta anterior a la mudanza conserva sus datos y solo los recibe quien prueba ser dueño de su email

Toda cuenta que existía antes de la mudanza a Neon SHALL conservar sus cuentas, movimientos, tarjetas, recurrencias, hogar y ahorro. El sistema MUST NOT entregar los datos de una cuenta a nadie que no haya probado tener acceso al email de esa cuenta, ya sea con su contraseña de siempre o tipeando un código enviado a ese email.

Volver a entrar después de la mudanza MUST NOT crear datos de arranque duplicados: una cuenta anterior a la mudanza SHALL quedar con el profile y la Billetera que ya tenía, y con ninguno más.

#### Scenario: Una persona vuelve a entrar después de la mudanza

- **WHEN** una persona con una cuenta anterior a la mudanza completa el paso que le toque para volver a entrar
- **THEN** ve las mismas cuentas, movimientos y saldos que tenía antes

#### Scenario: Alguien sin acceso al email no recibe los datos

- **WHEN** alguien intenta entrar o registrarse con el email de una cuenta anterior a la mudanza sin conocer su contraseña y sin poder leer los emails de esa dirección
- **THEN** no llega a ver ningún dato de esa cuenta

#### Scenario: No se duplica la Billetera

- **WHEN** una persona con una cuenta anterior a la mudanza vuelve a entrar
- **THEN** tiene exactamente una cuenta `Billetera` por defecto, la que ya tenía

### Requirement: Pedir el código de recuperación de password

El sistema SHALL permitir que cualquier visitante en la pantalla de forgot-password solicite un reset de password ingresando un email. El sistema SHALL pedirle al servicio de autenticación un código de recuperación para ese email. La recuperación SHALL hacerse solo con el código; MUST NOT usarse un link.

Si el pedido es aceptado, el sistema SHALL navegar a la pantalla de verificación de código de recovery con el email cargado, sin importar si el email tiene o no una cuenta: la pantalla MUST NOT revelar si un email está registrado.

Si el servicio rechaza el pedido (por ejemplo por demasiados envíos), el sistema SHALL mostrar ese error en el formulario usando el mensaje localizado correspondiente y NO SHALL navegar a la pantalla de verificación.

#### Scenario: Solicitud aceptada (web)

- **WHEN** un visitante envía `/forgot-password` con un email sintácticamente válido y el servicio acepta el pedido
- **THEN** el sistema navega a `/forgot-password/verify` con el email en estado
- **AND** el cooldown de 60 segundos arranca al aterrizar

#### Scenario: Solicitud aceptada (mobile)

- **WHEN** un visitante envía el form de forgot-password en mobile con un email sintácticamente válido y el servicio acepta el pedido
- **THEN** la app navega a la pantalla `recovery-verify` con el email en estado
- **AND** el cooldown arranca

#### Scenario: Email sin cuenta

- **WHEN** un visitante envía forgot-password con un email que no tiene ninguna cuenta
- **THEN** la app se comporta igual que con un email que sí la tiene

#### Scenario: Formato de email inválido

- **WHEN** un visitante envía forgot-password con un email inválido
- **THEN** el formulario muestra un error de validación localizado
- **AND** no se hace ningún pedido al servicio de autenticación
- **AND** no se navega

#### Scenario: Demasiados envíos

- **WHEN** un visitante envía forgot-password y el servicio lo rechaza por demasiados envíos
- **THEN** el formulario muestra el mensaje localizado de rate limit
- **AND** NO se navega a la pantalla de verificación (sería engañoso porque no se envió ningún email)

### Requirement: Fijar el password nuevo con el código de recovery

El sistema SHALL renderizar la pantalla de password nuevo (`/reset-password` en web, `new-password` en mobile) solo para quien llega de tipear un código de recovery válido en ese mismo flujo. Si no hay un código de recovery en curso, SHALL mostrar una card de "este link no es válido o expiró" con un link a `/forgot-password` (web) o navegación equivalente (mobile). Si lo hay, SHALL renderizar un form con dos campos de password (nuevo + confirmar).

Al enviar el form, el sistema SHALL fijar el password nuevo gastando el código de recovery, y el servicio SHALL cerrar todas las sesiones abiertas de esa cuenta. La persona SHALL quedar sin sesión, y al finalizar el sistema SHALL mostrar una card de éxito con un link/botón al login para que reingrese con el password nuevo.

Si el código venció entre que la persona lo tipeó y envió el form, el sistema SHALL decirlo con el mensaje localizado de código vencido y SHALL ofrecer pedir uno nuevo.

#### Scenario: Actualización exitosa de password (web)

- **WHEN** un usuario que acaba de tipear un código de recovery válido envía `/reset-password` con un password nuevo (≥8 caracteres, ≥1 letra, ≥1 número) y una confirmación que coincide
- **THEN** el password de la cuenta pasa a ser el nuevo
- **AND** la página muestra una card de éxito con el copy de `auth.reset.success_title` + `auth.reset.success_body` y un link a `/login`
- **AND** el form de password se desmonta (no es accesible volver a él sin un código de recovery nuevo)
- **AND** el usuario queda sin sesión

#### Scenario: Actualización exitosa de password (mobile)

- **WHEN** un usuario que acaba de tipear un código de recovery válido envía la pantalla `new-password` en mobile con un password nuevo válido y confirmación que coincide
- **THEN** el password de la cuenta pasa a ser el nuevo
- **AND** la app muestra un mensaje de éxito y navega a `(auth)/login`

#### Scenario: Acceso a la pantalla de reset sin un código en curso

- **WHEN** un usuario abre la pantalla de password nuevo sin haber tipeado un código de recovery válido en ese flujo
- **THEN** la pantalla muestra "este link es inválido o expiró" con un link/CTA a forgot-password
- **AND** no se muestra el form de actualización de password

#### Scenario: Password nuevo no coincide con la confirmación

- **WHEN** un usuario envía la pantalla de password nuevo con `password !== confirmPassword`
- **THEN** el formulario muestra un error de validación localizado en el campo de confirmación
- **AND** no se hace ningún pedido al servicio de autenticación

#### Scenario: El código venció antes de enviar el password nuevo

- **WHEN** un usuario tipea un código de recovery válido y envía el password nuevo después de que el código venció
- **THEN** la pantalla muestra el mensaje localizado de código vencido y un CTA a forgot-password
- **AND** el password de la cuenta no cambió

#### Scenario: Las otras sesiones se cierran al restablecer

- **WHEN** un usuario con una sesión abierta en otro dispositivo restablece su password
- **THEN** ese otro dispositivo llega al inicio de sesión

### Requirement: Las pantallas de verificación dicen qué hacer si el código no llega

Las pantallas de verificación de código de alta y de recuperación, en web y en la app nativa, SHALL mostrar siempre una línea fija: si en un par de minutos no llegó el mail, revisar la carpeta de spam o pedir otro código con el botón de reenviar. Razón: cuando el envío del mail falla, el servicio de autenticación no se lo dice a la app (capability `sign-in-emails`), así que la pantalla no puede mostrar un error; esta línea es la salida para quien espera un mail que no llega.

La línea SHALL estar en los catálogos i18n y SHALL ser la misma en web y en nativo.

#### Scenario: Pantalla de verificación de alta (web)

- **WHEN** una persona llega a `/signup/verify`
- **THEN** la pantalla muestra la línea sobre qué hacer si el código no llega, junto al botón de reenviar

#### Scenario: Pantalla de verificación de alta (mobile)

- **WHEN** una persona llega a la pantalla `signup-verify` de la app nativa
- **THEN** la pantalla muestra la misma línea

#### Scenario: Pantalla de verificación de recuperación

- **WHEN** una persona llega a la pantalla de verificación de recuperación, en web o en la app nativa
- **THEN** la pantalla muestra la misma línea
