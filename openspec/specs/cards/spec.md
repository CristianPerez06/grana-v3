# cards Specification

## Purpose

Cubre las reglas de base de las tarjetas de crédito, que el resto de las specs de tarjetas da por sentadas: cada resumen como un período con cuatro fechas (apertura, cierre, vencimiento, próximo cierre) cuyo estado se deriva sin persistir, el período abierto que siempre existe por delante de hoy, la sugerencia y la edición de fechas, la mora visible, y el alta, la edición, el archivo, la reactivación y la eliminación de una tarjeta en web y nativo. También fija las reglas contables del consumo: la tarjeta no descuenta `disponible` hasta que se paga el resumen, toda compra tiene período asignado y las cuotas (solo en pesos, `I-CRED-9`) siguen el patrón madre/hija.

El resto del módulo vive en specs propias: el pago del resumen en `card-payment`, la pantalla `/cards` en `card-wallet`, y la ficha de una tarjeta y de sus resúmenes en `card-detail`.

## Requirements

### Requirement: El sistema modela cada resumen de tarjeta como un período con cuatro fechas

El sistema SHALL representar cada resumen de tarjeta de crédito como una fila en `card_periods` con los campos `start_date`, `end_date`, `due_date` y `is_estimated`. El constraint `chk_period_dates` SHALL exigir `start_date < end_date < due_date`. El par `(account_id, start_date)` SHALL ser único. No existe columna `status` — el estado del período se deriva en cada lectura a partir de `(end_date, due_date, today, exists period_payment)`.

#### Scenario: Período creado con fechas cronológicas válidas

- **WHEN** se inserta un `card_periods` con `start_date='2026-05-01'`, `end_date='2026-05-31'`, `due_date='2026-06-15'`
- **THEN** el INSERT es aceptado

#### Scenario: Período con fechas no cronológicas es rechazado

- **WHEN** se intenta insertar un `card_periods` con `end_date='2026-05-01'`, `due_date='2026-04-30'` (vencimiento antes del cierre)
- **THEN** la DB rechaza por `chk_period_dates`

#### Scenario: Dos períodos con el mismo `start_date` para la misma cuenta es rechazado

- **WHEN** existe un `card_periods` para la cuenta `X` con `start_date='2026-05-01'` y se intenta insertar otro con el mismo `start_date` para la misma cuenta
- **THEN** la DB rechaza por la constraint UNIQUE `(account_id, start_date)`

---

### Requirement: El estado del período se deriva sin persistir

El sistema SHALL derivar el estado de cada `card_periods` siguiendo este árbol en orden de prioridad:

1. Si existe una fila en `period_payments` con `period_id = id` → `paid`.
2. Si `today ≤ end_date` → `open`.
3. Si `end_date < today ≤ due_date` → `closed`.
4. Si `due_date < today` → `overdue`.

El sistema SHALL NOT mantener una columna `status` ni un trigger que la actualice. Toda lectura del estado SHALL llamar al helper centralizado `derivePeriodStatus(period, today, hasPayment)`.

#### Scenario: Período con `today` dentro del rango open

- **WHEN** un `card_periods` tiene `end_date='2026-06-15'` y `today='2026-06-10'`, sin `period_payment`
- **THEN** el estado derivado es `open`

#### Scenario: Período cerrado esperando pago

- **WHEN** un `card_periods` tiene `end_date='2026-06-15'`, `due_date='2026-06-30'`, `today='2026-06-20'`, sin `period_payment`
- **THEN** el estado derivado es `closed`

#### Scenario: Período vencido sin pago

- **WHEN** un `card_periods` tiene `due_date='2026-06-30'`, `today='2026-07-05'`, sin `period_payment`
- **THEN** el estado derivado es `overdue`

#### Scenario: Período con pago registrado

- **WHEN** existe `period_payment` con `period_id = X`, sin importar las fechas
- **THEN** el estado derivado del período `X` es `paid`

---

### Requirement: El sistema mantiene siempre al menos un período abierto por delante de hoy

El sistema SHALL respetar el invariante `I-CRED-12`: para toda cuenta `accounts.type='credit'` con `is_active=true`, SHALL existir al menos un `card_periods` con estado derivado `open` (`today ≤ end_date`). El mantenimiento es **lazy**: cuando una operación necesita un período cubriendo una fecha posterior al último período conocido y no existe ningún período cuyo rango la cubra, el sistema SHALL generar al vuelo **todos los períodos que falten**, uno a continuación del otro y contiguos (`start_date = anterior.end_date + 1`), cada uno con fechas del algoritmo de sugerencia (ver requirement de algoritmo), hasta que el último generado cubra esa fecha. Generar un único período que no llega a cubrirla NO SHALL ocurrir. Todo período auto-generado SHALL marcarse con `is_estimated=true`.

**Lectura de la tarjeta.** Abrir el listado de tarjetas (`/cards`) o el detalle de una tarjeta (incluida su edición) es una operación que necesita el período que cubre **hoy**: antes de leer, el sistema SHALL completar el calendario de cada tarjeta activa hasta hoy con la misma regla, y SHALL garantizar además que exista un período estimado **posterior** al que contiene hoy (el "próximo resumen"), la misma forma que dejan el alta y el pago. Así, una tarjeta que no se usó en meses muestra el ciclo en curso (estimado) y no el último ciclo que alguna vez se generó. Los períodos intermedios que se crean de este modo quedan vacíos y se muestran como "Sin consumos" (ver requirement de resumen sin consumos). La generación SHALL ser idempotente: repetir la lectura no crea períodos de más, y una lectura concurrente que pierde la UNIQUE `(account_id, start_date)` SHALL continuar sin error visible.

#### Scenario: Inserción de consumo con fecha fuera de período existente genera el siguiente

- **WHEN** existen sólo períodos hasta `end_date='2026-06-15'` y se intenta insertar una transacción con `date='2026-06-20'`
- **THEN** el sistema crea un nuevo `card_periods` con fechas estimadas que cubren `2026-06-20`, marcado `is_estimated=true`
- **AND** la transacción se inserta con `card_period_id` apuntando a ese período nuevo

#### Scenario: La operación dispara generación sólo cuando hace falta

- **WHEN** existe un período con `end_date='2026-06-15'` y se intenta insertar una transacción con `date='2026-06-10'`
- **THEN** el sistema NO crea períodos nuevos
- **AND** la transacción se asigna al período existente

#### Scenario: Consumo muy posterior al último período genera todos los intermedios

