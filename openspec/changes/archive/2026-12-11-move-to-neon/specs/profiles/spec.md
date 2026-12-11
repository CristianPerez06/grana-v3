## ADDED Requirements

### Requirement: Toda cuenta tiene su profile antes de su primera pantalla autenticada

El sistema SHALL garantizar que toda cuenta del servicio de autenticación tenga su fila en `public.profiles` antes de que la app lea ese profile por primera vez. La creación SHALL correr con privilegios elevados, porque `public.profiles` no tiene ninguna policy de insert para el rol `authenticated`, y SHALL ser idempotente: una cuenta que ya tiene profile MUST NOT recibir otro ni ver el suyo sobrescrito.

La app MUST NOT insertar en `public.profiles` directamente.

#### Scenario: Cuenta nueva

- **WHEN** una persona se registra, confirma su email e inicia sesión por primera vez
- **THEN** existe su fila en `public.profiles` antes de que se muestre la primera pantalla del wizard de onboarding

#### Scenario: La creación no depende de una policy de insert

- **WHEN** se crea el profile de una cuenta nueva
- **THEN** la inserción tiene éxito aunque `public.profiles` no tenga ninguna policy de insert para el rol `authenticated`

#### Scenario: Una cuenta que ya tiene profile no recibe otro

- **WHEN** una persona con una cuenta anterior a la mudanza a Neon, cuyo profile fue copiado, vuelve a iniciar sesión
- **THEN** sigue teniendo exactamente un profile, con el mismo `full_name`, `financial_timezone` y `onboarding_completed_at` que tenía

## MODIFIED Requirements

### Requirement: La tabla profiles refleja a los usuarios de auth

El sistema SHALL mantener una tabla `public.profiles` con una fila por cada cuenta del servicio de autenticación (tabla `neon_auth."user"`). La tabla SHALL contener `id` (uuid primary key referenciando `neon_auth."user"(id)` con `on delete cascade`), `full_name` (text, not null), `email` (text, not null, unique) y `created_at` (timestamptz, not null, default `now()`).

#### Scenario: Un nuevo usuario de auth obtiene su fila en profiles

- **WHEN** se crea una cuenta en el servicio de autenticación (vía signup)
- **THEN** existe una fila en `public.profiles` con el mismo `id`, el `full_name` tomado del nombre con el que se registró (string vacío si falta) y el mismo `email`

#### Scenario: Eliminar el usuario de auth cascadea hacia profiles

- **WHEN** se elimina una fila de `neon_auth."user"`
- **THEN** la fila correspondiente en `public.profiles` se elimina automáticamente

## REMOVED Requirements

### Requirement: Creación automática de profile vía trigger

**Reason**: El requirement fijaba el mecanismo (un trigger `AFTER INSERT` sobre `auth.users`), y esa tabla es de Supabase. En Neon las cuentas viven en `neon_auth."user"`, una tabla que administra el servicio.

**Migration**: Reemplazado por "Toda cuenta tiene su profile antes de su primera pantalla autenticada", que fija el resultado y no el mecanismo. El mecanismo elegido queda escrito en `design.md` del change `move-to-neon` y en la migración base.
