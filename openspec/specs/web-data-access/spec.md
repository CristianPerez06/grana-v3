# web-data-access Specification

## Purpose

Define la arquitectura del read path de `apps/web`: los reads van directos browser → la API de datos (PostgREST) vía TanStack Query, con query functions que reciben el client inyectado (compartibles con mobile y otros consumers); los reads compuestos/calientes se implementan como funciones RPC de Postgres; las mutaciones permanecen como server actions; RLS es la frontera de autorización de los reads; la sesión se valida localmente (claims del JWT) en el proxy; y ningún write bloquea el read path.

## Requirements

### Requirement: Los reads de las rutas web van directo del browser a la API de datos

Las rutas client de `apps/web` SHALL obtener sus datos de lectura consultando la API de datos de la base (PostgREST) directamente desde el browser vía TanStack Query, usando el browser client (`lib/backend/client.ts`). Las server actions NO SHALL usarse como `queryFn` de queries de lectura — quedan reservadas para mutaciones (donde la serialización de React es aceptable) y conservan `revalidatePath` + invalidación TanStack.

El browser client SHALL identificarse ante la API de datos con un pase de corta duración que le pide al propio sitio, y que el sitio entrega a partir de la cookie de sesión. El browser MUST NOT pedir un pase por cada query: SHALL conservar el que tiene hasta poco antes de que venza, y las queries que arrancan juntas SHALL compartir un solo pedido de pase. El pase SHALL ser uno solo para todas las lecturas de la sesión, sin importar qué pantalla ni qué componente las dispare: crear un client por lectura MUST NOT implicar pedir un pase nuevo. El pase conservado MUST NOT sobrevivir a la sesión de la persona a la que se le entregó.

Las query functions de lectura SHALL ser client-agnósticas: reciben el client de datos como primer parámetro (`(db, …)`) en lugar de crearlo internamente, de modo que web (browser client), mobile (client nativo) y cualquier otro consumer puedan reutilizarlas sin cambios.

Los query keys y los `staleTime` por familia centralizados en `lib/query-client.ts` SHALL conservarse al migrar una query de transporte: cambiar el mecanismo de fetch NO SHALL cambiar la identidad de cache ni su política de frescura.

Esta capability define el patrón canónico. Todas las rutas con lecturas client lo siguen: no queda ningún server action de lectura usado como `queryFn` en el repo.

#### Scenario: El mount de /activity fetchea en paralelo

- **WHEN** el usuario hace un cold-load de `/activity`
- **THEN** las queries de las secciones (listado, breakdown, filter options, pending blocks, sugerencia) se disparan como requests HTTP concurrentes browser → API de datos
- **AND** ninguna espera en una cola de server actions: el tiempo de datos del mount queda gobernado por la cadena más lenta, no por la suma de todas

#### Scenario: El mount de /accounts/[id] fetchea en paralelo

- **WHEN** el usuario hace un cold-load de `/accounts/[id]`
- **THEN** las queries de las secciones (account detail, historial ascendente de movimientos, filter options, pending reimbursements, linked recurrence ids, institutions) se disparan como requests HTTP concurrentes browser → API de datos
- **AND** ninguna espera en una cola de server actions: el tiempo de datos del mount queda gobernado por la cadena más lenta, no por la suma de todas

#### Scenario: La navegación de mes en /dashboard refetchea sin cola de actions

- **WHEN** el usuario cambia el mes seleccionado en `/dashboard` y los islands "Balance del mes" y "En qué se fue" refetchean su mes
- **THEN** ambos refetches se disparan como requests HTTP concurrentes browser → API de datos
- **AND** ninguno espera en una cola de server actions: el cambio de mes queda gobernado por el refetch más lento, no por la suma de ambos
- **AND** el mes actual sigue sirviéndose del `initialData` server-rendered sin refetch

#### Scenario: El botón de creación de /activity/recurring fetchea sus catálogos directo

- **WHEN** el usuario abre `/activity/recurring` y el botón "Crear recurrencia" carga sus catálogos (accounts y categories)
- **THEN** ambas queries se disparan como requests HTTP browser → API de datos invocando `getAccounts`/`getAllCategories` con el browser client, no vía server actions
- **AND** conservan los query keys `accountsList` y `categoriesTree` y su política de frescura previa
- **AND** el botón permanece visible y disabled hasta que ambos catálogos resuelven (chrome-always-visible)

#### Scenario: Una query function migrada es reutilizable desde mobile

- **WHEN** una query function de lectura sigue el patrón de esta capability
- **THEN** su firma recibe el client de datos como primer parámetro y no importa ningún módulo de servidor de `apps/web`
- **AND** puede invocarse sin modificación con el client de `apps/mobile`

#### Scenario: Las mutaciones siguen siendo server actions

- **WHEN** el usuario registra, edita o elimina un movimiento desde una ruta con lecturas client
- **THEN** la operación ejecuta una server action (no una llamada directa del browser)
- **AND** la action conserva su `revalidatePath` y la invalidación de queries TanStack existente

#### Scenario: Un mount con varias queries pide un solo pase

- **WHEN** el usuario hace un cold-load de una ruta que dispara varias queries a la vez
- **THEN** el browser le pide al sitio un único pase y todas las queries lo comparten

#### Scenario: El pase no pasa de una sesión a la siguiente

- **WHEN** una persona cierra sesión y otra inicia sesión en el mismo navegador sin recargar la página
- **THEN** ninguna lectura de la segunda persona usa el pase de la primera

#### Scenario: Lecturas de distintas pantallas comparten el pase

- **WHEN** el usuario navega varios minutos entre pantallas con lecturas client, y cada lectura arma su propio client
- **THEN** el browser le pide al sitio un pase solo cuando el que tiene está por vencer, no uno por lectura

### Requirement: Los reads compuestos calientes se implementan como funciones RPC de Postgres