- **WHEN** el último período de la tarjeta termina `2026-07-25` (ciclos de 30 días) y se registra un consumo con `date='2026-10-06'`
- **THEN** el sistema crea los períodos estimados contiguos que faltan (`2026-07-26 → 2026-08-24`, `2026-08-25 → 2026-09-23`, `2026-09-24 → 2026-10-23`)
- **AND** el consumo queda imputado al período `2026-09-24 → 2026-10-23`, que contiene su fecha

#### Scenario: Abrir una tarjeta sin uso completa el calendario hasta hoy

- **WHEN** una tarjeta activa tiene como último período uno con `end_date='2026-07-25'`, sin consumos, y el usuario abre `/cards` con `today='2026-10-06'`
- **THEN** antes de mostrar la tarjeta el sistema crea los períodos estimados contiguos hasta el que cubre `2026-10-06`
- **AND** crea también el período estimado siguiente, que empieza el día posterior a ese cierre
- **AND** la fila de la tarjeta muestra el cierre y el vencimiento de ese período en curso
- **AND** el formulario de edición muestra el resumen actual y el próximo
- **AND** volver a abrir `/cards` no crea ningún período adicional

#### Scenario: El ciclo en curso sin próximo recibe uno al leer

- **WHEN** el período que contiene hoy es el último de la tarjeta
- **THEN** al abrir la tarjeta el sistema crea un período estimado con `start_date` = cierre de ese período + 1
- **AND** si ya existe un período posterior, no crea nada

#### Scenario: Race condition al generar período concurrentemente

- **WHEN** dos requests intentan generar el mismo período "siguiente" en paralelo y uno gana la UNIQUE `(account_id, start_date)`
- **THEN** el segundo request lee el período recién creado por el primero y continúa la operación sin error visible al usuario

#### Scenario: Tarjeta archivada (inactiva) no requiere períodos open

- **WHEN** una tarjeta tiene `is_active=false`
- **THEN** el invariante no exige períodos open (la tarjeta no acepta consumos nuevos)
- **AND** abrir su detalle no genera períodos

### Requirement: El algoritmo de sugerencia de fechas usa el promedio de períodos previos

El sistema SHALL exponer una función pura `suggestNextPeriodDates(accountId)` que devuelve `{ suggestedEndDate, suggestedDueDate }`. La lógica SHALL ser:

1. Tomar los últimos 3 períodos de la cuenta ordenados por `end_date DESC` (o 2 si solo hay 2, o 1 si solo hay 1).
2. Promediar la duración del ciclo: para cada par consecutivo, calcular `end_date(i) − end_date(i-1)`, y promediar.
3. Promediar la separación: para cada período, calcular `due_date − end_date`, y promediar.
4. Aplicar duración promedio al `end_date` del último período conocido → `suggestedEndDate`.
5. Aplicar separación promedio → `suggestedDueDate = suggestedEndDate + separación promedio`.
6. Si no hay períodos previos (caso del primer pago), usar fallback: `hoy + 30 días` y `hoy + 45 días`.
7. **Un vencimiento por mes calendario:** si `suggestedDueDate` no cae en un mes posterior al del `due_date` del último período conocido, SHALL pasar al día 1 del mes siguiente a ese `due_date`. Un banco emite un resumen por mes, así que una tarjeta no puede tener dos vencimientos en el mismo mes.

La regla del paso 7 SHALL aplicarse solo a fechas proyectadas. Un `due_date` que el usuario carga desde un resumen real se guarda tal cual.

#### Scenario: Sugerencia con dos períodos previos

- **WHEN** existen períodos previos con `end_date` `2026-04-15` (`due_date='2026-04-30'`) y `2026-05-15` (`due_date='2026-05-30'`)
- **THEN** `suggestNextPeriodDates` devuelve `suggestedEndDate='2026-06-14'` y `suggestedDueDate='2026-06-29'` (duración 30 días, separación 15 días)

#### Scenario: Sugerencia sin historial usa fallback

- **WHEN** la cuenta no tiene ningún `card_periods` previo y `today='2026-05-01'`
- **THEN** la función devuelve `suggestedEndDate='2026-05-31'` y `suggestedDueDate='2026-06-15'` (hoy+30 / hoy+45)

#### Scenario: El vencimiento proyectado no repite el mes del anterior

- **WHEN** existen períodos previos con `end_date` `2026-09-22` (`due_date='2026-10-03'`) y `2026-10-21` (`due_date='2026-11-01'`), y la proyección da cierre `2026-11-19` y vencimiento `2026-11-30`
- **THEN** `suggestNextPeriodDates` devuelve `suggestedEndDate='2026-11-19'` y `suggestedDueDate='2026-12-01'`
- **AND** «Compromisos de noviembre» cuenta un solo resumen de esa tarjeta

#### Scenario: Los estimados ya guardados se corrigen

- **WHEN** un período `is_estimated = true` y sin pago tiene `due_date` en el mismo mes que el `due_date` del período anterior de su tarjeta
- **THEN** la migración `0078` le asigna como `due_date` el día 1 del mes siguiente al vencimiento anterior
- **AND** no toca `start_date`, `end_date`, los períodos confirmados ni los pagados

---

### Requirement: La asignación de una transacción a un período se persiste como FK

El sistema SHALL persistir la asignación de cada transacción de tarjeta a su período como `transactions.card_period_id` (UUID, FK a `card_periods`). El sistema SHALL calcular la asignación al insertar la transacción y elegir el único período cuyo rango (`start_date ≤ date ≤ end_date`) contenga `transactions.date`. Si más de un período candidato existiera (caso anómalo por solapamiento), el sistema SHALL rechazar la operación.

Cuando ningún período existente cubre la fecha, el sistema SHALL distinguir dos casos:

- **Fecha posterior al período más nuevo**: el sistema genera hacia adelante los períodos que falten (rolling forward, `is_estimated=true`, contiguos desde `último.end_date + 1`) hasta que uno cubra la fecha, y asigna la transacción a ese. La transacción NUNCA SHALL quedar imputada a un período cuyo rango no contiene su `date`.
- **Fecha anterior al `start_date` del período más viejo**: el sistema SHALL rechazar la operación con un error claro que nombre la fecha de inicio del historial de la tarjeta. El sistema NO SHALL crear períodos hacia atrás ni asignar la transacción a un período que no contenga su fecha. Un consumo previo al historial pertenece a un ciclo que Grana no trackea (el registro empieza en el alta).

#### Scenario: Consumo cae en período actual

- **WHEN** existe un período con `start_date='2026-05-16'` y `end_date='2026-06-15'` y se inserta una transacción con `date='2026-05-30'` en esa tarjeta
- **THEN** la transacción se inserta con `card_period_id` apuntando a ese período

