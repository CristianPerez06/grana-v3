# movement-detail Specification

## Purpose
Define la ficha de un movimiento en web y nativo: el hero con el monto, las acciones disponibles, los grupos de metadatos, las cuotas hermanas de una compra en cuotas y la pedagogía en contexto sobre tarjetas y reintegros pendientes.

## Requirements

### Requirement: El usuario puede ver el detalle de una transacción

El sistema SHALL exponer una pantalla de detalle `/activity/[txId]` para cada movimiento, que muestre toda la información asociada al movimiento (campos según su `kind`), las cuotas hermanas cuando es una compra en cuotas (madre o hija), los reintegros vinculados cuando corresponde, y la regla recurrente que lo generó cuando aplica. La pantalla SHALL respetar el origen de navegación (`?from=account:<id>` o `?from=card:<id>`) para resolver el destino del "Volver".

La **presentación visual** SHALL seguir una **anatomía fija** que se adapta al tipo, con tres bloques:

- **TOPBAR**: a la izquierda un link "Volver" (flecha + label "Actividad") que resuelve al destino del back (ver el requirement "El back del detalle muestra una flecha con texto, no un ícono solo (web)"); a la derecha las acciones disponibles, **Eliminar** y **Editar**, como dos icon buttons contiguos con la misma disposición en todos los viewports (ver el requirement "Las acciones del detalle viven en la topbar"): Editar abre el drawer de edición en contexto; Eliminar abre el `AlertDialog` con copy contextual. En viewport angosto la topbar es sticky.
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

#### Scenario: Un gasto con su reintegro cancelado no lo muestra como esperado

- **WHEN** el usuario abre, en web o en la app nativa, el detalle de un gasto cuyo único reintegro fue cancelado
- **THEN** el estado del gasto dice «Reintegro cancelado», no «Reintegro esperado»
- **AND** con un reintegro recibido el estado dice *Reintegrado*, y sin ninguno recibido pero alguno pendiente dice «Reintegro esperado»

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

### Requirement: El detalle del movimiento usa un hero editorial centrado con el monto como protagonista

El sistema SHALL renderizar el hero del detalle de un movimiento como una **tarjeta con banda tintada por tono**, centrada, con la siguiente anatomía:

- Una **banda superior** con `radial-gradient` derivado del tono del tipo (gasto/ingreso/transferencia) sobre fondo blanco.
- Un **ícono de categoría** en un cuadro redondeado tintado (`--tone-soft`) de 88×88 px (desktop) / 72×72 px (mobile), con sombra suave. Para movimientos categorizables usa el emoji de la categoría; para movimientos de estructura (transfer, exchange, adjustment, card_payment) usa un ícono lucide acorde al kind.
- El **monto display** debajo del ícono, tipografía editorial 60px (desktop) / 46px (mobile) font-bold, en el color del tono (`--tone`):
  - terracotta (gasto) con signo `−`.
  - emerald-deep (ingreso) con signo `+`.
  - slate (transferencia) **sin signo**.
- El **currency symbol** SHALL renderearse a la izquierda del entero, más chico (~50% del display) y opaco (~0.6). Los **decimales** SHALL respetar la preferencia `showCents` del usuario.
- Para transferencias, un **eyebrow** uppercase ("Transferencia interna") SHALL ir sobre el título.
- Debajo del monto, una **línea de contexto** (`hero-flow`) que describe el tipo en lenguaje funcional (ej. "Gasto · pago único en efectivo", "Ingreso de ACME S.A.", "Movimiento entre tus cuentas").
- Una fila de **chips** (`hero-chips`) separada por un borde superior: `fecha`, `medio de pago` (chip tonal), `categoría`, `subcategoría`. Estados reales (Reintegro acreditado, etc.) pueden aparecer como un chip de color cuando informan algo.

A diferencia del hero anterior, el nuevo hero **SÍ** lleva chips de contexto (fecha · medio · categoría · subcategoría) debajo del monto; el tipo se comunica con el tono, el ícono y la línea de contexto, no con pills de "tipo" sobre el monto.

#### Scenario: El hero usa el tono y signo correctos por tipo

- **WHEN** el sistema renderiza el detalle de un gasto cash de $4.200,50 en ARS
- **THEN** el hero muestra el monto como `−$ 4.200,50` en color terracotta, con el símbolo de moneda más chico y opaco
- **AND** debajo aparecen la línea de contexto y los chips de fecha · medio de pago · categoría · subcategoría

#### Scenario: El hero de una transferencia no muestra signo

- **WHEN** el sistema renderiza el detalle de una transferencia interna
- **THEN** el monto se muestra en slate **sin** signo `+` ni `−`
- **AND** un eyebrow "Transferencia interna" aparece sobre el título

