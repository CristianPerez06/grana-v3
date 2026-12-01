## MODIFIED Requirements

### Requirement: El rol `anon` no tiene acceso a ningún dato de `public`

El sistema SHALL garantizar que el rol `anon` no pueda leer ni escribir ninguna fila del schema `public`. La garantía SHALL ser estructural (ausencia de GRANT), no emergente (dependiente de que cada policy dereferencie `auth.uid()`).

El sistema SHALL revocar los privilegios de tabla que Supabase otorga a `anon` por defecto, y SHALL revocar también los default privileges, de modo que una tabla creada en el futuro no reciba GRANT para `anon` automáticamente. El rol `authenticated` NO SHALL verse afectado.

La clave pública del proyecto SHALL seguir siendo pública por diseño: es la que `apps/web` y `apps/mobile` inlinean en el bundle. Desde 2026-12-01 esa clave es la **publishable key** (`sb_publishable_…`), que reemplazó a la anon key con formato JWT y entra a la base con el mismo rol `anon` cuando no hay sesión. Lo que este requirement acota no es la difusión de la key, sino lo que la key habilita.

Las claves heredadas con formato JWT (`anon` y `service_role`) SHALL permanecer desactivadas en el proyecto de Supabase. Ni `apps/web` ni `apps/mobile` SHALL usar una clave secreta (`sb_secret_…`) ni el rol `service_role`: esas claves saltean RLS, así que la frontera descrita acá dejaría de valer para cualquier código que las tuviera.

#### Scenario: Lectura anónima de cualquier tabla

- **WHEN** un cliente sin sesión ejecuta `GET /rest/v1/<tabla>?select=*` contra cualquier tabla de `public` con la publishable key
- **THEN** la respuesta no contiene ninguna fila de datos de usuario

#### Scenario: Escritura anónima de cualquier tabla

- **WHEN** un cliente sin sesión ejecuta `POST /rest/v1/<tabla>` con la publishable key
- **THEN** la operación es rechazada

#### Scenario: Tabla nueva sin policy no queda expuesta

- **WHEN** se crea una tabla en `public` y se omite tanto `ENABLE ROW LEVEL SECURITY` como cualquier policy
- **THEN** el rol `anon` igualmente no puede leerla, porque no tiene GRANT sobre ella
- **AND** la ausencia de RLS deja de ser suficiente para exponer datos públicamente

#### Scenario: El usuario autenticado conserva su acceso

- **WHEN** un usuario con sesión válida ejecuta cualquier lectura o escritura que sus policies permiten
- **THEN** la operación funciona igual que antes de la revocación

#### Scenario: Una clave heredada no da acceso

- **WHEN** un cliente ejecuta cualquier request contra el proyecto con la anon key o la service_role key heredadas (formato JWT)
- **THEN** la request es rechazada, porque esas claves están desactivadas

#### Scenario: Las apps sólo cargan la publishable key

- **WHEN** se revisa la configuración de `apps/web` y `apps/mobile`, en local, en Vercel y en EAS
- **THEN** la única clave de Supabase que cargan es la publishable key
- **AND** ninguna carga una clave secreta ni la service_role key

### Requirement: Las funciones ejecutables declaran su rol explícitamente

Toda función de `public` invocable como RPC SHALL declarar explícitamente quién puede ejecutarla, mediante `REVOKE EXECUTE ... FROM public` seguido de `GRANT EXECUTE ... TO authenticated`. El sistema NO SHALL depender del `EXECUTE TO PUBLIC` que PostgreSQL otorga por defecto.

Esto aplica tanto a las funciones `SECURITY DEFINER` (donde el default sería directamente peligroso si alguna omitiera su guard de autenticación) como a las `SECURITY INVOKER` que devuelven filas completas — en particular `get_movements_page`, que retorna `to_jsonb(t)` de cada movimiento y hoy queda protegida únicamente porque RLS se evalúa con el rol del invocante.

#### Scenario: Invocación anónima de un RPC

- **WHEN** un cliente sin sesión invoca cualquier RPC de `public` con la publishable key
- **THEN** la llamada es rechazada por falta de privilegio de ejecución
- **AND** el rechazo ocurre antes de que se evalúe el cuerpo de la función

#### Scenario: Invocación autenticada de un RPC

- **WHEN** un usuario con sesión válida invoca un RPC para el que su rol tiene GRANT
- **THEN** la función se ejecuta y aplica sus propios guards de autorización

#### Scenario: Ninguna función queda con el default de PostgreSQL

- **WHEN** se audita el conjunto de funciones de `public` invocables como RPC
- **THEN** cada una tiene un `REVOKE`/`GRANT` explícito en alguna migración
