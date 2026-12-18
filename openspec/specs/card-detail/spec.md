# card-detail Specification

## Purpose
Define la ficha de una tarjeta y de sus resúmenes en web y nativo: el resumen actual y el próximo con sus acciones, los movimientos y las cuotas en curso, qué período se muestra primero, la señal de fechas estimadas, la lista de todos los resúmenes y el detalle de un resumen.

## Requirements

### Requirement: El detalle de tarjeta muestra movimientos del período y cuotas en curso en pestañas

El sistema SHALL ofrecer en el detalle de tarjeta (`/cards/[id]`) dos pestañas: **"Movimientos del período"** y **"Cuotas en curso · N"** (donde N es la cantidad de compras en cuotas activas de la tarjeta).

**Selección de período.** El click en un paso del timeline, en la card "a pagar", en la card "en curso" o en la mini fila "próximo" SHALL cambiar el período mostrado en "Movimientos del período" y volver a esa pestaña. El elemento activo recibe un ring con el acento de la tarjeta. La transición NO usa `scrollIntoView` ni animación de entrada del pane.

**Pane "Movimientos del período".** SHALL listar los movimientos imputados al período seleccionado, agrupados por fecha, reutilizando el componente de fila de movimiento del módulo de transacciones. Cada fila muestra ícono de categoría con tint, comercio/descripción, caption "Categoría › Subcategoría", chips ("Cuota X de Y" y/o "Recurrente"), y el monto (ARS gasto en terracota; USD con su símbolo `US$` delante del número, nunca convertido, sin una etiqueta "USD" extra debajo, que repetía lo que el símbolo ya dice). Cuando el período no tiene consumos, SHALL mostrar el estado vacío "Sin movimientos". El pane SHALL titularse con el **nombre del resumen seleccionado y la cantidad de movimientos entre paréntesis** — «Resumen a pagar (6)», «Resumen en curso (0)», «Próximo resumen (2)» —, sin repetir la palabra «Movimientos», que ya está en la pestaña, ni una segunda línea «N movimientos».

**Pane "Cuotas en curso".** SHALL mostrar una card intro con la cantidad de compras en cuotas y el total restante, y luego una card por compra con: ícono, nombre, sub ("Comprado el X · Categoría"), "cuota actual / total", una fila de dots de progreso (pagadas en acento, próxima en acento atenuado, futuras en gris), y un footer (Por cuota / Restante / Próxima cae). Cuando no hay compras en cuotas activas, SHALL mostrar el estado vacío "Sin compras en cuotas". Las cuotas son ARS-only (`I-CRED-9`).

#### Scenario: Cambiar de período actualiza los movimientos mostrados

- **WHEN** el usuario está viendo los movimientos del resumen "a pagar" y hace click en el paso "En curso" del timeline
- **THEN** el pane "Movimientos del período" pasa a mostrar los movimientos del período en curso
- **AND** la pestaña activa vuelve a ser "Movimientos del período"
- **AND** el paso "En curso" recibe el ring de acento

#### Scenario: Movimiento en cuotas muestra el chip "Cuota X de Y"

- **WHEN** el período seleccionado contiene la cuota 2 de 6 de una compra
- **THEN** la fila del movimiento muestra el chip "Cuota 2 de 6"

#### Scenario: Período sin movimientos muestra el estado vacío

- **WHEN** el período seleccionado no tiene consumos imputados
- **THEN** el pane muestra "Sin movimientos"

#### Scenario: La pestaña de cuotas muestra el contador y el total restante

- **WHEN** la tarjeta tiene 2 compras en cuotas activas con un total restante de `$1.160.000`
- **THEN** la pestaña se titula "Cuotas en curso · 2"
- **AND** el pane muestra una card intro con el total restante `$1.160.000`

#### Scenario: Card de cuota muestra los dots de progreso

- **WHEN** una compra va por la cuota 1 de 3
- **THEN** su card muestra 3 dots: el primero en acento (pagada/actual), el segundo en acento atenuado (próxima), el tercero en gris (futura)
- **AND** el footer muestra "Por cuota", "Restante" y "Próxima cae"

#### Scenario: Tarjeta sin cuotas muestra el estado vacío

- **WHEN** la tarjeta no tiene compras en cuotas activas
- **THEN** la pestaña se titula "Cuotas en curso · 0" y el pane muestra "Sin compras en cuotas"

