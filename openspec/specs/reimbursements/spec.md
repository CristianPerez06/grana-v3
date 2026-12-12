# reimbursements Specification

## Purpose
Define los reintegros y el cashback: cómo se declaran sobre un gasto, su vida como pendiente, recibido o cancelado, a dónde acreditan (cuenta o resumen de tarjeta), cómo protegen el vínculo con el gasto de origen y dónde se muestran y resuelven.

## Requirements

### Requirement: El usuario puede declarar un reintegro al registrar un gasto

Al registrar un gasto, el usuario SHALL poder declarar opcionalmente que ese gasto tiene un reintegro asociado, mediante un bloque "Tiene reintegro". Al activarlo, el usuario SHALL indicar el **monto esperado**, el **subtipo** (a cuenta / en resumen) y si el reintegro **ya fue recibido** o queda pendiente. El sistema SHALL crear el gasto y el reintegro en una **operación atómica**: si la creación del reintegro falla, el gasto tampoco se crea.

El subtipo "en resumen" SHALL ofrecerse únicamente cuando el gasto es sobre una tarjeta de crédito; "a cuenta" SHALL estar disponible para cualquier medio de pago, y SHALL ser el default.

Para el subtipo "a cuenta", la cuenta de acreditación SHALL prerellenarse con una cuenta del **mismo banco/institución** que la cuenta del gasto, cuando exista (refleja el comportamiento real); el usuario puede cambiarla.

El bloque "Tiene reintegro" SHALL estar disponible tanto en una compra de un solo pago como en una compra **en cuotas**. En una compra en cuotas, el reintegro SHALL vincularse a la **madre** de la compra (`linked_transaction_id = id de la madre`, un `expense` off-ledger con `is_parent = true`), no a una cuota hija; la atomicidad SHALL abarcar madre, cuotas y reintegro (si el reintegro falla, no se crea nada). Para el subtipo "en resumen" sobre una compra en cuotas, el reintegro SHALL imputarse al período de la **primera cuota** (el período de la fecha de compra), sin ofrecer un selector de período; el usuario reconcilia el período real al confirmarlo. Cuando la compra en cuotas es **compartida**, el reintegro SHALL heredar el mismo split del hogar en una única fila, de modo que la deuda derivada lo netee correctamente.

**Fecha contable del reintegro.** La fecha del reintegro declarado SHALL tomar por default la **fecha del gasto que le dio origen**, nunca el día de carga. Un reintegro pendiente reconcilia su fecha real al confirmarlo; uno recibido queda con la fecha del gasto salvo que el usuario indique otra. Si más tarde se edita la fecha del gasto, el sistema SHALL propagar la nueva fecha a los reintegros vinculados **cuya fecha todavía coincidía con la fecha anterior del gasto** (los que la venían siguiendo por default), dejando intactos los que tienen una fecha de acreditación distinta puesta a mano. No propagar esto dejaba al reintegro varado en el día de carga, desalineado del gasto. Lo mismo vale para el **resumen**: si el cambio de fecha mueve un consumo de tarjeta a otro resumen, el sistema SHALL mover también a los reintegros "en resumen" vinculados que lo venían siguiendo —los que estaban en el **mismo resumen y con la misma fecha** que el gasto antes del cambio—, dejando intactos los que el usuario imputó a mano a otro resumen o con otra fecha. Sin esto, el gasto caía en el resumen correcto y su reintegro quedaba descontando en el viejo: un resumen inflado y el otro con un crédito que no le correspondía.

#### Scenario: Declarar un reintegro pendiente a cuenta

- **WHEN** el usuario registra un gasto y activa "Tiene reintegro" con un monto, subtipo "a cuenta", sin marcarlo como recibido
- **THEN** el sistema crea el gasto y un reintegro pendiente vinculado al gasto, en una sola operación atómica
- **AND** si la creación del reintegro falla, el gasto tampoco se crea

#### Scenario: "En resumen" sólo está disponible en gastos de tarjeta

- **WHEN** el gasto es sobre una cuenta cash o débito
- **THEN** sólo está disponible el subtipo "a cuenta"
- **AND** cuando el gasto es sobre una tarjeta de crédito, se ofrecen ambos subtipos

#### Scenario: La cuenta de acreditación se prerellena por institución

