# Delta de spec — shared

## MODIFIED Requirements

### Requirement: El usuario puede ver el dashboard del hogar

El sistema SHALL ofrecer una pantalla de hogar (home de Compartido) organizada por **mes**, con un navegador de mes (`‹ mes ›`). El navegador **gobierna solo la actividad del mes** (gasto y desglose): la **deuda y la proyección NO dependen del navegador** — son "hoy" (deuda neta a hoy; proyección siempre desde hoy hacia adelante). Para el mes seleccionado, la pantalla SHALL mostrar:

- **Hero "Gasto del hogar · neto":** el **neto protagonista** (`gastaron − reintegros`) en grande, con el bruto y los reintegros como dato secundario al costado. El gasto se cuenta en base **DEVENGADO** (por fecha de compra; cada cuota en su mes), total del hogar (ambas partes). Bimoneda siempre visible (USD subordinado). El hero SHALL mostrar además, en este orden:
  - **La comparación con el mes anterior**, debajo del titular: cuánto más o menos gastó el hogar que el mes previo, en porcentaje entero, sobre el **neto** y en la **moneda del titular**. Cuando el mes previo no tiene gasto, el porcentaje no es calculable y la línea SHALL decir que no hay con qué comparar, nunca un porcentaje inventado ni "0%".
  - **"Quién puso la plata":** un tramo por miembro del hogar, con su monto y su porcentaje, en la **moneda del titular**. El reparto es **NETO** (lo que cada uno pagó menos los reintegros que recibió) y atribuye cada gasto a **quien lo pagó**, no a quien le tocaba. La suma de los tramos SHALL ser exactamente el titular de la card. Un miembro con neto negativo (le reintegraron más de lo que puso) SHALL mostrar su monto con signo y **sin tramo de barra**; los porcentajes se calculan sobre la suma de los netos positivos, de modo que nunca excedan el 100%. La sección SHALL ocultarse cuando no hay nada que repartir en esa moneda.
  - **"En qué gastaron":** el desglose por categoría en ARS y USD con **drill inline conservado** (tocar una categoría despliega sus movimientos sin navegar fuera). La sección SHALL ofrecer, al pie del desglose, el acceso al mes completo en el listado de Movimientos, **deshabilitado y rotulado como pendiente** mientras el listado no sepa filtrar los movimientos del hogar. El rótulo de pendiente SHALL ser texto visible, no un tooltip: en la app nativa no hay hover y un control apagado sin explicación se lee como una falla.
- **Deuda fuera del hero:** la deuda neta por moneda vive en una **franja/tile propia fija en "hoy"** (no en el hero navegable), en lenguaje claro ("le debés a X" / "X te debe" / "están al día"), con accesos a **Saldar** (cuando hay deuda viva) y a **Ver el detalle** (la pantalla de cuenta corriente). El acceso se rotula por la acción, no por el objeto interno. Presentada con `text-expense`/`text-income`, nunca en rojo.
- **Lo que se viene:** tile de proyección (derivada con `asOf` corrido a cada mes), independiente del navegador.
- **Últimos movimientos:** la lista de movimientos compartidos del mes, presentada como **log de gastos** (no como estado de deuda; la deuda ya vive, sin ambigüedad, en la franja de deuda). Cada fila SHALL mostrar dos cifras **fijas e invariantes a quién pagó**: el **total del movimiento como protagonista** (`amount`, en grande), presentado como gasto (`−`, `text-expense`; el reintegro con `+`/`text-income` si recibido); y la **parte propia del usuario como detalle secundario** ("Tu parte: {monto}", en chico, debajo), mostrada solo cuando hubo reparto real (`ownShare ≠ amount`). La fila NO SHALL mostrar rótulos de perspectiva de deuda que cambien de significado según el pagador ("parte de {nombre}"): el detalle secundario es siempre la parte propia. Quién pagó se conserva en el subtítulo ("Pagaste" / "Pagó {nombre}").

El hero contesta **dos preguntas distintas sobre la misma plata** y los rótulos SHALL mantenerlas separadas: "tu parte neta" es **lo que te correspondía**, y "quién puso la plata" es **quién la adelantó**. Que no coincidan no es un error — es exactamente el origen de la deuda que muestra la otra card.

La pantalla SHALL ofrecer el **alta de movimiento** (CTA primary en web; FAB en mobile) y el acceso a **Configuración del hogar** como ícono. Los integrantes NO se muestran en la home.

#### Scenario: El navegador mueve solo la actividad, no la deuda ni la proyección

- **WHEN** el usuario cambia el navegador de mes
- **THEN** cambian el gasto del mes y su desglose
- **AND** la deuda (de hoy) y la proyección (desde hoy) NO cambian

#### Scenario: El neto es protagonista

- **WHEN** el mes tiene gastos y reintegros compartidos
- **THEN** el hero muestra el neto en grande y el bruto/reintegros como dato secundario

#### Scenario: Los tramos de quién puso la plata suman el titular

- **WHEN** en el mes el usuario pagó `$70.000` de gastos compartidos y el otro miembro pagó `$30.000`, sin reintegros
- **THEN** el titular del hero muestra `$100.000`
- **AND** "Quién puso la plata" muestra dos tramos, `$70.000` (70%) y `$30.000` (30%)
- **AND** la suma de los montos de los tramos es exactamente el titular

#### Scenario: El reparto es neto de reintegros