#### Scenario: El título del pane dice qué resumen es y cuántos movimientos tiene

- **WHEN** el resumen a pagar tiene 6 movimientos y está seleccionado en el timeline
- **THEN** el pane se titula «Resumen a pagar (6)», sin el texto «Movimientos ·» ni «6 movimientos» aparte
- **WHEN** el usuario toca el paso «En curso», que no tiene movimientos
- **THEN** el título pasa a «Resumen en curso (0)» y se muestra el estado vacío

#### Scenario: La card "En curso" no usa el color de la tarjeta en sus textos

- **WHEN** el usuario abre el detalle de una tarjeta Santander (color de marca rojo) cuyo resumen en curso cierra en 2 días
- **THEN** «RESUMEN EN CURSO» y «en 2 días» se muestran en colores neutros, no en rojo
- **AND** el rojo/terracota del detalle queda solo para el resumen a pagar

### Requirement: El sistema muestra una pantalla con todos los resúmenes de una tarjeta

El sistema SHALL renderizar una pantalla `/cards/[id]/periods` que liste todos los `card_periods` de una tarjeta ordenados por `start_date` descendente. El `<h1>` de la pantalla SHALL ser **"Resúmenes"** (a secas), NO "Historial de resúmenes" — la lista incluye períodos pasados, presente y futuros, no solo historial.

Cada item SHALL mostrar el rango de fechas, el monto total de transacciones imputadas, la cantidad de movimientos, y un badge con la variante derivada (futuro / actual / cerrado-esperando-pago / vencido / pagado). El tap en un item SHALL navegar al detalle del período.

#### Scenario: La pantalla se titula "Resúmenes" sin la palabra "historial"

- **WHEN** el usuario navega a `/cards/[id]/periods`
- **THEN** el `<h1>` de la pantalla muestra exactamente "Resúmenes"

#### Scenario: Pantalla de resúmenes muestra cinco períodos en distintos estados

- **WHEN** el usuario abre la pantalla de resúmenes de una tarjeta con un período `paid`, dos `closed`, uno `open` y uno `futuro`
- **THEN** la lista los muestra todos con su badge correspondiente, ordenados por `start_date` desc

#### Scenario: Item de resumen muestra info contextual del pago cuando está pagado

- **WHEN** un item es de estado `paid`
- **THEN** la metadata muestra "Pagado DD-mm · N movimientos"

#### Scenario: El monto total del período usa aritmética decimal

- **WHEN** un período contiene consumos por `$0.10`, `$0.20` y un ajuste visual/total equivalente a `-$0.30`
- **THEN** el total monetario del período se calcula como `0`
- **AND** no quedan residuos binarios visibles ni comparables en la UI

---

### Requirement: El detalle de período muestra movimientos del período e info del pago

El sistema SHALL renderizar una pantalla `/cards/[id]/periods/[periodId]` con: rango de fechas del período, monto total, lista de movimientos imputados ordenados por `date ASC, created_at ASC, id ASC`, información del pago si el período está pagado, y link "Editar fechas" si las fechas son editables según las reglas del requirement de edición.

El **monto total** del resumen SHALL netear los reintegros "en resumen" recibidos (`reimbursement_target='statement'`, `received_at` seteado, `cancelled_at` nulo): `total = Σ consumos − Σ reintegros recibidos`, por moneda. Como los consumos de un período son homogéneos en estado (`pending` mientras el resumen está impago, `paid` una vez pagado), el reintegro descuenta el total que efectivamente se muestra: el **pagado** cuando el período está pagado, el **pendiente** en caso contrario. Un reintegro pendiente o cancelado NO descuenta el total.

La información de pago SHALL listar **todos los débitos** del pago —fecha, cuenta, monto en la moneda de la que salió el dinero y, cuando hubo conversión, la cotización usada—, no solo el primero: un resumen mixto pagado en dos monedas tiene dos.

Cada consumo **pagado** de la lista SHALL mostrar un tilde verde dentro de un círculo pegado a su monto, que se nombra «Pagado» (al pasar el mouse en web y para lectores de pantalla en web y nativo). Un consumo pendiente NO SHALL llevar marca ni una línea de estado: todos los consumos de un resumen comparten estado y la cabecera ya lo dice. Un reintegro NO SHALL llevar el tilde. La app nativa SHALL mostrar el mismo tilde en su lista de movimientos del resumen.

#### Scenario: Detalle de período pagado muestra info del pago