- **WHEN** el usuario activa el reintegro "a cuenta" sobre un gasto pagado con una tarjeta del banco X
- **THEN** la cuenta de acreditación se prerellena con una cuenta del banco X, si existe

#### Scenario: Declarar un reintegro ya recibido en el mismo alta

- **WHEN** el usuario registra el gasto y marca "Ya me lo acreditaron"
- **THEN** el reintegro se crea con `received_at` seteado y entra en los cálculos como un hecho real, sin pasar por el estado pendiente

#### Scenario: Editar la fecha del gasto arrastra la del reintegro que la seguía

- **WHEN** el usuario cambia la fecha de un gasto de `2026-08-03` a `2026-07-15`, y el gasto tiene un reintegro vinculado cuya fecha era `2026-08-03` (la que venía siguiendo del gasto)
- **THEN** el reintegro pasa a fecha `2026-07-15`
- **AND** un reintegro del mismo gasto con una fecha de acreditación distinta puesta a mano NO se modifica

#### Scenario: Editar la fecha de un consumo de tarjeta mueve de resumen al reintegro que lo seguía

- **WHEN** el usuario carga un consumo de tarjeta con fecha `2026-11-12` y un reintegro "en resumen" que queda en el mismo resumen (el que cierra el `2026-11-20`), y después cambia la fecha del consumo a `2026-09-30`, que cae en el resumen que cerró el `2026-10-22`
- **THEN** el consumo y el reintegro pasan los dos al resumen que cerró el `2026-10-22`, y su total muestra el gasto neto del reintegro
- **AND** un reintegro "en resumen" del mismo gasto que el usuario había imputado a otro resumen, o con otra fecha, NO cambia de resumen

#### Scenario: Declarar un reintegro a cuenta en una compra en cuotas

- **WHEN** el usuario registra una compra en cuotas y activa "Tiene reintegro" con subtipo "a cuenta"
- **THEN** el sistema crea la madre, las N cuotas y un reintegro vinculado a la **madre**, en una sola operación atómica
- **AND** si la creación del reintegro falla, no se crea ni la madre ni ninguna cuota

#### Scenario: Reintegro en resumen sobre una compra en cuotas cae en el período de la primera cuota

- **WHEN** el usuario registra una compra en cuotas sobre una tarjeta y declara un reintegro "en resumen"
- **THEN** el reintegro se imputa al período de la **primera cuota** (el período de la fecha de compra), sin pedirle al usuario que elija un período
- **AND** al confirmarlo el usuario puede reconciliar el período real donde efectivamente se acreditó

#### Scenario: El reintegro de una compra en cuotas compartida hereda el split

- **WHEN** el usuario registra una compra en cuotas **compartida** (split 50/50) por $60.000 y declara un reintegro recibido de $12.000
- **THEN** el reintegro se crea con el mismo split del hogar en una única fila
- **AND** la deuda derivada del otro miembro refleja su parte del gasto menos su parte del reintegro (p. ej. +$30.000 de las cuotas − $6.000 del reintegro = $24.000)

### Requirement: El reintegro es un tipo de movimiento propio vinculado al gasto

El sistema SHALL modelar el reintegro como un movimiento de tipo propio `reimbursement` —NO como `income` ni como `adjustment`— vinculado al gasto origen mediante `linked_transaction_id`. El gasto origen NO SHALL modificarse al crear el reintegro.

El reintegro SHALL heredar la categoría del gasto origen: el sistema deriva la categoría desde el gasto vinculado en lectura y NO SHALL almacenar una categoría propia. El reintegro NO SHALL contarse como ingreso genérico en ningún total de "lo que entró".

El `linked_transaction_id` SHALL apuntar a un gasto (`type='expense'`) del mismo usuario; el sistema SHALL rechazar vincular un reintegro a un movimiento de otro usuario o que no sea un gasto. Un mismo gasto SHALL poder tener **N reintegros** asociados; el sistema NO SHALL imponer unicidad sobre `linked_transaction_id`.

#### Scenario: El reintegro hereda la categoría del gasto

- **WHEN** un gasto categorizado como "Supermercado" tiene un reintegro asociado
- **THEN** el reintegro se muestra con la categoría "Supermercado" derivada del gasto

#### Scenario: El reintegro no es ingreso genérico

- **WHEN** el sistema calcula "lo que entró" del mes
- **THEN** los reintegros no se cuentan como ingreso

#### Scenario: El vínculo respeta el dueño y el tipo

