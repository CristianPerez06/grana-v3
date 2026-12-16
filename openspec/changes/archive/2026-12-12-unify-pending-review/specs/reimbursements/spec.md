## REMOVED Requirements

### Requirement: La app nativa muestra los reintegros pendientes accionables en el feed

**Reason**: Los reintegros pendientes dejan el feed de Actividad, donde aparecían tarde y empujaban la lista, y pasan a la sección «Reintegros a confirmar» de la pantalla «Por revisar» (issue #254).

**Migration**: Reemplazado por «La app nativa muestra los reintegros pendientes accionables en «Por revisar»». Las filas, la reconciliación de monto y fecha y la cancelación no cambian.

## MODIFIED Requirements

### Requirement: Un reintegro pendiente no impacta saldos y se muestra separado del historial

En un reintegro pendiente (`received_at` sin setear), el campo `amount` representa el **monto estimado vigente** y NO SHALL impactar ningún cálculo (saldo, saldo corriente, total de resumen ni neto). Recién cuando `received_at` está seteado, `amount` representa el **monto real reconciliado** y entra en saldos, resumen de tarjeta o analytics.

Los reintegros pendientes NO SHALL aparecer en el historial cronológico de movimientos, separando la expectativa del hecho. SHALL listarse en dos lugares:

- la sección **"Reintegros a confirmar"** de la pantalla «Por revisar», con todos los reintegros pendientes de la persona (ver «Lo que espera una respuesta vive en la pantalla «Por revisar», anunciada por un botón» en la spec `recurring-occurrences`), y
- un bloque **"Reintegros a confirmar"** arriba del historial del **detalle de la cuenta de acreditación**, con los de esa cuenta.

El listado global de Actividad NO SHALL mostrar un bloque de reintegros: allí aparecía tarde mientras cargaba y empujaba la lista hacia abajo. Los reintegros pendientes cuentan en el botón «Por revisar» del encabezado.

Sólo los reintegros **recibidos** SHALL aparecer en el historial; los cancelados no aparecen en ninguno.

El sistema SHALL conservar un `estimated_amount` **inmutable** con lo que el usuario esperaba, para auditar la diferencia entre lo esperado y lo recibido.

#### Scenario: Un reintegro pendiente no suma al saldo ni aparece en el historial

- **WHEN** existe un reintegro pendiente "a cuenta" de $20.000
- **THEN** el saldo de la cuenta no incluye los $20.000
- **AND** el reintegro no aparece en el historial cronológico, sino en la sección "Reintegros a confirmar" de «Por revisar» y en el bloque del detalle de la cuenta de acreditación

#### Scenario: Actividad no muestra el bloque de reintegros

- **WHEN** el usuario tiene un reintegro pendiente y abre Actividad
- **THEN** sobre el listado no hay ningún bloque de reintegros
- **AND** el botón «Por revisar» del encabezado lo cuenta

#### Scenario: El monto estimado se conserva al reconciliar

- **WHEN** un reintegro se declaró con $20.000 esperados y se confirma con $18.000 reales
- **THEN** `amount` pasa a $18.000 y `estimated_amount` sigue siendo $20.000

## ADDED Requirements

### Requirement: La app nativa muestra los reintegros pendientes accionables en «Por revisar»

La pantalla nativa **«Por revisar»** SHALL renderizar la sección **"Reintegros a confirmar"**, como
thin consumer del read compartido `getPendingReimbursements(supabase)` de `@grana/transactions` (sin
scope de cuenta = global). La pestaña **Actividad** NO SHALL renderizar el bloque de reintegros
sobre el listado.

La sección SHALL renderizar **nada** —ni siquiera su título— cuando no hay reintegros pendientes.
Que la pantalla quede sin nada pendiente después de actuar lo resuelve la pantalla, como dice el
requirement de «Por revisar» en la spec `recurring-occurrences`.

**Presentación.** La sección SHALL tener un título con badge slate + ícono `Undo2`, el título
(`…pending.title`), el subtítulo (`…pending.subtitle`) y el conteo de pendientes, sobre una card del
design system nativo con las filas. El acento SHALL ser **slate** (informacional), distinto del
dorado de Vencimientos, y SHALL expresarse con los tokens de `@grana/ui-tokens` (`slate`,
`slate-soft`) — NO SHALL copiarse el hex literal que la implementación web escribe inline. La
sección NO SHALL plegarse: dentro de «Por revisar» nada se pliega.

Cada fila de la sección SHALL permitir **confirmar** o **cancelar** el reintegro,
delegando en los mutators nativos `confirmReimbursement` / `cancelReimbursement`
(`apps/mobile/lib/transactions/mutators.ts`), que son thin shells sobre las
impls isomórficas de `@grana/transactions-mutations` (auth + delegación +
localización del `formError`). La invalidación de cache SHALL correr en el
handler de éxito vía `invalidateAfterReimbursementMutation`, nunca
dentro del mutator, y SHALL alcanzar al botón «Por revisar».

Cada fila SHALL mostrar el **chip de ícono + tinte de la categoría**
derivada (`categoryIcon` / `categoryColor` de `PendingReimbursementVM`), con el fondo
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

**Feedback después de actuar.** Confirmar o cancelar con éxito SHALL dejar el
**aviso de éxito persistente y descartable** de la pantalla «Por revisar»
(`…pending.confirmed_success` / `…pending.cancelled_success`, con acción de
cierre etiquetada `…pending.close_notice`). El aviso NO SHALL autodescartarse
por temporizador: es lo único que explica por qué la fila desapareció, así que no
puede irse antes de que el usuario lo mire.

Los copies SHALL leerse del catálogo compartido `@grana/i18n-messages`
(`transactions.reimbursement.pending.*`, `reimbursement.confirm` / `.cancel`).

#### Scenario: La pantalla muestra la sección de reintegros pendientes

- **WHEN** el usuario abre «Por revisar» en la app nativa y tiene al menos un reintegro
  pendiente (`type='reimbursement'`, `received_at IS NULL`, `cancelled_at IS NULL`)
- **THEN** ve la sección "Reintegros a confirmar", resuelta vía
  `getPendingReimbursements(supabase)` de `@grana/transactions`, debajo de Vencimientos
- **AND** cada fila muestra la descripción/categoría derivada y el monto esperado
- **AND** cada fila con categoría derivada muestra el chip con su ícono y su tinte

#### Scenario: El feed de Actividad no muestra el bloque

- **WHEN** el usuario abre la pestaña Actividad con reintegros pendientes
- **THEN** no hay ningún bloque de reintegros sobre el listado
- **AND** el botón «Por revisar» del header los cuenta

#### Scenario: La sección no se pliega

- **WHEN** el usuario tiene tres reintegros pendientes y abre «Por revisar»
- **THEN** ve las tres filas, cada una con su monto y su fecha, sin nada que desplegar

#### Scenario: La fila expone monto y fecha desde el primer paint

- **WHEN** el usuario mira una fila pendiente de la sección
- **THEN** ve el input de monto (default = estimado) y el selector de fecha
  (default = fecha del gasto o hoy) ya visibles, sin haber tocado nada
- **AND** puede corregir el monto antes de tocar "Confirmar"

#### Scenario: Confirmar commitea en un solo press

- **WHEN** el usuario toca "Confirmar" en una fila
- **THEN** el press commitea: envía `{ id, amount, date }` al mutator, que setea
  `received_at`, sobrescribe `amount` y `date`, y NO altera `estimated_amount`
- **AND** la pantalla invalida cache vía `invalidateAfterReimbursementMutation`, y el botón «Por revisar» se actualiza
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
- **THEN** el mutator setea `cancelled_at`, el reintegro desaparece de la sección y
  la pantalla invalida cache
- **AND** la pantalla muestra el aviso de cancelación
- **AND** si el reintegro ya estaba recibido, la operación falla con un error
  localizado

#### Scenario: Actuar deja un aviso de éxito descartable

- **WHEN** el usuario confirma o cancela un reintegro con éxito y todavía quedan
  otros pendientes
- **THEN** la pantalla muestra un aviso con la copy de la acción y un control de
  cierre
- **AND** el aviso sigue visible hasta que el usuario lo cierra o vuelve a actuar

#### Scenario: Sin reintegros pendientes la sección no se renderiza

- **WHEN** el usuario abre «Por revisar» sin reintegros pendientes
- **THEN** la sección "Reintegros a confirmar" no se renderiza (ni su título ni un
  empty-state)
