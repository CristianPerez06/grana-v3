## MODIFIED Requirements

### Requirement: La lectura de profiles de convivientes expone solo las columnas del allowlist

El sistema SHALL exponer un RPC `SECURITY DEFINER` que devuelva los profiles de los miembros del hogar del invocante — incluido el propio invocante — restringido a las columnas `(id, full_name)`. El RPC SHALL resolver la pertenencia al hogar con `auth.uid()` internamente — no SHALL aceptar el id del otro usuario como parámetro de confianza — y SHALL tener `REVOKE EXECUTE ... FROM public` + `GRANT EXECUTE ... TO authenticated`.

Que incluya al propio invocante es deliberado: el consumidor principal (`getHousehold`) necesita los nombres de **todos** los miembros, y devolver solo a los otros lo obligaría a unir dos fuentes para reconstruir la lista.

Las columnas `email`, `financial_timezone`, `onboarding_completed_at` y `created_at` NO SHALL ser legibles por un conviviente, por ningún camino: ni vía select directo sobre la tabla, ni vía el RPC. La garantía SHALL vivir en la base y NO SHALL depender de que cada query del cliente recuerde enumerar columnas.

El impacto directo de la exposición previa era acotado — el hogar tiene máximo 2 miembros y se entra por invitación explícita — pero la policy otorgaba las columnas que la tabla tuviera en cada momento, de modo que agregar en el futuro un `phone` o una preferencia con toggle de privacidad la habría filtrado sin que ninguna migración tocara la policy.

#### Scenario: Un conviviente obtiene el nombre del otro

- **WHEN** un usuario autenticado `U1` que comparte hogar con `U2` invoca el RPC de lectura de profiles de convivientes
- **THEN** el resultado incluye una fila con `id = U2` y su `full_name`

#### Scenario: El email de un conviviente no es legible

- **WHEN** `U1` intenta obtener el `email` de `U2`, con quien comparte hogar, por cualquier vía del cliente
- **THEN** ninguna vía lo devuelve
- **AND** el resultado del RPC contiene exclusivamente las columnas `id` y `full_name`

#### Scenario: Un usuario sin hogar no obtiene filas ajenas

- **WHEN** un usuario autenticado que no pertenece a ningún hogar invoca el RPC
- **THEN** el resultado no contiene ninguna fila de otro usuario

#### Scenario: El RPC no es invocable sin sesión

- **WHEN** un cliente sin sesión invoca el RPC con la publishable key
- **THEN** la llamada es rechazada por falta de privilegio de ejecución

#### Scenario: Un usuario no puede pedir el profile de alguien con quien no convive

- **WHEN** un usuario autenticado `U1` invoca el RPC y existe un usuario `U3` con quien no comparte hogar
- **THEN** el resultado no incluye ninguna fila con `id = U3`
