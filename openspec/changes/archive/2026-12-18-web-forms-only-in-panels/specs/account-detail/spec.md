## MODIFIED Requirements

### Requirement: El header de /accounts/[id] permanece visible durante carga y error del contenido

`apps/web` SHALL renderizar el chrome de `/accounts/[id]` (back-link a `/accounts` en el layout, y el **hero card de identidad** dentro del shell client: avatar, nombre, badge `Archivada`, balances ARS/USD, acción `Editar`) desde el primer paint, sin estar tapado por un fallback de pantalla completa del layout group. Mientras las queries del hero (account detail) o de las tarjetas pares (movimientos, reembolsos, filtros) están resolviendo o fallan, el chrome SHALL permanecer visible y operable.

El hero card SHALL adoptar la **superficie navy con radial gradient** definida en el spec `accounts` (requirement "El usuario puede ver el detalle de una cuenta"). El back-link a `/accounts` SHALL renderizarse desde el `layout.tsx` (no desde el shell client) para no quedar atado al ciclo de vida del shell ni a los skeletons.

La acción "Editar" del hero card SHALL estar deshabilitada (botón disabled, no clickeable) hasta que la data necesaria para abrir el drawer de edición esté disponible: `account` (con sus monedas e institución) y `institutions` (catálogo). Cuando ambas están listas, el botón SHALL habilitarse. Si alguna falla, el botón SHALL seguir deshabilitado: no existe una página de edición a la que caer (spec `web-app-shell`).

Los balances ARS/USD del hero card SHALL mostrar un skeleton acotado al espacio de los números mientras la query de account detail no resuelve. El nombre y el avatar SHALL mostrarse desde el primer paint con los datos derivables del shell (la cuenta ya está garantizada de existir por el guard server-side; sus datos mínimos pueden hidratarse del initial fetch que hace el shell). El skeleton del hero card SHALL respetar la superficie navy (no `bg-muted` claro sobre fondo navy).

#### Scenario: Back-link y hero card visibles mientras el contenido carga

- **WHEN** el usuario navega a `/accounts/[id]` y las queries de la ruta aún están pendientes
- **THEN** el back-link a `/accounts` está visible desde el layout
- **AND** el hero card está montado sobre superficie navy con su skeleton interno (avatar + 2 líneas de título + balances)
- **AND** los balances ARS/USD muestran un skeleton
- **AND** el botón "Editar" está visualmente disabled (no clickeable)
- **AND** cada tarjeta debajo del hero (reembolsos, movimientos) muestra su propio skeleton-card in-place

#### Scenario: El botón "Editar" se habilita cuando el drawer está listo

- **WHEN** las queries de `account` e `institutions` resolvieron correctamente
- **THEN** el botón "Editar" se habilita
- **AND** clickearlo abre el drawer de edición de la cuenta

#### Scenario: Fallo de las queries del header no tapa el resto del shell

- **WHEN** la query de `account` falla
- **THEN** el área de balances del hero card muestra un mensaje de error o se mantiene vacía con feedback al usuario
- **AND** el back-link a `/accounts`, el nombre (si se hidrató) y las tarjetas de movimientos siguen renderizándose normalmente
- **AND** el `(app)/error.tsx` de segment-level NO se monta

#### Scenario: Un error en una sección del contenido no tapa el hero

- **WHEN** la query de movimientos de la cuenta falla
- **THEN** la tarjeta de movimientos muestra un mensaje de error con retry
- **AND** el hero card permanece visible y operativo
- **AND** la tarjeta de reembolsos pendientes (si tiene su propia query) sigue mostrándose
