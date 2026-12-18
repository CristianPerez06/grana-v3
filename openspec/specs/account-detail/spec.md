# account-detail Specification

## Purpose
Define la pantalla de detalle de una cuenta (`/accounts/[id]`): su encabezado y hero, la lista de movimientos de esa cuenta con las transferencias entrantes y la fila de saldo inicial, el saldo corriente por fila, los filtros propios de la pantalla y cómo carga y falla cada sección.

## Requirements

### Requirement: El usuario puede ver la lista de transacciones de una cuenta

El sistema SHALL mostrar la lista de transacciones de una cuenta ordenada por fecha descendente (más reciente primero), luego por `created_at` descendente. La lista es parte de la pantalla de detalle de la cuenta y es **corrida**: no se navega por mes; muestra todos los movimientos de la cuenta, del más reciente al más viejo, y se acota por fechas con «Desde / Hasta» (ver "El listado de una cuenta muestra el saldo corriente por fila, de a una moneda"). La lista incluye las transacciones donde `account_id = currentAccount` así como las transferencias entrantes donde `transfer_destination_account_id = currentAccount`.

#### Scenario: Lista muestra ingresos, gastos, transferencias y ajustes

- **WHEN** el usuario abre el detalle de una cuenta con transacciones de los cuatro tipos
- **THEN** el sistema muestra todas las transacciones con fecha, descripción, monto y tipo diferenciado visualmente (ingreso, gasto, transferencia con flecha, ajuste con ícono propio)

#### Scenario: Estado vacío

- **WHEN** la cuenta no tiene transacciones
- **THEN** el sistema muestra el mensaje vacío con CTA para agregar la primera transacción

#### Scenario: La lista está paginada

- **WHEN** la cuenta tiene más de 50 transacciones (`DEFAULT_MOVEMENTS_LIMIT`)
- **THEN** el sistema muestra las 50 más recientes con la acción «Cargar más», que suma otras 50 (`MOVEMENTS_LIMIT_STEP`), en web y en mobile

#### Scenario: La lista incluye transferencias entrantes

- **WHEN** la cuenta B es destino de una transferencia desde A
- **THEN** la lista de movimientos de B incluye esa transferencia con signo positivo y la etiqueta "← A"

### Requirement: La lista de movimientos de una cuenta incluye las transferencias entrantes

El sistema SHALL mostrar en la lista de movimientos del detalle de una cuenta tanto las transacciones donde `account_id = currentAccount` como aquellas donde `transfer_destination_account_id = currentAccount`. Cada transferencia se visualiza desde la perspectiva de la cuenta actual: saliente con signo `−` cuando la cuenta es origen, entrante con signo `+` cuando la cuenta es destino.

#### Scenario: Transferencia saliente aparece con signo negativo

- **WHEN** el usuario abre el detalle de la cuenta A donde existe una transferencia de A → B por `$100 ARS`
- **THEN** la lista de movimientos de A muestra esa transferencia con monto `−$100 ARS` y texto secundario indicando "→ B"

#### Scenario: Transferencia entrante aparece con signo positivo

- **WHEN** el usuario abre el detalle de la cuenta B donde existe una transferencia A → B por `$100 ARS`
- **THEN** la lista de movimientos de B muestra esa transferencia con monto `+$100 ARS` y texto secundario indicando "← A"

#### Scenario: Ajustes se diferencian visualmente

- **WHEN** el usuario abre el detalle de una cuenta con un ajuste positivo y otro negativo
- **THEN** ambos aparecen marcados como "Ajuste" con el signo correspondiente a su `amount`

---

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

### Requirement: Cada sección de /accounts/[id] fetchea independientemente y entrega su propio loading/error

`apps/web` SHALL renderizar las secciones de `/accounts/[id]` (`AccountDetailHeader`, `PendingReimbursementsBlock`, `MovementFilters`, `MovementList`) como componentes client que fetchean independientemente vía TanStack Query. Cada sección SHALL exhibir su propio estado de loading (skeleton acotado al espacio que ocupa) y su propio estado de error (mensaje + retry localizados a la sección), sin bloquear el render de las demás.

