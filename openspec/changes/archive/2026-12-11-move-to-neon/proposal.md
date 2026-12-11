## Why

El plan gratis de Supabase permite dos proyectos por cuenta y hoy están los dos ocupados (`grana-v3` y `opensecret`). El de Neon permite muchos más e incluye las dos únicas piezas que Grana usa: la base de datos y el sign-in. Pinpoint ya hizo esta misma mudanza el 8 de diciembre de 2026 y dejó el camino probado, incluido lo más difícil, que es el sign-in desde el teléfono. Ticket: #218.

Relevado antes de proponer: Grana no usa archivos, tareas programadas, actualizaciones en vivo ni complementos de base fuera de lo estándar, y sus datos son chicos (17 MB, 10 cuentas, 1.989 movimientos). No se encontró nada que impida la mudanza.

## What Changes

- **Las pantallas no cambian.** Cuentas, movimientos, tarjetas, recurrencias, hogar y ahorro pasan de Supabase a una base en Neon con los mismos números. Nadie pierde un movimiento ni un saldo.
- **El sign-in pasa al de Neon**: crear cuenta, confirmar el email con código, entrar, salir, recuperar la contraseña y cambiarla. Los formularios quedan como están; cambia lo que pasa detrás de sus botones.
- **BREAKING — el código que llega por email pasa de 8 dígitos a 6** y dura 5 minutos. Las pantallas donde se tipea se ajustan.
- **BREAKING — los emails llegan en inglés, con el texto fijo de Neon**, en lugar de la plantilla en español de Grana. Las plantillas propias vuelven en un change posterior (#217).
- **BREAKING — recuperar la contraseña cambia un poco de forma.** Tipear el código correcto ya no inicia sesión por sí solo: habilita elegir la contraseña nueva, y después se entra con ella. La persona ve los mismos tres pasos.
- **Las 10 cuentas que existen conservan sus datos.** Cómo vuelve a entrar cada persona lo define una prueba que es la primera tarea de este change, en este orden de preferencia: no nota nada; hace «olvidé mi contraseña» una vez; o se registra de nuevo con el mismo email. En los tres casos, los datos de una cuenta solo se entregan a quien probó ser dueño de ese email con un código.
- **La sesión dura siete días** y esos siete días se reinician cada vez que se usa la app.
- **La primera carga después de un rato sin uso puede tardar un poco más**: la base de Neon se duerme cuando nadie la usa.
- El proyecto de Supabase se pausa una semana después del cambio y después se borra.

No se hace en este change: las plantillas de email en español ni un servicio de email propio (#217); «Entrar con Google» u otro proveedor; mantener Supabase funcionando en paralelo; cambiar qué datos se guardan o cómo se calculan los números.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `auth`: el código pasa a 6 dígitos; la recuperación de contraseña deja de crear una sesión al verificar el código; cambiar la contraseña verifica la actual y cierra las otras sesiones en una sola operación; salen las reglas de las plantillas de email propias; los errores se mapean desde el servicio nuevo; se agrega la regla de continuidad para las cuentas anteriores a la mudanza.
- `db-access-boundary`: la frontera deja de apoyarse en una clave pública y en el rol `anon` de Supabase; sin sesión no hay acceso, todo permiso es explícito, y las apps no cargan ninguna credencial de la base.
- `profiles`: el perfil deja de colgarse de la tabla de usuarios de Supabase; toda cuenta nueva lo tiene antes de su primera pantalla.
- `accounts`: la Billetera por defecto se crea una sola vez por cuenta, también para quien vuelve a entrar después de la mudanza.
- `web-data-access`: las lecturas del navegador van a la API de datos de Neon con un pase de corta duración que entrega el propio sitio.
- `repo-architecture`: la carpeta `supabase/` y el paquete `@grana/supabase` se reemplazan por `database/` y `@grana/backend`.

Unos 35 requirements más, repartidos en otras specs, nombran «Supabase» solo para referirse a «la base» o «el cliente», sin que cambie ningún comportamiento. Esos se corrigen de palabra en la spec maestra al archivar; no llevan delta.

## Impact

- **Servicios**: un proyecto nuevo en Neon (base, API de datos y sign-in), con una rama `production` y una `development`, reemplaza al proyecto de Supabase. Cambia la configuración en Vercel y en Expo.
- **Base**: el esquema se vuelve a escribir una sola vez para Neon, en un archivo base. Las 78 migraciones actuales quedan en el repo como historia, sin aplicarse.
- **Paquetes compartidos**: `@grana/supabase` pasa a ser `@grana/backend`. Las ~355 consultas y los 25 llamados a funciones mantienen su forma.
- **Web**: sign-in, sesión por cookies, el guardián de rutas y las acciones de servidor.
- **Nativo**: sign-in, guardado de la sesión en el almacén seguro del teléfono, y los chequeos de sesión.
- **Repo**: `SUPABASE_SETUP.md`, los `.env.example`, los valores de relleno de CI, `AGENTS.md` y `openspec/config.yaml` siguen la mudanza. `docs/supabase-to-neon-lessons.md` se borra al terminar (queda en el historial de git).
- **Tests**: unos 55 archivos de test usan un doble del cliente de Supabase y se adaptan al cliente nuevo.
