# db-access-boundary Specification

## Purpose

Define la frontera de acceso a datos a nivel base: que sin sesión no se llega a ningún dato de `public`, que todo lo que puede hacer el rol `authenticated` es un permiso explícito por tabla y por función, que un pedido cuya identidad la base no leyó se rechaza en vez de responder vacío, y la invariante de cobertura RLS que impide que una tabla nueva quede expuesta.

Existe porque la garantía era **emergente** y no estructural: se sostenía porque cada policy lee la identidad de quien pide una por una, sin una sola regla que lo afirmara, y una tabla futura sin `ENABLE ROW LEVEL SECURITY` la habría roto entera. Las direcciones de la API de datos son públicas: web y nativo las llevan en el código que se descarga, así que lo único que separa a un visitante de los datos es el pase de una sesión y lo que la base le permite con él. Las migraciones se aplican a mano desde el SQL Editor de cada rama de Neon, sin CLI ni pipeline, por lo que la aserción ejecutable de cobertura (`database/validate_schema.sql`) es la única defensa automatizada contra una tabla mal configurada.

## Requirements

### Requirement: Las funciones ejecutables declaran su rol explícitamente

Toda función de `public` invocable como RPC SHALL declarar explícitamente quién puede ejecutarla, mediante `REVOKE EXECUTE ... FROM public` seguido de `GRANT EXECUTE ... TO authenticated`. El sistema NO SHALL depender del `EXECUTE TO PUBLIC` que PostgreSQL otorga por defecto.

Esto aplica tanto a las funciones `SECURITY DEFINER` (donde el default sería directamente peligroso si alguna omitiera su guard de autenticación) como a las `SECURITY INVOKER` que devuelven filas completas — en particular `get_movements_page`, que retorna `to_jsonb(t)` de cada movimiento y hoy queda protegida únicamente porque RLS se evalúa con el rol del invocante.

#### Scenario: Invocación anónima de un RPC

- **WHEN** un cliente sin sesión invoca cualquier RPC de `public`
- **THEN** la llamada es rechazada por falta de privilegio de ejecución
- **AND** el rechazo ocurre antes de que se evalúe el cuerpo de la función

#### Scenario: Invocación autenticada de un RPC

- **WHEN** un usuario con sesión válida invoca un RPC para el que su rol tiene GRANT
- **THEN** la función se ejecuta y aplica sus propios guards de autorización

#### Scenario: Ninguna función queda con el default de PostgreSQL

- **WHEN** se audita el conjunto de funciones de `public` invocables como RPC
- **THEN** cada una tiene un `REVOKE`/`GRANT` explícito en alguna migración

### Requirement: Toda tabla de `public` tiene cobertura RLS verificable

El sistema SHALL mantener una aserción automatizada que falle si alguna tabla de `public` no tiene RLS habilitado, o si tiene RLS habilitado pero cero policies. La aserción SHALL vivir en `database/validate_schema.sql`, junto al resto de las validaciones de schema del repo.

La razón es operativa: en este proyecto las migraciones se aplican a mano desde el SQL Editor de la consola de Neon, primero en la rama `development` y después en `production`, sin CLI ni pipeline de deploy. Sin una aserción ejecutable, la única defensa contra una tabla nueva mal configurada es que alguien se acuerde de revisarla.

#### Scenario: Tabla sin RLS habilitado

- **WHEN** se corre `validate_schema.sql` y existe una tabla de `public` con `relrowsecurity = false`
- **THEN** el script falla e identifica la tabla por nombre

#### Scenario: Tabla con RLS pero sin policies

- **WHEN** se corre `validate_schema.sql` y existe una tabla de `public` con RLS habilitado y cero filas en `pg_policies`
- **THEN** el script falla e identifica la tabla por nombre

#### Scenario: Schema en estado correcto

- **WHEN** se corre `validate_schema.sql` y todas las tablas de `public` tienen RLS habilitado con al menos una policy
- **THEN** la aserción pasa sin error

### Requirement: Sin sesión no hay acceso a ningún dato de `public`

El sistema SHALL garantizar que un pedido sin sesión no pueda leer ni escribir ninguna fila del schema `public`. La garantía SHALL ser estructural (ausencia de GRANT para el rol con el que corre un pedido sin sesión, que en Neon se llama `anonymous`), no emergente (dependiente de que cada policy dereferencie `auth.uid()`).

La dirección de la API de datos SHALL poder ser pública: `apps/web` y `apps/mobile` la inlinean en el bundle, y no lleva ninguna credencial. Lo único que habilita una lectura o una escritura es el pase de corta duración que el servicio de autenticación le entrega a una persona con sesión.

Ni `apps/web` ni `apps/mobile` SHALL recibir una cadena de conexión a la base ni ninguna credencial que saltee RLS: la frontera descrita acá dejaría de valer para cualquier código que la tuviera. El único secreto que carga una app es el que firma las cookies de sesión de `apps/web`, que vive solo en el servidor.