NO SHALL haber un fetch monolítico server-side que awaitee múltiples queries antes del primer render. Cada `useQuery` se ejecuta tan pronto el componente se monta y muestra resultado en cuanto resuelve.

El `page.tsx` server-side se reserva exclusivamente para los guards terminales: auth (`redirect('/login')` si no hay sesión), `notFound()` si la cuenta no existe o no pertenece al usuario, y `redirect('/cards/[id]')` si la cuenta es `type='credit'`. Estos guards SHALL correr server-side antes de montar el shell, porque son decisiones que no aplican loading/skeleton — la ruta no debe existir.

#### Scenario: Una sección lenta no bloquea las rápidas

- **WHEN** `getAccountMovements` tarda 2s mientras `getPendingReimbursements` resuelve en 100ms
- **THEN** la sección de reembolsos pendientes aparece poblada a los 100ms
- **AND** la sección de la lista muestra su skeleton hasta los 2s
- **AND** ambas son visibles simultáneamente en la pantalla

#### Scenario: Una sección que falla no derrumba el resto

- **WHEN** `getPendingReimbursements` falla con error
- **THEN** la sección de reembolsos pendientes muestra su mensaje de error con un botón "Reintentar"
- **AND** las otras secciones siguen visibles y operativas
- **AND** el header sigue visible y operativo

#### Scenario: Cuenta inexistente cae en notFound server-side

- **WHEN** el usuario intenta acceder a `/accounts/[id-inexistente]`
- **THEN** el `page.tsx` resuelve `getAccountDetail` server-side y, al no encontrar fila (RLS o `id` no válido), llama `notFound()`
- **AND** se renderiza el `not-found.tsx` del segment, no el shell client

#### Scenario: Cuenta de tipo credit redirige server-side a /cards/[id]

- **WHEN** el usuario entra a `/accounts/[id]` y la cuenta tiene `type='credit'`
- **THEN** el `page.tsx` ejecuta `redirect('/cards/[id]')` antes de montar el shell client
- **AND** el usuario nunca ve un loading state del shell de account detail

### Requirement: El detalle de cuenta inyecta una fila sintética "Saldo inicial" en su listado

El listado de movimientos del detalle de cuenta (`/accounts/[id]`) SHALL inyectar una fila sintética **"Saldo inicial"** por cada moneda activa de la cuenta cuyo `initial_balance != 0`. Esta fila NO es una transacción — no existe como row en `transactions`, no se persiste, no se replica en el módulo global `/activity`, y NO SHALL aparecer en ninguna otra pantalla.

La fila SHALL renderizarse usando el contrato funcional `Movimiento` reutilizando la variante de `adjustment` (mismo grouping, mismas reglas de filtros y orden cronológico del listado), con `description = "Saldo inicial"` (label leído del catálogo i18n), `amount = |initial_balance|`, `sign = '+'` si `initial_balance > 0` o `'-'` si `initial_balance < 0`, y `currency_code` igual a la moneda de origen.

La fila SHALL ordenarse cronológicamente como cualquier otra fila del listado, usando la fecha de creación de la moneda en la cuenta (`account_currencies.initial_balance_date`). Cuando exista una transacción real con esa misma fecha, la fila "Saldo inicial" SHALL ordenarse antes — el detalle muestra primero el saldo inicial, después los movimientos del mismo día.

La fila SHALL ser **no navegable** (sin `detail_href`): un click NO SHALL abrir un detalle de movimiento. Como no abre nada, tampoco SHALL reaccionar al mouse: no se pinta al pasar por encima, como sí lo hacen las filas que abren un detalle.

La fila SHALL quedar **excluida del recurrence-link lookup** del listado: el identificador sintético de la fila NO SHALL formar parte del input de la query que resuelve qué movimientos están vinculados a una recurrencia (esa query rechazaría un id sintético al castearlo a `uuid`). La regla es independiente del transporte de la query (server action o lectura directa browser → API de datos).

El running balance del listado scoped a cuenta SHALL incluir la fila "Saldo inicial" como punto de partida: el saldo inmediatamente posterior a la fila SHALL ser el `initial_balance` de esa moneda, y los running balances de los movimientos siguientes SHALL acumularse a partir de ahí.