#### Scenario: Edición de fechas reubica transacción a otro período

- **WHEN** un usuario edita `end_date` de un período `open` y al recalcular, una transacción cuyo `date` antes caía dentro ahora cae en el período siguiente (existente)
- **THEN** la transacción se reubica: `card_period_id` se actualiza al nuevo período
- **AND** el sistema muestra al usuario un preview de impacto antes de confirmar

#### Scenario: Consumo con fecha anterior al historial de la tarjeta es rechazado

- **WHEN** la tarjeta tiene como período más viejo uno con `start_date='2026-05-17'` y se intenta registrar un consumo con `date='2026-04-10'`
- **THEN** la operación se rechaza con un error que nombra la fecha de inicio del historial (`17/05/2026`)
- **AND** no se crea ningún período nuevo
- **AND** no se inserta la transacción

#### Scenario: Cuota inicial anterior al historial es rechazada sin insertar el plan

- **WHEN** se intenta registrar una compra en cuotas cuya primera cuota (fecha de compra) es anterior al `start_date` del período más viejo
- **THEN** la operación se rechaza con el mismo error de fecha anterior al historial
- **AND** no se inserta el parent ni ninguna cuota

#### Scenario: Consumo de hoy en una tarjeta parada cae en el ciclo de hoy

- **WHEN** el último período de la tarjeta termina `2026-07-25` y el usuario registra un consumo con `date='2026-10-06'`
- **THEN** la transacción queda imputada a un período cuyo `start_date ≤ 2026-10-06 ≤ end_date`
- **AND** no queda imputada al período `2026-07-26 → 2026-08-24`

---

### Requirement: Las fechas de un período `open` se pueden editar; las de un período `paid` no

El sistema SHALL permitir editar `end_date` y `due_date` de un `card_periods` cuyo estado derivado sea `open`, `closed` u `overdue` (es decir, sin `period_payment`). El sistema SHALL rechazar cualquier intento de editar las fechas de un período `paid`.

**Cascada del borde con el período siguiente.** Si la cuenta tiene un período inmediatamente posterior al editado (i.e., un `card_periods` con `start_date > período.start_date` y mínimo según ese orden), el sistema SHALL mantener el borde contiguo cascadeando `next.start_date = new_end_date + 1` cuando el `end_date` se modifica en cualquier dirección:

- **Extender** (`new_end_date > old_end_date`): se actualiza `next.start_date` hacia adelante y SHALL reasignar al período editado todas las transacciones del próximo cuyo `date ≤ new_end_date`.
- **Achicar** (`new_end_date < old_end_date`): se actualiza `next.start_date` hacia atrás y SHALL reasignar al próximo período todas las transacciones del editado cuyo `date > new_end_date`.

**Bloqueos.** La cascada SHALL rechazarse en estos casos, sin modificar ninguna fila:

- Si el próximo período tiene `period_payment` (estado `paid`), el sistema rechaza con mensaje "El próximo resumen ya está pagado. No se puede modificar el borde entre ambos resúmenes."
- Si `new_end_date >= next.end_date` (el período editado tragaría todo el próximo) y alguno de los períodos que quedarían enteramente cubiertos (`end_date ≤ new_end_date`) tiene transacciones, pago o fechas confirmadas (`is_estimated=false`), el sistema rechaza con mensaje "La nueva fecha de cierre cubriría todo el próximo resumen. Editá primero las fechas del próximo resumen."

**Absorción de estimados vacíos.** Si todos los períodos que el nuevo cierre cubriría enteramente son estimados (`is_estimated=true`), sin transacciones y sin pago, el sistema NO SHALL rechazar: esos períodos son solo una proyección y SHALL eliminarse. Luego la cascada del borde se aplica sobre el primer período que siga después (`start_date = new_end_date + 1`). Si no queda ninguno, el sistema SHALL crear un período estimado a continuación, para conservar siempre un próximo resumen.

**Orden de guardado en el formulario de edición de tarjeta.** Cuando el usuario cambia en el mismo guardado las fechas del resumen actual y las del próximo, y el nuevo cierre actual alcanza o supera el cierre **vigente** del próximo, el sistema SHALL guardar primero las fechas del próximo y después las del actual. En cualquier otro caso guarda primero el actual (orden existente). La regla es la misma en web y en mobile.

**UI del sheet de edición.** La pantalla de edición de fechas SHALL mostrar, antes de guardar, un preview ámbar de la cascada cuando `new_end_date + 1 ≠ next.start_date` y la cascada es válida; y un cartel rojo bloqueante con el botón "Guardar" deshabilitado cuando el próximo período está pagado.

#### Scenario: Edición de fechas en período sin transacciones

- **WHEN** un usuario edita las fechas de un período `open` con cero transacciones imputadas
- **THEN** el sistema actualiza las fechas sin preview ni confirmación adicional

#### Scenario: Extender end_date cascadea el inicio del próximo período hacia adelante

- **WHEN** existe P1 con `end_date='2026-05-20'` y P2 con `start_date='2026-05-21'`, `end_date='2026-06-20'`, sin pago, y el usuario edita `P1.end_date='2026-05-25'`
- **THEN** el sistema actualiza `P2.start_date='2026-05-26'`
- **AND** las transacciones de P2 con `date <= '2026-05-25'` se reasignan a P1 (`card_period_id` apunta a P1)
- **AND** P1 queda con `end_date='2026-05-25'`

#### Scenario: Achicar end_date cascadea el inicio del próximo período hacia atrás

- **WHEN** existe P1 con `end_date='2026-05-20'` y P2 con `start_date='2026-05-21'`, sin pago, y el usuario edita `P1.end_date='2026-05-18'`
- **THEN** el sistema actualiza `P2.start_date='2026-05-19'`
- **AND** las transacciones de P1 con `date > '2026-05-18'` se reasignan a P2

#### Scenario: Edición rechazada si el próximo período está pagado

- **WHEN** P2 tiene `period_payment` (estado `paid`) y el usuario intenta editar `P1.end_date` a un valor que mueve el borde (extiende o achica)
- **THEN** la action retorna error "El próximo resumen ya está pagado. No se puede modificar el borde entre ambos resúmenes."
- **AND** ninguna fila se modifica

#### Scenario: Edición rechazada si new_end_date colapsaría todo el próximo período

- **WHEN** existe P2 con `start_date='2026-05-21'` y `end_date='2026-06-20'`, sin pago, y el usuario intenta editar `P1.end_date='2026-06-25'` (cubriría a P2 entera)
- **THEN** la action retorna error "La nueva fecha de cierre cubriría todo el próximo resumen. Editá primero las fechas del próximo resumen."
- **AND** ninguna fila se modifica