- **WHEN** se intenta vincular un reintegro a una transacción de otro usuario o a un movimiento que no es un gasto
- **THEN** el sistema rechaza la operación

### Requirement: Un reintegro pendiente no impacta saldos y se muestra separado del historial

En un reintegro pendiente (`received_at` sin setear), el campo `amount` representa el **monto estimado vigente** y NO SHALL impactar ningún cálculo (saldo, saldo corriente, total de resumen ni neto). Recién cuando `received_at` está seteado, `amount` representa el **monto real reconciliado** y entra en saldos, resumen de tarjeta o analytics.

Los reintegros pendientes NO SHALL aparecer en el historial cronológico de movimientos: SHALL listarse en un bloque **"Reintegros a confirmar"** arriba del listado (en el módulo global y en el detalle de la cuenta de acreditación), separando la expectativa del hecho. Sólo los reintegros **recibidos** SHALL aparecer en el historial; los cancelados no aparecen en ninguno.

El sistema SHALL conservar un `estimated_amount` **inmutable** con lo que el usuario esperaba, para auditar la diferencia entre lo esperado y lo recibido.

#### Scenario: Un reintegro pendiente no suma al saldo ni aparece en el historial

- **WHEN** existe un reintegro pendiente "a cuenta" de $20.000
- **THEN** el saldo de la cuenta no incluye los $20.000
- **AND** el reintegro no aparece en el historial cronológico, sino en el bloque "Reintegros a confirmar"

#### Scenario: El monto estimado se conserva al reconciliar

- **WHEN** un reintegro se declaró con $20.000 esperados y se confirma con $18.000 reales
- **THEN** `amount` pasa a $18.000 y `estimated_amount` sigue siendo $20.000

### Requirement: El usuario confirma un reintegro reconciliando monto, fecha y destino

Confirmar un reintegro SHALL ser una **reconciliación**: al recibirlo, el usuario SHALL poder ajustar el **monto real** y la **fecha**. El sistema setea `received_at` al confirmar y NO SHALL alterar `estimated_amount`.

Para el subtipo "en resumen", el sistema SHALL determinar el **período de tarjeta** a partir de la fecha (que por defecto es la del consumo y el usuario puede cambiar), y NO SHALL permitir confirmarlo contra un período **ya pagado**.

#### Scenario: Reconciliar con un monto distinto al esperado

- **WHEN** el usuario confirma un reintegro esperado de $20.000 indicando que recibió $18.000
- **THEN** el reintegro queda recibido con `amount` $18.000 y entra en los cálculos por ese valor

#### Scenario: El período "en resumen" se deriva de la fecha

- **WHEN** el usuario confirma un reintegro "en resumen"
- **THEN** el sistema lo asigna al período de tarjeta que cubre la fecha indicada
- **AND** si ese período ya fue pagado, la confirmación se rechaza

### Requirement: El reintegro "a cuenta" recibido impacta el saldo de la cuenta

Un reintegro de subtipo "a cuenta" recibido SHALL sumar al saldo (y al saldo corriente) de la cuenta cash/bank donde se acreditó, como un movimiento entrante, manteniendo la categoría derivada del gasto. La cuenta de acreditación SHALL poder ser distinta de la cuenta del gasto (p. ej. una compra con tarjeta cuyo reintegro entra a una caja de ahorro).

#### Scenario: El reintegro recibido aumenta el saldo de la cuenta

- **WHEN** un reintegro "a cuenta" de $20.000 sobre la caja de ahorro pasa a recibido
- **THEN** el saldo de la caja de ahorro aumenta en $20.000

### Requirement: El reintegro "en resumen" recibido reduce el total del período de tarjeta

Un reintegro de subtipo "en resumen" recibido SHALL reducir el total a pagar del período de tarjeta donde aparece, restándose de la suma de consumos del período, y SHALL mostrarse en el resumen como un crédito. Mientras la tarjeta no se pague, el reintegro NO SHALL impactar el `disponible` (sigue off-ledger); sólo el pago del resumen —ya reducido— lo hace. Los reintegros pendientes o cancelados NO SHALL reducir el período ni aparecer en el resumen.

#### Scenario: El reintegro en resumen reduce lo que se paga

- **WHEN** un período tiene $100.000 de consumos y un reintegro "en resumen" recibido de $20.000
- **THEN** el total a pagar del período es $80.000
- **AND** el `disponible` no cambia hasta que el usuario paga el resumen