Cuando un read requiere lógica que PostgREST no expresa en un solo roundtrip (self-joins, filtros compuestos, paginación con lookahead), el sistema SHALL implementarlo como función SQL en una migración, invocada vía `supabase.rpc(...)`. Las funciones SHALL ser `SECURITY INVOKER` para que RLS aplique con los permisos del usuario que llama.

La página global de movimientos SHALL implementarse bajo este contrato: una función que aplica **todos** los filtros en SQL (rango de fechas/mes, categoría, subcategoría incluyendo el marker "sin subcategoría", moneda, cuenta — incluyendo parents con hijos en la cuenta y card payments vía `period_payments` —, tipo funcional, texto y rango de montos), excluye reimbursements no recibidos o cancelados, resuelve el linked expense de cada reimbursement en el mismo query, devuelve por cada fila si confirmó una ocurrencia de una regla recurrente (con la misma relación que usa el filtro «Solo recurrentes»), y devuelve `limit + 1` filas para derivar `hasMore` sin queries adicionales.

Ninguna lectura de listas de movimientos SHALL averiguar la marca de recurrente con un segundo pedido que lleve los ids de las filas: las lecturas que no pasan por la RPC (el historial del detalle de cuenta, el drill de categoría) SHALL traer el dato embebido en la fila, en el mismo pedido. Un pedido cuyo largo crece con la cantidad de filas cargadas termina rechazado por el servidor antes de responder.

#### Scenario: La página de movimientos filtrada resuelve en un roundtrip

- **WHEN** el usuario aplica un filtro de texto, tipo funcional o rango de montos en `/activity`
- **THEN** el listado resultante se obtiene con una única invocación RPC que aplica todos los filtros en SQL
- **AND** el sistema NO pagina chunks descartando filas en el cliente

#### Scenario: El linked expense del reimbursement viene embebido

- **WHEN** la página de movimientos incluye un reimbursement recibido con `linked_transaction_id`
- **THEN** la respuesta de la RPC incluye los datos del gasto vinculado (descripción, categoría, fecha, monto) sin un segundo query

#### Scenario: hasMore se deriva del lookahead

- **WHEN** la RPC se invoca con `limit = 50` y existen al menos 51 filas que matchean
- **THEN** la respuesta permite derivar `hasMore = true` sin un count adicional
- **AND** el listado muestra exactamente 50 filas

#### Scenario: RLS aplica dentro de la RPC

- **WHEN** un usuario invoca la RPC de movimientos
- **THEN** solo recibe filas que las policies de RLS le permiten leer (propias o de su household)
- **AND** la función no eleva privilegios (`SECURITY INVOKER`)

#### Scenario: La marca de recurrente viene en la fila de la RPC

- **WHEN** la página de movimientos incluye un movimiento que confirmó una ocurrencia de una regla recurrente
- **THEN** la respuesta de la RPC lo indica en esa misma fila, sin un segundo query
- **AND** un movimiento que no confirmó ninguna ocurrencia viene marcado como no recurrente

#### Scenario: El historial del detalle de cuenta trae la marca embebida

- **WHEN** el detalle de cuenta lee el historial completo de la cuenta
- **THEN** cada fila trae si es recurrente en el mismo pedido que la trae
- **AND** no hay un pedido aparte con la lista de ids del historial

### Requirement: RLS es la frontera de autorización de los reads web

Toda tabla que una ruta web lee directamente desde el browser SHALL tener Row Level Security habilitado con policies de SELECT que limiten el acceso al owner o a su household según el dominio. Antes de migrar una ruta al patrón de lectura directa, las tablas nuevas de su read path SHALL auditarse: RLS habilitado, policy de SELECT presente y correcta, y sin aperturas mayores a las que el read server-side tenía.

#### Scenario: Migrar una ruta exige auditar sus tablas

- **WHEN** un change migra una ruta al patrón de lectura directa e introduce una tabla no auditada previamente
- **THEN** el change incluye la verificación de RLS + policy de SELECT de esa tabla
- **AND** los hallazgos se corrigen por migración dentro del mismo change

#### Scenario: Un usuario no puede leer datos ajenos por el path directo

- **WHEN** un usuario autenticado consulta desde el browser una tabla del read path con un filtro que matchearía filas de otro usuario fuera de su household
- **THEN** la respuesta no incluye ninguna fila ajena

### Requirement: La sesión se valida localmente en el camino de datos

El proxy de `apps/web` SHALL validar la sesión verificando las claims del JWT localmente (firma asimétrica), sin un roundtrip de red al Auth server por request. El helper de autenticación de las server actions SHALL resolver el `user_id` por el mismo mecanismo. El refresh del token expirado sigue siendo responsabilidad del proxy (único punto que sí contacta al Auth server, solo cuando hace falta).

Trade-off aceptado y documentado: una sesión revocada permanece válida hasta la expiración del access token.

#### Scenario: Una request autenticada no contacta al Auth server

- **WHEN** un usuario con sesión válida y token no expirado navega o dispara una request de datos
- **THEN** la validación de sesión se resuelve localmente (verificación de firma del JWT)
- **AND** no se emite ningún request a `auth/v1/user` en ese camino

#### Scenario: Una sesión ausente o inválida sigue redirigiendo a login

- **WHEN** un usuario sin sesión válida intenta acceder a una ruta autenticada
- **THEN** el proxy lo redirige a login, igual que antes de este cambio

### Requirement: Ningún write bloquea el read path

Las operaciones de escritura lazy que hoy acompañan una carga de página (materialización de instancias recurrentes debidas) SHALL dispararse fuera del camino crítico de las queries de lectura: fire-and-forget al montar la ruta, sin que ninguna query de lectura espere su resultado. Cuando la operación reporta cambios (`created > 0`), el sistema SHALL invalidar las queries afectadas (pending recurrences, listado de movimientos) — o, en rutas server-rendered, refrescar la ruta (`router.refresh()`) — para que el dato nuevo aparezca sin reload.

#### Scenario: El listado no espera la generación de instancias