#### Scenario: Sheet de edición muestra preview ámbar de la cascada

- **WHEN** el usuario tipea en el input `end_date` un valor tal que `new_end_date + 1 ≠ next.start_date` y la cascada es válida (próximo no pagado, no colapsa)
- **THEN** debajo del input aparece un cartel ámbar describiendo qué `start_date` va a tener el próximo resumen y qué consumos se van a mover y hacia dónde

#### Scenario: Sheet de edición bloquea Guardar cuando el próximo está pagado

- **WHEN** el usuario tipea un `end_date` que movería el borde y el próximo período está pagado
- **THEN** debajo del input aparece un cartel rojo "No podés mover esta fecha: el próximo resumen ya está pagado"
- **AND** el botón "Guardar" queda deshabilitado

#### Scenario: Edición de fechas en período pagado es rechazada

- **WHEN** un usuario o llamada API intenta editar las fechas de un período cuyo estado derivado es `paid`
- **THEN** la action retorna error explícito y no modifica nada

#### Scenario: Correr el cierre por encima de un próximo estimado vacío lo absorbe

- **WHEN** existe P1 con `end_date='2026-10-23'` y P2 estimado, sin transacciones ni pago, con `start_date='2026-10-24'` y `end_date='2026-11-22'`, y el usuario edita `P1.end_date='2026-11-25'`
- **THEN** la edición procede sin error
- **AND** P2 se elimina y existe un período estimado con `start_date='2026-11-26'`
- **AND** P1 queda con `end_date='2026-11-25'`

#### Scenario: El próximo con consumos sigue bloqueando

- **WHEN** P2 tiene una transacción imputada y el usuario edita `P1.end_date` a una fecha `>= P2.end_date`
- **THEN** la action retorna error "La nueva fecha de cierre cubriría todo el próximo resumen. Editá primero las fechas del próximo resumen."
- **AND** ninguna fila se modifica

#### Scenario: Editar actual y próximo a la vez guarda primero el próximo cuando hace falta

- **WHEN** el formulario de edición de tarjeta muestra el resumen actual con cierre `2026-06-25` y el próximo con `start_date='2026-06-26'` y cierre `2026-07-25`, y el usuario cambia el actual a cierre `2026-10-22` / vencimiento `2026-11-01` y el próximo a cierre `2026-11-30` / vencimiento `2026-12-06`
- **THEN** el guardado termina sin error
- **AND** el próximo queda con `start_date='2026-10-23'`, `end_date='2026-11-30'`, `due_date='2026-12-06'`
- **AND** el actual queda con `end_date='2026-10-22'`, `due_date='2026-11-01'`

### Requirement: Un resumen cerrado sin consumos no se paga ni vence

Un `card_periods` cuyo estado derivado es `closed` u `overdue` y que no tiene ninguna transacción imputada SHALL presentarse como **"Sin consumos"**: el resumen se cierra solo. En consecuencia:

- NO SHALL contar como "A pagar" en el hero, en el total del grupo ni en la fila, y NO SHALL presentarse como "Vencido" en ninguna superficie (listado, detalle de tarjeta, listado de resúmenes, detalle del resumen).
- El detalle del resumen NO SHALL ofrecer la acción "Pagar resumen", y la pantalla de pago de ese resumen NO SHALL permitir registrar un pago.
- El estado sigue siendo **derivado, nunca persistido**: si luego se registra una transacción con fecha dentro de ese resumen, el resumen SHALL volver a presentarse como a pagar o vencido según sus fechas, sin ningún paso adicional.

La misma regla aplica en web y en mobile.

#### Scenario: Un resumen vencido y vacío no figura a pagar

- **WHEN** una tarjeta tiene un período con `end_date='2026-06-25'`, `due_date='2026-07-08'`, sin transacciones ni pago, y `today='2026-10-06'`
- **THEN** ese período se muestra como "Sin consumos" en el listado de resúmenes de la tarjeta
- **AND** no aparece como "Vencido" ni suma en "A pagar"

#### Scenario: El detalle de un resumen vacío no ofrece pagar

- **WHEN** el usuario abre el detalle de un período `closed` sin transacciones
- **THEN** no se muestra la acción "Pagar resumen"
- **AND** entrar directamente a la pantalla de pago de ese período no permite registrar el pago

#### Scenario: Un consumo cargado después reactiva el resumen

- **WHEN** un período `overdue` estaba "Sin consumos" y el usuario registra un consumo con fecha dentro de su rango
- **THEN** el período pasa a mostrarse como vencido, con su monto, y vuelve a ofrecer "Pagar resumen"

### Requirement: El sistema muestra mora visible cuando un resumen vence sin pago

El sistema SHALL diferenciar visualmente los períodos `overdue` (vencidos sin pago) en todas las pantallas relevantes:

- **Listado de tarjetas** (`/cards`): la card del wallet muestra el pill de estado en tono "a pagar/urgente" (terracota) y el hero "A pagar este mes" incluye el monto vencido.
- **Detalle de tarjeta** (`/cards/[id]`): el paso "A pagar" del timeline aparece en color terracota y la card hero terracota "RESUMEN A PAGAR" comunica el vencimiento ("cerró el X · vence el Y" + cuenta regresiva, que pasa a negativo/"vencido hace N días" cuando `due_date < today`).
- **Pantalla de resúmenes** (`/cards/[id]/periods`): badge `Vencido` en color de error.

La cantidad de días vencido SHALL calcularse como `today − due_date`.

#### Scenario: Tarjeta vencida en el wallet muestra estado urgente

- **WHEN** una tarjeta tiene `due_date='2026-05-15'` y `today='2026-05-18'`, sin pago
- **THEN** su card del wallet muestra el pill de estado en tono terracota (a pagar/urgente)
- **AND** el hero "A pagar este mes" incluye el monto de esa tarjeta

#### Scenario: Detalle de tarjeta vencida muestra el hero terracota con vencimiento pasado

- **WHEN** el usuario abre el detalle de una tarjeta cuyo resumen a pagar venció hace 5 días
- **THEN** el paso "A pagar" del timeline está en terracota
- **AND** la card hero terracota indica el vencimiento pasado ("vencido hace 5 días") y mantiene el CTA "Registrar pago"

---

### Requirement: El usuario puede archivar una tarjeta sin deuda; con deuda es bloqueado

El sistema SHALL permitir archivar una tarjeta (set `accounts.is_active=false`) solo si se cumple **al menos una** de las siguientes condiciones:

- Todos los `card_periods` están en estado `paid`, o
- Todos los períodos no-paid no tienen transacciones imputadas (es decir, la tarjeta nunca tuvo consumos pendientes).

Si la tarjeta tiene algún período no-paid con al menos una transacción imputada, el sistema SHALL rechazar el archivado con un mensaje pedagógico. El check SHALL ejecutarse server-side.

#### Scenario: Archivar tarjeta sin movimientos

- **WHEN** el usuario archiva una tarjeta creada y nunca usada
- **THEN** la operación es aceptada y `is_active=false`

#### Scenario: Archivar tarjeta con todos los resúmenes pagados

- **WHEN** el usuario archiva una tarjeta cuyos períodos están todos en estado `paid`
- **THEN** la operación es aceptada

#### Scenario: Archivar tarjeta con resumen cerrado sin pagar es bloqueado

- **WHEN** el usuario intenta archivar una tarjeta con al menos un período `closed` o `overdue` con transacciones imputadas
- **THEN** la action retorna error tipado `pending_debt` y muestra el dialog "No se puede deshabilitar todavía"

#### Scenario: Archivar tarjeta con consumos en período `open` es bloqueado

- **WHEN** el usuario intenta archivar una tarjeta con un período `open` y consumos pendientes (status `pending`)
- **THEN** la action retorna error tipado `pending_debt`

---

### Requirement: El usuario puede reactivar una tarjeta archivada

El sistema SHALL permitir reactivar una tarjeta con `is_active=false` (set `is_active=true`). No hay validaciones adicionales: toda tarjeta archivada puede volver a activarse.

#### Scenario: Reactivar tarjeta archivada

- **WHEN** el usuario reactiva una tarjeta con `is_active=false`
- **THEN** la tarjeta queda con `is_active=true` y vuelve a aparecer en el listado activo

---

### Requirement: El usuario puede editar campos mutables de una tarjeta

El sistema SHALL presentar la edición de una tarjeta en un **drawer lateral derecho** que se desliza sobre el detalle de la tarjeta, con el mismo patrón de presentación que el drawer de movimientos (header fijo con eyebrow + nombre + cerrar, body scrolleable, footer fijo con Cancelar + Guardar cambios). El trigger "Editar" del detalle SHALL abrir el drawer en desktop. La ruta `/cards/[id]/edit` SHALL seguir resolviendo y renderizando el mismo formulario para deep-link y clientes sin JS.

Desde el drawer, el sistema SHALL permitir editar: **nombre**, **institución** (banco), **`credit_limit`**, y las **fechas del ciclo** (cierre/vencimiento del resumen actual y del próximo resumen). La edición de las fechas del ciclo SHALL delegar en la edición de fechas de período (cascada del borde y bloqueos de período pagado ya especificados), persistiendo **primero el período actual** y luego el próximo, y solo las fechas que cambiaron.

Los campos `type`, `network_id` y `other_network_name` SHALL ser inmutables post-creación: la red SHALL mostrarse como **chip read-only con candado** (no como un campo editable). Las monedas activas se rigen por bimoneda por defecto y NO se editan desde este formulario. Para cambiar la red, el usuario debe eliminar y recrear (solo posible si no tiene transacciones).

El drawer SHALL mostrar una **vista previa en vivo** que refleja nombre, inicial del avatar (derivada del nombre), red, banco, límite (con barra contra el monto comprometido) y un mini-diagrama de ciclo cierre→vence; el color de acento lo define el backend y no es un campo. El drawer SHALL ofrecer **archivar** (sujeto al check de deuda) y **eliminar** (habilitado solo si la tarjeta no tiene/tuvo movimientos; deshabilitado con copy explicativo en caso contrario). El botón Guardar SHALL estar deshabilitado mientras no haya cambios, y al cerrar con cambios sin guardar el sistema SHALL pedir confirmación de descarte.

#### Scenario: Editar abre el drawer sobre el detalle

- **WHEN** el usuario activa "Editar" en el detalle de una tarjeta activa
- **THEN** el drawer entra desde la derecha sobre el detalle
- **AND** el formulario aparece precargado con los datos reales de la tarjeta

#### Scenario: La ruta directa sigue funcionando como fallback

- **WHEN** el usuario navega directamente a `/cards/[id]/edit`
- **THEN** el formulario se renderiza en página con la misma lógica que el drawer

#### Scenario: Cambiar nombre de tarjeta

- **WHEN** el usuario cambia el nombre "Mi tarjeta" a "Visa Galicia"
- **THEN** `accounts.name` se actualiza y el resto de la tarjeta queda intacto

#### Scenario: Cambiar límite de crédito

- **WHEN** el usuario actualiza `credit_limit` de `$1.000.000` a `$1.500.000`
- **THEN** el campo se actualiza y los cálculos de "% disponible" se recalculan en la próxima lectura

#### Scenario: La red se muestra read-only y no se puede cambiar

- **WHEN** el usuario abre el drawer de edición
- **THEN** la red aparece como chip seleccionado read-only con candado
- **AND** un intento de cambiar `network_id` vía API es rechazado por el schema y la tarjeta queda intacta

#### Scenario: Editar las fechas del ciclo desde el drawer

- **WHEN** el usuario edita el cierre y/o vencimiento del resumen actual o del próximo y guarda
- **THEN** el sistema persiste primero las fechas del período actual (cascadeando el borde con el próximo si corresponde) y luego las del próximo
- **AND** se aplican las validaciones (vto > cierre, próximo cierre > cierre actual, próximo vto > próximo cierre) y los bloqueos de período pagado

#### Scenario: Eliminar deshabilitado con movimientos, archivar ofrecido

- **WHEN** la tarjeta tiene/tuvo movimientos
- **THEN** el botón Eliminar queda deshabilitado con copy explicativo
- **AND** Archivar queda disponible como acción recomendada

---

### Requirement: El sistema garantiza que el nombre de tarjeta autogenerado se compone de red y banco

Cuando el usuario crea una tarjeta sin especificar `name` (campo opcional), el sistema SHALL generar uno usando el formato `"<network.name> <institution.name>"` si ambos están definidos; si solo hay institución, usa `"Tarjeta <institution.name>"`; si solo hay red, usa `"<network.name>"`; si ninguno, usa `"Mi tarjeta"`.

#### Scenario: Alta sin nombre con red y banco completos

- **WHEN** un usuario crea una tarjeta sin completar el campo nombre, con red "Visa" y banco "Galicia"
- **THEN** `accounts.name` se popula con `"Visa Galicia"`

#### Scenario: Alta sin nombre y sin banco