#### Scenario: El hero muestra los chips de contexto

- **WHEN** el sistema renderiza el detalle de un gasto categorizado con subcategoría
- **THEN** la fila de chips incluye la fecha, el medio de pago, la categoría y la subcategoría
- **AND** el chip del medio de pago NO muestra ningún número de tarjeta, solo el nombre del medio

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

### Requirement: Una cuota individual es inmutable; el monto de una compra en cuotas se edita solo desde la madre

Una compra en cuotas se modela como una transacción **madre** (`is_parent=true`, off-ledger, `account_id=NULL`) y N **cuotas hijas** (`parent_id` apuntando a la madre). El monto, la fecha y la categoría de la compra son propiedad de la madre: editar una cuota hija en forma aislada descuadraría la familia (las N cuotas + la madre dejarían de sumar el total). Por eso el sistema SHALL tratar a cada cuota hija como **inmutable** y canalizar toda edición a través de la madre.

- El detalle de una **cuota hija** SHALL NOT ofrecer las acciones "Editar" ni "Eliminar". En su lugar SHALL mostrar una nota que indique que es una cuota y que el monto se edita desde la compra original, con un link al detalle de la madre (`/activity/[parentId]`).
- El form de edición SHALL marcar todos los campos de una cuota hija como no editables (`getEditableFields` con `isInstallmentChild`).
- El server action de actualización de un movimiento (`updateTransaction`) SHALL rechazar cualquier cambio de monto o fecha sobre una fila con `parent_id` no nulo (defensa en profundidad, en paralelo al guard que ya impide eliminar una cuota suelta).
- La edición del **total** se hace desde la madre (`updateInstallmentParent`): cambiar el monto SHALL re-repartir el nuevo total entre las cuotas (residuo en la primera). Si **alguna** cuota ya está pagada (`status='paid'`), el sistema SHALL rechazar el cambio de monto (categoría y descripción siguen editables y se propagan a las cuotas).

#### Scenario: El detalle de una cuota no ofrece editar ni eliminar

- **WHEN** el usuario abre el detalle de una cuota hija (`parent_id` no nulo) desde un resumen o el listado
- **THEN** la topbar no muestra "Editar" ni "Eliminar"
- **AND** aparece una nota "Esta es una cuota. El monto se edita desde la compra original" con un link "Ir a la compra original" hacia el detalle de la madre

#### Scenario: Intentar editar el monto de una cuota vía API es rechazado

- **WHEN** una llamada a `updateTransaction` envía un nuevo `amount` o `date` para una fila con `parent_id` no nulo
- **THEN** la action retorna un error indicando que el monto de una compra en cuotas se edita desde la compra original, no desde cada cuota
- **AND** no se persiste ningún cambio

#### Scenario: Editar el total desde la madre re-reparte las cuotas

- **WHEN** el usuario edita el monto total en el detalle de la madre y ninguna cuota está pagada
- **THEN** el nuevo total se re-reparte entre las N cuotas (con el residuo en la primera)

#### Scenario: La madre con una cuota pagada bloquea el cambio de monto

- **WHEN** el usuario intenta cambiar el monto total de una compra en cuotas que tiene al menos una cuota en estado `paid`
- **THEN** el sistema rechaza el cambio de monto (la categoría y la descripción sí se pueden editar y se propagan a las cuotas)

### Requirement: Los metadatos del detalle se agrupan en DetailGroups con eyebrow caps y filas

El sistema SHALL agrupar los metadatos del detalle en componentes `TxDetailGroup`: cards blancos con border de 1px y border-radius ~18px, opcionalmente precedidos por un **eyebrow caps uppercase** de 10.5px font-bold tracked (~0.6px) y color text-soft, que actúa como header del group (ej. "DETALLES", "TARJETA", "CUOTAS", "REINTEGROS").

Dentro del group, cada fila SHALL ser un `TxDetailRow`:

- A la izquierda, un **ícono cuadrado redondeado** de 32×32 px con `border-radius: 10px`, fondo `bg-muted`, ícono lucide pequeño en `text-text-soft`.
- En el centro, un bloque vertical: el **label** uppercase 10.5px font-bold con tracking abierto + el **value** 13.5px font-semibold navy debajo (o un `valueNode` custom cuando el value es más complejo: un Link, un chip, etc.).
- Las filas se separan por **border-bottom 1px** color border-soft. La última fila NO SHALL tener border-bottom.

#### Scenario: El detalle muestra un DetailGroup "Detalles" con las filas correctas

- **WHEN** el sistema renderiza el detalle de un gasto cash
- **THEN** un `TxDetailGroup` con eyebrow "DETALLES" aparece debajo del hero
- **AND** contiene filas para fecha (ícono Calendar), cuenta (ícono Wallet), categoría (ícono Tag), y subcategoría si la tiene