- **WHEN** el usuario hace un cold-load de `/activity` con una recurrencia que tiene una instancia debida sin materializar
- **THEN** la query del listado de movimientos se dispara sin esperar a la generación
- **AND** la generación corre en paralelo como mutación independiente

#### Scenario: La instancia recién generada aparece sin reload

- **WHEN** la generación fire-and-forget materializa al menos una instancia nueva
- **THEN** las queries de pending recurrences (y las afectadas) se invalidan
- **AND** el bloque "A confirmar" muestra la instancia nueva sin que el usuario recargue

#### Scenario: El mount de /activity/recurring no espera la generación de instancias

- **WHEN** el usuario hace un cold-load de `/activity/recurring` con una recurrencia que tiene una instancia debida sin materializar
- **THEN** el `Promise.all` de lecturas del server component (recurrences, pending instances, accounts) se resuelve sin esperar a `generateDueRecurrenceInstances`
- **AND** la generación se dispara fire-and-forget al montar (client-side), como mutación independiente

#### Scenario: La instancia generada en /activity/recurring aparece sin reload

- **WHEN** la generación fire-and-forget de `/activity/recurring` materializa al menos una instancia nueva (`created > 0`)
- **THEN** la ruta se refresca (`router.refresh()`) y el bloque de pendientes muestra la instancia nueva sin que el usuario recargue
- **AND** cuando no se materializó nada (`created === 0`) no se dispara ningún refresh

### Requirement: Los reads costosos no críticos se difieren con cache de sesión

Los reads que computan resultados estables dentro de una sesión y no pertenecen al camino crítico del mount (la sugerencia de recurrencia, que escanea 6 meses de movimientos) SHALL configurarse con `staleTime` largo (≥ 30 minutos) para no recomputarse en cada navegación.

#### Scenario: La sugerencia no se recomputa al navegar

- **WHEN** el usuario navega fuera de `/activity` y vuelve dentro de la ventana de frescura
- **THEN** la sugerencia de recurrencia se sirve desde el cache de TanStack sin re-ejecutar la detección

### Requirement: El read slice cross-dominio de cards vive en `@grana/cards`

Las query functions de lectura de tarjetas que otros consumers necesitan —tanto el slice cross-dominio (`@grana/accounts` vía `getAccounts` que embebe los resúmenes `credit`, y el guard de archivo de cuentas) como el **read layer de detalle** que la ruta de detalle de tarjeta consume en web y mobile— SHALL vivir en el paquete compartido `@grana/cards`, no en `apps/web/lib/`. El paquete SHALL exponer al menos:

- `getCreditCards` (agregador de resúmenes de tarjeta) y `getCreditCardDebtCheck` (guard de deuda), más los tipos de su retorno (`CreditCardSummary`, `CardPeriodWithPayment`, `PeriodVariant`, `CardPeriodAlert`).
- El read layer de detalle: `getCreditCardDetail`, `getCardPeriods`, `getCardPeriodDetail`, `getActiveInstallments`, `getCardNetworks` y `getCardPeriodTransactionCount`, más sus tipos de retorno (`CreditCardDetail`, `CardPeriodDetail`, `ActiveInstallment`, `ActiveInstallmentsResult`, `CardNetwork`).
- El builder puro del view-model de detalle (`resolveCardDetailState` y el tipo `CardDetailViewModel`), que deriva el ciclo de vida `apagar`/`curso`/`prox`, los días de ciclo/cierre/vencimiento, `committedARS` y las ramas de empty-state a partir de los reads anteriores, sin I/O.

Estas funciones de lectura SHALL ser client-agnósticas: reciben el cliente de datos como primer parámetro y reciben `today: Date` inyectado por el caller (no invocan `getTodayAR()` internamente), de modo que web (browser/server client) y mobile (client nativo) puedan reutilizarlas sin cambios. El paquete NO SHALL importar `next/*`, declarar `'use server'`, crear un cliente de datos, ni invocar `revalidatePath`.

La lógica pura subyacente (derivación de estado de período, variantes, aritmética monetaria, fecha AR, `classifyPeriodsLifecycle`) SHALL seguir viviendo en `@grana/money-logic` y los period helpers en `@grana/transactions-mutations`; `@grana/cards` los compone, no los duplica. El builder del view-model SHALL ser una función pura testeable sin DB.

El alcance ya NO se limita al slice cross-dominio: el read layer de detalle se mueve porque el segundo consumer (la ruta mobile de detalle de tarjeta) lo requiere. Lo que PUEDE permanecer en `apps/web/lib/cards/` es el **glue de read acoplado a plataforma** (wrappers thin que inyectan `getTodayAR()` y conservan la firma pública web + los query keys; orquestación de reads del Server Component) y las superficies aún sin segundo consumer. `apps/web` SHALL consumir el read layer extraído vía esos wrappers thin, conservando firma y query keys previos. El pane de movimientos del resumen (que proyecta a `FinancialMovement`, hoy web-only en transactions) queda fuera de este slice hasta que el view-model de movements se extraiga.

#### Scenario: `getCreditCards` es reutilizable desde mobile

- **WHEN** un consumer (web o mobile) necesita los resúmenes de tarjeta de crédito del usuario
- **THEN** invoca `getCreditCards` desde `@grana/cards` pasando su propio cliente de datos y su `today`
- **AND** no importa nada de `apps/web/lib/` ni crea un client server-side

#### Scenario: El read layer de detalle es reutilizable desde mobile

- **WHEN** la ruta de detalle de tarjeta (web o mobile) necesita el detalle de la cuenta, sus períodos, el detalle de un período, las cuotas en curso o las networks
- **THEN** invoca `getCreditCardDetail` / `getCardPeriods` / `getCardPeriodDetail` / `getActiveInstallments` / `getCardNetworks` desde `@grana/cards` pasando su propio client y su `today`
- **AND** no re-implementa esos reads ni sus shapes en `apps/<app>/lib/`

#### Scenario: El view-model de detalle se deriva con una función pura compartida