- **WHEN** un usuario crea una tarjeta sin completar nombre, red ni banco
- **THEN** `accounts.name` se popula con `"Mi tarjeta"`

---

### Requirement: Solo el dueño puede leer y modificar sus card_periods y period_payments

El sistema SHALL aplicar Row Level Security sobre `card_periods` y `period_payments`. Para ambas tablas, la RLS SHALL exigir que `EXISTS (SELECT 1 FROM accounts WHERE id = card_periods.account_id AND user_id = public.current_user_id())`. La pertenencia se hereda vía join con la cuenta padre.

#### Scenario: RLS bloquea acceso a card_periods de otro usuario

- **WHEN** un usuario autenticado consulta `card_periods` sin filtro de `user_id`
- **THEN** la base retorna únicamente las filas cuya `account_id` matchea una cuenta propia

#### Scenario: RLS bloquea acceso a period_payments de otro usuario

- **WHEN** un usuario autenticado consulta `period_payments` sin filtro
- **THEN** la base retorna únicamente las filas cuya `period_id` matchea un período propio (a su vez vía cuenta propia)

---

### Requirement: El alta de tarjeta captura solo las fechas del resumen actual y crea el siguiente período estimado

El formulario de alta de tarjeta SHALL pedir únicamente el cierre y el vencimiento del resumen actual (`current_end_date`, `current_due_date`) — las dos fechas que el último extracto emitido anunció. El alta NO SHALL pedir fechas del próximo resumen.

El alta de tarjeta SHALL estar disponible en **web y mobile** (paridad). Ambas plataformas SHALL ejecutar la **misma** lógica de creación, expuesta como una única mutación compartida `createCreditCard` en `@grana/cards` que recibe `{ supabase, userId, input, today }`, valida con `createCreditCardSchema` y devuelve un resultado neutral (`CardMutationResult`: `{ ok: true, id }` o `{ ok: false, fieldErrors? | messageKey? | errorCode? }`). El paquete NO SHALL traducir texto: cada consumer resuelve el mensaje con su helper de i18n (`next-intl` en web, `useT` en mobile). El server action de web y el wrapper `lib/cards/mutations.ts` de mobile SHALL ser shells finos sobre esa mutación, divergiendo solo en resolución de `userId`, mapeo de error e invalidación/revalidación de caché. La presentación del formulario SHALL ser idiomática por plataforma (drawer/página en web; ruta nativa en mobile) conservando los mismos nombres y props públicas del componente (`CreateCardForm`).

Al crear la tarjeta, el sistema SHALL insertar dos períodos:

- **P1 (real)**: `start_date = current_end_date − 30 días`, `end_date = current_end_date`, `due_date = current_due_date`, `is_estimated = false`.
- **P2 (estimado)**: `start_date = current_end_date + 1 día`, con `end_date` y `due_date` proyectados mediante el algoritmo de sugerencia sobre los períodos existentes, `is_estimated = true`.

#### Scenario: Alta con dos fechas crea P1 real y P2 estimado

- **WHEN** un usuario da de alta una tarjeta con `current_end_date='2026-06-16'` y `current_due_date='2026-06-22'`
- **THEN** se crea P1 con `start_date='2026-05-17'`, `end_date='2026-06-16'`, `due_date='2026-06-22'`, `is_estimated=false`
- **AND** se crea P2 con `start_date='2026-06-17'`, `is_estimated=true`, y `end_date`/`due_date` proyectados desde P1

#### Scenario: El formulario no ofrece campos del próximo resumen

- **WHEN** el usuario abre el drawer de alta de tarjeta
- **THEN** la sección de ciclo muestra solo cierre y vencimiento del resumen actual
- **AND** el submit se habilita sin ningún dato del próximo resumen

#### Scenario: Consumo posterior al cierre cae en el período estimado

- **WHEN** la tarjeta tiene P1 (`end_date='2026-06-16'`) y P2 estimado, y el usuario registra un consumo con `date='2026-06-18'`
- **THEN** la transacción se inserta con `card_period_id` apuntando a P2
- **AND** no se pide ninguna fecha al usuario

#### Scenario: El alta nativa en mobile crea la tarjeta con la misma lógica que web

- **WHEN** el usuario completa el `CreateCardForm` nativo (institución, red o nombre custom, monedas con ARS, cierre y vencimiento del resumen actual) y confirma
- **THEN** mobile invoca la mutación compartida `createCreditCard` de `@grana/cards` con el `userId` autenticado y `today`
- **AND** se crean el account `type=credit`, sus `account_currencies` y los dos `card_periods` (P1 real + P2 estimado) idénticos a los que crearía web con el mismo input
- **AND** ante éxito se invalidan las query keys de cards y la app vuelve a `/cards`; ante error se muestra el mensaje resuelto desde `messageKey`/`fieldErrors` con `useT`, sin texto pre-traducido por el paquete

---

### Requirement: Las mutaciones de tarjeta viven en `@grana/cards` con contrato neutral; web y mobile son shells

Toda mutación de tarjeta —no sólo el alta— SHALL ejecutar una **única lógica compartida** expuesta en `@grana/cards`, recibiendo `{ supabase, userId, input, today }`, validando con su schema de `@grana/validation` cuando aplique, y devolviendo un resultado neutral `CardMutationResult` (`{ ok: true, id? }` o `{ ok: false, fieldErrors? | messageKey? | errorCode? }`). Esto cubre al menos: pago de resumen (`payCardPeriod`, con su rollback interno de fallo parcial), edición de fechas de ciclo (`updatePeriodDates`), edición de la tarjeta (`updateCreditCard`), y edición/borrado de la madre de cuotas (`updateInstallmentParent`, `deleteInstallmentParent`).

El paquete NO SHALL traducir texto ni devolver mensajes pre-traducidos: cada consumer resuelve el mensaje con su helper de i18n (`next-intl`/`translatePostgresError` en web, `useT` en mobile) a partir de `messageKey`/`errorCode`/`fieldErrors`. Los `formError` literales en castellano de las server actions previas SHALL migrarse a `messageKey` (`cards.errors.*`), agregando la entrada de catálogo con el MISMO texto en ambas plataformas.

El server action de web y el wrapper `lib/cards/mutations.ts` de mobile SHALL ser shells finos sobre esas mutaciones, divergiendo sólo en: resolución de `userId`, mapeo del resultado neutral a su `ActionResult`, e invalidación/revalidación de caché (web `revalidatePath`, mobile invalidación de query keys). Las mutaciones SHALL componer los internals compartidos que ya existan (p. ej. el patrón madre/hija de cuotas en `@grana/transactions-mutations`) en vez de duplicarlos. El paquete NO SHALL importar `next/*`, declarar `'use server'`, crear un cliente de datos, ni invocar `revalidatePath`.

