## MODIFIED Requirements

### Requirement: El usuario puede ver el detalle de una transacción

El sistema SHALL exponer una pantalla de detalle `/activity/[txId]` para cada movimiento, que muestre toda la información asociada al movimiento (campos según su `kind`), las cuotas hermanas cuando es una compra en cuotas (madre o hija), los reintegros vinculados cuando corresponde, y la regla recurrente que lo generó cuando aplica. La pantalla SHALL respetar el origen de navegación (`?from=account:<id>` o `?from=card:<id>`) para resolver el destino del "Volver".

La **presentación visual** SHALL seguir una **anatomía fija** que se adapta al tipo, con tres bloques:

- **TOPBAR**: a la izquierda un botón "Volver" (ícono `←` + label "Actividad") que resuelve al destino del back; a la derecha las acciones disponibles. En este alcance las acciones son **Editar** (botón sólido navy) y **Eliminar** (icon button, hover en tono peligro), reusando los handlers existentes (`TxActionsMenu`: Editar abre el drawer de edición en contexto; Eliminar abre el `AlertDialog` con copy contextual). En **mobile** la topbar es sticky, las acciones secundarias colapsan en un menú "···" y **Editar** pasa a una **barra fija inferior** full-width (thumb-reach).
- **HERO**: una tarjeta con banda superior tintada por el tono del tipo (`radial-gradient` con `--tone-soft`). Contiene el **ícono de categoría** en un cuadro redondeado tintado (88px desktop / 72px mobile), un **título** (descripción o categoría del movimiento), el **monto grande** tonal (60px desktop / 46px mobile) con el currency symbol más chico y opaco y los decimales según `showCents`, una **línea de contexto** (ej. "Gasto · pago único en efectivo"), y una fila de **chips**: `fecha` · `medio de pago` · `categoría` · `subcategoría`. Para transferencias el hero lleva además un eyebrow "Transferencia interna" sobre el título.
- **GRILLA "de un vistazo"**: tiles en cards blancos (radius ~20px) en **2 columnas desktop / 1 columna mobile** que **cambian por tipo**. El tile **"Peso en el mes"** SHALL ir **siempre al final** (primero el detalle del movimiento, después el contexto del mes).

El color del monto/hero (tone) lo define el **tipo**, seteado con una clase en el contenedor raíz:

- gasto → terracotta (`--terracota`), signo `−` (U+2212).
- ingreso → emerald-deep (`--emerald-deep`), signo `+`.
- transferencia → slate (`--slate`), **sin signo**.

Los **tiles por tipo** SHALL ser:

- **gasto simple**: Pagado con · Detalle (fecha) · Descripción · Peso en el mes.
- **cuotas**: En cuotas (barra de pagadas/restantes + próxima + fin) · Pagado con · Detalle (total + valor cuota) · Descripción · Peso en el mes.
- **compartido**: Te toca pagar (tu parte) · Pagado con · Dividido entre (personas con su parte, **sin** badge de estado de liquidación) · Detalle · Descripción.
- **reintegro**: Resultado neto (pagaste + reintegro = costo neto, con el movimiento vinculado clickeable) · Pagado con · Detalle · Descripción.
- **recurrencia**: Recurrencia (próximo cobro · activa desde · nº de cobros) · Pagado con (acumulado) · Historial de cobros (barras de los últimos 6 meses) · Descripción.
- **ingreso**: Acreditado en · Detalle (origen) · Descripción · Peso del mes (% de ingresos).
- **transferencia**: Movimiento (origen → destino) · callout "no cuenta como gasto ni ingreso" · Detalle · Descripción.

**Reglas de negocio** que la presentación SHALL respetar:

- App de gestión, **NO** opera pagos: NUNCA mostrar número de tarjeta; solo **nombre + tipo** del medio de pago.
- Los movimientos guardan **solo fecha** (sin hora).
- No existe estado "confirmado": el detalle SHALL mostrar un estado **solo cuando informa algo real** — *Reintegrado* (reintegro recibido), *Completada* (transferencia), *Acreditado* (ingreso).
- Las **transferencias no afectan el balance del mes** (no son gasto ni ingreso); el callout lo explicita.
- El campo de texto libre se rotula **"Descripción"** (no "Nota").