- **WHEN** una ruta de detalle (web o mobile) ya cargó `cardDetail` + `periods` + `installments`
- **THEN** obtiene el estado de la pantalla invocando `resolveCardDetailState({ cardDetail, periods, installments, todayISO })` de `@grana/cards`
- **AND** recibe un discriminated union (`new-card` / `archived-empty` / `active` con su `CardDetailViewModel`) que ambas plataformas renderizan con su propia JSX
- **AND** ninguna plataforma re-deriva el ciclo `apagar`/`curso`/`prox` ni los días de ciclo/cierre/vencimiento a mano

#### Scenario: El wrapper web preserva la firma y los query keys

- **WHEN** una ruta web que hoy llama un read de tarjeta corre tras la extracción
- **THEN** consume un wrapper en `apps/web/lib/cards/queries.ts` que re-exporta desde `@grana/cards` inyectando `getTodayAR()`
- **AND** la firma pública web no cambia (no aparece `today` en el call site web)
- **AND** los query keys y su política de frescura se conservan

#### Scenario: La lógica pura no se duplica al extraer el slice

- **WHEN** `@grana/cards` deriva el estado de un período, clasifica el ciclo de vida o suma montos
- **THEN** importa esa lógica de `@grana/money-logic` / `@grana/transactions-mutations`
- **AND** no reimplementa `derivePeriodStatus`, `classifyPeriodsLifecycle`, variantes ni aritmética monetaria

#### Scenario: El glue de read acoplado a plataforma queda en la app

- **WHEN** se completa la extracción del read layer de detalle
- **THEN** los wrappers thin que inyectan `getTodayAR()`, la orquestación de reads del Server Component, la revalidación y la JSX siguen en `apps/web/`
- **AND** la extracción no rompe ni cambia el comportamiento de las vistas de `/cards` ni de `/cards/[id]`

### Requirement: La capa de datos del dominio accounts vive en `@grana/accounts`

La capa de datos de cuentas —reads, mutations, tipos y el cálculo de balance— SHALL vivir en el paquete compartido `@grana/accounts`, no en `apps/web/lib/accounts/` ni `apps/web/app/_actions/accounts.ts`. El paquete SHALL exponer los reads (`getAccounts`, `getCashAndBankAccounts`, `getAccountDetail`, `getInstitutions`), las mutations de cuenta y moneda, los tipos del dominio (`Account`, `AccountWithDetails`, `AccountWithBalances`, `Institution`, …) y `computeBalance`.

Las funciones del paquete SHALL ser client-agnósticas: los reads reciben el cliente de datos como primer parámetro; las mutations reciben `{ supabase, userId, input, today }` con el `userId` ya verificado por el caller. El paquete NO SHALL importar `next/*`, declarar `'use server'`, crear un cliente de datos, resolver autenticación, ni invocar `revalidatePath`. `apps/web` SHALL retener el platform shell: las server actions de cuentas son wrappers thin que resuelven `userId` (`getAuthenticatedUserId()`), crean el client, invocan el orquestador del paquete, mapean a `ActionResult` y llaman `revalidateAfterAccountMutation()`.

El resultado de las mutations (`AccountMutationResult`) SHALL ser neutro de plataforma: en caso de error expone `fieldErrors?`, `messageKey?`, `errorCode?` y `reason?`. Los mensajes de error de dominio SHALL viajar como `messageKey` — un path completo del catálogo `@grana/i18n-messages` (p. ej. `accounts.errors.deactivate_last_currency`) — y NO SHALL ser literales pre-traducidos ni el `error.message` crudo de Postgres. `errorCode` SHALL portar el código PG crudo (para mapeos como `23505 → duplicate`) y `reason` SHALL portar un slug estructurado que dispara UX (p. ej. `pending_debt`), independiente del texto. Cada plataforma SHALL resolver el `messageKey` y el `errorCode` con su propio motor de i18n (web vía `next-intl`, mobile vía su helper `useT`) contra el mismo catálogo compartido; el paquete NO SHALL asumir un motor ni un namespace de traducción.

`computeBalance` SHALL vivir en `@grana/accounts`, no en `@grana/money-logic`: está modelado alrededor del tipo `AccountWithDetails`, y money-logic permanece agnóstico de entidades de dominio (opera sobre rows anónimas). `@grana/accounts` compone el piso genérico de money-logic (`calculateTransactionSums`) con data account-shaped encima.

`@grana/accounts` SHALL depender hacia abajo de `@grana/cards` para los resúmenes de tarjeta que `getAccounts` embebe y para el guard de deuda de `archiveAccount` (opción A del análisis de boundary); la composición de balances NO SHALL empujarse al caller.

#### Scenario: Los reads y mutations de accounts son reutilizables desde mobile

- **WHEN** un consumer (web o mobile) necesita listar cuentas, leer el detalle de una, o crear/editar/archivar una cuenta
- **THEN** invoca las funciones de `@grana/accounts` pasando su propio cliente de datos (y, en mutations, el `userId` verificado + `today`)
- **AND** no importa nada de `apps/web/lib/` ni `apps/web/app/_actions/`

#### Scenario: La server action web es un wrapper thin sobre el paquete

- **WHEN** el usuario crea, edita, archiva o elimina una cuenta desde web
- **THEN** la operación ejecuta una server action `'use server'` que resuelve `userId`, crea el client, invoca el orquestador de `@grana/accounts`, mapea a `ActionResult`, y conserva `revalidateAfterAccountMutation()`
- **AND** el comportamiento, los query keys y la invalidación de cache no cambian respecto de antes de la extracción

#### Scenario: Un error de dominio viaja como messageKey neutro

- **WHEN** una mutation de `@grana/accounts` falla por una regla de dominio (p. ej. desactivar la última moneda activa, o eliminar una cuenta con movimientos)
- **THEN** el resultado expone `messageKey` con un path completo del catálogo (`accounts.errors.deactivate_last_currency`, `accounts.errors.delete_has_transactions`)
- **AND** no expone un literal en español ni el `error.message` crudo de Postgres