#### Scenario: Una mutación de tarjeta corre la misma lógica en web y mobile

- **WHEN** un consumer (web o mobile) paga un resumen, edita las fechas del ciclo, edita la tarjeta o edita/borra la madre de cuotas
- **THEN** invoca la mutación compartida de `@grana/cards` con su propio client, el `userId` autenticado y `today`
- **AND** recibe un `CardMutationResult` neutral, sin texto pre-traducido por el paquete

#### Scenario: El error neutral se resuelve en cada plataforma

- **WHEN** una mutación de tarjeta falla con `messageKey` (p. ej. `cards.errors.pending_debt`) o `errorCode`
- **THEN** web resuelve el texto con `next-intl`/`translatePostgresError` desde el shell del server action
- **AND** mobile resuelve el texto con `useT` desde `lib/cards/mutations.ts`
- **AND** ninguna plataforma lee un string en castellano devuelto por `@grana/cards`

#### Scenario: El shell web conserva la revalidación

- **WHEN** una mutación de tarjeta tiene éxito desde un server action de web
- **THEN** el shell invoca los `revalidatePath` que esa action invocaba antes (`/cards`, `/activity`, `/shared` según corresponda)
- **AND** el comportamiento observable de las vistas de `/cards` no cambia

### Requirement: El archive y la reactivación de una tarjeta se realizan vía las mutaciones de cuentas

Como una tarjeta de crédito ES una cuenta (`accounts.type = 'credit'`), su archive y reactivación SHALL realizarse mediante las mutaciones compartidas de `@grana/accounts` (`archiveAccount` / `reactivateAccount`), que ya aplican el guard R-tarjeta (bloqueo si hay deuda pendiente) cuando `type === 'credit'`. NO SHALL existir una mutación de archive de tarjeta paralela que duplique ese guard. El server action de web que hoy desactiva la tarjeta SHALL delegar en `archiveAccount` (o la UI de cards SHALL invocar directamente la action de archive de cuentas), conservando su revalidación.

#### Scenario: Archivar una tarjeta con deuda pendiente se bloquea

- **WHEN** un consumer intenta archivar una tarjeta que tiene deuda pendiente
- **THEN** la operación pasa por `@grana/accounts.archiveAccount`, que detecta la deuda vía `getCreditCardDebtCheck`
- **AND** devuelve un resultado neutral con `messageKey`/`reason` de deuda pendiente, sin desactivar la tarjeta

#### Scenario: No existe una mutación de archive de tarjeta duplicada

- **WHEN** se revisa el write path de tarjetas tras este change
- **THEN** no hay una mutación de archive específica de tarjeta que reimplemente el guard de deuda
- **AND** el archive/reactivate de tarjeta resuelve en `@grana/accounts`

### Requirement: La app nativa permite editar, archivar, reactivar y eliminar una tarjeta

La app mobile SHALL exponer una pantalla nativa `/cards/[id]/edit` (pushed, con `PageHeader` propio) para editar los campos mutables de una tarjeta, thin consumer de las mutaciones compartidas `updateCreditCard` y `updatePeriodDates` de `@grana/cards` (bindeadas en `apps/mobile/lib/cards/mutations.ts`, mismo patrón que `createCreditCard`). La pantalla SHALL permitir editar **nombre**, **institución** (banco), **`credit_limit`** y las **fechas del ciclo** (cierre/vencimiento del resumen actual y del próximo, cada par visible solo si ese período existe). La **red** SHALL mostrarse como chip read-only con candado (inmutable, igual que web). Guardar SHALL persistir nombre/banco/límite vía `updateCreditCard` y las fechas vía `updatePeriodDates` **primero el período actual y luego el próximo, solo las fechas que cambiaron**, con las mismas validaciones que web (nombre 1–50, límite > 0, vto > cierre, próximo cierre > cierre actual, próximo vto > próximo cierre). El botón Guardar SHALL estar deshabilitado mientras no haya cambios y el back con cambios sin guardar SHALL pedir confirmación de descarte.

La pantalla SHALL ofrecer **archivar** la tarjeta (sujeto al check de deuda server-side; el resultado tipado `pending_debt` SHALL mostrar un diálogo de bloqueo con copy `cards.deactivate_block.*`) y **eliminar** (habilitado solo si la tarjeta nunca tuvo movimientos, deshabilitado con copy explicativo en caso contrario). El archivar y reactivar SHALL delegar en las mutaciones de cuentas compartidas (`archiveAccount` / `reactivateAccount`), ya que una tarjeta es una cuenta; el binding nativo SHALL surfacear el motivo `pending_debt` de forma distinguible. **Reactivar** SHALL ser alcanzable desde el detalle de una tarjeta archivada (rama `archived-empty`).

#### Scenario: Editar nombre y límite de una tarjeta

- **WHEN** el usuario abre `/cards/[id]/edit`, cambia el nombre y el `credit_limit`, y guarda
- **THEN** la pantalla llama `updateCreditCard` con `{ name, credit_limit }` y la tarjeta se actualiza
- **AND** la red no es editable (chip read-only con candado)

#### Scenario: Editar las fechas del ciclo persiste actual-luego-próximo

- **WHEN** el usuario edita el cierre del resumen actual y guarda
- **THEN** la pantalla llama `updatePeriodDates` para el período actual y, si cambió, para el próximo, solo con las fechas modificadas
- **AND** se aplican las validaciones de cronología y los bloqueos de período pagado

#### Scenario: Archivar una tarjeta con deuda es bloqueado

- **WHEN** el usuario intenta archivar una tarjeta con un resumen cerrado sin pagar
- **THEN** el binding surfacea el motivo `pending_debt` y la pantalla muestra el diálogo de bloqueo
- **AND** la tarjeta no se archiva

#### Scenario: Eliminar deshabilitado con movimientos

- **WHEN** la tarjeta tiene o tuvo movimientos
- **THEN** la acción Eliminar está deshabilitada con copy explicativo y Archivar queda como acción recomendada

### Requirement: Las tarjetas no descuentan disponible hasta el pago del resumen

El sistema SHALL respetar el invariante `I-CRED-1` en todo el motor contable: las cuentas `accounts.type='credit'` tienen siempre `initial_balance=0` en todas sus monedas, y las transacciones `type='expense'` con `account.type='credit'` SHALL ser excluidas del cálculo del saldo de cualquier cuenta. La exclusión SHALL aplicar **en cualquier status** de la transacción —`pending` y `paid` por igual—: pagar el resumen no reincorpora el consumo al saldo. El único efecto contable de una transacción de tarjeta sobre el saldo disponible del usuario SHALL ser indirecto, vía el `expense` que genera el flujo "pago de resumen" en una cuenta `cash`/`bank`.