### Requirement: El usuario puede cancelar un reintegro que nunca llegó

El usuario SHALL poder cancelar un reintegro pendiente que nunca se recibió, seteando `cancelled_at`, para no dejar pendientes eternos. Un reintegro NO SHALL estar recibido y cancelado a la vez. Un reintegro cancelado NO SHALL impactar saldos, resumen ni neto, ni aparecer en el historial.

#### Scenario: Cancelar un pendiente que no se acreditó

- **WHEN** el usuario cancela un reintegro pendiente desde el bloque "Reintegros a confirmar"
- **THEN** el reintegro queda cancelado y no impacta ningún cálculo

#### Scenario: Recibido y cancelado son mutuamente excluyentes

- **WHEN** se intenta cancelar un reintegro ya recibido
- **THEN** la operación se rechaza

### Requirement: La edición y el borrado del gasto origen protegen el vínculo del reintegro

El gasto origen de un reintegro NO SHALL poder cambiar de cuenta (medio de pago) ni de moneda —en v3 esos campos son inmutables tras la creación de cualquier movimiento—, lo que preserva la semántica del vínculo. Al eliminar un gasto con reintegros asociados, sus reintegros SHALL eliminarse junto con él (`ON DELETE CASCADE`).

#### Scenario: Borrar el gasto elimina sus reintegros

- **WHEN** el usuario elimina un gasto que tiene reintegros asociados
- **THEN** esos reintegros se eliminan junto con el gasto

### Requirement: El detalle de un reintegro muestra el gasto vinculado

El detalle de un reintegro SHALL mostrar a qué gasto está asociado: una referencia al gasto origen (descripción o categoría y monto) que enlaza a su detalle, además del subtipo, el estado (esperado/recibido/cancelado) y la categoría derivada. Cuando el monto recibido difiere del esperado, el detalle SHALL mostrar también el monto esperado.

#### Scenario: El detalle enlaza al gasto origen

- **WHEN** el usuario abre el detalle de un reintegro
- **THEN** ve una referencia clic­keable al gasto origen con su monto
- **AND** ve el subtipo, el estado y la categoría derivada del gasto

### Requirement: La categoría de sistema "Reintegros / Cashback" se retira

Dado que el reintegro es un tipo de movimiento propio que hereda la categoría del gasto, la categoría de sistema de ingreso "Reintegros / Cashback" SHALL retirarse marcándola `is_active = false` (no se elimina, para preservar el historial). Los selectores de categoría NO SHALL ofrecer categorías inactivas en cargas nuevas; los movimientos históricos que ya la referencian SHALL permanecer intactos.

#### Scenario: La categoría retirada no se ofrece en cargas nuevas

- **WHEN** el usuario abre el selector de categorías al registrar un movimiento
- **THEN** "Reintegros / Cashback" no aparece entre las opciones

---

### Requirement: El usuario puede agregar, editar o quitar un reintegro al editar un gasto

Al editar un gasto, el usuario SHALL poder gestionar su reintegro vinculado mediante el mismo bloque "Tiene reintegro" del alta (monto esperado, helper de %/tope, subtipo *a cuenta* / *en resumen*, cuenta de acreditación y "ya me lo acreditaron"). El bloque SHALL estar disponible para los mismos tipos de gasto que el alta: gasto simple (efectivo/banco), compra de tarjeta de un solo pago y compra en cuotas.

Las operaciones disponibles dependen del estado del reintegro vinculado:

- Si el gasto **no tiene** reintegro, el usuario SHALL poder **agregar** uno (pendiente o ya recibido), como en el alta.
- Si el gasto tiene un reintegro **pendiente** (`received_at IS NULL` y `cancelled_at IS NULL`), el usuario SHALL poder **editar** su monto, subtipo, cuenta de acreditación y estado (marcarlo como recibido), o **quitarlo**.
- Si el gasto tiene un reintegro **recibido** (`received_at` seteado) o **cancelado** (`cancelled_at` seteado), la sección SHALL mostrarse **read-only**: el sistema NO SHALL permitir editarlo ni quitarlo desde el formulario de edición, porque esas transiciones ya impactaron saldo/resumen y se gestionan desde sus flujos propios (confirmar / cancelar / reabrir).

