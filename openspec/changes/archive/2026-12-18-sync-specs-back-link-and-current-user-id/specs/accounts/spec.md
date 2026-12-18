## MODIFIED Requirements

### Requirement: Crear institución custom desde el form de cuenta

El sistema SHALL permitir al usuario crear una institución propia ("custom") desde el dropdown del form de cuenta (`CreateAccountForm` y `EditAccountForm`) cuando el banco/billetera buscada no existe en el catálogo. La institución custom queda asociada al usuario (`user_id = public.current_user_id()`) y es indistinguible del catálogo aguas arriba: tiene los mismos campos (`name`, `brand_color`, `icon_type`) y el avatar de cuenta deriva de ella con las mismas reglas que el catálogo.

La creación SHALL ocurrir vía un sub-form inline dentro del dropdown (no modal), que pide `name` (1–50 trimmed, único por usuario) y `brand_color` (de la paleta curada de cuentas `ACCOUNT_COLOR_HEX`). El `icon_type` se setea siempre a `'bank'` (ícono `landmark`) — la distinción `bank`/`wallet` fue evaluada y descartada como ruido cognitivo sin valor de producto; si en el futuro se necesita control fino del ícono, se expone como picker dedicado. El sub-form aparece al hacer click en un ítem "+ Agregar nueva institución…" que el dropdown expone siempre al final, promocionado con CTA cuando la búsqueda actual devuelve 0 matches (pre-rellenando el `name` con la búsqueda). Confirmar persiste la institución y la deja seleccionada en el form padre; cancelar vuelve al dropdown sin persistir.

#### Scenario: El usuario crea una institución custom desde el alta de cuenta

- **WHEN** un usuario crea una cuenta bancaria, busca en el dropdown un nombre que no matchea, y hace click en "+ Agregar «<query>» como nueva"
- **THEN** aparece un sub-form inline con campos `name` y `color`
- **AND** el `name` viene pre-rellenado con el texto buscado

#### Scenario: La institución custom queda seleccionada al crearla

- **WHEN** el usuario confirma la creación con datos válidos
- **THEN** la institución se persiste con `user_id = public.current_user_id()` e `icon_type='bank'`
- **AND** queda seleccionada en el dropdown del form padre con su chip de color a la izquierda del nombre
- **AND** el sub-form se cierra

#### Scenario: Cancelar el sub-form no persiste nada

- **WHEN** el usuario abre el sub-form, ingresa datos, y hace click en Cancelar
- **THEN** la institución no se persiste y el dropdown vuelve a su estado anterior

#### Scenario: La cuenta bancaria con institución custom funciona como con catálogo

- **WHEN** el usuario crea una cuenta `type='bank'` apuntada a una institución custom
- **THEN** la cuenta se persiste con `institution_id` apuntando a la fila custom
- **AND** el avatar de la cuenta (en lista, detalle y dashboard) usa el `brand_color` y `icon_type` de esa institución

---

### Requirement: Solo el dueño de una cuenta puede leerla y modificarla

El sistema SHALL aplicar Row Level Security sobre `accounts` y `account_currencies`. Para `accounts`, la RLS exige `user_id = public.current_user_id()` en todas las operaciones (SELECT, INSERT, UPDATE, DELETE). Para `account_currencies`, la RLS exige que `EXISTS (SELECT 1 FROM accounts WHERE id = account_currencies.account_id AND user_id = public.current_user_id())` — es decir, hereda la pertenencia vía join con la cuenta padre.

#### Scenario: RLS bloquea acceso a cuentas de otro usuario

- **WHEN** un usuario autenticado consulta `accounts` sin filtro de `user_id`
- **THEN** la base retorna únicamente las filas donde `user_id = public.current_user_id()`

#### Scenario: RLS bloquea acceso a account_currencies de otro usuario

- **WHEN** un usuario autenticado consulta `account_currencies` sin filtro
- **THEN** la base retorna únicamente las filas cuya `account_id` matchea una cuenta propia

#### Scenario: Trigger de signup bypassa RLS

- **WHEN** `ensure_user_bootstrap()` corre durante el primer sign-in de una cuenta nueva
- **THEN** el INSERT de la `Billetera` en `accounts` y de sus filas en `account_currencies` es exitoso, porque la función es `SECURITY DEFINER` y no depende de las policies de RLS
- **AND** la función toma la identidad de quien llama de `public.current_user_id()`, como toda función de `public` (spec `db-access-boundary`)