#### Scenario: La fila "Saldo inicial" aparece en el detalle de cuenta

- **WHEN** el usuario abre `/accounts/[id]` de una cuenta cuya moneda ARS tiene `initial_balance = 100000` y la cuenta tiene al menos una transacción
- **THEN** el listado muestra una fila "Saldo inicial" con monto `$100.000` y signo `+`, fechada en `account_currencies.initial_balance_date` para ARS

#### Scenario: Una cuenta con `initial_balance = 0` no genera la fila para esa moneda

- **WHEN** el usuario abre `/accounts/[id]` de una cuenta cuya moneda USD tiene `initial_balance = 0`
- **THEN** el listado NO muestra fila "Saldo inicial" para USD
- **AND** si la moneda ARS de esa misma cuenta tiene `initial_balance != 0`, la fila ARS SÍ se muestra (la regla opera por `account_currency`, no por cuenta)

#### Scenario: Una cuenta bimoneda con ambos saldos iniciales no nulos genera dos filas

- **WHEN** el usuario abre `/accounts/[id]` de una cuenta cuya ARS tiene `initial_balance = 50000` y USD `initial_balance = 200`
- **THEN** el listado muestra dos filas "Saldo inicial" — una por moneda — cada una con su monto, signo y fecha derivados de su `account_currency` correspondiente

#### Scenario: La fila no aparece en el listado global de Actividad

- **WHEN** el usuario abre `/activity`
- **THEN** ninguna fila "Saldo inicial" aparece en el listado
- **AND** los filtros por cuenta, categoría, moneda y rango de monto operan sin tener que excluir la fila (nunca está presente)

#### Scenario: La fila no es navegable

- **WHEN** el usuario hace click sobre la fila "Saldo inicial" del detalle de cuenta
- **THEN** el sistema NO navega a un detalle de movimiento
- **AND** al pasar el mouse por encima, la fila no se pinta
- **AND** ninguna pantalla de detalle existe para esa fila

#### Scenario: La fila se ordena antes de las transacciones del mismo día

- **WHEN** el detalle de cuenta tiene una transacción con fecha igual a `account_currencies.initial_balance_date` (ej. un gasto cargado el mismo día que se creó la moneda)
- **THEN** la fila "Saldo inicial" aparece arriba de esa transacción en el listado
- **AND** el running balance posterior a la fila "Saldo inicial" coincide con `initial_balance`, y a partir de ahí los running balances de las transacciones del día reflejan el saldo acumulado

#### Scenario: La fila queda fuera del recurrence-link lookup

- **WHEN** el listado de detalle de cuenta resuelve qué movimientos están vinculados a una recurrencia para mostrar el indicador correspondiente
- **THEN** el identificador de la fila "Saldo inicial" NO SHALL formar parte del input de la query que resuelve los vínculos
- **AND** la fila nunca se marca como vinculada a una recurrencia

#### Scenario: Una cuenta con saldo inicial negativo muestra signo `-`

- **WHEN** el usuario abre `/accounts/[id]` de una cuenta cuya moneda ARS tiene `initial_balance = -5000` (ej. una tarjeta de crédito que arrancó con deuda — no aplica a credit cards porque son off-ledger, pero la regla soporta el caso genérico)
- **THEN** la fila "Saldo inicial" muestra monto `$5.000` con signo `−`

### Requirement: El hero card de /accounts/[id] usa una superficie navy con radial gradient compuesto por tokens

El **hero card de identidad** de `/accounts/[id]` SHALL renderizar su superficie de fondo como un **radial gradient** compuesto a partir de tres tokens nuevos en `@grana/ui-tokens`:

- `--hero-navy-from`: color inicial del gradient (origin).
- `--hero-navy-to`: color final del gradient (background base).
- `--hero-navy-origin`: posición del centro del radial (`x% y%`).

Los tokens SHALL vivir en `packages/ui-tokens/src/theme.css`. La web SHALL exponer una utility `.bg-hero-navy` que compone los tokens en una declaración `background-color: var(--hero-navy-to); background-image: radial-gradient(circle at var(--hero-navy-origin), var(--hero-navy-from), transparent 60%);`.