- **WHEN** el usuario pagó `$70.000` y recibió un reintegro de `$20.000` sobre un gasto compartido, y el otro miembro pagó `$30.000`
- **THEN** el titular del hero muestra `$80.000` (neto del hogar)
- **AND** el tramo del usuario muestra `$50.000` y el del otro miembro `$30.000`

#### Scenario: Un neto negativo no dibuja tramo y no desborda los porcentajes

- **WHEN** un miembro recibió más reintegros de los que puso en el mes (su neto es negativo)
- **THEN** su monto se muestra con signo negativo
- **AND** NO se dibuja tramo de barra para ese miembro
- **AND** la suma de los porcentajes mostrados no supera el 100%

#### Scenario: La comparación con el mes anterior

- **WHEN** el neto del hogar del mes seleccionado es `$180.000` y el del mes anterior fue `$150.000`
- **THEN** el hero muestra una línea indicando que el hogar gastó un 20% más que el mes anterior

#### Scenario: El mes anterior sin gasto no inventa un porcentaje

- **WHEN** el mes anterior no tiene gasto compartido y el mes seleccionado sí
- **THEN** la línea de comparación dice que no hay mes anterior con qué comparar
- **AND** NO muestra un porcentaje

#### Scenario: El acceso al mes completo está reservado y se explica

- **WHEN** el usuario ve la sección "En qué gastaron" con gasto en el mes
- **THEN** el acceso al listado completo se muestra deshabilitado
- **AND** se acompaña de un rótulo visible que lo marca como pendiente
- **AND** activarlo no navega a ninguna parte

#### Scenario: El total es protagonista y la parte propia el detalle, invariantes a quién pagó

- **WHEN** un gasto compartido de `$10.000` mitad y mitad se muestra en Últimos movimientos, sin importar si lo pagó el usuario o el otro miembro
- **THEN** el monto protagonista de la fila es el total `−$10.000`, en `text-expense`
- **AND** debajo se muestra "Tu parte: $5.000" como dato secundario
- **AND** NO se muestra el rótulo "parte de {nombre}"

#### Scenario: El reintegro muestra el total como protagonista y la parte propia debajo

- **WHEN** un reintegro recibido de un gasto compartido mitad y mitad, de `$4.000` total, se muestra en Últimos movimientos
- **THEN** el monto protagonista de la fila es el total `+$4.000`, en `text-income`
- **AND** debajo se muestra "Tu parte: $2.000"

#### Scenario: Un movimiento 100% propio no repite la cifra

- **WHEN** un movimiento cuyo reparto deja la parte propia igual al total (`ownShare = amount`) se muestra en Últimos movimientos
- **THEN** la fila muestra el total como protagonista y OCULTA la línea "Tu parte" (sería redundante)

### Requirement: El tab Hogar renderiza el módulo Compartido en la app nativa (mobile)

En `apps/mobile`, el tab **Hogar** SHALL renderizar el módulo Compartido real —no un placeholder ni un `return null`— con los mismos tres estados que la home de web, resueltos por la presencia y composición del hogar del usuario:

1. **Sin hogar:** el formulario de setup inline (crear / unirse con código).
2. **Esperando segundo miembro:** la tarjeta de invitación (generar código, copiar, compartir).
3. **Hogar activo:** el dashboard del hogar (hero de gasto neto con navegador de mes, franja de deuda fija en "hoy", proyección, últimos movimientos), con el alta de movimiento como **FAB** y el acceso a Configuración como ícono.

El comportamiento de dominio de cada estado SHALL cumplir las requirements ya definidas para la home de Compartido; esta requirement fija que el consumidor nativo existe y respeta el chrome mobile: `PageHeader` con chrome visible desde el primer paint (título/acciones presentes, deshabilitados hasta cargar; nunca ocultos tras un skeleton) y `SafeAreaView` con `edges={['top']}`.

El hero nativo SHALL mostrar las mismas secciones y en el mismo orden que la web —neto protagonista, bimoneda, parte propia, **comparación con el mes anterior**, **quién puso la plata** y desglose por categoría— con las mismas reglas de cálculo: reparto **neto** atribuido a quien pagó, tramos que suman el titular, sin tramo para un neto negativo, y porcentajes sobre los netos positivos. El acceso al mes completo SHALL mostrarse deshabilitado con su rótulo visible de pendiente, igual que en web.

#### Scenario: Sin hogar, el tab Hogar muestra el setup

- **WHEN** un usuario sin hogar abre el tab Hogar
- **THEN** ve el formulario de setup (crear / unirse con código)
- **AND** no ve un placeholder ni una pantalla vacía

#### Scenario: Esperando miembro, el tab Hogar muestra la invitación

- **WHEN** un usuario con hogar de un solo miembro abre el tab Hogar
- **THEN** ve la tarjeta de invitación con generar/copiar/compartir código

#### Scenario: Hogar activo, el tab Hogar muestra el dashboard con FAB

- **WHEN** un usuario con hogar de dos miembros abre el tab Hogar
- **THEN** ve el hero de gasto neto con navegador de mes, la franja de deuda a hoy, la proyección y los últimos movimientos del mes
- **AND** el alta de movimiento se ofrece como FAB
- **AND** el header muestra el acceso a Configuración

#### Scenario: El hero nativo muestra las dos lecturas del mes

- **WHEN** el usuario abre el tab Hogar con un hogar activo de dos personas y gasto compartido en el mes
- **THEN** ve el neto del hogar como protagonista
- **AND** ve la comparación con el mes anterior
- **AND** ve "Quién puso la plata" con un tramo por miembro
- **AND** ve el desglose por categoría
