## ADDED Requirements

### Requirement: El detalle de una cuenta reúne su identidad, sus reembolsos pendientes y sus movimientos

El sistema SHALL mostrar la pantalla de detalle de una cuenta como una composición de **tres tarjetas pares** verticales sobre la `--page` surface, en este orden lógico:

1. **Hero card de identidad** (navy gradient surface): avatar, nombre, institución (si `bank`), tipo, balances ARS/USD primario/secundario, badge `Archivada` (si `is_active=false`), y el botón `Editar` (pencil icon) como única acción del slot derecho.
2. **Tarjeta de reembolsos pendientes** (solo si la cuenta tiene reembolsos pendientes asociados): renderiza el `PendingReimbursementsBlock` con su badge de conteo y la lista de items con sus formularios in-line de confirmar/cancelar.
3. **Tarjeta de movimientos** (siempre): superficie blanca con border-radius alineado al card de hero. Su primera fila SHALL reunir el título `Movimientos` (con el selector ARS | USD cuando la cuenta usa las dos monedas), los íconos de búsqueda y filtros y, en desktop, la CTA `+ Agregar transacción`. En viewport de celular la CTA NO SHALL estar en esa fila: agregar es el **«+» de la barra inferior** —el mismo de toda la app—, que abre el formulario **sin ninguna cuenta elegida**, igual que en cualquier otra pantalla (ver spec `movement-form`). La pantalla NO SHALL renderizar un botón flotante. Así título, selector e íconos entran en una sola fila también en un teléfono de 360px. NO SHALL ofrecer el acceso a recurrencias: lleva al listado general de recurrencias, que no tiene que ver con la cuenta en pantalla, y sigue en la pestaña Movimientos; debajo, los chips de filtros activos y la lista (`MovementList` con running balance per-row cuando no hay filtros de contenido). NO SHALL haber navegador de mes: los movimientos de la cuenta se leen como **una lista corrida**, de la más reciente a la más vieja, paginada con «Cargar más», como el resumen de un banco; para ver un tramo puntual la hoja de filtros ofrece «Desde / Hasta».

**Las mutaciones de baja (archivar / eliminar / reactivar) NO viven en el detalle**: su superficie canónica es el menú kebab del card en `/accounts` (ver requirement "El usuario puede ver la lista de sus cuentas agrupadas por tipo"). El hero card SHALL renderizar únicamente el botón `Editar` en su slot de acciones.

La pantalla de detalle en `apps/web` SHALL adoptar el patrón de **in-page chrome con shell cliente + TanStack Query** definido en el spec `route-loading-and-errors`: el `page.tsx` server-side se reserva exclusivamente para los guards terminales (auth, `notFound()` si la cuenta no existe o no pertenece al usuario, `redirect('/cards/[id]')` si la cuenta es `type='credit'`); el resto se monta como un shell cliente cuyas secciones (hero card, tarjeta de reembolsos pendientes, tarjeta de movimientos) fetchean independientemente y entregan loading/error in-place. El back-link a `/accounts` SHALL ser visible desde el primer paint; las cards SHALL exhibir cada una su propio skeleton-card mientras cargan. Los detalles del header pattern y del state de filtros están normados en los requirements correspondientes del spec `account-detail`.

#### Scenario: Detalle de cuenta cash

- **WHEN** el usuario abre el detalle de una cuenta cash
- **THEN** el hero card muestra el nombre, tipo "Efectivo", sin institución, balances ARS/USD
- **AND** la tarjeta de movimientos muestra en una fila el título `Movimientos`, el selector ARS | USD si corresponde, los íconos de búsqueda y filtros y, en desktop, la CTA (en el celular, el «+» de la barra inferior), y debajo la lista corrida, sin navegador de mes

#### Scenario: Detalle de cuenta bank muestra institución en el hero card

- **WHEN** el usuario abre el detalle de una cuenta bank
- **THEN** el hero card muestra adicionalmente el nombre de la institución asociada como subtítulo del nombre de cuenta

#### Scenario: La lista de movimientos incluye transferencias entrantes

- **WHEN** la cuenta es destino de una transferencia desde otra cuenta
- **THEN** esa transferencia aparece en la lista dentro de la tarjeta de movimientos con signo `+` y etiqueta de cuenta origen (ver spec `account-detail`)