- **WHEN** el usuario abre un período pagado el `2026-05-15` desde la cuenta "Banco Galicia"
- **THEN** la pantalla muestra "Pagado el 15-may desde Banco Galicia"

#### Scenario: El total de un resumen pagado descuenta el reintegro recibido

- **WHEN** el usuario abre un período pagado cuyos consumos suman `$128.841,06` y tiene un reintegro "en resumen" recibido de `$3.155,55`
- **THEN** el monto total del resumen muestra `$125.685,51`, no `$128.841,06`

#### Scenario: Un resumen pagado en dos monedas muestra sus dos débitos

- **WHEN** el usuario abre un período que se pagó con un débito en pesos y otro en dólares
- **THEN** la pantalla lista los dos, cada uno con su cuenta y su monto en su moneda
- **AND** no muestra un total que sume o convierta las dos

#### Scenario: Detalle de período open muestra link "Editar fechas"

- **WHEN** el usuario abre un período `open` con cero transacciones imputadas
- **THEN** la pantalla muestra el link "Editar fechas" activo

#### Scenario: Un consumo pagado lleva el tilde junto al monto

- **WHEN** el usuario abre un resumen pagado
- **THEN** cada consumo muestra un tilde verde al lado de su monto, que se anuncia como «Pagado»
- **AND** la fila no tiene una línea extra con la palabra «Pagado»

#### Scenario: Un consumo pendiente no lleva marca

- **WHEN** el usuario abre un resumen impago
- **THEN** los consumos muestran solo su monto, sin tilde ni la palabra «Pendiente»

#### Scenario: La app nativa muestra el mismo tilde (mobile)

- **WHEN** el usuario abre un resumen pagado en la app nativa
- **THEN** cada consumo muestra el tilde verde junto al monto, con la etiqueta accesible «Pagado»

---

### Requirement: Los períodos estimados se señalizan en el detalle y la edición de la tarjeta

El sistema SHALL señalizar de forma discreta que las fechas de un período son estimadas (`is_estimated=true`) en el timeline de ciclo de vida del detalle de tarjeta y en el drawer de edición (sección fechas del ciclo). La señalización NO SHALL aparecer en el hero de `/cards`, en las cards del wallet ni en el dashboard.

#### Scenario: Timeline marca el período estimado

- **WHEN** el detalle de una tarjeta renderiza el timeline y el período "En curso" o "Próximo" tiene `is_estimated=true`
- **THEN** ese paso muestra una marca discreta de fechas estimadas (p. ej. "cierra ~DD/MM" o un sufijo "estimado")

#### Scenario: El drawer de edición distingue fechas estimadas

- **WHEN** el usuario abre el drawer de edición de una tarjeta cuyo próximo período es estimado
- **THEN** los campos de fechas de ese período indican que son estimadas y que se confirman al pagar el resumen

#### Scenario: Las superficies de lectura no señalizan

- **WHEN** el hero de `/cards` o el dashboard muestran vencimientos provenientes de períodos estimados
- **THEN** los montos y fechas se muestran sin badge ni marca adicional

---

### Requirement: El período activo mostrado en el detalle de tarjeta MUST priorizar la deuda sobre la apertura

Cuando el usuario abre el detalle de una tarjeta, el sistema MUST mostrar el período más urgente como "período activo", siguiendo este orden de prioridad:

1. **Vencido con deuda** (`overdue`, `tx_count > 0`): el período con `due_date < today`, sin pago, con transacciones.
2. **Cerrado esperando pago** (`closed`, `tx_count > 0`): el período con `end_date < today ≤ due_date`, sin pago, con transacciones.
3. **Período abierto actual** (`open`): el período cuyo rango contiene `today`.
4. **Fallback**: el último período no pagado (por `end_date` descendente).

Esta priorización garantiza que, incluso cuando existe un período nuevo y vacío (creado al pagar el anterior), el sistema muestre el período cerrado con deuda pendiente si lo hubiera, y no el período futuro vacío.

#### Scenario: Tarjeta con período closed y período open posterior muestra el closed

- **WHEN** una tarjeta tiene P1 en estado `closed` con 3 transacciones pendientes y P2 en estado `open` con 0 transacciones, y `today` cae dentro del rango de P2
- **THEN** el detalle de la tarjeta muestra P1 como período activo (con CTA "Pagar resumen")
- **AND** P2 aparece en la sección "Próximos resúmenes"