#### Scenario: Cada fila tiene su ícono, label y value

- **WHEN** el sistema renderiza una fila para "Fecha"
- **THEN** la fila muestra un ícono Calendar 32×32 con bg-muted a la izquierda
- **AND** label "FECHA" en uppercase caps + value "Martes, 27 de mayo" debajo

### Requirement: Las cuotas hermanas se renderean con numeración circular y chip de estado por cuota

Cuando el movimiento del detalle es una compra en cuotas (madre o hija de cuotas), el sistema SHALL renderizar un `TxDetailGroup` con la lista de todas las cuotas hermanas usando un layout variant del `TxDetailRow`:

- A la izquierda, un **número circular** 28×28 px con `border-radius: 9999px`, color de fondo según el estado de la cuota:
  - `pending` (próxima a vencer del período activo) → `bg-warning-soft text-warning-deep`.
  - `paid` (ya pagada) → `bg-income/14 text-income`.
  - Otra (futura lejana) → `bg-muted text-text-muted`.
- En el centro, **descripción de la cuota** ("Cuota 1 de 3", "Cuota 2 de 3", etc.) en 14px font-semibold navy + **caption** del período al que pertenece la cuota debajo (12px text-soft).
- A la derecha, un **chip de estado** ("Pendiente" / "Pagada") seguido del **monto** de la cuota.

Una hija navegable: al hacer click en una fila de cuota (que no es la actual), el sistema navega al detalle de esa cuota.

#### Scenario: La tabla de cuotas usa numeración circular según estado

- **WHEN** el sistema renderiza el detalle de la madre de una compra en 3 cuotas, donde la primera está pendiente y las otras dos en estado neutro
- **THEN** la primera fila tiene un círculo "1" con bg warning-soft y text warning-deep
- **AND** las filas 2 y 3 tienen círculos con bg muted

#### Scenario: Una cuota hija click navega a su detalle

- **WHEN** el usuario está en el detalle de la madre y hace click en la fila de la cuota 2
- **THEN** el sistema navega a `/activity/[txId-de-la-cuota-2]` preservando el `from` si corresponde

### Requirement: El back del detalle muestra una flecha con texto, no un ícono solo (web)

El sistema SHALL renderizar el back de la topbar del detalle como un link con una **flecha** seguida del texto **"Actividad"** (`transactions.back_label`), en el slot izquierdo de la topbar. El destino del back se sigue resolviendo por `?from=` query param (account:<id>, card:<id>, o `/activity` por defecto).

Razón: el back de solo ícono que se había elegido antes quedó revertido en favor de la consistencia con el resto de la app (spec `page-header`), y la web muestra la flecha con el texto.

#### Scenario: El back muestra la flecha y el texto

- **WHEN** el sistema renderiza la topbar del detalle
- **THEN** a la izquierda aparece un link con una flecha y el texto "Actividad"

#### Scenario: El back lleva al destino del `from` query param

- **WHEN** la URL es `/activity/[txId]?from=account:abc` y el usuario hace click en el back
- **THEN** el sistema navega a `/accounts/abc`
- **AND** cuando `?from=card:xyz`, navega a `/cards/xyz`
- **AND** cuando no hay `?from=`, navega a `/activity`

### Requirement: El detalle ofrece pedagogía in-context sobre off-ledger y reintegros pendientes

El detalle del movimiento SHALL renderizar **copy contextual corto** debajo del hero, según el `kind` y el estado del movimiento, explicando al usuario qué pasa con el impacto contable. La copy SHALL ser editorial cálida y breve (máximo 2-3 líneas), reusable del namespace i18n. NO SHALL ser un formulario, banner accionable, ni alerta intrusiva — es texto explicativo, en color muted o slate suave, ubicado entre el `TxHero` y el primer `TxDetailGroup`.

Variantes obligatorias:

- **Consumo o cuota de tarjeta no pagada** (`account.type='credit'` y el período aún no fue pagado): texto similar a "Este consumo no afecta tu disponible hasta que pagues el resumen del `{período}`." donde `{período}` se reemplaza con el rango del período del consumo.
- **Cuota hija ya pagada** (status=`paid`): texto similar a "Esta cuota ya está incluida en el resumen del `{período}` que pagaste." Se omite cuando la cuota es la primera o única.
- **Pago de resumen de tarjeta** (`card_payment`): texto similar a "Con este pago, las cuotas del período `{período}` quedaron en estado pagado." Aclara la conexión entre el pago cash y las cuotas tarjeta.
- **Reintegro pendiente** (`type='reimbursement'` con `received_at IS NULL` y `cancelled_at IS NULL`): texto similar a "Esperás que te lo devuelvan. Cuando llegue, marcalo como recibido y se va a sumar a tu disponible." Aclara que el monto no entra a balance hasta confirmar.
- **Reintegro cancelado** (`cancelled_at IS NOT NULL`): texto similar a "Marcaste este reintegro como cancelado, así que no cuenta en tus saldos." Aclara que ya no impacta ningún número. NO SHALL prometer que se puede reabrir: cancelar es definitivo (spec `reimbursements`).