#### Scenario: Cuenta de otro usuario no es accesible

- **WHEN** el usuario intenta acceder al detalle de una cuenta que no le pertenece
- **THEN** el guard server-side del `page.tsx` retorna `notFound()` (RLS filtra la fila; la página renderiza 404)
- **AND** el shell client nunca se monta

#### Scenario: Cuenta credit redirige a /cards/[id] server-side

- **WHEN** el usuario entra a `/accounts/[id]` y la cuenta tiene `type='credit'`
- **THEN** el guard server-side ejecuta `redirect('/cards/[id]')`
- **AND** el shell client de account detail nunca se monta

#### Scenario: El back-link se renderiza desde el primer paint

- **WHEN** un usuario web navega a `/accounts/[id]` y las queries del shell aún no resolvieron
- **THEN** el back-link a `/accounts` ya está visible
- **AND** el hero card muestra su skeleton-card hasta que la query de account detail resuelva
- **AND** la tarjeta de movimientos muestra su skeleton-card hasta que las queries de movimientos resuelvan
- **AND** el botón "Editar" del hero card está disabled hasta que `account` e `institutions` estén disponibles

#### Scenario: El hero card solo expone Editar

- **WHEN** se renderiza el hero card del detalle de una cuenta (cash o bank)
- **THEN** el único botón en el slot derecho de acciones es `Editar`
- **AND** no se renderizan botones de `Archivar` ni `Eliminar` ni `Reactivar`
- **AND** el hero card no invoca `window.confirm()` para ninguna acción

#### Scenario: La tarjeta de reembolsos pendientes es condicional

- **WHEN** la cuenta no tiene reembolsos pendientes asociados
- **THEN** la tarjeta de reembolsos NO se renderiza
- **AND** el orden visual es: hero card → tarjeta de movimientos

#### Scenario: El detalle no ofrece agregar ni desactivar monedas

- **WHEN** se renderiza el detalle de cualquier cuenta, cash o bank, en la web o en la app
- **THEN** no hay link `+ Agregar moneda` ni ninguna otra acción para agregar o desactivar monedas
- **AND** la cuenta muestra sus saldos en pesos y en dólares

#### Scenario: Las secciones del cuerpo cargan independientemente

- **WHEN** las queries de movimientos, filtros y reembolsos del shell se ejecutan en paralelo
- **THEN** cada tarjeta muestra su propio loading state in-place mientras su query no resuelve
- **AND** una tarjeta que resuelve antes se renderiza con datos sin esperar a las demás
- **AND** una tarjeta que falla muestra error + retry localizados sin tirar el back-link ni las otras tarjetas

#### Scenario: El badge "Archivada" se renderiza sobre la superficie navy del hero card

- **WHEN** se renderiza el hero card de una cuenta con `is_active=false`
- **THEN** el badge `Archivada` aparece junto al nombre de la cuenta
- **AND** la paleta del chip está adaptada a la superficie navy del hero card (no `bg-yellow-100` sobre claro)
- **AND** la copy `accounts.badges.archived` no cambia

#### Scenario: La lista de la cuenta es corrida y se acota con «Desde / Hasta»

- **WHEN** el usuario abre el detalle de una cuenta con movimientos en varios meses
- **THEN** ve todos sus movimientos en una sola lista, del más reciente al más viejo, con «Cargar más» al final, y sin navegador de mes
- **AND** al elegir «Desde» y «Hasta» en la hoja de filtros la lista se acota a ese tramo, aparece un chip con las fechas y el saldo corriente se sigue mostrando

### Requirement: Crear y editar una cuenta en mobile (mobile)

La app nativa SHALL permitir crear una cuenta (`accounts/new`) y editar nombre e institución (`accounts/[id]/edit`, con saldos iniciales en modo locked), cada una como pantalla del grupo de formularios (spec `mobile-app-shell`), el equivalente nativo de los paneles de la web. La app NO SHALL ofrecer agregar ni desactivar monedas: toda cuenta tiene pesos y dólares desde que se crea. El selector de institución SHALL permitir buscar instituciones y crear una institución custom inline (nombre + color). Los montos SHALL capturarse con el primitivo `MoneyAmountInput`. Las operaciones SHALL ejecutarse vía un mutator mobile (`lib/accounts/mutations.ts`) que llama directamente a las mutations de `@grana/accounts` — sin server actions en mobile.

