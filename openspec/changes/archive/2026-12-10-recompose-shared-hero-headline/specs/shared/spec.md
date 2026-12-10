# shared — delta

## MODIFIED Requirements

### Requirement: El usuario puede ver el dashboard del hogar

El sistema SHALL ofrecer una pantalla de hogar (home de Compartido) organizada por **mes**, con un navegador de mes (`‹ mes ›`). El navegador **gobierna solo la actividad del mes** (gasto y desglose): la **deuda y la proyección NO dependen del navegador** — son "hoy" (deuda neta a hoy; proyección siempre desde hoy hacia adelante). Para el mes seleccionado, la pantalla SHALL mostrar:

- **Hero "Gasto del hogar · neto":** el **neto protagonista** (`gastaron − reintegros`) en grande, con el bruto y los reintegros como dato secundario al costado. El gasto se cuenta en base **DEVENGADO** (por fecha de compra; cada cuota en su mes), total del hogar (ambas partes). El **título es el nombre de la card y NO SHALL compartir su fila con ninguna cifra**: ocupa el renglón completo y entra en una línea. **Bimoneda** (USD subordinado): el neto en dólares SHALL mostrarse **debajo del titular en pesos** y con la misma presentación que la card principal de Inicio — pill de moneda más monto, **sin palabra que lo califique** —, y solo cuando el mes tuvo actividad en dólares: un `USD $0,00` permanente es una afirmación sobre nada que le roba el renglón al titular. El hero SHALL mostrar además:
  - **La comparación con el mes anterior**, **al costado del titular**: cuánto más o menos gastó el hogar que el mes previo, en porcentaje entero, sobre el **neto** y en la **moneda del titular**. La dirección SHALL comunicarse con una **flecha** — hacia arriba cuando gastó más, hacia abajo cuando gastó menos — en lugar de las palabras "más" y "menos", y el bloque SHALL exponer la **frase completa como texto accesible**, porque una flecha sola no la lee un lector de pantalla. Cuando el mes previo no tiene gasto, el porcentaje no es calculable y la línea SHALL decir que no hay con qué comparar, nunca un porcentaje inventado ni "0%".
  - **"Quién puso la plata":** un tramo por miembro del hogar, con su monto y su porcentaje, en la **moneda del titular**. El reparto es **NETO** (lo que cada uno pagó menos los reintegros que recibió) y atribuye cada gasto a **quien lo pagó**, no a quien le tocaba. La suma de los tramos SHALL ser exactamente el titular de la card. Un miembro con neto negativo (le reintegraron más de lo que puso) SHALL mostrar su monto con signo y **sin tramo de barra**; los porcentajes se calculan sobre la suma de los netos positivos, de modo que nunca excedan el 100%. La sección SHALL ocultarse cuando no hay nada que repartir en esa moneda.
  - **"En qué gastaron":** el desglose por categoría en ARS y USD con **drill inline conservado** (tocar una categoría despliega sus movimientos sin navegar fuera). La sección SHALL ofrecer, al pie del desglose, el acceso al mes completo en el listado de Movimientos, **deshabilitado y rotulado como pendiente** mientras el listado no sepa filtrar los movimientos del hogar. El rótulo de pendiente SHALL ser texto visible, no un tooltip: en la app nativa no hay hover y un control apagado sin explicación se lee como una falla.
- **Deuda fuera del hero:** la deuda neta por moneda vive en una **franja/tile propia fija en "hoy"** (no en el hero navegable), en lenguaje claro ("le debés a X" / "X te debe" / "están al día"), con accesos a **Saldar** (cuando hay deuda viva) y a **Ver el detalle** (la pantalla de cuenta corriente). El acceso se rotula por la acción, no por el objeto interno. Presentada con `text-expense`/`text-income`, nunca en rojo.
- **Lo que se viene:** tile de proyección (derivada con `asOf` corrido a cada mes), independiente del navegador.
- **Últimos movimientos:** la lista de movimientos compartidos del mes, presentada como **log de gastos** (no como estado de deuda; la deuda ya vive, sin ambigüedad, en la franja de deuda). Cada fila SHALL mostrar dos cifras **fijas e invariantes a quién pagó**: el **total del movimiento como protagonista** (`amount`, en grande), presentado como gasto (`−`, `text-expense`; el reintegro con `+`/`text-income` si recibido); y la **parte propia del usuario como detalle secundario** ("Tu parte: {monto}", en chico, debajo), mostrada solo cuando hubo reparto real (`ownShare ≠ amount`). La fila NO SHALL mostrar rótulos de perspectiva de deuda que cambien de significado según el pagador ("parte de {nombre}"): el detalle secundario es siempre la parte propia. Quién pagó se conserva en el subtítulo ("Pagaste" / "Pagó {nombre}").

La cabecera del hero SHALL agrupar **las dos cifras a un lado** (el neto en pesos y, debajo, el neto en dólares: la misma pregunta en dos monedas) y **los dos calificadores al otro** (la comparación con el mes anterior y, debajo, el bruto y los reintegros: de qué se compone el neto). El título no es ninguna de las dos cosas y por eso no comparte fila con ellas.

El hero contesta **dos preguntas distintas sobre la misma plata** y los rótulos SHALL mantenerlas separadas: "tu parte neta" es **lo que te correspondía**, y "quién puso la plata" es **quién la adelantó**. Que no coincidan no es un error — es exactamente el origen de la deuda que muestra la otra card.

La pantalla SHALL ofrecer el **alta de movimiento** (CTA primary en web; FAB en mobile) y el acceso a **Configuración del hogar** como ícono. Los integrantes NO se muestran en la home.

#### Scenario: El navegador mueve solo la actividad, no la deuda ni la proyección

- **WHEN** el usuario cambia el navegador de mes
- **THEN** cambian el gasto del mes y su desglose
- **AND** la deuda (de hoy) y la proyección (desde hoy) NO cambian

#### Scenario: El neto es protagonista

- **WHEN** el mes tiene gastos y reintegros compartidos
- **THEN** el hero muestra el neto en grande y el bruto/reintegros como dato secundario

#### Scenario: El título de la card no compite con ninguna cifra

- **WHEN** la pantalla se ve a ancho de teléfono
- **THEN** el título de la card ocupa su fila completa y entra en una línea
- **AND** ninguna cifra comparte esa fila

#### Scenario: El neto en dólares se presenta como en la card de Inicio

- **WHEN** el mes tuvo gasto o reintegro compartido en dólares
- **THEN** el neto en USD se muestra debajo del titular en pesos, con la pill de moneda y el monto
- **AND** NO se acompaña de ninguna palabra que lo califique

#### Scenario: Un mes sin dólares no muestra la línea de dólares

- **WHEN** el mes no tuvo ningún gasto ni reintegro compartido en dólares
- **THEN** el hero NO muestra la línea de USD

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
- **THEN** el hero muestra, al costado del titular, una flecha hacia arriba y `20%`
- **AND** NO usa las palabras "más" ni "menos" para indicar la dirección
- **AND** el bloque expone a un lector de pantalla la frase completa ("20% más que en {mes}")

#### Scenario: El mes anterior sin gasto no inventa un porcentaje

- **WHEN** el mes anterior no tiene gasto compartido y el mes seleccionado sí
- **THEN** la línea de comparación dice que no hay mes anterior con qué comparar
- **AND** NO muestra un porcentaje
- **AND** NO muestra flecha, que indicaría una dirección que no existe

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