El reintegro en una compra en cuotas SHALL vincularse a la **madre** (no a una cuota hija); con subtipo "en resumen" SHALL imputarse al período de la **primera cuota**, sin selector de período, en paridad con el alta.

Cuando el gasto es **compartido**, el reintegro agregado o editado SHALL heredar el mismo split del hogar en una única fila, de modo que la deuda derivada lo netee. Si en la misma edición cambia el estado de compartido del gasto, el reintegro vinculado SHALL reflejar ese cambio (heredar el split al compartir, dejar de tenerlo al descompartir).

La edición del reintegro y la del gasto SHALL ser consistentes: si la aplicación del reintegro falla, el sistema SHALL informar el error sin dejar el par gasto/reintegro en un estado inconsistente.

#### Scenario: Agregar un reintegro pendiente a un gasto que no tenía

- **WHEN** el usuario abre la edición de un gasto sin reintegro y activa "Tiene reintegro" con un monto y subtipo "a cuenta", sin marcarlo como recibido
- **THEN** el sistema crea un reintegro pendiente vinculado al gasto
- **AND** el monto no entra a ningún cálculo hasta que se confirme como recibido

#### Scenario: Agregar un reintegro ya recibido en la edición

- **WHEN** el usuario edita un gasto sin reintegro, activa "Tiene reintegro" y marca "ya me lo acreditaron"
- **THEN** el reintegro se crea con `received_at` seteado y entra en los cálculos como un hecho real, sin pasar por el estado pendiente

#### Scenario: Editar el monto de un reintegro pendiente

- **WHEN** el usuario edita un gasto cuyo reintegro está pendiente y cambia el monto esperado
- **THEN** el reintegro vinculado queda con el nuevo monto esperado
- **AND** sigue pendiente (no se marca como recibido por el solo hecho de editar el monto)

#### Scenario: Quitar un reintegro pendiente

- **WHEN** el usuario edita un gasto con un reintegro pendiente y desactiva "Tiene reintegro"
- **THEN** el sistema elimina el reintegro vinculado
- **AND** el gasto queda sin reintegro, sin afectar su propio monto ni su categoría

#### Scenario: Un reintegro recibido se muestra read-only

- **WHEN** el usuario edita un gasto cuyo reintegro ya está recibido (`received_at` seteado)
- **THEN** la sección de reintegro se muestra como contexto de solo lectura
- **AND** el sistema no ofrece editar el monto/subtipo/cuenta ni quitar el reintegro desde este formulario

#### Scenario: Un reintegro cancelado se muestra read-only

- **WHEN** el usuario edita un gasto cuyo reintegro está cancelado (`cancelled_at` seteado)
- **THEN** la sección de reintegro se muestra como contexto de solo lectura, sin permitir editarlo ni quitarlo desde este formulario

#### Scenario: Agregar un reintegro a una compra en cuotas se vincula a la madre

- **WHEN** el usuario edita una compra en cuotas (madre) y agrega un reintegro
- **THEN** el reintegro se vincula a la **madre** de la compra, no a una cuota hija

#### Scenario: Reintegro en resumen sobre cuotas cae en el período de la primera cuota

- **WHEN** el usuario agrega, al editar una compra en cuotas, un reintegro con subtipo "en resumen"
- **THEN** el reintegro se imputa al período de la **primera cuota** (el de la fecha de compra), sin pedir un período

#### Scenario: El reintegro de un gasto compartido hereda el split

- **WHEN** el usuario agrega o edita un reintegro sobre un gasto compartido de su hogar
- **THEN** el reintegro hereda el mismo split del hogar en una única fila, para que la deuda derivada lo netee

#### Scenario: Descompartir el gasto quita el split del reintegro

- **WHEN** el usuario, en la misma edición, descomparte un gasto que tenía un reintegro pendiente compartido
- **THEN** el reintegro deja de tener el split heredado, en consistencia con el gasto ya no compartido

### Requirement: La app nativa muestra los reintegros pendientes accionables en el feed

La pestaña **Actividad** de la app mobile SHALL renderizar un bloque
**"Reintegros a confirmar"** arriba del listado, hermano nativo del bloque de
pendientes recurrentes, como thin consumer del read compartido
`getPendingReimbursements(supabase)` de `@grana/transactions` (sin scope de
cuenta = global).