#### Scenario: Crear una cuenta bancaria con institución custom (mobile)

- **WHEN** el usuario crea una cuenta bancaria y la institución no está en el catálogo
- **THEN** desde el selector crea una institución custom (nombre + color) inline y la asigna a la cuenta
- **AND** ingresa los saldos iniciales con `MoneyAmountInput` y al guardar navega al detalle de la cuenta creada

#### Scenario: Editar deja los saldos iniciales locked (mobile)

- **WHEN** el usuario edita una cuenta existente
- **THEN** puede cambiar nombre e institución pero los saldos iniciales se muestran locked (no editables)

#### Scenario: La app no ofrece agregar ni desactivar monedas (mobile)

- **WHEN** el usuario abre el detalle de una cuenta en la app
- **THEN** no hay ninguna acción para agregar ni desactivar monedas
- **AND** no existe la pantalla `accounts/[id]/currency`

## MODIFIED Requirements

### Requirement: El usuario puede editar nombre e institución de una cuenta

El sistema SHALL permitir editar los campos mutables de una cuenta: `name` (1–50 caracteres, trimmed) e `institution_id` (solo aplicable a `type='bank'`). Los campos `type`, `user_id` y el conjunto de monedas/saldos iniciales son inmutables vía esta action: toda cuenta tiene pesos y dólares desde que se crea y ninguna pantalla agrega ni desactiva monedas; para cambiar el tipo de cuenta el usuario debe crear una cuenta nueva.

#### Scenario: Editar nombre

- **WHEN** el usuario cambia el nombre de "Banco" a "Galicia ahorro"
- **THEN** el campo `name` se actualiza y el resto de la cuenta queda intacto

#### Scenario: Cambiar institución de una cuenta bank

- **WHEN** el usuario selecciona otra institución para una cuenta `type='bank'`
- **THEN** el campo `institution_id` se actualiza

#### Scenario: Edit no acepta cambios de tipo ni de monedas

- **WHEN** el usuario envía un payload con `type` o `currencies` distintos del original
- **THEN** el schema `updateAccountSchema` los rechaza (modo `strict`); solo `name` e `institution_id` son aceptados

### Requirement: El estilo visual de `/accounts` (raíz) sigue el handoff `docs/design/accounts/` y respeta sus no-goals

El sistema SHALL renderizar la ruta `/accounts` (raíz, sin segmentos hijos) siguiendo el handoff visual versionado en `docs/design/accounts/`. El handoff es **referencia normativa de jerarquía y composición**, no de pixel-perfect: la implementación SHALL usar los tokens, primitivos y componentes existentes del codebase, no copiar valores literales del mock HTML.

El rediseño SHALL operar **solamente** sobre los componentes y datos que la ruta ya expone hoy. Los componentes habilitados son:

- `AccountsHeader` (en `apps/web/app/(app)/accounts/_components/`, montado desde `accounts/layout.tsx`).
- `CreateAccountButton` (acción primaria del header).
- `ActiveAccountsContainer` y `ArchivedAccountsContainer` (containers server async).
- `AccountsHint` (banner condicional de primer uso, client-only, descartable por `localStorage`).
- `AccountSection` (sección con título caps + count + lista de filas).
- `AccountRow` (fila de cuenta con avatar, identidad, balances ARS/USD, kebab).
- `AccountRowMenu` (menú kebab por fila — ver requirement existente "El usuario puede ver la lista de sus cuentas agrupadas por tipo" para items y matriz).
- `EmptyAccountsState` (estado vacío con CTA secundario).
- `ActiveAccountsSkeleton` y `ArchivedAccountsSkeleton` (skeletons shape-matched para `loading.tsx`).
- `AccountsErrorBoundary`, `RouteError`, `SectionFallback` (chrome de error — ver requirement existente "El header de /accounts se renderiza desde el primer paint…").

Los datos habilitados son **exactamente** los que ya devuelven `getCashAndBankAccounts()` y `getInstitutions()`: nombre, tipo, institución opcional, monedas activas, balances ARS y USD por cuenta, `is_active`, `has_transactions`, avatar resuelto, y el catálogo de instituciones para el drawer. El rediseño NO SHALL agregar campos a `AccountWithBalances` ni queries nuevas.