El gradient NO SHALL ser autoría inline (`bg-[radial-gradient(...)]`) ni codificado como un único token de string CSS. La forma "partes" (tres tokens separados) SHALL ser la canónica, para que el mirror de mobile vía codegen pueda exponer cada parte como una constante TypeScript y que el componente nativo equivalente (p.ej. `expo-linear-gradient` o un radial wrapper) consuma los stops sin parsear strings CSS.

Los valores concretos de los tres tokens SHALL alinearse a las referencias en `docs/design/accounts-detail/shared.css` (navy de fondo + emerald suave como origin), respetando la regla del repo de no copiar hexes desde la mock: los tokens SHALL referenciar `--navy`, `--emerald-soft` (o variantes existentes en `theme.css`) cuando sea posible, en vez de introducir colores nuevos.

#### Scenario: La superficie del hero card se compone de tres tokens

- **WHEN** la web renderiza el hero card de `/accounts/[id]`
- **THEN** su clase `.bg-hero-navy` resuelve a `background-color: var(--hero-navy-to)` + `background-image: radial-gradient(circle at var(--hero-navy-origin), var(--hero-navy-from), transparent 60%)`
- **AND** los tres tokens están definidos en `packages/ui-tokens/src/theme.css`

#### Scenario: El gradient no se autoriza como string CSS único

- **WHEN** el equipo busca el token del gradient en `theme.css`
- **THEN** no existe ningún token de la forma `--gradient-hero-navy: radial-gradient(...)`
- **AND** existen `--hero-navy-from`, `--hero-navy-to`, `--hero-navy-origin` por separado

#### Scenario: El badge "Archivada" usa una paleta apta para superficie navy

- **WHEN** el hero card renderiza el badge `Archivada` para una cuenta con `is_active=false`
- **THEN** el background y el color del chip provienen de tokens que contrastan sobre superficie navy (p.ej. `bg-navy-soft` + `text-emerald` o un par equivalente)
- **AND** no se usa `bg-yellow-100 text-yellow-800` (paleta de superficie clara)

### Requirement: El estado de filtros y del rango de fechas de /accounts/[id] vive en React state, no en URL

`apps/web` SHALL mantener el estado interactivo de `/accounts/[id]` (filtros de tipo, categoría, subcategoría, currency, búsqueda, rango de monto, rango de fechas «Desde / Hasta», paginación) en React state interno de la ruta, no en query strings de la URL.

La URL de `/accounts/[id]` NO SHALL aceptar ni interpretar query parameters relacionados con filtros, navegación o paginación. La URL canónica de la ruta es `/accounts/[id]` sin parámetros.

Recargar la página (F5) SHALL resetear todos los filtros al valor por defecto (lista corrida sin rango de fechas, sin filtros adicionales, sin búsqueda, y la moneda inicial del selector ARS | USD). Este es el comportamiento intencional, coherente con `/activity`.

El **filtro de cuenta** (`accountId`) NO SHALL exponerse en la barra de filtros — está implícito en la ruta (`accountId === params.id`). El componente `MovementFilters` SHALL renderizarse con `showAccountFilter={false}` y la query subyacente SHALL inyectar el `accountId` desde el shell.

Cualquier acción de "limpiar filtros" o "limpiar búsqueda" SHALL operar sobre este estado, no sobre la URL.

#### Scenario: Elegir un rango de fechas no toca la URL

- **WHEN** el usuario está en `/accounts/[id]` y elige «Desde» y «Hasta» en la hoja de filtros
- **THEN** la lista se acota a ese tramo
- **AND** la URL en la barra del browser sigue siendo `/accounts/[id]` (sin query params)
- **AND** la historia del browser NO recibe una nueva entrada

#### Scenario: F5 limpia todos los filtros

- **WHEN** el usuario está en `/accounts/[id]` con filtros aplicados (ej. categoría X, búsqueda "café")
- **AND** recarga la página (F5)
- **THEN** la pantalla vuelve al estado por defecto: lista corrida, sin filtros ni búsqueda