El bloque SHALL renderizar **nada** cuando no hay reintegros pendientes **y el
usuario no actuó sobre ninguno en esta sesión**. Entrar sin pendientes no ocupa
espacio ni muestra un empty-state en el feed (mismo comportamiento que
`PendingRecurrencesBlock`, que la card read-only de la cuenta y que el bloque
web). **Quedar** sin pendientes por haber confirmado o cancelado es un caso
distinto y SHALL resolverse como dice "Feedback después de actuar", más abajo.

**Presentación.** El bloque SHALL componer el `Card` del design system nativo y
SHALL exponer un header accionable con badge slate + ícono `Undo2`, título
(`…pending.title`), subtítulo (`…pending.subtitle`), pill con el conteo de
pendientes (`…pending.count`, oculta cuando la lista está vacía) y un chevron
que indica el estado. El acento SHALL ser **slate** (informacional), distinto
del dorado del bloque de recurrencias, y SHALL expresarse con los tokens de
`@grana/ui-tokens` (`slate`, `slate-soft`) — NO SHALL copiarse el hex literal
que la implementación web escribe inline. El halo de 4px de web SHALL traducirse
a un anillo de layout alrededor de la card, porque las sombras de RN no tienen
`spread`; ese anillo SHALL ser lo que carga el acento, sin pisar desde
`className` el borde ni el radio propios del primitivo `Card`.

El header SHALL colapsar y expandir el cuerpo del bloque. El estado inicial
SHALL derivarse de la cantidad de pendientes —**abierto** con uno o ninguno,
**colapsado** con dos o más, paridad con web— y, una vez que el usuario toca el
header, su elección SHALL mandar. Como en nativo la lista llega por `useQuery` y
no por prop, ese default SHALL derivarse del estado de los datos en cada render
mientras no haya elección del usuario; NO SHALL sincronizarse con un efecto, que
pisaría la elección del usuario en cada refetch.

Cada fila del bloque SHALL permitir **confirmar** o **cancelar** el reintegro,
delegando en los mutators nativos `confirmReimbursement` / `cancelReimbursement`
(`apps/mobile/lib/transactions/mutators.ts`), que son thin shells sobre las
impls isomórficas de `@grana/transactions-mutations` (auth + delegación +
localización del `formError`). La invalidación de cache SHALL correr en el
handler de éxito del bloque vía `invalidateAfterReimbursementMutation`, nunca
dentro del mutator.

Cada fila SHALL mostrar el **chip de ícono + tinte de la categoría** derivada
(`categoryIcon` / `categoryColor` de `PendingReimbursementVM`), con el fondo
teñido con el color de la categoría. Sin ícono derivado la fila NO SHALL dibujar
un chip vacío.

**Confirmar** SHALL ser una reconciliación de **monto + fecha únicamente**. La
fila SHALL exponer los dos controles —un `MoneyAmountInput` con default = monto
estimado y un `DateField` con default = fecha del gasto (o hoy)— **visibles
desde el primer paint**, sin sheet y sin paso de expand, paridad con web. El
botón primario SHALL commitear `{ id, amount, date }` en su **primer** press:
NO SHALL gastar un press en revelar los controles.

Los controles NO SHALL esconderse detrás del botón de confirmar. Un reintegro
pendiente es una expectativa, y confirmarlo es el momento de declarar cuánto
llegó realmente; dejar la corrección un press detrás del botón que aparenta
aceptar el estimado esconde justamente el dato que la fila existe para capturar.

El commit NO SHALL ofrecer selector de cuenta ni de período: para el subtipo
`account` la cuenta declarada queda intacta, y para `statement` el período se
deriva del lado del servidor a partir de la fecha (rechazando un período ya
pagado).

**Cancelar** SHALL pedir una confirmación destructiva (`Alert.alert`) antes de
setear `cancelled_at`. La fila SHALL mostrar estado de carga por fila y error
inline localizado.

**Feedback después de actuar.** Confirmar o cancelar con éxito SHALL dejar un
**aviso de éxito persistente y descartable** dentro del bloque
(`…pending.confirmed_success` / `…pending.cancelled_success`, con acción de
cierre etiquetada `…pending.close_notice`). El aviso NO SHALL autodescartarse
por temporizador: es lo único que explica por qué la lista se vació, así que no
puede irse antes de que el usuario lo mire.