Como corolario, el saldo de una cuenta `cash`/`bank` SHALL afectarse únicamente por sus propias transacciones `income`/`expense` no-tarjeta, por transferencias entrantes/salientes, por ajustes, y por el `expense` de pago de resumen.

Este requirement es la **fuente normativa** de la regla off-ledger. Las capabilities `accounts` y `transactions` la referencian desde su propio ángulo (saldo de cuenta y motor de movimientos respectivamente) sin redefinirla.

Este invariante SHALL ser enforced en:

- Constraint `CHECK` (o trigger equivalente, `chk_credit_initial_balance`) que rechaza `initial_balance != 0` para cualquier `account_currencies` cuya cuenta padre tenga `type='credit'`.
- Todas las queries del motor contable (función helper centralizada) que computen saldos.
- Tests unitarios y de integración que validen el invariante.

Invariantes relacionados y dónde viven: `I-CRED-11` (`fx_rate_to_ars` sólo en consumos de tarjeta no-ARS) vive en la capability `transactions`, porque la columna y su enforcement son de `transactions`.

#### Scenario: Inserción de transacción `pending` en tarjeta no cambia saldo

- **WHEN** se inserta una transacción `expense` con `status='pending'` en una cuenta `credit`
- **THEN** el saldo derivado de cualquier cuenta `cash`/`bank` propia no cambia

#### Scenario: Un consumo `paid` tampoco cambia el saldo

- **WHEN** un consumo de tarjeta pasa a `status='paid'` porque se pagó el resumen que lo contiene
- **THEN** ese `expense` sigue excluido del cálculo de saldo de toda cuenta
- **AND** el descuento lo produce únicamente el `expense` de pago en la cuenta `cash`/`bank`

#### Scenario: Consumo en tarjeta no descuenta saldo

- **WHEN** el usuario tiene `$500.000` en su cuenta "Galicia" y registra un consumo de `$50.000` en su tarjeta de crédito
- **THEN** el saldo de "Galicia" sigue siendo `$500.000`
- **AND** el saldo de "Mi plata" o cualquier otra cuenta `cash`/`bank` no cambia

#### Scenario: Pago de resumen sí descuenta saldo

- **WHEN** el usuario paga el resumen de la tarjeta por `$50.000` desde "Galicia"
- **THEN** el saldo de "Galicia" baja a `$450.000`

#### Scenario: initial_balance distinto de cero en cuenta credit es rechazado por DB

- **WHEN** se intenta insertar `account_currencies` con `initial_balance=100` para una cuenta `type='credit'`
- **THEN** la DB rechaza por la constraint `chk_credit_initial_balance`

### Requirement: Las cuotas N>1 usan el patrón madre/hija con la madre off-ledger

El sistema SHALL respetar el invariante `I-CRED-7`: una compra en N cuotas (N ≥ 2) en tarjeta SHALL generar una transacción "madre" (`is_parent=true`, `account_id=NULL`, `status=NULL`, `card_period_id=NULL`) y N transacciones "hijas" (`is_parent=false`, `parent_id=<madre.id>`, `account_id=<tarjeta>`, `status='pending'`, `installment_n=i`, `installments_total=N`).

La madre SHALL ser **off-ledger**: no impacta saldos y no aparece en queries de cálculo de total del período. La madre existe para agrupar las hijas en la UI de "detalle de la compra", soportar edición/eliminación cascadeada, y representar funcionalmente la compra original en el listado global de movimientos sin duplicar las cuotas.

Las hijas SHALL transitar `pending → paid` exclusivamente como efecto del flujo "pago de resumen" — nunca como UPDATE manual o directo.

#### Scenario: Madre con is_parent=true no aparece en queries de saldo

- **WHEN** se calcula el saldo de cualquier cuenta del usuario
- **THEN** las transacciones con `is_parent=true` se excluyen del SUM

#### Scenario: Madre con is_parent=true aparece solo como representación funcional global

- **WHEN** se renderiza una vista contable de tarjeta o período
- **THEN** las transacciones con `is_parent=true` se omiten; solo se muestran las hijas imputadas al período correspondiente
- **AND** cuando se renderiza el listado global `/activity`, la madre MAY mostrarse como una única compra en cuotas en la fecha original de compra
- **AND** las hijas SHALL NOT aparecer en el listado global por defecto para evitar movimientos futuros que el usuario no registró en esa fecha

#### Scenario: UPDATE manual de status pending → paid en una hija es rechazado

- **WHEN** se intenta UPDATE directo (fuera del flujo `payCardPeriod`) que cambia `status` de una cuota
- **THEN** el sistema rechaza (vía trigger, RLS policy específica, o convención de código + revisión)

### Requirement: Toda transacción en tarjeta tiene un período asignado

El sistema SHALL respetar el invariante `I-CRED-6`: toda transacción con `type='expense'`, `is_parent=false` y `account.type='credit'` SHALL tener `card_period_id NOT NULL` apuntando a un `card_periods` existente, y `status` en `{ 'pending', 'paid' }`. El sistema SHALL enforce esto vía:

- Constraint NOT NULL en `transactions.card_period_id` condicional al `account.type` (vía trigger o constraint check con subquery).
- Validación en las actions de inserción (`registerCardPurchase`, `registerInstallments`).

#### Scenario: Inserción de consumo sin card_period_id es rechazada

- **WHEN** se intenta INSERT de un `expense` en tarjeta con `card_period_id=NULL`
- **THEN** la DB o action rechaza la operación

#### Scenario: Inserción de consumo con status inválido es rechazada

- **WHEN** se intenta INSERT de un `expense` en tarjeta con `status='posted'`
- **THEN** la DB o action rechaza (status válidos son `'pending'` y `'paid'`)

### Requirement: Las cuotas N>1 solo aplican a transacciones en ARS

El sistema SHALL respetar el invariante `I-CRED-9`: una compra en N cuotas (N ≥ 2) en tarjeta SHALL tener `currency_code='ARS'`. El sistema SHALL rechazar cualquier intento de crear una compra en cuotas con moneda distinta a ARS.

#### Scenario: Cuotas en USD es rechazada

- **WHEN** un usuario intenta registrar una compra de US$500 en 3 cuotas
- **THEN** la action `registerInstallments` retorna error de validación
- **AND** no inserta ni la madre ni las hijas