### Requirement: La ruta de detalle de tarjeta nativa (mobile) muestra el overview del ciclo de vida y expone las acciones de escritura

La app mobile SHALL exponer una ruta `/cards/[id]` nativa que renderiza el detalle de una tarjeta de crédito consumiendo el read layer y el builder puro de `@grana/cards` — los reads `getCreditCardDetail` / `getCardPeriods` / `getActiveInstallments` (parametrizados por el client nativo) y `resolveCardDetailState({ cardDetail, periods, installments, todayISO })` — sin re-derivar el view-model ni re-implementar los reads en `apps/mobile/lib/`.

La ruta SHALL renderizar las cuatro ramas del discriminated union que devuelve `resolveCardDetailState`: `not-found` (tarjeta inexistente o no `credit`), `new-card` (sin historial → estado informativo, **con** CTA de registro de primer consumo), `archived-empty` (archivada sin pendientes → estado informativo, con acción **reactivar**), y `active` (overview). El overview activo SHALL mostrar: el timeline del ciclo de vida seleccionable (a pagar / en curso / próximo), el monto a pagar y los días a vencimiento, el total en curso, el próximo cierre, el panel de límite, y — dentro de un control segmentado `[Movimientos | Cuotas]` (default **Movimientos**) — los movimientos del período seleccionado y las cuotas en curso.

La ruta SHALL exponer las acciones de escritura de la tarjeta, cada una especificada en su propio requirement nativo: una acción **Editar** en el header (→ `/cards/[id]/edit`), un **CTA de pago** en el componente "a pagar" (→ el pago del resumen a pagar), un acceso a la **lista de períodos** (→ `/cards/[id]/periods`), el **CTA de registro de primer consumo** en la rama `new-card` (deep-link al alta de movimiento con la tarjeta preseleccionada), y **reactivar** en la rama `archived-empty`. El componente "a pagar" deja de ser display-only: es el disparador del flujo de pago.

La ruta SHALL mostrar el pane de movimientos por período (la pestaña `Movimientos` del segmented): la lista de consumos y reintegros recibidos del período, agrupada por fecha, con el chip "Cuota X de Y" en las filas de cuota. Renderiza consumiendo un `MovementList`/`MovementRow` nativos (acotados a los kinds `expense`/`reimbursement`) sobre `FinancialMovement`s mapeados desde `period.transactions` con `cardPeriodTransactionToMovement` de `@grana/cards`. Las filas del pane SHALL ser **navegables** al detalle nativo del movimiento (`/activity/[txId]`, que ya existe). El detalle de período y el pago viven en las rutas anidadas especificadas por sus propios requirements.

El header chrome (`PageHeader` + back-link) SHALL estar visible desde el primer paint, con placeholder en el título mientras cargan los datos y sin skeleton de pantalla completa. Los componentes de presentación nativos SHALL espejar por nombre y props públicas a los del detalle web, con implementación RN idiomática y sin JSX compartido, consumiendo `CardDetailViewModel` de `@grana/cards`.

#### Scenario: Tocar una tarjeta del wallet abre su detalle nativo

- **WHEN** el usuario toca una tarjeta en el wallet mobile
- **THEN** navega a `/cards/[id]` y la pantalla nativa carga el detalle de esa tarjeta
- **AND** el detalle se deriva invocando `resolveCardDetailState` de `@grana/cards`, sin re-derivar el ciclo `apagar`/`curso`/`prox` a mano

#### Scenario: El detalle activo muestra el overview y las acciones de escritura

- **WHEN** una tarjeta activa con historial se abre en la ruta nativa
- **THEN** la pantalla muestra el timeline del ciclo de vida, el monto a pagar con días a vencimiento, el total en curso, el próximo cierre, el panel de límite y el segmented `[Movimientos | Cuotas]`
- **AND** ofrece la acción Editar en el header, el CTA de pago sobre el componente "a pagar" y el acceso a la lista de períodos

#### Scenario: Tarjeta sin historial ofrece el CTA de registro de primer consumo

- **WHEN** una tarjeta sin consumos (rama `new-card`) se abre en la ruta nativa
- **THEN** la pantalla muestra un estado informativo
- **AND** ofrece el CTA de registro de primer consumo, que abre el alta de movimiento con la tarjeta preseleccionada

#### Scenario: El detalle nativo muestra el pane de movimientos del período en el segmented