**Reglas de jerarquía visual en `AccountRow`.** Cada fila SHALL renderizar, en este orden de izquierda a derecha:

1. Avatar (`AccountAvatar`) resuelto según el requirement existente "Cada cuenta tiene un avatar visual".
2. Bloque de identidad apilado en columna: (a) nombre de la cuenta como primera línea; (b) badge `Archivada` en su propia línea inmediatamente debajo del nombre cuando `is_active === false`; (c) institución del banco como tercera línea opcional (solo si `account.type === 'bank' && account.institution`). El badge SHALL NO renderizarse inline en la línea del nombre — esto evita que el badge compita con un nombre largo y se desborde del slot.
3. Bloque de balances de las monedas activas: ARS primario (semibold, `text-text`); USD subordinado (menor jerarquía, `text-text-soft`). Una fila con `is_active=false` o sin actividad en una moneda SHALL seguir mostrando ambas monedas si están activas en la cuenta, con sus valores reales (incluyendo `$ 0,00`).
4. Trigger kebab (`AccountRowMenu`) en el extremo derecho.

ARS SHALL renderizarse siempre antes que USD cuando ambas monedas están activas. ARS y USD NO SHALL sumarse, mezclarse ni convertirse. Si la cuenta tiene una sola moneda activa, SHALL renderizarse esa única línea.

**Layout responsive bajo viewports angostos.** Bajo `< sm` (Tailwind `sm`, 640px), el contenido interno del `<Link>` de la fila — bloque de identidad + bloque de balances — SHALL apilarse en columna y SHALL ocupar el ancho horizontal disponible (los hijos del `<Link>` no forzan `items-start` en cross-axis; por default toman el ancho del contenedor vía `align-items: stretch`). Esto evita que un nombre largo o el badge `Archivada` compitan con montos largos como `$ 1.840.300,50` cuando el ancho disponible no alcanza para layout horizontal. Avatar y kebab SHALL mantenerse a los costados de la fila (avatar a la izquierda del bloque apilado, kebab a la derecha). A partir de `sm` y hacia arriba, la fila SHALL volver a su layout horizontal con balances alineados a la derecha.

**Wrapping del nombre y del subtítulo de institución.** En `< sm`, el nombre de la cuenta y el subtítulo de institución SHALL permitir wrapping a múltiples líneas (`break-words`) en vez de truncarse con elipsis. Un nombre largo se continúa en una nueva línea debajo, sin desbordarse sobre el slot del kebab. En `≥ sm`, ambas líneas SHALL volver a `truncate` (one-liner con elipsis) para preservar la compactez horizontal del layout desktop.

**Acciones del header y del empty state.** El botón "+ Crear cuenta" del header (`CreateAccountButton`) SHALL seguir usando el primitivo `Button` (`@/components/ui/button.tsx`); el CTA del `EmptyAccountsState` SHALL ser el mismo botón y abrir el mismo panel de alta, sin navegar (spec `web-app-shell`). NO SHALL re-tipearse `bg-primary` / `bg-emerald` ni paddings ad-hoc sobre `<button>` o `<Link>` desnudos.

**Web y mobile son implementaciones nativas en paralelo.** El handoff incluye `docs/design/accounts/web/accounts.html` y `docs/design/accounts/mobile/accounts.html`. El requirement aplica a **web** en este change. La paridad mobile SHALL implementarse como una vista nativa RN equivalente en un change futuro, con la misma estructura (header → hint condicional → sección cash → sección bank → sección archivada opcional → estados de carga y error), JSX **no** compartido, y los mismos no-goals.

**No-goals (vinculantes).** El rediseño NO SHALL:

- Agregar totales globales por moneda al pie de sección, al header o como tarjeta separada.
- Agregar resumen / overview / hero card por encima de las secciones.
- Agregar búsqueda, toolbar de filtros, chips de filtros activos, ni control de ordenamiento. El orden permanece el que devuelve la query (`created_at` ascendente por grupo).
- Agregar métricas derivadas (e.g. "cuántas cuentas activas en USD") más allá del contador `· N` que ya muestra `AccountSection`.
- Agregar acciones de cuenta nuevas (la matriz `(is_active, has_transactions)` y los items del menú quedan definidos en el requirement existente del listado).
- Agregar nuevos campos a `AccountWithBalances`, nuevas queries en `lib/accounts/`, ni nuevas server actions.

