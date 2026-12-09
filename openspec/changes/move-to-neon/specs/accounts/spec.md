## MODIFIED Requirements

### Requirement: Cuenta Efectivo por defecto en el signup

El sistema SHALL crear automáticamente una cuenta `Billetera` (type `cash`, sin institución) para toda cuenta nueva, antes de que la persona vea su primera pantalla autenticada. La cuenta default se inicializa con dos `account_currencies` activas — ARS y USD — ambas con `initial_balance = 0` y `initial_balance_date` igual al «hoy» en la zona horaria financiera del profile. Este bootstrap corre con privilegios elevados (`SECURITY DEFINER`) y bypassa RLS.

El bootstrap SHALL ser idempotente: corre a lo sumo una vez por cuenta. Una cuenta que ya tiene su `Billetera` por defecto —en particular, una anterior a la mudanza a Neon, cuyos datos fueron copiados— MUST NOT recibir otra.

El nombre es `Billetera`, no `Efectivo`. En la historia del schema la cuenta se creó como `Efectivo` (migración `0007_accounts.sql`) y se renombró después (`0012_profiles_onboarding_and_default_account.sql`). Esas migraciones quedaron como historia bajo `database/history/`; la migración base de Neon ya crea `Billetera`.

No confundir con la palabra "Efectivo" usada como **tipo de cuenta** o como rótulo de sección en la UI de listados (cuentas `cash` agrupadas bajo "Efectivo"); ese uso es correcto y no tiene relación con el nombre de esta cuenta.

#### Scenario: Usuario nuevo recibe cuenta Efectivo

- **WHEN** un usuario completa el signup e inicia sesión por primera vez
- **THEN** existe en `accounts` una fila con `name='Billetera'`, `type='cash'`, `institution_id=NULL`, `is_active=true` cuyo `user_id` matchea el usuario recién creado

#### Scenario: La cuenta Efectivo default tiene ARS y USD activas

- **WHEN** se crea la cuenta `Billetera` por defecto
- **THEN** existen dos filas en `account_currencies` para esa cuenta, una con `currency_code='ARS'` y otra con `'USD'`, ambas con `initial_balance=0` y `is_active=true`
- **AND** las dos tienen como `initial_balance_date` el día de hoy en la zona horaria financiera del profile, no el del servidor

#### Scenario: Una cuenta anterior a la mudanza no recibe una segunda Billetera

- **WHEN** una persona cuya cuenta y cuyos datos son anteriores a la mudanza a Neon vuelve a iniciar sesión
- **THEN** tiene exactamente una cuenta `Billetera` por defecto, la que ya tenía, con sus movimientos y su saldo

#### Scenario: Usuarios pre-existentes reciben la cuenta default vía backfill

- **WHEN** se copian a Neon los datos de las cuentas anteriores a la mudanza
- **THEN** cada una de esas cuentas conserva la `Billetera` por defecto que ya tenía, con ARS y USD activas
- **AND** ninguna queda sin cuenta `cash` por defecto

#### Scenario: Iniciar sesión muchas veces no crea cuentas

- **WHEN** un usuario que ya tiene su `Billetera` por defecto inicia sesión de nuevo
- **THEN** la cantidad de cuentas del usuario no cambia