La lógica de qué campos mostrar por kind, el manejo de cuotas hermanas, los reembolsos vinculados y el back navigation NO cambia — preserva el comportamiento de datos del componente actual. El **banner de recurrencia** (link a la regla) se mantiene en el layout de la página (`page.tsx`), arriba del hero.

#### Scenario: El detalle se abre y muestra los campos correctos según el kind

- **WHEN** el usuario abre `/activity/[txId]` de un gasto categorizado en una cuenta cash
- **THEN** el detalle muestra el hero con tone gasto (terracotta), monto con signo `−`, ícono de la categoría con bg tintado, título y línea de contexto, y los chips fecha · medio de pago · categoría · subcategoría
- **AND** la grilla muestra los tiles "Pagado con", "Detalle", "Descripción" (si la tiene) y "Peso en el mes" al final
- **AND** el botón "Volver" resuelve al destino que indica `?from=` o, por defecto, a `/activity`

#### Scenario: Compra en cuotas muestra el tile de progreso de cuotas

- **WHEN** el usuario abre el detalle de una compra en cuotas (madre o hija)
- **THEN** el hero muestra la descripción de la compra y el monto total
- **AND** un tile "En cuotas" muestra la barra de cuotas pagadas/restantes, el valor por cuota, la próxima fecha y la fecha de fin
- **AND** un tile "Detalle" muestra el total de la compra y el desglose `n × valor cuota`

#### Scenario: Gasto con reintegro muestra el resultado neto

- **WHEN** el usuario abre el detalle de un gasto con uno o más reintegros recibidos
- **THEN** un tile "Resultado neto" muestra `pagaste` + `reintegro` = `costo neto`
- **AND** lista el/los movimiento(s) de reintegro vinculado(s), clickeable(s) hacia su propio detalle

#### Scenario: Gasto compartido muestra las partes sin estado por persona

- **WHEN** el usuario abre el detalle de un gasto compartido de un hogar de varias personas
- **THEN** un tile "Te toca pagar" muestra la parte propia del usuario
- **AND** un tile "Dividido entre" lista a cada persona con su parte, **sin** badge "Te debe"/"Saldado" (el modelo no guarda el estado de liquidación por transacción)

#### Scenario: La transferencia explicita que no afecta el balance

- **WHEN** el usuario abre el detalle de una transferencia entre cuentas propias
- **THEN** el hero usa tone transferencia (slate) y el monto se muestra **sin signo**
- **AND** un tile "Movimiento" muestra origen → destino y un callout aclara que no cuenta como gasto ni ingreso

#### Scenario: El back navigation respeta el origen

- **WHEN** el usuario abre `/activity/[txId]?from=account:abc-123` y hace click en "Volver"
- **THEN** el sistema navega a `/accounts/abc-123`

#### Scenario: El AlertDialog de eliminar tiene copy contextual

- **WHEN** el usuario elige "Eliminar" en el detalle de una compra en cuotas madre
- **THEN** el AlertDialog muestra el warning de eliminar la compra y todas sus cuotas
- **AND** cuando el movimiento es un pago de resumen, el warning explica que las cuotas del período volverán a pendientes
- **AND** en todos los otros casos, el warning genérico

#### Scenario: Transacción de otro usuario no es accesible

- **WHEN** el usuario intenta acceder directamente a la URL de una transacción que no le pertenece
- **THEN** el sistema retorna `notFound()` (la RLS filtra la fila; la página renderiza 404)

### Requirement: Las acciones del detalle viven en la topbar

El sistema SHALL exponer las acciones del detalle en la **topbar** de la pantalla, no en un kebab, no en un menú "···" y no como botones al pie. **Eliminar** y **Editar** SHALL ser dos icon buttons contiguos a la derecha de la topbar —Eliminar con hover en tono peligro, Editar en sólido navy—, **con la misma disposición en todos los viewports y en las tres superficies** (web escritorio, web en viewport angosto y app nativa). En viewport angosto la topbar es sticky, de modo que las dos acciones quedan a la vista durante todo el scroll. Cada plataforma SHALL adaptar el tratamiento visual a su propio header (la app nativa dibuja los iconos en blanco sobre el `PageHeader` navy); lo que NO SHALL divergir es la disposición: dos iconos, juntos, en la topbar.