#### Scenario: Cada plataforma traduce el mismo messageKey con su propio motor

- **WHEN** web y mobile reciben el mismo `AccountMutationResult` con `messageKey: 'accounts.errors.deactivate_non_zero_balance'`
- **THEN** web lo resuelve vía `next-intl` y mobile vía `useT`, ambos contra `@grana/i18n-messages`
- **AND** el texto renderizado en el locale activo es el mismo en ambas plataformas, sin que el paquete traduzca nada

#### Scenario: El texto de error y la semántica de UX viajan por canales distintos

- **WHEN** `archiveAccount` falla porque la tarjeta tiene deuda pendiente
- **THEN** el resultado expone `reason: 'pending_debt'` (slug estructurado que dispara UX) y `messageKey: 'accounts.errors.pending_debt'` (texto a traducir) por separado
- **AND** el consumer puede ramificar comportamiento por `reason` sin parsear el texto

#### Scenario: El refactor del contrato no cambia el output web

- **WHEN** el usuario dispara cualquiera de los flujos de error de cuentas en web después de la migración a `messageKey`
- **THEN** el mensaje mostrado en español es idéntico al que mostraba cuando el paquete devolvía el literal hardcodeado
- **AND** los `reason` slugs, los query keys y la invalidación de cache no cambian

#### Scenario: `computeBalance` no fuerza un acoplamiento hacia money-logic

- **WHEN** se calcula el balance de una cuenta a partir de `initial_balance + Σ transactions`
- **THEN** la función `computeBalance` vive en `@grana/accounts` y consume `calculateTransactionSums` de `@grana/money-logic`
- **AND** `@grana/money-logic` no importa el tipo `AccountWithDetails` ni ninguna entidad del dominio accounts

#### Scenario: `getAccounts` embebe los resúmenes credit vía `@grana/cards`

- **WHEN** un consumer invoca `getAccounts`
- **THEN** el resultado agrupa cash, bank y `credit: CreditCardSummary[]`, obteniendo los resúmenes de tarjeta desde `@grana/cards`
- **AND** la composición de balances no se delega al caller

### Requirement: El read slice account-scoped de transactions vive en `@grana/transactions`

Las query functions de lectura de transactions que el detalle de cuenta consume —la lista de movimientos por cuenta y los reintegros pendientes— SHALL vivir en el paquete compartido `@grana/transactions`, no en `apps/web/lib/`. El paquete SHALL exponer al menos `getAccountMovementsAscending` (historial ascendente en orden de cálculo) y `getPendingReimbursements` (reintegros sin recibir, opcionalmente filtrados por cuenta), más los tipos de su retorno (`Transaction`, `TransactionWithDetails`, `PendingReimbursementVM`).

Además del read slice, el paquete SHALL hospedar la **capa display-VM** de movimientos: el tipo `FinancialMovement` (la unión discriminada que representa una fila de movimiento para render — con sus sub-uniones e ítems `MovementReviewFlag`/`ReimbursementState`/`ReimbursementTarget`), el bridge puro `toMovementViewInput` (que adapta un `FinancialMovement` al `MovementViewInput` de `@grana/money-logic`), y `resolveTone` + el tipo `Tone` (kind + signo → tono). El mapeo a clases Tailwind (`toneToClass`) NO SHALL moverse: es render web y se queda en `apps/web/`; cada plataforma mapea `Tone` a su propio sistema de estilos.

El paquete SHALL además hospedar el **read del feed global de movimientos**, porque el segundo consumer que lo requería —la tab Actividad de mobile— ya existe. Concretamente SHALL exponer: `getGlobalMovementsPage` y `getGlobalMovements` (lectura paginada del feed vía el RPC `get_movements_page`, con el patrón limit+1 lookahead y el mapeo a `FinancialMovement`), el mapper puro `toFinancialMovement` (`TransactionWithDetails` de 8 kinds → `FinancialMovement`) junto con `toInitialBalanceMovement`/`isInitialBalanceMovement`/`INITIAL_BALANCE_ID_PREFIX`, el contrato de filtros `MovementFilters` (más `DEFAULT_MOVEMENTS_LIMIT`/`MAX_MOVEMENTS_LIMIT`/`MOVEMENTS_LIMIT_STEP`, `monthOf`, `shiftMonth`, `movementMatchesText`, `MOVEMENT_TYPE_KEYS` y el re-export de `resolveMonthRange` de `@grana/dashboard`), y `hasAnyTransaction` (para distinguir el empty-state de bienvenida del de mes-vacío). Estos SHALL ser puros (mappers/contrato) o isomórficos (reads que reciben `supabase`), sin `next/*` ni `'use server'`.

Estas funciones SHALL ser client-agnósticas: reciben el cliente de datos como primer parámetro, de modo que web (browser/server client) y mobile (client nativo) puedan reutilizarlas sin cambios. Por ser reads de historial, NO SHALL requerir un parámetro `today`. El paquete NO SHALL importar `next/*`, declarar `'use server'`, crear un cliente de datos, ni invocar `revalidatePath`. La capa display-VM SHALL ser pura (sin I/O, sin JSX) y componer `resolveMovementView` de `@grana/money-logic`, sin duplicarlo.

El cálculo de saldo corriente (`computeRunningBalances`) SHALL seguir viviendo en `@grana/money-logic` (opera sobre rows anónimas en orden de cálculo); `@grana/transactions` provee el read y NO SHALL duplicar ese cálculo — el caller compone read + `computeRunningBalances` + saldos iniciales de la cuenta.