Cualquier propuesta que viole un no-goal SHALL abrir un change OpenSpec nuevo y modificar este requirement antes de implementarse.

#### Scenario: La ruta sigue el handoff de docs/design/accounts/

- **WHEN** un desarrollador implementa el rediseño visual de `/accounts`
- **THEN** la composición sigue la estructura del handoff: header con título + acción primaria, hint condicional, sección cash con su título caps + count, sección bank con su título caps + count, sección archivada opcional con borde dashed
- **AND** la implementación usa los componentes ya enumerados en el requirement, no JSX inline ni componentes nuevos creados ad-hoc
- **AND** los valores visuales se derivan de tokens en `@grana/ui-tokens` y primitivos en `apps/web/components/ui/`, no de hex literales copiados del mock

#### Scenario: La fila de cuenta respeta ARS primaria y USD secundaria

- **WHEN** una cuenta tiene ARS y USD activas
- **THEN** la fila muestra el balance ARS primero con jerarquía mayor (semibold `text-text`) y el balance USD debajo con jerarquía menor (`text-text-soft`)
- **AND** los valores SHALL NOT sumarse ni convertirse
- **AND** si una cuenta tiene solo ARS activa, la fila muestra solo la línea ARS; si tiene solo USD activa, muestra solo la línea USD

#### Scenario: La fila se apila bajo viewports angostos

- **WHEN** el viewport es `< sm` (640px) y una fila contiene un nombre largo (e.g. "Caja de ahorro Galicia sueldo y gastos del hogar") o un badge `Archivada` además del nombre
- **THEN** el contenido interno del `<Link>` (identidad + balances) se apila en columna ocupando el ancho horizontal disponible
- **AND** los balances ARS/USD aparecen debajo de la identidad en lugar de a la derecha
- **AND** el avatar y el kebab siguen a los costados (avatar a la izquierda del bloque apilado, kebab a la derecha) y SHALL alinearse al **inicio vertical** de la fila (la fila usa `items-start` bajo `< sm`), de modo que el avatar quede a la altura del nombre y el kebab a la altura del primer renglón, en vez de flotar al centro vertical de la fila apilada
- **AND** la regla bimoneda se respeta dentro del bloque de balances (ARS arriba, USD abajo)

#### Scenario: Un nombre largo wrappea a una segunda línea en `< sm` y no se desborda sobre el kebab

- **WHEN** el viewport es `< sm` y el nombre de la cuenta excede el ancho disponible entre avatar y kebab (e.g. "Caja de ahorro Galicia sueldo y gastos del hogar")
- **THEN** el nombre se continúa en una nueva línea debajo de la primera, sin truncarse
- **AND** el texto NO SHALL desbordarse sobre el slot del kebab ni cubrirlo visualmente
- **AND** si la cuenta es bank, el subtítulo de institución SHALL aplicar la misma regla (wrappea en lugar de truncar bajo `< sm`)

#### Scenario: Bajo `≥ sm` el nombre y el subtítulo vuelven a truncarse con elipsis

- **WHEN** el viewport es `≥ sm` y el nombre de la cuenta o el subtítulo de institución excede el ancho disponible
- **THEN** el texto se trunca con elipsis (`truncate`) y queda en una sola línea
- **AND** el layout horizontal compacto del desktop se preserva

#### Scenario: A partir de `sm` la fila vuelve al layout horizontal

- **WHEN** el viewport es `≥ sm` (640px o más)
- **THEN** identidad y balances se renderizan en la misma línea horizontal con los balances alineados a la derecha
- **AND** la fila usa `items-center` (avatar y kebab vuelven a centrarse verticalmente respecto a la fila)
- **AND** la regla bimoneda se respeta dentro del bloque de balances (ARS arriba, USD abajo)

#### Scenario: El badge "Archivada" se renderiza en su propia línea debajo del nombre

- **WHEN** se renderiza una fila de cuenta con `is_active=false` (típicamente en la sección Archivadas)
- **THEN** el badge `Archivada` aparece en una línea separada inmediatamente debajo del nombre y, si hay institución, por encima del subtítulo de institución
- **AND** el badge usa la paleta `bg-warning-soft text-warning` con la copy `accounts.badges.archived`
- **AND** el badge tiene ancho intrínseco (no se estira al ancho del bloque) y no se desborda del slot, aún con nombres largos
- **AND** la sección que la contiene tiene `border-dashed` (per requirement existente del listado)