Las acciones disponibles dependen de los permisos del usuario y del editable-state del movimiento (igual que hoy): **Editar** abre la edición —en la web, el drawer de edición en contexto; en la app nativa, la pantalla de edición— y SHALL mostrarse solo cuando el movimiento se edita con el formulario: no en una cuota hija (ver el requirement de cuotas), ni en un reintegro (se edita desde su gasto, spec `reimbursements`), ni en una saldada de deuda; **Eliminar** abre el `AlertDialog` con copy contextual (parent / card payment / default). Cuando el movimiento no permite ninguna acción, la topbar deja el slot de acciones vacío.

#### Scenario: Editar y Eliminar están en la topbar, en cualquier viewport

- **WHEN** el sistema renderiza el detalle de un gasto editable y eliminable, en viewport ancho o angosto
- **THEN** la topbar muestra a la derecha dos icon buttons contiguos: "Eliminar" y "Editar"
- **AND** no se renderea ningún menú kebab `⋯` ni menú "···"
- **AND** no se renderea ninguna barra inferior fija con la acción de editar

#### Scenario: En viewport angosto la topbar acompaña el scroll

- **WHEN** el usuario baja por el detalle en viewport angosto (≤600px)
- **THEN** la topbar queda sticky y las dos acciones siguen accesibles sin volver al principio
- **AND** el final de la página no queda tapado por ninguna barra fija

#### Scenario: Editar abre el drawer de edición en contexto

- **WHEN** el usuario toca "Editar" en el detalle de un movimiento, en la web
- **THEN** se abre el drawer de edición en contexto, sin cambiar de dirección

#### Scenario: Un reintegro o una saldada no muestran Editar

- **WHEN** se renderiza el detalle de un reintegro o de una saldada de deuda del hogar, en la web o en la app
- **THEN** la topbar no muestra «Editar»
- **AND** un reintegro se sigue editando desde la edición de su gasto

### Requirement: La app nativa expone el detalle de movimiento `/activity/[txId]`

La app nativa SHALL exponer una pantalla de detalle `/activity/[txId]` para cada movimiento. La pantalla SHALL ser thin consumer de los reads del grafo de la transacción extraídos a `@grana/transactions` (`getTransactionDetail`, `getInstallmentFamily`, `getReimbursementsForExpense`) más el mirror thin de `getMovementSharedInfo` en mobile, y SHALL reusar los VMs/tono compartidos (`toFinancialMovement`, `resolveMovementView`, `Tone`) y las keys `transactions.detail.*` de `@grana/i18n-messages` (cero i18n nuevo).

Los reads del grafo de la transacción SHALL vivir en `@grana/transactions` como isomórficos (`GranaDbClient`), reusando `TRANSACTION_SELECT` / `attachLinkedExpenses` ya compartidos; **web SHALL consumirlos desde el package** (una sola implementación, sin cambio de comportamiento — los tests web siguen verdes). El read mobile SHALL usar el mismo camino que web, con el pase de la sesión y RLS; el detalle es **legible cross-user** (un movimiento compartido lo ven ambos miembros del hogar).

La **presentación** SHALL reflejar la anatomía web con primitivos nativos (no el HTML): un **topbar** (`PageHeader` nativo) con back que resuelve el origen (`?from=account:<id>` / `?from=card:<id>` / feed), un **hero tonal** y una **grilla de tiles** en una columna. El chrome (topbar) SHALL estar visible desde el primer paint (el skeleton de carga NO SHALL taparlo).

El **hero** SHALL mostrar: banda tintada por el **tono del tipo** (gasto → terracotta signo `−`; ingreso → emerald-deep signo `+`; transferencia → slate, sin signo), el **ícono de categoría** en un cuadro tintado, el **monto grande** tonal con el símbolo de moneda opaco y los decimales según `showCents`, una **línea de contexto**, y una fila de **chips** (fecha · medio de pago · categoría · subcategoría). Las transferencias SHALL llevar el eyebrow "Transferencia interna".