El servicio de autenticación SHALL aceptar pedidos de sign-in solo desde direcciones de confianza: en producción, únicamente la dirección real del sitio.

#### Scenario: Lectura sin sesión de cualquier tabla

- **WHEN** un cliente sin sesión le pide a la API de datos las filas de cualquier tabla de `public`
- **THEN** la respuesta no contiene ninguna fila de datos de usuario

#### Scenario: Escritura sin sesión de cualquier tabla

- **WHEN** un cliente sin sesión intenta insertar una fila en cualquier tabla de `public`
- **THEN** la operación es rechazada

#### Scenario: Tabla nueva sin policy no queda expuesta

- **WHEN** se crea una tabla en `public` y se omite tanto `ENABLE ROW LEVEL SECURITY` como cualquier policy
- **THEN** un pedido sin sesión igualmente no puede leerla, porque su rol no tiene GRANT sobre ella
- **AND** la ausencia de RLS deja de ser suficiente para exponer datos públicamente

#### Scenario: El usuario autenticado conserva su acceso

- **WHEN** un usuario con sesión válida ejecuta cualquier lectura o escritura que sus policies permiten
- **THEN** la operación funciona

#### Scenario: Las apps no cargan credenciales de la base

- **WHEN** se revisa la configuración de `apps/web` y `apps/mobile`, en local, en Vercel y en EAS
- **THEN** ninguna contiene una cadena de conexión a la base
- **AND** las únicas direcciones de Neon que cargan son la del sign-in y la de la API de datos

#### Scenario: Un sign-in desde una dirección desconocida es rechazado

- **WHEN** un pedido de sign-in llega a producción desde una dirección que no es la del sitio
- **THEN** el servicio de autenticación lo rechaza

### Requirement: Todo acceso del rol `authenticated` es un permiso explícito

Toda tabla de `public` que las apps leen o escriben SHALL tener un `GRANT` explícito al rol `authenticated` en alguna migración, con exactamente las operaciones que sus policies contemplan. El sistema NO SHALL depender de permisos otorgados por defecto: Neon no otorga ninguno, y una tabla sin su `GRANT` se ve desde la app como una consulta rota.

El sistema SHALL mantener en `database/validate_schema.sql` una aserción que falle si alguna tabla de `public` no tiene ningún permiso para `authenticated`.

#### Scenario: Tabla nueva sin GRANT

- **WHEN** se corre `validate_schema.sql` y existe una tabla de `public` sin ningún permiso para `authenticated`
- **THEN** el script falla e identifica la tabla por nombre

#### Scenario: Una tabla sin GRANT no se confunde con un bug de la app

- **WHEN** un colaborador agrega una tabla y la app responde "permission denied for table"
- **THEN** `validate_schema.sql` ya señalaba esa tabla como faltante de permiso

### Requirement: Un pedido con sesión que la base no reconoció se rechaza y se reenvía

En Neon, el primer pedido atendido por una conexión nueva a veces llega a Postgres como `authenticated` pero sin la identidad del pase: `auth.uid()` vale null. Pasa cuando la primera lectura de la identidad en esa conexión ocurre dentro de una función `SECURITY DEFINER`, y se ve sobre todo cuando la base despierta, aunque también con la base despierta ante una ráfaga de pedidos. Sin protección, RLS esconde todas las filas y rechaza los inserts sin ningún error.

El sistema SHALL leer la identidad de quien llama solo a través de `public.current_user_id()`. Cuando el rol es `authenticated` y no hay identidad, esa función SHALL rechazar el pedido con el código `PT503`. Ninguna policy ni función de `public` SHALL llamar a `auth.uid()` directamente, y `database/validate_schema.sql` SHALL fallar si alguna lo hace.

El cliente de `@grana/backend` SHALL reenviar un pedido rechazado con `PT503` una vez por segundo, hasta 10 segundos. Pasado ese plazo, SHALL entregar el rechazo como un error común.

#### Scenario: Primer pedido por una conexión nueva

- **WHEN** una persona con datos abre la app y su primer pedido llega a la base sin que esta lea su identidad
- **THEN** la base rechaza el pedido en vez de contestar sin filas
- **AND** la app lo reenvía y muestra los datos de la persona, nunca un saldo en cero ni un estado vacío

#### Scenario: Una escritura rechazada se reenvía entera

- **WHEN** un insert se rechaza con `PT503`
- **THEN** la base lo deshizo entero, y el reenvío lo escribe una sola vez

#### Scenario: Una policy nueva lee `auth.uid()` directamente

- **WHEN** se corre `validate_schema.sql` y alguna policy o función de `public` llama a `auth.uid()`
- **THEN** el script falla e identifica la policy o la función por nombre