- **WHEN** se renderiza el overview activo y el usuario está en la pestaña `Movimientos`
- **THEN** ve los consumos y reintegros recibidos del período seleccionado, agrupados por fecha, con el chip "Cuota X de Y" en las filas de cuota
- **AND** tocar una fila navega al detalle del movimiento (`/activity/[txId]`)
- **AND** al elegir otra pestaña ve las cuotas en curso, y al seleccionar otro período en el timeline el pane muestra los movimientos de ese período

#### Scenario: Período sin movimientos muestra el empty state del pane

- **WHEN** el período seleccionado no tiene consumos
- **THEN** la pestaña `Movimientos` muestra el empty state ("sin movimientos") en vez de una lista

#### Scenario: Id inexistente o cuenta no-credit resuelve a no encontrado

- **WHEN** la ruta nativa recibe un `id` que no corresponde a una tarjeta de crédito del usuario
- **THEN** `resolveCardDetailState` devuelve `kind: 'not-found'` y la pantalla muestra un estado de no encontrado
- **AND** el header chrome permanece visible

### Requirement: La app nativa expone los períodos de una tarjeta y el detalle de un resumen

La app mobile SHALL exponer una ruta `/cards/[id]/periods` que lista todos los resúmenes de una tarjeta (thin consumer de `getCardPeriods`), y una ruta `/cards/[id]/periods/[periodId]` con el detalle de un resumen (thin consumer de `getCardPeriodDetail`). Cada fila de la lista SHALL mostrar el rango de fechas, un pill de estado (`futuro` / `actual` / `cerrado_esperando_pago` / `vencido` / `pagado`), la marca "fechas estimadas" cuando `is_estimated=true`, la línea de vencimiento y el monto ARS (con el total USD subordinado cuando exista).

El detalle de un resumen SHALL mostrar el header (rango, vencimiento, y "Editar fechas" cuando el período no está pagado), el resumen de monto (pagado/pendiente, USD, "Pagado el …" cuando corresponde), la lista de movimientos del período agrupada por fecha (reusando `MovementList`/`MovementRow` nativos sobre `cardPeriodTransactionToMovement`, filas navegables), y un **CTA de pago** cuando `!has_payment && (cerrado_esperando_pago | vencido)` (→ la pantalla de pago). "Editar fechas" SHALL abrir un sheet nativo sobre `updatePeriodDates` con validación de cronología, bloqueado cuando el período siguiente ya está pagado.

#### Scenario: La lista de períodos muestra estado y monto por resumen

- **WHEN** el usuario abre `/cards/[id]/periods`
- **THEN** ve una fila por período con rango de fechas, pill de estado, marca de estimado cuando aplica, vencimiento y monto ARS (+ USD subordinado)

#### Scenario: El detalle de un resumen impago ofrece pagar

- **WHEN** el usuario abre un resumen `cerrado_esperando_pago` o `vencido` sin pago
- **THEN** ve los movimientos del período agrupados por fecha y un CTA de pago
- **AND** tocar una fila de movimiento navega a su detalle

#### Scenario: Editar fechas de un período pagado está bloqueado

- **WHEN** el usuario abre "Editar fechas" pero el período siguiente ya está pagado
- **THEN** el sheet impide guardar y muestra el error correspondiente

### Requirement: El detalle de tarjeta muestra el resumen actual, el próximo y sus acciones

El sistema SHALL renderizar el detalle de una tarjeta (`/cards/[id]`) organizado alrededor del **ciclo de vida del resumen**, derivado con `classifyPeriodsLifecycle(periods, today)` en `{ apagar?, curso, prox }`. NO mezcla los resúmenes: el "a pagar" (cerró y no venció), el "en curso" (abierto) y el "próximo" se muestran como entidades distintas. La estructura, de arriba hacia abajo:

1. **Back link** "‹ Tarjetas".
2. **Header de identidad**: avatar de marca (acento de la tarjeta), nombre y subtítulo banco/emisor. El header NO SHALL mostrar un pill de estado en ningún ancho ni plataforma: el paso resaltado del timeline y la card del resumen que sigue ya dicen en qué estado está la tarjeta. En web `md+` las acciones (Registrar consumo, editar, archivar/eliminar) van a la derecha del header. En **celular** (web bajo `md`) el nombre y el banco SHALL usar todo el ancho que deja el avatar; los íconos de editar y archivar/eliminar SHALL ir a la derecha de la línea del back link, y «Registrar consumo» NO SHALL estar en el header (en ese ancho es el «+» de la barra inferior, ver spec `movement-form`). Ningún texto del header SHALL partirse letra por letra ni quedar tapado por una acción. En la **app nativa** el header es el `PageHeader` navy con el nombre como título y el banco como subtítulo; NO SHALL mostrar la palabra «Editar»: editar se ofrece como un **ícono de lápiz** en el slot de acciones del header (con etiqueta accesible «Editar»), el mismo ícono que usa la web.
3. **Timeline de ciclo de vida** horizontal: pasos `[A pagar] → En curso → Próximo`, cada uno con dot de color (terracota=a pagar, acento=en curso, gris=próximo), label y fecha ("vence DD/MM" / "cierra DD/MM"). El paso "A pagar" SHALL aparecer solo si existe ese resumen. NO SHALL haber un paso "Pagado": no tenía fecha ni se podía tocar, y solo le quitaba ancho a los pasos que importan; los resúmenes pagados se consultan en "Ver todos los resúmenes". Todos los pasos SHALL ser clickeables y seleccionar el período que se muestra abajo. En **celular** (app nativa y web bajo `md`) el timeline SHALL ser también horizontal y **compacto**: una sola franja con los pasos repartidos en el ancho, sin scroll lateral, cada paso con su dot, label y fecha (y la marca de fecha estimada cuando corresponde), y el paso seleccionado resaltado. NO SHALL volver a la lista vertical de un paso por fila: el objetivo es que la card del resumen a pagar (o la de en curso, si no hay a pagar) empiece dentro de la primera pantalla de un teléfono.
4. **Zona de resúmenes**, con la jerarquía puesta en lo que hay que pagar:
   - **Si hay "a pagar"**: una card hero terracota con eyebrow "RESUMEN A PAGAR", monto grande (ARS + USD aparte, nunca sumados), **una sola línea** "Cerró el X · vence el Y · en N días" (o "· vencido hace N días" si ya venció; "vence hoy" el día del vencimiento), con la cuenta regresiva en terracota y en negrita —no un número grande aparte—, y un CTA "Registrar pago" que navega a `/cards/[id]/periods/[periodId]/pay`. Debajo, la card "En curso" subordinada.
   - **Si NO hay "a pagar"**: la card "En curso" pasa a ser el hero (con ring de acento).
   - **Card "En curso"**: eyebrow "RESUMEN EN CURSO" + badge "Sumando consumos" (dot verde con pulso), monto acumulado hasta hoy (incluye las cuotas que caen en ese ciclo), el monto **en cuotas del ciclo** solo cuando lo hay, y **una sola línea** con el cierre: «Cierra DD/MM · en N días» (con «~» y «(estimado)» cuando la fecha es estimada, y «en N días» en negrita). Los textos de esta card (eyebrow y cuenta regresiva) SHALL ir en **colores neutros**, no en el color de la tarjeta: con un banco rojo se leían como una alarma, y en la app el rojo/terracota significa «hay que pagar». El color de la tarjeta queda para el borde de selección y el punto del timeline. La card NO SHALL mostrar la cantidad de movimientos (la lista del período, más abajo, ya la muestra en su título) ni un panel de ciclo con aro o barra de progreso y «día X de N»: se leía como un acertijo, y lo que la persona necesita —cuándo cierra y cuánto falta— ya está en esa línea.
   - **Mini "Próximo"**: fila con borde punteado "PRÓXIMO · cierra X · ya comprometido en cuotas" + monto + chevron, clickeable. Solo en web `md+`: en **celular** (web bajo `md` y app nativa) NO SHALL renderizarse, porque el paso "Próximo" del timeline compacto, a la vista justo arriba, ya da la fecha de cierre y lleva a ese resumen con un toque.
5. **Panel de límite (opcional)**:
   - Si `credit_limit` está cargado: "Límite usado $X de $Y" + "%" + barra (teñida con acento) + "Disponible $Z". El cálculo es ARS-only (Bimoneda + `I-CRED-9`).
   - Si `credit_limit` es `null`: un CTA "Cargá el límite para ver cuánto te queda disponible." + botón "Cargar límite", que abre la edición de la tarjeta: en la web, el panel de edición sobre el detalle; en la app nativa, la pantalla de edición.