Mientras ese aviso esté vivo el bloque SHALL seguir montado aunque la lista
quede vacía, y en ese caso el cuerpo SHALL mostrar la fila "todo al día"
(`…pending.all_clear`). Vaciar la lista actuando NO SHALL desmontar el bloque en
silencio. El aviso SHALL ser la condición de montaje del caso vacío —un único
estado, no dos que puedan desincronizarse—, de modo que cerrarlo con la lista ya
vacía SHALL desmontar el bloque.

Los copies SHALL leerse del catálogo compartido `@grana/i18n-messages`
(`transactions.reimbursement.pending.*`, `reimbursement.confirm` / `.cancel`).

#### Scenario: El feed muestra el bloque de reintegros pendientes

- **WHEN** el usuario abre la pestaña Actividad y tiene al menos un reintegro
  pendiente (`type='reimbursement'`, `received_at IS NULL`, `cancelled_at IS NULL`)
- **THEN** ve el bloque "Reintegros a confirmar" arriba del listado, resuelto vía
  `getPendingReimbursements(supabase)` de `@grana/transactions`
- **AND** cada fila muestra la descripción/categoría derivada y el monto esperado
- **AND** cada fila con categoría derivada muestra el chip con su ícono y su tinte

#### Scenario: El bloque se presenta como card con header colapsable

- **WHEN** el usuario ve el bloque en el feed
- **THEN** el bloque es una card del design system con header de badge slate +
  `Undo2`, título, subtítulo, pill de count y chevron
- **AND** tocar el header colapsa o expande el cuerpo
- **AND** con un solo pendiente el bloque abre expandido, y con dos o más abre
  colapsado, hasta que el usuario elige lo contrario

#### Scenario: La fila expone monto y fecha desde el primer paint

- **WHEN** el usuario abre el bloque y mira una fila pendiente
- **THEN** ve el input de monto (default = estimado) y el selector de fecha
  (default = fecha del gasto o hoy) ya visibles, sin haber tocado nada
- **AND** puede corregir el monto antes de tocar "Confirmar"

#### Scenario: Confirmar commitea en un solo press

- **WHEN** el usuario toca "Confirmar" en una fila
- **THEN** el press commitea: envía `{ id, amount, date }` al mutator, que setea
  `received_at`, sobrescribe `amount` y `date`, y NO altera `estimated_amount`
- **AND** el bloque invalida cache vía `invalidateAfterReimbursementMutation`
- **AND** NO hace falta un segundo press: el primero no se gasta en revelar los
  controles

#### Scenario: Confirmar un reintegro en resumen deriva el período del lado del servidor

- **WHEN** el usuario confirma un reintegro con subtipo `statement` eligiendo una
  fecha
- **THEN** el mutator resuelve el período de la tarjeta que cubre esa fecha vía
  `getOrCreatePeriodForDate` y lo imputa, sin ofrecer un selector de período
- **AND** si ese período ya fue pagado, la confirmación falla con un error
  localizado y no modifica el reintegro

#### Scenario: Cancelar un reintegro pendiente pide confirmación destructiva

- **WHEN** el usuario toca "Cancelar" en una fila y confirma el diálogo destructivo
- **THEN** el mutator setea `cancelled_at`, el reintegro desaparece del bloque y
  el bloque invalida cache
- **AND** el bloque muestra el aviso de cancelación
- **AND** si el reintegro ya estaba recibido, la operación falla con un error
  localizado

#### Scenario: Actuar deja un aviso de éxito descartable

- **WHEN** el usuario confirma o cancela un reintegro con éxito y todavía quedan
  otros pendientes
- **THEN** el bloque muestra un aviso con la copy de la acción y un control de
  cierre
- **AND** el aviso sigue visible hasta que el usuario lo cierra o vuelve a actuar

#### Scenario: Vaciar la lista actuando muestra "todo al día"

- **WHEN** el usuario confirma (o cancela) el último reintegro pendiente
- **THEN** el bloque NO se desmonta: sigue en pantalla con su header y su aviso
  de éxito
- **AND** el cuerpo muestra la fila "todo al día" en vez de la lista
- **AND** cerrar el aviso desmonta el bloque

#### Scenario: Sin reintegros pendientes el bloque no se renderiza

- **WHEN** el usuario abre la pestaña Actividad sin reintegros pendientes y sin
  haber actuado sobre ninguno en esta sesión
- **THEN** el bloque "Reintegros a confirmar" no se renderiza (no ocupa espacio ni
  muestra un empty-state en el feed)