Los otros kinds (income cash, expense cash, transfer, exchange, adjustment, reimbursement recibido) NO requieren copy in-context — su impacto contable es directo y no necesita explicación.

Las copys SHALL vivir bajo `transactions.detail.context.*` para que se traduzcan al inglés y futuro mobile las reuse.

Razón: ninguna de las apps relevadas (YNAB, Mobills, Mint, Spendee, Copilot Money, Monarch Money) modela explícitamente el off-ledger ni el estado "esperado vs hecho" de los reintegros. Es un diferenciador propio de grana, que encaja con el tono editorial ("sugiere y enseña, no condena") sin agregar features funcionales nuevas — solo presentación + copy. La fricción común en otras apps ("¿por qué este consumo de tarjeta no bajó mi saldo?") se preempts directamente desde el detalle.

#### Scenario: Un consumo de tarjeta no pagado muestra copy off-ledger

- **WHEN** el usuario abre el detalle de un consumo o cuota hija con `account.type='credit'` y `status='pending'`
- **THEN** debajo del `TxHero`, antes del primer `TxDetailGroup`, aparece un párrafo corto en color muted con copy "Este consumo no afecta tu disponible hasta que pagues el resumen del `{período}`."
- **AND** la copy NO es un banner accionable ni una alerta — es texto explicativo

#### Scenario: Un reintegro pendiente muestra copy editorial

- **WHEN** el usuario abre el detalle de un reintegro con `received_at IS NULL`
- **THEN** debajo del `TxHero` aparece un párrafo corto editorial: "Esperás que te lo devuelvan. Cuando llegue, marcalo como recibido y se va a sumar a tu disponible."

#### Scenario: Un reintegro cancelado no promete reabrirse

- **WHEN** el usuario abre el detalle de un reintegro cancelado
- **THEN** debajo del `TxHero` aparece un párrafo corto que dice que está cancelado y que no cuenta en sus saldos
- **AND** el párrafo no ofrece reabrirlo ni volver a declararlo

#### Scenario: Un income cash no muestra copy contextual

- **WHEN** el usuario abre el detalle de un income cargado en una cuenta cash
- **THEN** NO aparece párrafo contextual debajo del hero
- **AND** el detalle pasa directamente al primer `TxDetailGroup`

#### Scenario: Las copys son i18n-enabled

- **WHEN** el sistema renderiza una de las variantes de copy contextual
- **THEN** el texto proviene del namespace `transactions.detail.context.*`
- **AND** acepta el placeholder `{período}` cuando aplica

### Requirement: La cuenta de débito de un pago de resumen es editable

Al editar un **pago de resumen** (el gasto-débito que salda un período de tarjeta), el sistema SHALL permitir cambiar la **cuenta desde donde salió el pago**. Cambiarla SHALL mover el débito a la cuenta nueva y recalcular los saldos de ambas cuentas; el vínculo del pago con el período (`period_payments`) y el estado `paid` de las cuotas/consumos del período NO SHALL verse afectados.

La cuenta nueva SHALL ser una cuenta de débito (efectivo o banco, no de crédito) con la moneda del pago activa. Esta editabilidad SHALL aplicar **solo** al pago de resumen: la cuenta del resto de los movimientos (incluido un consumo de tarjeta, cuya cuenta define el período) permanece inmutable en la edición.

#### Scenario: Corregir la cuenta desde donde se pagó el resumen

- **WHEN** el usuario edita un pago de resumen que salió de una cuenta equivocada y elige otra cuenta de débito
- **THEN** el pago queda registrado desde la cuenta nueva y los saldos de ambas cuentas se recalculan
- **AND** el período sigue pagado y sus cuotas siguen en estado `paid`

#### Scenario: La cuenta de un consumo de tarjeta sigue inmutable

- **WHEN** el usuario edita un consumo de tarjeta (no un pago de resumen)
- **THEN** la cuenta permanece como contexto de solo lectura, sin opción de cambiarla

#### Scenario: La cuenta nueva debe soportar la moneda del pago

- **WHEN** el usuario intenta mover el pago a una cuenta que no tiene la moneda del pago activa
- **THEN** el sistema rechaza el cambio y no altera la cuenta del pago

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