#### Scenario: El hint de primer uso aparece solo con una cuenta activa y no descartado

- **WHEN** el usuario tiene exactamente una cuenta activa (`cash.length + bank.length === 1`) y no descartó el hint en `localStorage`
- **THEN** `AccountsHint` se renderiza por encima de las secciones, dentro del bloque de cuentas activas
- **AND** el botón de descarte deja el hint dismissed para futuras visitas a la ruta
- **AND** si el usuario tiene 0 o ≥2 cuentas activas, el hint NO se renderiza independientemente del valor de `localStorage`

#### Scenario: La sección Archivadas se omite cuando no hay archivadas

- **WHEN** la query `getCashAndBankAccounts({ archivedOnly: true })` resuelve con cero filas
- **THEN** `ArchivedAccountsContainer` retorna `null` y no se renderiza título de sección, lista, ni separador visual fantasma
- **AND** el contenido visible queda compuesto solo por header + (hint condicional) + sección cash + sección bank

#### Scenario: Abrir el kebab de una fila no reflowa el header de la ruta

- **WHEN** el usuario abre el `DropdownMenu` del kebab de una fila
- **THEN** el `PageHeader` de `/accounts` no cambia su layout (la acción "+ Crear cuenta" sigue en la misma línea que el título "Cuentas", no salta a una línea debajo)
- **AND** la ruta no introduce un horizontal scrollbar transitorio mientras el menú está abierto
- **AND** el menú se anchora al trigger sin alterar el ancho disponible del cuerpo (el primitivo `DropdownMenu` evita el `react-remove-scroll` de Radix vía `modal={false}` para este caso)

#### Scenario: Estados de carga y error usan los componentes existentes

- **WHEN** una de las secciones está cargando o falla
- **THEN** el área de la sección activa muestra `ActiveAccountsSkeleton` o `SectionFallback` según el momento
- **AND** el área de la sección archivada muestra `ArchivedAccountsSkeleton` o `SectionFallback` según el momento
- **AND** un throw fuera de los `try/catch` de los containers es capturado por `AccountsErrorBoundary` y reemplaza el área del contenido por `RouteError`, sin tapar el header
- **AND** ningún estado de carga o error introduce datos, queries ni componentes nuevos

#### Scenario: Las acciones tipo CTA usan el primitivo Button

- **WHEN** se renderizan las dos acciones tipo CTA de la ruta — "+ Crear cuenta" en el header y "+ Crear cuenta" del `EmptyAccountsState`
- **THEN** ambas componen el primitivo `Button` y abren el panel de alta de cuenta, sin navegar
- **AND** no se aplican clases `bg-primary` / `bg-emerald` / paddings ad-hoc inline sobre `<button>` o `<Link>` desnudos

#### Scenario: El rediseño NO agrega totales por moneda

- **WHEN** se revisa la ruta implementada bajo este requirement
- **THEN** no existe ningún elemento visual que sume balances ARS de varias cuentas, ni balances USD de varias cuentas
- **AND** no existe una card de "Total cash + bank" ni un strip de totales al pie de sección
- **AND** el único conteo numérico de sección es el `· N` (cantidad de filas) ya emitido por `AccountSection`

#### Scenario: El rediseño NO agrega búsqueda, filtros ni ordenamiento

- **WHEN** se revisa la ruta implementada bajo este requirement
- **THEN** no aparece un input de búsqueda en el header ni en las secciones
- **AND** no aparecen toolbars de filtros, chips de filtros activos, ni controles de ordenamiento
- **AND** el orden de las cuentas dentro de cada grupo sigue siendo el que devuelve la query (`created_at` ascendente)

#### Scenario: El rediseño NO agrega acciones de cuenta nuevas

- **WHEN** se abre el kebab de una fila
- **THEN** los items del menú son los definidos en el requirement existente "El usuario puede ver la lista de sus cuentas agrupadas por tipo" según la matriz `(is_active, has_transactions)`
- **AND** no aparecen items nuevos como "Compartir", "Duplicar", "Exportar" ni similares
- **AND** no aparecen acciones primarias por fila fuera del kebab

