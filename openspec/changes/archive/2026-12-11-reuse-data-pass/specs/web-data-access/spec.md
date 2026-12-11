## ADDED Requirements

### Requirement: El servidor reusa el pase de datos mientras la sesión sea la misma

El client de datos del servidor (`lib/backend/server.ts`) SHALL reusar el pase que obtuvo para una sesión, en todas las consultas de esa sesión, hasta poco antes de que venza, en lugar de pedirle uno al servicio de sesión en cada consulta. El pase SHALL quedar asociado a la cookie de sesión con la que se obtuvo: una consulta hecha con otra cookie de sesión —otra persona, o la misma después de que una acción cambió la sesión dentro del mismo pedido— MUST NOT usarlo. Lo que se guarde SHALL vivir solo en la memoria del servidor y MUST NOT incluir la cookie en claro.

#### Scenario: Un render con varias consultas pide un solo pase

- **WHEN** el servidor dibuja una página que hace varias consultas para la misma sesión
- **THEN** le pide al servicio de sesión un único pase y todas las consultas lo comparten

#### Scenario: Otra sesión no usa el pase de la anterior

- **WHEN** el servidor ya tiene un pase para una sesión y llega una consulta con otra cookie de sesión
- **THEN** pide un pase nuevo para esa sesión y no usa el anterior

## MODIFIED Requirements

### Requirement: Los reads de las rutas web van directo del browser a la API de datos

Las rutas client de `apps/web` SHALL obtener sus datos de lectura consultando la API de datos de la base (PostgREST) directamente desde el browser vía TanStack Query, usando el browser client (`lib/backend/client.ts`). Las server actions NO SHALL usarse como `queryFn` de queries de lectura — quedan reservadas para mutaciones (donde la serialización de React es aceptable) y conservan `revalidatePath` + invalidación TanStack.

El browser client SHALL identificarse ante la API de datos con un pase de corta duración que le pide al propio sitio, y que el sitio entrega a partir de la cookie de sesión. El browser MUST NOT pedir un pase por cada query: SHALL conservar el que tiene hasta poco antes de que venza, y las queries que arrancan juntas SHALL compartir un solo pedido de pase. El pase SHALL ser uno solo para todas las lecturas de la sesión, sin importar qué pantalla ni qué componente las dispare: crear un client por lectura MUST NOT implicar pedir un pase nuevo. El pase conservado MUST NOT sobrevivir a la sesión de la persona a la que se le entregó.

Las query functions de lectura SHALL ser client-agnósticas: reciben el client de datos como primer parámetro (`(db, …)`) en lugar de crearlo internamente, de modo que web (browser client), mobile (client nativo) y cualquier otro consumer puedan reutilizarlas sin cambios.

Los query keys y los `staleTime` por familia centralizados en `lib/query-client.ts` SHALL conservarse al migrar una query de transporte: cambiar el mecanismo de fetch NO SHALL cambiar la identidad de cache ni su política de frescura.

Esta capability define el patrón canónico. Todas las rutas con lecturas client lo siguen: no queda ningún server action de lectura usado como `queryFn` en el repo.

#### Scenario: El mount de /transactions fetchea en paralelo

- **WHEN** el usuario hace un cold-load de `/transactions`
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

#### Scenario: El botón de creación de /transactions/recurring fetchea sus catálogos directo

- **WHEN** el usuario abre `/transactions/recurring` y el botón "Crear recurrencia" carga sus catálogos (accounts y categories)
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