El alcance de esta extracción es **el slice account-scoped** (reads) + el **tipo `FinancialMovement` + sus bridges puros de vista** + el **read del feed global** (feed paginado, mapper de 8 kinds, contrato de filtros). Lo que PUEDE permanecer en `apps/web/lib/transactions/` son las superficies del feed **aún sin segundo consumer**: los reads del breakdown por categoría (`getMonthCategoryBreakdown`, `getMonth{Income,Subcategory}Breakdown`, `hasUsdAccount`), los filter options (`getMovementFilterOptions`), la máquina de estado de filtros acoplada a React web (`filters-state.ts`, `filters-context.tsx`), los pending blocks y la sugerencia de categoría — hasta que un consumer compartido (la barra de filtros / el breakdown de la tab Actividad de mobile) los requiera. El mapper específico de tarjeta (`cardPeriodTransactionToMovement`, `installmentChip`) vive en `@grana/cards` (co-locado con `CardPeriodDetail`), importando `FinancialMovement` del package. `apps/web` SHALL consumir el slice + el feed extraídos vía re-exports thin, conservando la firma pública web y los query keys previos (`accountMovementsAscending`, `accountPendingReimbursements`, y los del feed global).

#### Scenario: `getAccountMovementsAscending` es reutilizable desde mobile

- **WHEN** un consumer (web o mobile) necesita la lista de movimientos de una cuenta para mostrar saldo corriente
- **THEN** invoca `getAccountMovementsAscending` desde `@grana/transactions` pasando su propio cliente de datos y el `accountId`
- **AND** compone el resultado con `computeRunningBalances` de `@grana/money-logic` y los saldos iniciales de la cuenta
- **AND** no importa nada de `apps/web/lib/` ni crea un client server-side

#### Scenario: `getPendingReimbursements` es reutilizable desde mobile

- **WHEN** un consumer necesita los reintegros pendientes de una cuenta
- **THEN** invoca `getPendingReimbursements(supabase, accountId)` desde `@grana/transactions`
- **AND** obtiene los reintegros sin recibir ni cancelar, con la metadata del gasto vinculado stitched

#### Scenario: El tipo `FinancialMovement` y los bridges de vista son reutilizables desde mobile

- **WHEN** un consumer (el pane de movimientos de la tarjeta nativa, la tab Actividad, o web) necesita renderizar filas de movimiento
- **THEN** importa el tipo `FinancialMovement` y `toMovementViewInput` / `resolveTone` desde `@grana/transactions`
- **AND** deriva la vista con `resolveMovementView(toMovementViewInput(m), perspective)` de `@grana/money-logic`
- **AND** no re-declara el tipo `FinancialMovement` ni la lógica de tono en `apps/<app>/lib/`

#### Scenario: El read del feed global es reutilizable desde mobile

- **WHEN** la tab Actividad de mobile necesita el feed paginado de un mes
- **THEN** invoca `getGlobalMovementsPage(supabase, { limit, filters: { month } })` desde `@grana/transactions` pasando su propio cliente de datos
- **AND** obtiene `{ movements, hasMore, nextLimit }` con las filas ya mapeadas a `FinancialMovement` vía `toFinancialMovement`
- **AND** navega el mes con `shiftMonth`/`monthOf` y distingue el empty-state con `hasAnyTransaction`, todos importados del package
- **AND** no importa nada de `apps/web/lib/` ni redeclara el mapper de 8 kinds ni el contrato `MovementFilters`

#### Scenario: El wrapper web preserva la firma y los query keys

- **WHEN** una ruta web que hoy llama `getAccountMovementsAscending`/`getPendingReimbursements`/`getGlobalMovementsPage` corre tras la extracción
- **THEN** consume un re-export en `apps/web/lib/transactions/{queries,movements,filters}.ts` desde `@grana/transactions`
- **AND** la firma pública web no cambia
- **AND** los query keys previos y su política de frescura se conservan
- **AND** el comportamiento de `/activity` es idéntico (mismo RPC, mismo mapper, misma paginación)

#### Scenario: El cálculo de saldo corriente no se duplica al extraer el slice

- **WHEN** el detalle de cuenta calcula el saldo después de cada movimiento
- **THEN** importa `computeRunningBalances` de `@grana/money-logic`
- **AND** `@grana/transactions` no reimplementa ese cálculo

#### Scenario: Las superficies del feed sin segundo consumer siguen web-only

- **WHEN** se completa la extracción del read del feed global
- **THEN** el breakdown por categoría, los filter options, los pending blocks y la sugerencia de categoría siguen en `apps/web/lib/transactions/`, importando el contrato `MovementFilters` y el tipo `FinancialMovement` del package
- **AND** las reglas de los filtros de movimientos ya tienen segundo consumer y viven en `@grana/transactions` (`movement-filters-state.ts`, ver spec `activity`); en web queda solo `filters-state.ts`, que guarda ese estado junto a la página y la preferencia de compartidos
- **AND** la extracción no rompe ni cambia el comportamiento de la ruta `/activity`

### Requirement: Los reads que alimentan un saldo o un agregado monetario son completos por construcción

Un read cuyo resultado alimenta un saldo, un neto o cualquier agregado monetario SHALL ser **completo por construcción**: su corrección NO SHALL depender de que la cantidad de filas quede por debajo de un techo implícito del servidor.

PostgREST aplica un `max-rows` configurado del lado del servidor (en Supabase era 1000 por defecto; la API de datos de Neon tiene su propio tope). Un `.select()` sin cota explícita que supere ese techo se **trunca en silencio**: devuelve `error === null` y menos filas de las que matchean, sin señal alguna para el caller. Un agregado calculado sobre ese resultado es un número plausible pero incorrecto, y el modo de falla es especialmente hostil porque aparece de golpe al cruzar un umbral invisible y sin `ORDER BY` es no determinístico qué filas se pierden.

Por lo tanto, el sistema NO SHALL derivar un saldo de un `.select()` que traiga filas de detalle sin una cota explícita. Un read de este tipo SHALL adoptar una de estas dos formas:

1. **Agregación en Postgres (preferido).** El neto se calcula en SQL vía función RPC `SECURITY INVOKER` y viaja ya agregado (p. ej. neto por cuenta y moneda). El volumen de la respuesta pasa a ser función de la cantidad de cuentas, no de la cantidad de movimientos, y el techo deja de ser alcanzable. Es el mismo contrato que el requirement "Los reads compuestos calientes se implementan como funciones RPC de Postgres".
2. **Paginación explícita y exhaustiva.** Si la agregación debe ocurrir en el cliente, el read SHALL iterar con `.range()` hasta agotar el conjunto y SHALL fijar un `.order()` determinístico, de modo que la completitud sea una propiedad del código y no del tamaño del dataset.

**Corte temporal del saldo.** Los reads que alimentan un saldo actual (`get_account_balance_sums` y equivalentes) SHALL aplicar además el corte `date <= hoy_AR` definido por los specs `accounts` y `transactions`. En SQL, "hoy" SHALL computarse con el timezone financiero explícito — `(now() at time zone 'America/Argentina/Buenos_Aires')::date` — nunca `current_date` a secas (el timezone del servidor de la base es UTC y adelantaría el corte hasta 3 horas). En los espejos TS, `hoy` SHALL inyectarse como parámetro (`todayISO`) por el caller — misma convención "today inyectado" que rige los packages client-agnósticos — sin invocar relojes internamente.

**Corte temporal de las lecturas mensuales.** Los reads que alimentan un agregado del **mes** (serie de balance mensual, desglose por categoría y sus drills, desglose de ingresos) SHALL aplicar el mismo corte, expresado como predicado de la query en vez de en SQL propio: la ventana de fechas SHALL terminar en `min(fin de mes, hoy_AR)` para los reads de caja pura, y el resto SHALL usar el predicado `(status IS NOT NULL OR date <= hoy_AR)`, que preserva la lente devengado de las filas de tarjeta (ver spec `spending-by-category`). El corte SHALL aplicarse **en el servidor** (predicado PostgREST), no filtrando en JS después de traer el mes: angostar la ventana es compatible con "completo por construcción" — truncarla no lo sería.

La regla del corte (qué es una fila de tarjeta, cuál es el predicado, cuál es el "hoy" financiero) SHALL vivir en **un único helper compartido** (`@grana/money-logic`), y cada read SHALL derivarla de ahí en vez de reescribir el predicado a mano. Es el mismo criterio que el universo de "cuenta propia": una regla monetaria replicada a mano en N queries diverge por olvido, y el síntoma es un número plausible y equivocado.

`hoy_AR` SHALL ser el mismo valor para todos los agregados de una misma pantalla: el corte del saldo y el del mes SHALL caer en el mismo día, o la reconciliación entre el Disponible y el neto del mes que exige el spec `dashboard-balance` deja de sostenerse.

Las funciones puras de agregación (`calculateTransactionSums`, `computeRunningBalances`, `buildMonthBalanceSeries`) SHALL permanecer como fuente de verdad de las reglas de signo por tipo de movimiento. Cuando la agregación se implemente en SQL, la migración SHALL replicar esas reglas y un **test de paridad** SHALL alimentar el mismo set de movimientos a la implementación SQL y a la TS verificando que devuelven idéntico resultado, para que las dos no se desincronicen en el tiempo. El set de paridad SHALL incluir filas con `date` futura, verificando que ambas implementaciones las excluyen del neto. `computeRunningBalances` queda **fuera** del corte temporal: el saldo corriente es una proyección cronológica por fila y las filas futuras muestran su saldo proyectado.

Un read paginado destinado a **mostrar** filas (el listado de movimientos) queda fuera de este requirement: su cota es intencional y visible para el usuario. El requirement gobierna los reads cuyo producto es un número.

#### Scenario: El saldo de cuenta no depende del tamaño del ledger

- **WHEN** un usuario tiene un ledger on-ledger que supera el `max-rows` de PostgREST
- **THEN** el saldo de cada cuenta y el Disponible son idénticos a los que daría el mismo ledger por debajo del techo
- **AND** ningún movimiento se pierde silenciosamente del cálculo

#### Scenario: Un select sin cota no puede alimentar un saldo

- **WHEN** un desarrollador inspecciona los reads que alimentan saldos (`getTransactionSums` y equivalentes)
- **THEN** ninguno deriva su resultado de un `.select()` de filas de detalle sin `.range()` exhaustivo ni agregación en SQL
- **AND** los que agregan en el cliente fijan un `.order()` determinístico

#### Scenario: La agregación SQL y la TS dan el mismo número

- **WHEN** se corre el test de paridad con un set de movimientos que cubre todos los tipos (`income`, `expense`, `transfer` de una y de dos patas, `adjustment` signado, `exchange` cross-moneda, `reimbursement` recibido/pendiente/cancelado/en resumen, `settlement` in/out) e incluye filas con `date` futura
- **THEN** la función RPC y `calculateTransactionSums` devuelven el mismo neto por cuenta y moneda
- **AND** las filas con `date` futura no aportan al neto en ninguna de las dos implementaciones
- **AND** el test falla si una de las dos implementaciones cambia sus reglas de signo o su corte temporal sin la otra

#### Scenario: El corte temporal usa el timezone financiero, no el del servidor

- **WHEN** el servidor de base de datos corre en UTC y en `America/Argentina/Buenos_Aires` todavía no cambió el día
- **THEN** el "hoy" del corte en SQL sigue siendo la fecha calendario AR
- **AND** una transacción fechada en el día UTC entrante no entra al saldo antes de tiempo

#### Scenario: El truncado silencioso no vuelve a pasar inadvertido

- **WHEN** un read de saldo recibe exactamente `max-rows` filas
- **THEN** el sistema no asume que el conjunto está completo
- **AND** o bien continúa paginando hasta agotarlo, o bien el número nunca vino de filas de detalle

### Requirement: El universo de "cuenta propia" tiene una única definición normativa

El criterio que define qué cuentas componen el patrimonio disponible del usuario —`type IN ('cash','bank') AND is_active = true`— SHALL tener una única definición normativa, y todo read que dependa de él SHALL derivarlo de esa definición en vez de reconstruirlo a mano.