El **período por defecto** al entrar SHALL ser "A pagar" si existe; si no, "En curso" (consistente con el requirement de priorización de deuda). El termómetro de tres columnas de la versión anterior se reemplaza por esta organización por ciclo de vida.

El caso `tarjeta_nueva` (sin movimientos ni pagos en ningún período) NO renderiza timeline ni zona de resúmenes: muestra un estado vacío con CTA "Registrar primer consumo". En ese caso el CTA grande sigue siendo el acceso principal al alta.

**Registrar consumo en celular.** En el detalle de una tarjeta **activa**, en celular (web bajo `md` y app nativa), registrar un consumo SHALL ofrecerse desde el «+» de la barra inferior, que abre el alta **sin ninguna cuenta elegida**, igual que en cualquier otra pantalla; la persona elige la tarjeta en el formulario (ver spec `movement-form`). La pantalla NO SHALL renderizar un botón flotante. En web `md+` el acceso sigue siendo el botón «Registrar consumo» del header.

El sistema SHALL mantener un único link "Ver todos los resúmenes →" hacia `/cards/[id]/periods` (sin links duplicados). El footer admin (Detalles, Editar, Archivar/Eliminar/Reactivar) se mantiene al pie.

**Un tocable nunca va dentro de otro.** La card "a pagar" se toca entera para elegir ese resumen, y además lleva el CTA "Registrar pago". El CTA NO SHALL estar anidado dentro del control que elige el resumen: un botón dentro de otro no es válido y el lector de pantalla no llega al de adentro. En la web, la acción de elegir es un botón transparente estirado sobre la card, hermano del contenido, y el CTA queda por encima; en la app nativa, el área que elige el resumen y el CTA son hermanos dentro de la card.

**El foco del teclado se ve.** En la web, las cards "a pagar" y "En curso" y la fila "Próximo" se eligen también con el teclado, y cada una SHALL mostrar una marca de foco visible al llegar con Tab. La marca SHALL ser un contorno (`outline`), no un anillo de sombra: el borde de selección de esas cards es una sombra interna y taparía un anillo.

#### Scenario: Detalle con resumen "a pagar" muestra hero terracota y countdown

- **WHEN** la tarjeta tiene un período `closed` sin pago con `$340.000` ARS, que cerró el `28/05` y vence el `10/06`, y `today='2026-06-01'`
- **THEN** se renderiza una card hero terracota "RESUMEN A PAGAR" con `$340.000`
- **AND** muestra en una sola línea "Cerró el 28/05 · vence el 10/06 · en 9 días", con "en 9 días" en terracota
- **AND** el CTA "Registrar pago" navega a `/cards/[id]/periods/[periodId]/pay`
- **AND** debajo aparece la card "En curso" subordinada

#### Scenario: «Registrar pago» no está dentro del control que elige el resumen

- **WHEN** el lector de pantalla recorre la card "a pagar"
- **THEN** encuentra por separado el control que elige el resumen y el CTA "Registrar pago"
- **AND** tocar la card fuera del CTA elige el resumen, y tocar el CTA lleva al pago

#### Scenario: Llegar con Tab a una card de resumen la marca

- **WHEN** el usuario recorre el detalle de la tarjeta con Tab y llega a la card "En curso", aunque esté seleccionada
- **THEN** la card muestra un contorno de foco visible
- **AND** lo mismo pasa con la card "a pagar" y la fila "Próximo"

#### Scenario: Detalle sin resumen "a pagar" usa "En curso" como hero

- **WHEN** la tarjeta no tiene ningún período `closed`/`overdue` sin pago (todo al día), con un período `open` en curso
- **THEN** la card "En curso" se renderiza como hero (ring de acento), sin card de pago terracota
- **AND** el timeline no muestra el paso "A pagar"

#### Scenario: La card "En curso" muestra el panel de ciclo

- **WHEN** el período en curso cierra el `28/06`, faltan 12 días, y va por el día 18 de un ciclo de 30
- **THEN** la card "En curso" muestra una sola línea «Cierra 28/06 · en 12 días»
- **AND** no muestra aro ni barra de progreso del ciclo, ni «Día 18 de 30"
- **AND** el badge "Sumando consumos" tiene un dot verde con pulso

#### Scenario: ARS y USD se muestran separados en el detalle

- **WHEN** el resumen a pagar tiene `$340.000` ARS y `US$ 150`
- **THEN** el monto ARS se muestra como primario grande y `US$ 150` subordinado y por separado
- **AND** no se muestra ningún total que sume o convierta ARS y USD