Los **tiles core por tipo** SHALL incluir: **medio de pago** (nombre + tipo de cuenta, NUNCA número de tarjeta), **progreso de cuotas** (barra pagadas/restantes + próxima/fin) para compras en cuotas, **flujo de transferencia/cambio** (origen → destino) con el callout "no cuenta como gasto ni ingreso", **reintegro-neto** (pagaste + reintegro = costo neto, con el gasto vinculado **tappable** a su detalle), **reparto compartido** ("Te toca pagar" + "Dividido entre", sin badge de liquidación) y **descripción**. El detalle SHALL mostrar un estado sólo cuando informa algo real (*Reintegrado* / *Completada* / *Acreditado*).

El detalle SHALL exponer las afordancias de **editar** y **borrar** el movimiento, gateadas por permiso: SHALL calcular `canManage` (= el usuario actual es el dueño/pagador), `canEdit` (`canManage` && cuenta resoluble && no es cuota hija && no es un reintegro ni una saldada de deuda, que no se editan con el formulario — un consumo con `status='paid'` **SÍ** es editable: conserva categoría y descripción, ver el requirement "El usuario puede editar una transacción") y `canDelete` (`canManage` && cuenta resoluble && sin `parent_id` && `status !== 'paid'`), con las mismas reglas que el detalle web. Un movimiento compartido pagado por el **otro** miembro SHALL ser legible pero NO editable ni borrable (las acciones se ocultan). La acción **Editar** SHALL navegar a `/activity/[txId]/edit`; la acción **Borrar** SHALL confirmar de forma destructiva antes de ejecutar (ver el requirement de edición/borrado).

Los tiles de **contexto** que requieren reads adicionales — **"Peso en el mes"** (breakdown del mes), **recurrencia** (tile + historial + banner) y **composición de pago de resumen** — quedan **fuera de este alcance**; la pantalla SHALL omitirlos sin romper para esos kinds.

#### Scenario: Tocar una fila abre el detalle

- **WHEN** el usuario toca una fila del feed de un gasto categorizado en una cuenta cash
- **THEN** navega a `/activity/[txId]` y ve el hero con tono gasto (terracotta), monto con signo `−`, ícono de categoría tintado, título, línea de contexto y los chips fecha · medio · categoría · subcategoría
- **AND** la grilla muestra los tiles "Medio de pago" y "Descripción" (si la tiene)
- **AND** el back resuelve al destino que indica `?from=` o, por defecto, al feed

#### Scenario: El detalle de una compra en cuotas muestra el progreso

- **WHEN** el usuario abre el detalle de una compra en cuotas (madre o hija)
- **THEN** ve el tile de progreso de cuotas (barra pagadas/restantes + próxima/fin) y el detalle por cuota
- **AND** los datos salen de `getInstallmentFamily` (extraído a `@grana/transactions`)

#### Scenario: El detalle de un gasto con reintegro muestra el neto y el gasto vinculado

- **WHEN** el usuario abre el detalle de un gasto con un reintegro vinculado
- **THEN** ve el tile reintegro-neto (pagaste + reintegro = costo neto) y el movimiento vinculado
- **AND** tocar el gasto/reintegro vinculado navega a su propio detalle

#### Scenario: El detalle de un gasto compartido muestra el reparto

- **WHEN** el usuario abre el detalle de un gasto compartido de un hogar de dos miembros
- **THEN** ve el tile de reparto ("Te toca pagar" + "Dividido entre" con la parte de cada uno)
- **AND** el detalle es legible aunque el movimiento lo haya pagado el otro miembro

#### Scenario: Los tiles de contexto diferidos no rompen la pantalla

- **WHEN** el usuario abre el detalle de un movimiento generado por una recurrencia (o de un pago de resumen)
- **THEN** la pantalla renderiza el hero y los tiles core sin el tile de recurrencia / composición / peso-en-el-mes
- **AND** no muestra un estado de error por los tiles diferidos

#### Scenario: El topbar del detalle está visible desde el primer paint

- **WHEN** la pantalla `/activity/[txId]` hace cold-load y aún resuelve el read del detalle
- **THEN** el `PageHeader` (back + título) ya está presente
- **AND** la carga no se cubre con un skeleton que tape el topbar

#### Scenario: El detalle ofrece editar y borrar sólo al dueño

- **WHEN** el usuario abre el detalle de un movimiento propio, cash/bank y no pagado
- **THEN** ve las acciones **Editar** y **Borrar** en el topbar
- **AND** un movimiento compartido pagado por el otro miembro (o un consumo pagado, o una cuota hija) NO ofrece esas acciones