#### Scenario: La URL canónica no acepta query params

- **WHEN** el usuario entra a `/accounts/[id]?month=2026-03` (ej. desde un bookmark antiguo)
- **THEN** la ruta carga normalmente en el estado por defecto
- **AND** los query params son ignorados

#### Scenario: La barra de filtros no muestra el chip de cuenta

- **WHEN** el usuario abre `/accounts/[id]`
- **THEN** la barra de filtros no incluye el control de selección de cuenta (porque el contexto de la ruta ya implica esa cuenta)
- **AND** el resto de los filtros (tipo, categoría, subcategoría, «Desde / Hasta», búsqueda, rango de monto) están disponibles normalmente; la moneda se elige con el selector ARS | USD cuando la cuenta usa las dos, y solo entonces no aparece en la hoja

#### Scenario: Acción "Limpiar filtros" opera sobre state, no URL

- **WHEN** el usuario tiene filtros activos y clickea "Limpiar filtros"
- **THEN** los filtros vuelven a su default
- **AND** el contenido se reconsulta con los filtros limpios
- **AND** la URL no cambia

### Requirement: El listado de una cuenta muestra el saldo corriente por fila, de a una moneda

En la perspectiva de cuenta, el sistema SHALL mostrar junto a cada fila el saldo corriente (running balance) de la cuenta resultante después de ese movimiento, en una sola moneda. El saldo corriente SHALL derivarse del historial de transacciones; NO SHALL persistirse en ninguna columna.

**Una moneda por vez.** Cuando la cuenta **usa** las dos monedas, el listado SHALL ofrecer un selector **ARS | USD** al lado del título «Movimientos», en la misma fila que los íconos de búsqueda y filtros (y, en desktop, el botón de agregar; en el celular agregar es el «+» flotante), con el mismo aspecto que el selector de moneda de «¿En qué gasté?», y SHALL mostrar solo los movimientos de la moneda elegida, cada uno con el saldo de esa moneda. La moneda inicial SHALL ser ARS (la principal). Una moneda se considera **usada** por la cuenta cuando su saldo inicial es distinto de cero o cuando algún movimiento del historial completo de la cuenta la mueve (incluida la pata recibida de un cambio de moneda); se decide sobre el historial completo, no sobre el mes visible. Una cuenta que usa una sola moneda NO SHALL mostrar el selector, y su listado muestra esa moneda.

**Un movimiento pertenece a una moneda por su parte en esta cuenta.** Un movimiento SHALL aparecer en la moneda en la que mueve a esta cuenta. Un cambio de moneda con la cuenta como origen **y** destino SHALL aparecer en las dos: en la moneda de origen como salida (signo `−`) y en la de destino como entrada (signo `+`). Un cambio entre dos cuentas distintas aparece, en cada cuenta, solo en la moneda de la pata que la afecta.

**La moneda no es un filtro.** Con el selector visible, la hoja de filtros NO SHALL ofrecer el filtro de moneda, la moneda elegida NO SHALL aparecer como chip de filtro activo ni contar en el número del botón de filtros, y «Limpiar todo» NO SHALL cambiarla. Elegir la moneda NO SHALL ocultar el saldo corriente, porque no saltea filas del libro cuyo saldo se muestra. Una cuenta de una sola moneda, sin selector, conserva el filtro de moneda en la hoja como antes.

**Lista corrida.** El listado de una cuenta NO SHALL tener navegador de mes: muestra todos los movimientos de la cuenta, del más reciente al más viejo, paginados con «Cargar más», como el resumen de un banco. Para ver un tramo puntual, la hoja de filtros SHALL ofrecer «Desde / Hasta»; el tramo elegido se muestra como chip removible y cuenta en el número del botón de filtros. El saldo corriente SHALL mostrarse también con un tramo elegido: las fechas son navegación temporal, no un filtro de contenido, y el saldo de cada fila es el de la cuenta después de ese movimiento, calculado sobre todo el historial. Los **filtros de contenido** (búsqueda de texto, tipo, categoría, subcategoría, rango de monto) SÍ ocultan el saldo corriente, porque saltean filas y un acumulado parcial sería incorrecto. En la perspectiva global el saldo corriente NO SHALL mostrarse (mezclaría cuentas y monedas).