#### Scenario: Panel de límite sin límite cargado muestra CTA "Cargar límite"

- **WHEN** la tarjeta tiene `credit_limit=null`
- **THEN** el panel de límite muestra "Cargá el límite para ver cuánto te queda disponible." con un botón "Cargar límite" que abre la edición de la tarjeta (en la web, el panel sobre el detalle, sin cambiar de dirección; en la app, la pantalla de edición)
- **AND** no se renderiza barra de uso ni "Disponible $Z"

#### Scenario: Panel de límite cargado muestra usado, % y disponible

- **WHEN** la tarjeta tiene `credit_limit=$1.000.000` y `$650.000` comprometidos en ARS
- **THEN** el panel muestra "Límite usado $650.000 de $1.000.000", "65%", barra teñida con el acento, y "Disponible $350.000"

#### Scenario: Período por defecto al entrar es "A pagar" si existe

- **WHEN** el usuario abre el detalle de una tarjeta que tiene resumen "a pagar"
- **THEN** el período seleccionado por defecto es "A pagar" y la pestaña activa es "Movimientos del período"

#### Scenario: Tarjeta nueva muestra estado vacío sin timeline

- **WHEN** el usuario abre el detalle de una tarjeta sin movimientos ni pagos en ningún período
- **THEN** la pantalla NO renderiza timeline ni zona de resúmenes
- **AND** muestra un estado vacío con CTA "Registrar primer consumo"

#### Scenario: El header del detalle se lee completo en un teléfono (web)

- **WHEN** el usuario abre en web, en un viewport de 360px, el detalle de la tarjeta "Visa Comafi" del banco "Comafi" con un resumen a pagar
- **THEN** "Visa Comafi" y "Comafi" se leen completos y en horizontal, sin pill de estado en el header
- **AND** los íconos de editar y archivar están a la derecha de "← Tarjetas"
- **AND** el header NO muestra el botón «Registrar consumo»; el alta se ofrece desde el «+» de la barra inferior

#### Scenario: El «+» de la barra abre el alta como en cualquier pantalla

- **WHEN** el usuario, en el celular (web o app), está en el detalle de la tarjeta activa "Visa Comafi", toca el «+» de la barra inferior y elige Escribir
- **THEN** se abre el alta de movimiento sin ninguna cuenta elegida, y puede elegir "Visa Comafi" en el formulario
- **AND** la pantalla no muestra ningún botón flotante

#### Scenario: El ciclo del resumen ocupa una sola franja en el celular

- **WHEN** el usuario abre en un teléfono (web a 360px o app nativa) el detalle de una tarjeta con un resumen ya pagado y los pasos A pagar (vence 09/12), En curso (cierra ~08/12, estimado) y Próximo (cierra ~31/12, estimado)
- **THEN** los tres pasos, sin un paso "Pagado", se ven en una sola franja horizontal, sin scroll lateral, con su fecha y la marca de estimado
- **AND** tocar "En curso" selecciona ese resumen y lo resalta
- **AND** la card "RESUMEN A PAGAR" empieza dentro de la primera pantalla, sin scrollear

#### Scenario: El header nativo del detalle muestra solo nombre, banco y lápiz

- **WHEN** el usuario abre en la app nativa el detalle de "Visa Comafi" con un resumen a pagar
- **THEN** el header navy muestra "Visa Comafi", "Comafi" y un ícono de lápiz
- **AND** NO muestra el pill "A pagar" ni el texto «Editar»
- **AND** tocar el lápiz abre la edición de la tarjeta

#### Scenario: El header del detalle no muestra pill de estado en computadora (web)

- **WHEN** el usuario abre en web, en un viewport de 1280px, el detalle de "Visa Comafi" con un resumen a pagar
- **THEN** el header muestra avatar, "Visa Comafi", "Comafi" y las acciones, sin el pill "A pagar"
- **AND** el estado se lee en el paso "A pagar" resaltado del timeline y en la card "RESUMEN A PAGAR"

#### Scenario: El mini "Próximo" no se repite en el celular

- **WHEN** el usuario abre el detalle de una tarjeta en un teléfono (web a 360px o app nativa)
- **THEN** no se renderiza la fila punteada "PRÓXIMO · cierra X"
- **AND** tocar el paso "Próximo" del timeline muestra ese resumen
- **AND** en web `md+` la fila punteada sigue apareciendo