La definición normativa SHALL vivir **en SQL**, dentro de la(s) función(es) RPC que resuelven el saldo: son las que producen el número, corren bajo RLS y son consumibles por igual desde web y mobile. Los reads que además necesitan las **filas de detalle** (no solo el agregado) SHALL obtener el conjunto de cuentas propias desde ese mismo origen, no replicando el predicado.

La definición NO SHALL centralizarse en un helper de `@grana/accounts`: el grafo de dependencias del monorepo va `@grana/accounts → @grana/cards → @grana/transactions → @grana/dashboard`, de modo que `@grana/dashboard` no puede importar `@grana/accounts` sin introducir un ciclo. Ubicar el criterio en SQL evita el ciclo y sirve a los dos paquetes sin invertir la jerarquía.

La duplicación manual ya produjo una divergencia real: `getMonthBalanceSeries` omitía `is_active` mientras el Hero y los reads de `@grana/accounts` lo aplicaban, de modo que una cuenta archivada aportaba movimientos al neto del mes sin aportar saldo al Disponible. Unificar la definición hace que ese defecto sea imposible por olvido en vez de detectable por auditoría.

#### Scenario: Todos los reads de saldo comparten el mismo universo de cuentas

- **WHEN** un desarrollador inspecciona los reads que alimentan Hero/Disponible, "Dónde está", el listado y el detalle de cuentas, y "Balance del mes"
- **THEN** todos derivan las cuentas propias de la misma definición normativa en SQL
- **AND** ninguno reconstruye a mano el predicado `type` + `is_active`

#### Scenario: La definición compartida no introduce un ciclo de paquetes

- **WHEN** se agrega la definición compartida del universo de cuentas propias
- **THEN** `@grana/dashboard` NO importa `@grana/accounts`
- **AND** el grafo de dependencias del monorepo permanece acíclico

#### Scenario: Archivar una cuenta la saca de las dos lentes a la vez

- **WHEN** el usuario archiva una cuenta `type='bank'` que tiene movimientos
- **THEN** la cuenta desaparece simultáneamente del Disponible y del universo de "Balance del mes"
- **AND** no queda ninguna lente en la que sus movimientos sigan contando

### Requirement: Toda mutación de un catálogo cacheado invalida su query key

Un **catálogo** es una lectura de referencia que muchas pantallas consumen y que el usuario administra desde otra pantalla (categorías con sus subcategorías, cuentas, instituciones). Los catálogos se cachean con `staleTime` largo justamente porque cambian poco; esa política los vuelve incorrectos apenas cambian, salvo que alguien lo avise.

Toda mutación que crea, edita, archiva o elimina una fila de un catálogo SHALL invalidar la query key de ese catálogo en el cliente que la ejecutó, en la misma interacción. La invalidación SHALL ocurrir en **todas** las plataformas que cachean ese catálogo, cada una sobre su propia key.

`revalidatePath` de una server action NO SHALL contarse como invalidación: opera sobre el cache de rutas del servidor y no toca el cache de TanStack en el browser. Una mutación server-action que afecta un catálogo cacheado SHALL invalidar además desde el cliente que la invoca.

La consecuencia observable es que **ninguna pantalla ofrece una fila de catálogo que ya no existe o que el usuario acaba de archivar**. El `staleTime` gobierna cuándo revalidar un catálogo que nadie tocó; no es un plazo de gracia para servir datos que la propia app sabe que cambiaron.

#### Scenario: Archivar una categoría invalida el árbol de categorías

- **WHEN** el usuario archiva una categoría desde Configuración
- **THEN** la mutación invalida la query key del árbol de categorías en el cliente
- **AND** el siguiente consumer que monte —el selector del formulario de movimientos, por ejemplo— lee un árbol sin esa categoría, sin esperar a que venza el `staleTime`

#### Scenario: Eliminar una subcategoría invalida el árbol de categorías

- **WHEN** el usuario elimina definitivamente una subcategoría propia sin uso
- **THEN** la mutación invalida la query key del árbol de categorías
- **AND** ninguna pantalla vuelve a ofrecerla mientras dure la sesión

#### Scenario: El `revalidatePath` de la server action no alcanza

- **WHEN** una mutación de catálogo se implementa como server action con `revalidatePath`
- **THEN** el llamador cliente igualmente invalida la query key del catálogo tras un resultado exitoso
- **AND** una mutación que solo hace `revalidatePath` no cumple este requirement

#### Scenario: Cada plataforma invalida su propia key

- **WHEN** la misma mutación de catálogo existe en web y en mobile sobre query keys distintas
- **THEN** cada plataforma invalida la key con la que cachea ese catálogo
- **AND** ninguna queda sirviendo el catálogo viejo porque la otra sí invalidó

### Requirement: El servidor reusa el pase de datos mientras la sesión sea la misma

El client de datos del servidor (`lib/backend/server.ts`) SHALL reusar el pase que obtuvo para una sesión, en todas las consultas de esa sesión, hasta poco antes de que venza, en lugar de pedirle uno al servicio de sesión en cada consulta. El pase SHALL quedar asociado a la cookie de sesión con la que se obtuvo: una consulta hecha con otra cookie de sesión —otra persona, o la misma después de que una acción cambió la sesión dentro del mismo pedido— MUST NOT usarlo. Lo que se guarde SHALL vivir solo en la memoria del servidor y MUST NOT incluir la cookie en claro.

#### Scenario: Un render con varias consultas pide un solo pase

- **WHEN** el servidor dibuja una página que hace varias consultas para la misma sesión
- **THEN** le pide al servicio de sesión un único pase y todas las consultas lo comparten

#### Scenario: Otra sesión no usa el pase de la anterior

- **WHEN** el servidor ya tiene un pase para una sesión y llega una consulta con otra cookie de sesión
- **THEN** pide un pase nuevo para esa sesión y no usa el anterior