Esta regla es independiente del modelo de estado de los filtros (URL, React state, etc.) — depende exclusivamente de qué filtros están activos al momento de renderizar la lista. Cuando `/accounts/[id]` está implementado como shell client con TanStack Query, el cómputo del running balance SHALL ejecutarse client-side a partir del historial ascendente completo de la cuenta, aplicando `computeRunningBalances` del paquete `@grana/money-logic`. La regla de qué monedas usa la cuenta y la parte de un movimiento en una moneda SHALL vivir también en `@grana/money-logic`, de modo que web y mobile las deriven sin reimplementarlas.

#### Scenario: Una cuenta de una sola moneda no muestra el selector

- **WHEN** el usuario abre el detalle de una cuenta que usa solo ARS, sin filtros de contenido
- **THEN** no hay selector ARS | USD y cada fila muestra el saldo ARS resultante después de ese movimiento

#### Scenario: Una cuenta con pesos y dólares arranca en ARS

- **WHEN** el usuario abre el detalle de una cuenta con movimientos en ARS y en USD
- **THEN** ve el selector ARS | USD con ARS elegido, solo los movimientos en ARS y el saldo ARS en cada fila

#### Scenario: Elegir USD muestra el libro en dólares

- **WHEN** el usuario elige USD en el selector
- **THEN** la lista muestra solo los movimientos que mueven dólares en esa cuenta, cada uno con el saldo USD resultante
- **AND** el saldo corriente se sigue mostrando

#### Scenario: Un cambio de moneda dentro de la misma cuenta aparece en las dos monedas

- **WHEN** el usuario cambia `$ 3.859.133,55` a `US$ 2.482,00` con origen y destino en la misma cuenta
- **THEN** con ARS elegido la fila del cambio muestra `−$ 3.859.133,55` y el saldo ARS ya descontado
- **AND** con USD elegido la fila del cambio muestra `+US$ 2.482,00` y el saldo USD ya acreditado

#### Scenario: Un cambio entre dos cuentas aparece en una moneda en cada una

- **WHEN** el usuario cambia pesos de la cuenta A a dólares en la cuenta B
- **THEN** en el detalle de A el cambio aparece solo en ARS, como salida, y en el detalle de B solo en USD, como entrada

#### Scenario: La moneda elegida no se muestra como filtro

- **WHEN** el usuario elige USD en el selector del detalle de una cuenta con pesos y dólares
- **THEN** no aparece un chip "USD" de filtro activo, el botón de filtros no cuenta la moneda y la hoja de filtros no ofrece moneda
- **AND** «Limpiar todo» quita los demás filtros y deja la lista en USD

#### Scenario: La lista es corrida y un tramo de fechas no oculta el saldo

- **WHEN** el usuario abre el detalle de una cuenta con movimientos en octubre y noviembre
- **THEN** ve los de noviembre y, a continuación, los de octubre, sin navegador de mes
- **AND** si elige «Desde 01/10/26 – Hasta 31/10/26» ve solo los de octubre, cada uno con su saldo corriente

#### Scenario: Los filtros de contenido ocultan el saldo corriente

- **WHEN** el usuario aplica un filtro de tipo, categoría, subcategoría, búsqueda de texto o rango de monto en el detalle de la cuenta
- **THEN** el saldo corriente por fila se oculta

#### Scenario: El listado global no muestra saldo corriente

- **WHEN** el usuario abre `/activity`
- **THEN** las filas no muestran saldo corriente

#### Scenario: Cómputo client-side preserva el resultado

- **WHEN** el shell client de `/accounts/[id]` calcula el running balance con `computeRunningBalances` sobre el historial ascendente devuelto por la query
- **THEN** los saldos por fila coinciden numéricamente con los que producía el cálculo server-side previo (mismas reglas: incluye ingresos, gastos, transferencias salientes/entrantes, ajustes; excluye `is_parent=true` y transacciones de tarjeta `expense` con `status='pending'`)