#### Scenario: El rediseño NO introduce datos ni queries nuevos

- **WHEN** se inspecciona la implementación de la ruta tras este change
- **THEN** las queries usadas son exclusivamente `getCashAndBankAccounts()` (sin flags) en active y `getCashAndBankAccounts({ archivedOnly: true })` en archived, más `getInstitutions()` para el drawer
- **AND** el tipo `AccountWithBalances` NO incluye campos nuevos respecto al estado pre-change
- **AND** NO se agregan server actions ni endpoints nuevos en `lib/accounts/`

#### Scenario: Web y mobile son implementaciones nativas en paralelo

- **WHEN** se implementa el rediseño web bajo este change
- **THEN** la implementación vive en `apps/web/app/(app)/accounts/_components/` con JSX HTML/Next
- **AND** NO se introduce un módulo compartido de JSX entre `apps/web` y `apps/mobile`
- **AND** el handoff `docs/design/accounts/mobile/accounts.html` queda disponible como referencia para una implementación RN equivalente en un change futuro, que SHALL respetar los mismos componentes, datos y no-goals

### Requirement: El mutator de cuentas en mobile traduce el contrato de error neutro con `useT` (mobile)

Las mutations de cuentas en mobile SHALL ejecutarse por un mutator (`apps/mobile/lib/accounts/mutations.ts`) que resuelve el `userId` (`db.getUserId()`), inyecta `today` (`getTodayAR()` de `@grana/money-logic`) y el client nativo, invoca la mutation de `@grana/accounts` y mapea el `AccountMutationResult` neutro a un resultado nativo `{ ok } | { ok:false, errorKey, fieldErrors }`. El `messageKey` del paquete SHALL resolverse con `useT` en la pantalla; el `errorCode` PG SHALL mapearse a la misma key que usa web (`23505 → accounts.errors.duplicate`, fallback `accounts.errors.generic`); el `reason` estructurado SHALL preservarse para ramificar UX. En éxito, el mutator SHALL invalidar los query keys de cuentas correspondientes. El mutator NO SHALL depender de `apps/web` ni de server actions.

#### Scenario: Un error de dominio se muestra traducido por useT (mobile)

- **WHEN** una mutation de cuenta falla devolviendo `messageKey` o `errorCode`
- **THEN** el mutator lo mapea a un `errorKey` y la pantalla lo muestra resuelto por `useT` en el locale activo
- **AND** no se muestra un literal en español hardcodeado ni un `error.message` crudo

#### Scenario: Una mutación exitosa invalida la cache nativa (mobile)

- **WHEN** el usuario crea, edita, archiva, reactiva o elimina una cuenta
- **THEN** el mutator invalida los query keys de cuentas afectados (lista, detalle, instituciones)
- **AND** las pantallas montadas refetchean la data actualizada

## REMOVED Requirements

### Requirement: El usuario puede agregar una moneda a una cuenta existente

**Reason**: toda cuenta nace con pesos y dólares y ninguna pantalla deja quitarle una, así que agregar una moneda no tiene caso. La pantalla que lo hacía no se podía alcanzar y se elimina.

**Migration**: ninguna; las cuentas conservan sus monedas y sus saldos. La base no cambia.

### Requirement: El usuario puede desactivar una moneda de una cuenta

**Reason**: la única pantalla que lo ofrecía no se podía alcanzar y se elimina; toda cuenta tiene siempre pesos y dólares (principio «Bimoneda por defecto» de `AGENTS.md`).

**Migration**: ninguna; las filas existentes de `account_currencies` no se tocan, incluso si alguna quedó desactivada.

### Requirement: El usuario puede ver el detalle de una cuenta

**Reason**: el link `+ Agregar moneda` se quita junto con la gestión de monedas, y su escenario deja de aplicar.

**Migration**: el requirement «El detalle de una cuenta reúne su identidad, sus reembolsos pendientes y sus movimientos» conserva todo lo demás, con tres tarjetas en vez de cuatro elementos.

### Requirement: Crear, editar y gestionar monedas de una cuenta en mobile (mobile)

**Reason**: la app deja de gestionar monedas: se borra la pantalla `accounts/[id]/currency`.

**Migration**: el requirement «Crear y editar una cuenta en mobile (mobile)» conserva el alta y la edición.
