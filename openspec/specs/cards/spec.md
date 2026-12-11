# cards Specification

## Purpose

Cubre las tarjetas de crédito como módulo de primera clase del producto. Modela cada resumen como un período con cuatro fechas (apertura, cierre, vencimiento, próximo cierre) cuyo estado se deriva sin persistir, soporta el alta de tarjeta cargando solo el cierre y vencimiento del resumen actual (el ciclo siguiente nace estimado y se confirma al pagar — cada fecha se pide en el único momento en que el banco ya la anunció), el registro de consumos en una o varias cuotas (ARS only por invariante `I-CRED-9`), el pago del resumen como uno o dos `expense` —uno por moneda debitada, porque la deuda en dólares se puede cancelar con dólares desde una cuenta en dólares o pesificarse a la cotización del día— sobre cuentas cash o bank (las únicas transacciones que reducen `disponible`, por la regla off-ledger), y las vistas de listado (wallet en grilla con hero de pago mensual) y de detalle (organizado por el ciclo de vida del resumen: a pagar / en curso / próximo, con movimientos y cuotas en curso).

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

### Requirement: El listado de tarjetas se muestra como wallet con hero de pago mensual

El sistema SHALL renderizar el listado de tarjetas de crédito (`/cards`) como una **vista compacta agrupada por banco** (NO como wallet de cards grandes), conservando el hero unificado, con esta estructura de arriba hacia abajo:

1. **Header**: título "Tarjetas" + subtítulo ("N tarjetas de crédito · resumen de <mes>"). Acción primaria "Agregar tarjeta" (primitivo `Button`). En ambas plataformas el CTA SHALL abrir el flujo de alta de tarjeta: en web navega a `/cards/new` (o abre el drawer de alta); en mobile navega a la ruta `/cards/new` nativa. El CTA NO SHALL renderizarse como placeholder permanentemente disabled. La carga de catálogos (instituciones / redes) puede gatear el submit/CTA mientras resuelve (web deshabilita el CTA; mobile defiere la carga a la ruta `/cards/new`, que muestra un loading state propio).
2. **Hero del mes (card navy, dos columnas)**: el hero SHALL renderizarse como una card oscura navy (mismo patrón de superficie que el hero del dashboard). A la **izquierda**, **dos cifras** mostradas juntas, cada una en **Bimoneda** (ARS primario y USD subordinado, **NUNCA sumados ni convertidos**):
   - **A pagar (ahora)** (`summary.toPayARS` / `toPayUSD`): la suma del total a pagar de **todas** las tarjetas activas que ya tienen un resumen **cerrado e impago** (deuda firme, vence ~este mes). Cuando la cifra es cero, el hero SHALL mostrar **`$ 0`** — NO un texto de empty-state.
   - **En curso** (`summary.inProgressARS` / `inProgressUSD`): la suma de los resúmenes **abiertos (aún no cerraron) con saldo > 0** de **todas** las tarjetas activas. Es el **acumulado real** de los consumos del ciclo abierto (no una proyección): un piso que sigue creciendo hasta el cierre. SHALL llevar el caption **"se sigue sumando hasta el cierre"**. Cuando es cero, SHALL mostrar `$ 0`.
   A la **derecha**, **"Próximos cierres"**: una lista de **una tarjeta por fila** (`fecha de cierre · nombre`, **sin monto** — el monto por tarjeta vive en el detalle de cada tarjeta del listado), ordenada por **fecha de cierre** (NO de vencimiento) ascendente y **capada en `NEXT_CLOSES_CAP` (6)** (`summary.nextCloses`). En viewports angostos las dos zonas se apilan.
3. **Controles de vista**: exponen el modo de vista (`Por banco` agrupado, default; o plano) y los predicados `Todas`, `En uso`, `Vencen pronto`, `Con saldo`. Los controles NO SHALL alterar la semántica contable, solo el agrupado, el orden y el subconjunto visible.

   **Dos ejes, un estado (vinculante, ambas plataformas).** El modo de vista y el predicado son ejes **independientes** y SHALL modelarse como dos piezas de estado separadas, no como opciones excluyentes de un mismo valor. `Por banco` decide cómo se muestra la lista; los cuatro predicados deciden qué tarjetas entran. En consecuencia: elegir un predicado NO SHALL sacar al usuario del modo agrupado como efecto colateral, y pasar por `Por banco` NO SHALL borrar el predicado elegido — la selección SHALL sobrevivir al ida y vuelta. Cuando el modo es `Por banco`, la vista agrupada muestra **todas** las tarjetas: el predicado queda vivo en el estado pero sin aplicar.

   **Fallback por conteo vacío (vinculante, ambas plataformas).** Cuando un refetch deja el predicado activo en 0 resultados, la vista SHALL caer a `Todas` en lugar de dejar al usuario en una lista vacía.

   **Conteos.** Los conteos por predicado SHALL derivarse de `countByFilter` de `@grana/cards`, construido sobre la misma `applyFilter` que arma la lista, de modo que un conteo no pueda divergir de lo que seleccionar ese filtro muestra. Ninguna superficie SHALL recontar por su cuenta.

   La **composición** de los controles se resuelve por **ancho disponible**, no por plataforma:
   - **Mobile nativo, y web bajo el breakpoint `md`**: **dos** controles separados, porque cinco opciones no entran legibles en el ancho de un teléfono. (a) un control segmentado de **dos** opciones — `Por banco` (default) y `Lista` (plano); (b) una fila de **chips de filtro** que SHALL renderizarse **solo en modo `Lista`**, con los cuatro predicados (`Todas` default, `En uso`, `Vencen pronto`, `Con saldo`), cada chip acompañado de **su conteo de resultados**. Un chip cuyo conteo es 0 SHALL renderizarse deshabilitado (no seleccionable). Los chips SHALL dimensionarse por contenido y desplazarse horizontalmente si no entran, NUNCA repartirse el ancho a la fuerza.
   - **Web en `md` y hacia arriba**: un único control segmentado de cinco opciones (`Por banco` / `Todas` / `En uso` / `Vencen pronto` / `Con saldo`) en una sola fila, donde el ancho alcanza para las cinco etiquetas. Ese control SHALL ser una **proyección del mismo estado**, no un estado propio: la opción activa es `Por banco` cuando el modo es agrupado, y el predicado vigente cuando es plano; seleccionar un predicado implica el modo plano. Una opción de predicado cuyo conteo es 0 SHALL renderizarse deshabilitada, igual que su chip equivalente.

   Como las dos composiciones proyectan el mismo estado, cruzar el breakpoint (rotar el dispositivo, redimensionar la ventana) SHALL conservar el modo y el predicado vigentes.
4. **Vista compacta de tarjetas activas**. El componente público SHALL llamarse `Wallet` en ambas plataformas (mismo nombre que el actual), con presentación compacta agrupada por banco:
   - **Grupos por banco desplegables (collapsible).** Cada grupo tiene un encabezado con: chevron de colapso, dot del color del banco, nombre del banco, "N tarjetas · M en uso", total a pagar del banco (si > 0) y un **badge de urgencia** con el próximo vencimiento del grupo (color heredado del peor estado del grupo: rojo > ámbar > neutro). Tap/click en el encabezado expande/colapsa el cuerpo. La **disposición** de ese contenido se resuelve por **ancho disponible**, no por plataforma — «celular» es la app nativa **y** la web bajo el breakpoint `md`:
     - **Web en `md` y hacia arriba**: una sola línea, con el nombre truncado y el resto de los elementos sin encogerse.
     - **Celular**: **dos líneas** — línea 1 = dot + nombre del banco (una sola línea, truncado) + total a pagar alineado a la derecha; línea 2 = "N tarjetas · M en uso" + badge de urgencia alineado a la derecha. El chevron queda alineado al centro vertical de las dos líneas. El nombre del banco SHALL truncar antes que empujar el monto fuera del ancho visible.
     - **Badge en estado neutro**: en web `md+` el badge se renderiza siempre (mostrando "Al día" cuando el grupo no tiene urgencia); en **celular** el badge SHALL renderizarse **solo cuando el grupo tiene urgencia** (peor tono ≠ neutro), porque el ancho es escaso y el estado "al día" ya se lee de la ausencia de deuda y del indicador por fila.
   - **Auto-colapso inicial.** Un grupo SHALL arrancar **colapsado solo si todas sus tarjetas están al día y en $0** (sin deuda, sin saldo en ninguna moneda, sin alert de vencimiento). Cualquier grupo con al menos una tarjeta vencida, por vencer, o con saldo > 0 SHALL arrancar **expandido**.
   - **2 filas por tarjeta.** Cada tarjeta se renderiza en dos filas: **fila 1** = monograma de red + nombre | monto del resumen vigente | indicador de estado; **fila 2** = tres etiquetas micro apiladas **Cierre**, **Vence** y **Uso** (label en mayúscula + valor debajo). El valor de Uso es el **porcentaje del resumen vigente** sobre el límite (o el texto **"Sin límite"** cuando no hay límite).
   - **Web `md+`**: filas dentro de los grupos desplegables (no una tabla rígida de una sola fila por tarjeta), con el indicador de estado como **pill con texto** ("A pagar", "Sin consumos", …).
   - **Celular (nativo y web bajo `md`)**: lista densa equivalente (filas de ~2 líneas) agrupada por banco, sin tabla horizontal. La fila NO SHALL llevar el monograma de red (el cuadrado con la inicial): dentro de un grupo el banco ya está en el encabezado y la red suele estar en el nombre, y ese ancho lo necesitan el nombre y el monto. En su lugar, a la izquierda va el indicador de estado como **punto de color** del tono (no un pill con texto), de modo que la columna izquierda se lea de un vistazo como «qué tarjeta urge». Las fechas van debajo del nombre y el monto a la derecha. En un teléfono de 360px la fila SHALL tener lugar para un monto ARS de **hasta 7 cifras enteras** (p. ej. `$ 1.181.538,83`), con el USD subordinado debajo cuando existe, sin que el monto se superponga al nombre ni lo deje reducido a una o dos letras; el nombre SHALL truncar con «…» solo cuando de verdad no entra.
5. **Sección "Archivadas"** colapsable debajo, cerrada por defecto, solo cuando existe ≥1 tarjeta archivada, con encabezado "Archivadas (N)" y enlace al detalle de cada una. Web usa `<details>` nativo; mobile usa `Pressable` + `useState`.

**Estado por fila (vinculante).** Cada fila SHALL exponer SIEMPRE un indicador de estado (pill en web `md+`, punto en celular) derivado de `pillTone(activePeriod.alert, activePeriod.variant)` (a pagar / por vencer / al día / sin consumos). El indicador SHALL permanecer visible en cualquier orden o agrupado, de modo que una deuda no quede escondida; combinado con el badge de urgencia del encabezado y la regla de auto-colapso, un grupo con deuda nunca queda oculto sin señal. "Visible" es literal: los cuatro tonos SHALL pintarse con **tokens existentes del design system de la plataforma**. Una clase de color que el sistema de estilos no resuelve (p. ej. un color inexistente en `@grana/ui-tokens`) deja el indicador transparente y viola este requirement, aunque el elemento esté en el árbol.

**Bimoneda en el monto (vinculante).** La zona de monto del resumen SHALL respetar Bimoneda: si solo una moneda tiene saldo, ese monto; si ambas tienen saldo, ARS primario arriba y USD subordinado debajo, **nunca sumados ni convertidos**. Los montos de dinero usan los tonos editoriales (`text-income`/`text-expense`), no tokens crudos.

**"A pagar" vs "En curso" (vinculante).** Las dos cifras del hero son conceptos distintos y NO SHALL solaparse ni sumarse entre sí:
- **A pagar (ahora)** = resúmenes ya **cerrados e impagos** (`(end_date < hoy || due_date < hoy) && tx_count > 0 && !has_payment`). Es la deuda firme.
- **En curso** = el resumen **abierto** (no cerrado, sin pago) **con saldo > 0** de cada tarjeta activa. La cifra SHALL considerar el resumen abierto de **cada** tarjeta — incluidas las tarjetas que **además** tienen un resumen "a pagar", que tienen **dos resúmenes vivos** a la vez (el cerrado a pagar y el siguiente devengándose). Por lo tanto NO se deriva únicamente del `activePeriod` por tarjeta.

**Uso del resumen (vinculante).** El stat **Uso** de la fila 2 SHALL mostrar el porcentaje de uso del **resumen vigente**, calculado `min(100, round(pendingARS_del_resumen_vigente / credit_limit * 100))`, del resumen vigente, NO el cupo disponible. Cuando `credit_limit` es null, el stat Uso SHALL mostrar el texto **"Sin límite"**. Se renderiza como un stat apilado compacto junto a Cierre/Vence (no una barra ni pegado al monto de la derecha). Mismo tratamiento en web y mobile (paridad).

**Agrupación por banco (vinculante).** El agrupado usa el nombre de la institución (`institution.name`). Las tarjetas con `institution_id` null SHALL agruparse en un grupo fallback **"Sin banco"**, siempre último, nunca mezclado con otro banco.

**Tono "Sin consumos" (vinculante).** Cuando la tarjeta no tiene un resumen a pagar y su resumen vigente no tiene ninguna transacción imputada (`tx_count = 0`), el indicador SHALL mostrar **"Sin consumos"** en tono neutro (gris), con prioridad sobre "por vencer" y "al día": un resumen vacío no tiene nada que vencer. El tono "Sin consumos" NO SHALL contar para el predicado `Vencen pronto` ni para el badge de urgencia del grupo. El badge del encabezado de un grupo cuyas tarjetas están todas "Sin consumos" SHALL decir "Sin consumos" en web (y, como cualquier estado sin urgencia, no se renderiza en mobile).

**Conteo "en uso" (vinculante).** El contador "M en uso" del encabezado de grupo y el filtro `En uso` SHALL derivar del flag `inUse` por tarjeta (`activePeriod.tx_count > 0 || activeInstallmentsCount > 0`).

**Orden.** Los grupos se ordenan por su próximo vencimiento más urgente; dentro de cada grupo, las filas se ordenan por vencimiento ascendente. En modo "Todas" (plano), el orden SHALL ser por próximo vencimiento ascendente, con las tarjetas sin ciclo configurado al final.

La navegación de una fila (click web / tap mobile) SHALL ir a `/cards/[id]`. La vista incluye únicamente tarjetas activas (`is_active=true`).

#### Scenario: El hero muestra "A pagar ahora" y "En curso" en Bimoneda

- **WHEN** el usuario tiene una tarjeta con un resumen cerrado e impago de `$120.000` ARS, y dos tarjetas con resúmenes abiertos con saldo (`$80.000` ARS + `US$ 200` una, `$50.000` ARS la otra)
- **THEN** el hero, en una card navy, muestra **"A pagar"** = `$120.000` ARS
- **AND** muestra **"En curso"** = `$130.000` ARS primario y `US$ 200` USD subordinado, con el caption "se sigue sumando hasta el cierre"
- **AND** ninguna de las dos cifras suma ni convierte ARS y USD entre sí, ni suma "A pagar" con "En curso"

#### Scenario: Sin resúmenes cerrados, "A pagar" muestra $0 y "En curso" el acumulado del ciclo

- **WHEN** el usuario no tiene ningún resumen cerrado e impago, pero tiene resúmenes en curso con saldo por `$90.000` ARS
- **THEN** "A pagar" muestra **`$ 0`** (no un texto de empty-state)
- **AND** "En curso" muestra `$90.000` ARS

#### Scenario: "En curso" incluye el resumen abierto de una tarjeta que también tiene un "a pagar"

- **WHEN** una tarjeta tiene un resumen **cerrado e impago** de `$100.000` (cuenta en "A pagar") y, a la vez, su resumen **siguiente abierto** ya devengó `$30.000`
- **THEN** "A pagar" incluye los `$100.000` de esa tarjeta
- **AND** "En curso" incluye los `$30.000` del resumen abierto de esa misma tarjeta

#### Scenario: Próximos cierres lista una fila por tarjeta con período en curso, sin monto

- **WHEN** hay cuatro tarjetas con resúmenes en curso que cierran en distintas fechas
- **THEN** "Próximos cierres" muestra una fila por tarjeta (`fecha de cierre · nombre`, sin monto), ordenadas por fecha de cierre ascendente
- **AND** la lista incluye la tarjeta cuyo resumen "a pagar" está cerrado pero cuyo resumen siguiente sigue abierto (no se pierde su próximo cierre)
- **AND** la lista se capa en `NEXT_CLOSES_CAP` (6)

#### Scenario: El CTA "Agregar tarjeta" abre el flujo de alta nativo en mobile

- **WHEN** el usuario está en `/cards` mobile con las queries de catálogo ya cargadas y toca "Agregar tarjeta"
- **THEN** la app navega a la ruta de alta de tarjeta nativa (`/cards/new`)
- **AND** el CTA NO se renderiza como placeholder permanentemente disabled

#### Scenario: El encabezado de grupo se muestra en dos líneas (mobile)

- **WHEN** el usuario abre `/cards` en la app nativa, o en web en un viewport de 360px, y un grupo de banco tiene nombre largo ("Banco Patagonia"), 3 tarjetas, 2 en uso, `$284.500` a pagar y vencimiento el 25/06
- **THEN** la línea 1 del encabezado muestra el dot del banco, el nombre en una sola línea y el total a pagar alineado a la derecha
- **AND** la línea 2 muestra "3 tarjetas · 2 en uso" y el badge "vence 25/06" alineado a la derecha
- **AND** el nombre del banco se trunca si no entra, sin desplazar el total a pagar fuera del ancho visible ni cortar el badge

#### Scenario: El badge de urgencia no se renderiza en un grupo al día (mobile)

- **WHEN** un grupo de banco tiene todas sus tarjetas al día (peor tono neutro)
- **THEN** el encabezado del grupo en la app nativa y en web bajo `md` NO renderiza badge de urgencia
- **AND** el mismo grupo en web `md+` SÍ renderiza el badge con el texto "Al día"

#### Scenario: El modo de vista y el filtro son controles separados

- **WHEN** el usuario abre `/cards` en la app nativa, o en web en un viewport de 390px
- **THEN** ve un control segmentado de dos opciones, `Por banco` (seleccionada por default) y `Lista`
- **AND** los chips de filtro NO se muestran mientras el modo es `Por banco`
- **WHEN** el usuario selecciona `Lista`
- **THEN** aparece la fila de chips `Todas` (seleccionado), `En uso`, `Vencen pronto` y `Con saldo`, cada uno con su conteo de resultados
- **AND** la lista se muestra plana, ordenada por próximo vencimiento ascendente
- **AND** ninguna etiqueta de chip se corta ni se aplasta: los chips se dimensionan por su contenido y la fila desplaza horizontalmente si no entran

#### Scenario: Un filtro sin resultados no es seleccionable

- **WHEN** el usuario está en modo `Lista` y ninguna tarjeta cumple el predicado `Con saldo`
- **THEN** el chip `Con saldo` muestra conteo 0 y se renderiza deshabilitado
- **AND** tocarlo no cambia el filtro aplicado
- **AND** en web `md+`, donde el mismo predicado se ofrece como segmento del control de cinco opciones, ese segmento también se renderiza deshabilitado

#### Scenario: La elección de filtro sobrevive al ida y vuelta al agrupado

- **WHEN** el usuario selecciona el filtro `En uso`, vuelve a `Por banco` y luego vuelve a `Lista`
- **THEN** el filtro aplicado sigue siendo `En uso`
- **AND** mientras estuvo en `Por banco` la vista mostró todos los grupos con todas sus tarjetas

#### Scenario: Un refetch que vacía el filtro activo cae a `Todas`

- **WHEN** el usuario tiene el predicado `Con saldo` seleccionado y un refetch deja ese predicado en 0 resultados
- **THEN** la vista pasa a `Todas` y muestra la lista completa
- **AND** el usuario no queda en una lista vacía

#### Scenario: En `md` y hacia arriba web conserva el segmentado de cinco opciones (web)

- **WHEN** el usuario abre `/cards` en web en un viewport ≥ 768px
- **THEN** ve un único control segmentado con `Por banco` (seleccionada por default), `Todas`, `En uso`, `Vencen pronto` y `Con saldo` en una sola fila
- **AND** NO se renderiza una fila de chips separada
- **WHEN** el usuario selecciona `Vencen pronto` y luego achica la ventana por debajo de `md`
- **THEN** el control de dos opciones aparece con `Lista` seleccionada y el chip `Vencen pronto` activo
- **AND** el subconjunto de tarjetas mostrado no cambió al cruzar el breakpoint

#### Scenario: El indicador del tono "por vencer" se pinta con un token existente (mobile)

- **WHEN** una tarjeta tiene su resumen próximo a vencer (tono ámbar) en la app nativa
- **THEN** el dot de estado de su fila y el badge de urgencia de su grupo se pintan con el token `warning` del design system
- **AND** ninguna de las dos superficies usa una clase de color que `@grana/ui-tokens` no define

#### Scenario: Una tarjeta sin uso muestra "Sin consumos" y el ciclo en curso

- **WHEN** una tarjeta activa no tiene consumos desde su alta (último cierre cargado `2026-06-25`) y el usuario abre `/cards` con `today='2026-10-06'`
- **THEN** la fila muestra `$ 0` y el indicador "Sin consumos" en tono neutro
- **AND** las etiquetas Cierre y Vence muestran las fechas estimadas del ciclo que contiene `2026-10-06`
- **AND** la tarjeta no suma en "A pagar" ni aparece en el predicado `Vencen pronto`
- **AND** el badge de su grupo no muestra un vencimiento pasado en rojo

#### Scenario: Nombres de banco y de tarjeta legibles en un teléfono (web)

- **WHEN** el usuario abre `/cards` en web en un viewport de 360px, con el grupo "Santander" ($112.825,80 a pagar, vence 04/12) que contiene "Visa Santander" (A pagar) y "Amex Santander" (Sin consumos)
- **THEN** el encabezado del grupo muestra "Santander" completo en la primera línea, con el total a la derecha
- **AND** cada fila muestra a la izquierda un punto de color en lugar del monograma y del pill "A pagar" / "Sin consumos", el nombre de la tarjeta completo y el monto a la derecha
- **AND** al ensanchar la ventana a `md` o más, el encabezado vuelve a una línea y la fila vuelve a mostrar el monograma y el pill con texto

#### Scenario: Un monto de 7 cifras entra sin pisar el nombre en el celular

- **WHEN** la tarjeta "Mastercard Comafi" tiene `$ 1.181.538,83` y `US$ 120,00` a pagar y el usuario abre `/cards` en un teléfono de 360px (web o app nativa)
- **THEN** la fila muestra "Mastercard Comafi" completo y, a la derecha, `$ 1.181.538,83` con `US$ 120,00` debajo
- **AND** ningún texto se superpone a otro

### Requirement: El detalle de tarjeta muestra el resumen actual, próximo, y acciones primarias

El sistema SHALL renderizar el detalle de una tarjeta (`/cards/[id]`) organizado alrededor del **ciclo de vida del resumen**, derivado con `classifyPeriodsLifecycle(periods, today)` en `{ apagar?, curso, prox }`. NO mezcla los resúmenes: el "a pagar" (cerró y no venció), el "en curso" (abierto) y el "próximo" se muestran como entidades distintas. La estructura, de arriba hacia abajo:

1. **Back link** "‹ Tarjetas".
2. **Header de identidad**: avatar de marca (acento de la tarjeta), nombre y subtítulo banco/emisor. El header NO SHALL mostrar un pill de estado en ningún ancho ni plataforma: el paso resaltado del timeline y la card del resumen que sigue ya dicen en qué estado está la tarjeta. En web `md+` las acciones (Registrar consumo, editar, archivar/eliminar) van a la derecha del header. En **celular** (web bajo `md`) el nombre y el banco SHALL usar todo el ancho que deja el avatar; los íconos de editar y archivar/eliminar SHALL ir a la derecha de la línea del back link, y «Registrar consumo» NO SHALL estar en el header (en ese ancho es el «+» flotante, ver spec `transactions`). Ningún texto del header SHALL partirse letra por letra ni quedar tapado por una acción. En la **app nativa** el header es el `PageHeader` navy con el nombre como título y el banco como subtítulo; NO SHALL mostrar la palabra «Editar»: editar se ofrece como un **ícono de lápiz** en el slot de acciones del header (con etiqueta accesible «Editar»), el mismo ícono que usa la web.
3. **Timeline de ciclo de vida** horizontal: pasos `[A pagar] → En curso → Próximo`, cada uno con dot de color (terracota=a pagar, acento=en curso, gris=próximo), label y fecha ("vence DD/MM" / "cierra DD/MM"). El paso "A pagar" SHALL aparecer solo si existe ese resumen. NO SHALL haber un paso "Pagado": no tenía fecha ni se podía tocar, y solo le quitaba ancho a los pasos que importan; los resúmenes pagados se consultan en "Ver todos los resúmenes". Todos los pasos SHALL ser clickeables y seleccionar el período que se muestra abajo. En **celular** (app nativa y web bajo `md`) el timeline SHALL ser también horizontal y **compacto**: una sola franja con los pasos repartidos en el ancho, sin scroll lateral, cada paso con su dot, label y fecha (y la marca de fecha estimada cuando corresponde), y el paso seleccionado resaltado. NO SHALL volver a la lista vertical de un paso por fila: el objetivo es que la card del resumen a pagar (o la de en curso, si no hay a pagar) empiece dentro de la primera pantalla de un teléfono.
4. **Zona de resúmenes**, con la jerarquía puesta en lo que hay que pagar:
   - **Si hay "a pagar"**: una card hero terracota con eyebrow "RESUMEN A PAGAR", monto grande (ARS + USD aparte, nunca sumados), **una sola línea** "Cerró el X · vence el Y · en N días" (o "· vencido hace N días" si ya venció; "vence hoy" el día del vencimiento), con la cuenta regresiva en terracota y en negrita —no un número grande aparte—, y un CTA "Registrar pago" que navega a `/cards/[id]/periods/[periodId]/pay`. Debajo, la card "En curso" subordinada.
   - **Si NO hay "a pagar"**: la card "En curso" pasa a ser el hero (con ring de acento).
   - **Card "En curso"**: eyebrow "RESUMEN EN CURSO" + badge "Sumando consumos" (dot verde con pulso), monto acumulado hasta hoy (incluye las cuotas que caen en ese ciclo), el monto **en cuotas del ciclo** solo cuando lo hay, y **una sola línea** con el cierre: «Cierra DD/MM · en N días» (con «~» y «(estimado)» cuando la fecha es estimada, y «en N días» en negrita). Los textos de esta card (eyebrow y cuenta regresiva) SHALL ir en **colores neutros**, no en el color de la tarjeta: con un banco rojo se leían como una alarma, y en la app el rojo/terracota significa «hay que pagar». El color de la tarjeta queda para el borde de selección y el punto del timeline. La card NO SHALL mostrar la cantidad de movimientos (la lista del período, más abajo, ya la muestra en su título) ni un panel de ciclo con aro o barra de progreso y «día X de N»: se leía como un acertijo, y lo que la persona necesita —cuándo cierra y cuánto falta— ya está en esa línea.
   - **Mini "Próximo"**: fila con borde punteado "PRÓXIMO · cierra X · ya comprometido en cuotas" + monto + chevron, clickeable. Solo en web `md+`: en **celular** (web bajo `md` y app nativa) NO SHALL renderizarse, porque el paso "Próximo" del timeline compacto, a la vista justo arriba, ya da la fecha de cierre y lleva a ese resumen con un toque.
5. **Panel de límite (opcional)**:
   - Si `credit_limit` está cargado: "Límite usado $X de $Y" + "%" + barra (teñida con acento) + "Disponible $Z". El cálculo es ARS-only (Bimoneda + `I-CRED-9`).
   - Si `credit_limit` es `null`: un CTA "Cargá el límite para ver cuánto te queda disponible." + botón "Cargar límite" → `/cards/[id]/edit`.

El **período por defecto** al entrar SHALL ser "A pagar" si existe; si no, "En curso" (consistente con el requirement de priorización de deuda). El termómetro de tres columnas de la versión anterior se reemplaza por esta organización por ciclo de vida.

El caso `tarjeta_nueva` (sin movimientos ni pagos en ningún período) NO renderiza timeline ni zona de resúmenes: muestra un estado vacío con CTA "Registrar primer consumo". En ese caso, y en una tarjeta archivada, NO SHALL haber «+» flotante: el CTA grande ya cubre el alta, y una tarjeta archivada no recibe consumos desde su detalle.

**Registrar consumo en celular.** En el detalle de una tarjeta **activa con historial**, en celular (web bajo `md` y app nativa), registrar un consumo SHALL ofrecerse como el «+» flotante, que abre el alta de movimiento con **esa tarjeta preseleccionada**, y el contenido SHALL dejar espacio al final para que el botón no tape la última fila. En web `md+` el acceso sigue siendo el botón «Registrar consumo» del header y el «+» NO se renderiza.

El sistema SHALL mantener un único link "Ver todos los resúmenes →" hacia `/cards/[id]/periods` (sin links duplicados). El footer admin (Detalles, Editar, Archivar/Eliminar/Reactivar) se mantiene al pie.

#### Scenario: Detalle con resumen "a pagar" muestra hero terracota y countdown

- **WHEN** la tarjeta tiene un período `closed` sin pago con `$340.000` ARS, que cerró el `28/05` y vence el `10/06`, y `today='2026-06-01'`
- **THEN** se renderiza una card hero terracota "RESUMEN A PAGAR" con `$340.000`
- **AND** muestra en una sola línea "Cerró el 28/05 · vence el 10/06 · en 9 días", con "en 9 días" en terracota
- **AND** el CTA "Registrar pago" navega a `/cards/[id]/periods/[periodId]/pay`
- **AND** debajo aparece la card "En curso" subordinada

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
- **THEN** el panel de límite muestra "Cargá el límite para ver cuánto te queda disponible." con un botón "Cargar límite" hacia `/cards/[id]/edit`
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
- **AND** el header NO muestra el botón «Registrar consumo»; en su lugar está el «+» flotante abajo a la derecha

#### Scenario: El «+» flotante del detalle registra un consumo en esa tarjeta

- **WHEN** el usuario, en el celular (web o app), toca el «+» flotante en el detalle de "Visa Comafi"
- **THEN** se abre el alta de movimiento con "Visa Comafi" ya elegida
- **AND** al scrollear hasta el final, la última fila del detalle no queda tapada por el botón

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

---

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

El sistema SHALL aplicar Row Level Security sobre `card_periods` y `period_payments`. Para ambas tablas, la RLS SHALL exigir que `EXISTS (SELECT 1 FROM accounts WHERE id = card_periods.account_id AND user_id = auth.uid())`. La pertenencia se hereda vía join con la cuenta padre.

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

### Requirement: El pago de un resumen confirma las fechas del período en curso y crea el siguiente estimado

Cuando el resumen de un ciclo cierra, el banco emite el extracto e incluye en él las fechas del ciclo siguiente — el que está en curso al momento de pagar. El formulario de pago de P(n) SHALL pedir la **confirmación** de las fechas de P(n+1) (el período inmediatamente posterior al que se paga), pre-llenadas con las fechas persistidas de ese período. NO SHALL pedir fechas de períodos posteriores a P(n+1).

**Confirmación (pisado del estimado):** al registrar el pago, el sistema SHALL actualizar `end_date`/`due_date` de P(n+1) con las fechas ingresadas y marcar `is_estimated=false`. La actualización SHALL reusar la semántica de edición de fechas de período (cascada del borde y reasignación de transacciones):

- Si el cierre real es anterior al estimado, las transacciones de P(n+1) con `date` posterior al nuevo cierre SHALL reasignarse al período siguiente.
- Si P(n+2) existe con `is_estimated=true`, sin transacciones y sin pago, y el nuevo cierre de P(n+1) lo invadiera (`new_end_date >= P(n+2).end_date`), el sistema SHALL re-proyectarlo (`start_date = new_end_date + 1`, fechas re-estimadas) en lugar de rechazar. El rechazo existente de la edición de fechas aplica solo cuando el período siguiente tiene datos reales (transacciones, pago o fechas confirmadas).

**Período siguiente eager:** tras confirmar P(n+1), el sistema SHALL garantizar que exista P(n+2) con `is_estimated=true`, proyectado con el algoritmo de sugerencia desde los períodos confirmados. Si ya existía (generado lazy o re-proyectado), se conserva.

**Validación:** `next_end_date` SHALL ser posterior a `end_date` de P(n) (el `start_date` de P(n+1) es fijo: `P(n).end_date + 1`), y `next_due_date` posterior a `next_end_date`.

**Invariante resultante:** toda fecha de cierre/vencimiento confirmada (`is_estimated=false`) fue ingresada por el usuario en un momento en que el banco ya la había anunciado: P1 en el alta, P(n+1) al pagar P(n). `start_date` nunca se pide ni se estima.

#### Scenario: Pagar P1 confirma las fechas estimadas de P2 y crea P3 estimado

- **WHEN** una tarjeta tiene P1 (`end_date='2026-06-16'`, closed) y P2 estimado (`end_date='2026-07-14'` proyectado), y el usuario paga P1 ingresando `next_end_date='2026-07-16'`, `next_due_date='2026-07-22'`
- **THEN** P2 queda con `end_date='2026-07-16'`, `due_date='2026-07-22'`, `is_estimated=false`
- **AND** se crea P3 con `start_date='2026-07-17'`, `is_estimated=true`, fechas proyectadas
- **AND** P1 queda en estado `paid`

#### Scenario: El formulario de pago se pre-llena con las fechas persistidas del período en curso

- **WHEN** el usuario abre el formulario para pagar P1 y P2 existe con `end_date='2026-07-14'`, `due_date='2026-07-20'`
- **THEN** el formulario muestra `2026-07-14` y `2026-07-20` como valores iniciales de cierre y vencimiento
- **AND** el copy indica que son las fechas del ciclo en curso a confirmar con el resumen recibido

#### Scenario: Cierre real anterior al estimado reubica consumos al período siguiente

- **WHEN** P2 estimado tiene `end_date='2026-07-20'` con un consumo del `2026-07-18`, y al pagar P1 el usuario confirma `next_end_date='2026-07-16'`
- **THEN** P2 queda con `end_date='2026-07-16'`, `is_estimated=false`
- **AND** el consumo del `2026-07-18` queda asignado a P3 (estimado), creado o re-proyectado en la misma operación

#### Scenario: Validación rechaza un cierre que no es posterior al período pagado

- **WHEN** el usuario paga P1 (`end_date='2026-06-16'`) e ingresa `next_end_date='2026-06-10'`
- **THEN** la acción retorna un error localizado que nombra el cierre de P1 como ancla
- **AND** no se registra el pago ni se modifica ningún período

#### Scenario: P3 estimado vacío se re-proyecta en lugar de bloquear la confirmación

- **WHEN** existen P2 estimado (`end_date='2026-07-14'`) y P3 estimado sin transacciones ni pago (`end_date='2026-08-12'`), y al pagar P1 el usuario confirma `next_end_date='2026-08-15'` para P2
- **THEN** la confirmación procede: P2 queda con `end_date='2026-08-15'`, `is_estimated=false`
- **AND** P3 se re-proyecta con `start_date='2026-08-16'` y fechas re-estimadas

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

### Requirement: La cotización de la deuda USD se captura al pagar el resumen, no al registrar el consumo

El registro de un consumo en USD en una tarjeta NO SHALL exigir cotización: la deuda del período se computa por moneda (`pendingAmountARS` / `pendingAmountUSD`) y la conversión real ocurre recién al pagar el resumen, con la cotización del día de pago. El campo `fx_rate_to_ars` del consumo queda como dato opcional/histórico, sin uso contable en el alta.

Al pagar la deuda en dólares de un resumen, la cotización SHALL exigirse **solo cuando esa deuda se
pesifica**, es decir cuando la pata cancela deuda en USD con una transacción en ARS. En ese caso el
sistema SHALL pedir la cotización del día de pago (decimal de hasta 6 posiciones, sin agrupado de
miles), SHALL computar el monto de la transacción como `USD a cancelar × cotización`, mostrando el
desglose, y SHALL persistirla en la pata y en la transacción para trazabilidad. Cuando la deuda en
dólares se paga **con dólares**, el sistema NO SHALL pedir ni registrar cotización.

Sin deuda USD pendiente, el flujo de pago no pide cotización y no cambia.

A nivel base de datos, el invariante I-CRED-11 SHALL reflejar este modelo: el consumo USD en tarjeta acepta `fx_rate_to_ars` nulo (cuando está presente debe ser > 0), el consumo ARS lo rechaza, los gastos no-credit lo aceptan cuando es > 0 (pago de resumen pesificado), y todo tipo no-expense lo rechaza.

Los períodos SHALL exponer lo pagado y lo pendiente **por moneda**, y el detalle de una transacción de pago SHALL mostrar qué deuda del resumen canceló y con qué cotización, cuando hubo.

#### Scenario: Alta de consumo USD sin cotización

- **WHEN** el usuario registra un gasto en USD con una tarjeta de crédito
- **THEN** el formulario no pide cotización y el consumo se guarda con `fx_rate_to_ars` nulo
- **AND** el consumo suma a la deuda USD del período, separada de la ARS

#### Scenario: Pesificar la deuda USD pide la cotización del día

- **WHEN** el usuario elige pagar en pesos la porción USD de un resumen con `pendingAmountUSD > 0`
- **THEN** el formulario muestra un campo de cotización (ARS por 1 USD) obligatorio
- **AND** al cargarla muestra el desglose: USD a cancelar × cotización = monto de la transacción

#### Scenario: El backend rechaza pesificar deuda USD sin cotización

- **WHEN** llega una pata con `settles_currency='USD'` y transacción en ARS, sin cotización (> 0)
- **THEN** la acción retorna un error localizado y no registra nada

#### Scenario: Pagar la deuda USD con dólares no registra cotización

- **WHEN** el usuario cancela US$ 1.932,40 del resumen desde una cuenta en dólares
- **THEN** ni la pata ni la transacción persisten `fx_rate_to_ars`

#### Scenario: La cotización queda registrada en la pata pesificada

- **WHEN** se confirma una pata que pesifica US$ 1.932,40 con cotización `1.230,50`
- **THEN** la pata persiste `fx_rate_to_ars = 1230.50` y la transacción de pago también

#### Scenario: Confirmar recurrencia USD en tarjeta no pide cotización

- **WHEN** el usuario confirma una instancia recurrente de gasto USD sobre una tarjeta
- **THEN** el confirm no pide cotización y genera el consumo USD sin `fx_rate_to_ars`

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

### Requirement: El header de `/cards` se renderiza desde el primer paint y sus secciones cargan independientemente

El header de `/cards` SHALL renderizarse desde el primer paint sin esperar al fetch del contenido del módulo. El cuerpo de la ruta — hero del mes, wallet de tarjetas activas, sección de archivadas — SHALL renderizarse como secciones aisladas, cada una con su propio fallback de carga y de error, de modo que un fallo en una sección no tire la ruta ni esconda el header. El mecanismo cambia según la plataforma:

**Web — estructura de archivos:**

- `apps/web/app/(app)/cards/layout.tsx` (server component, sync) SHALL montar `<CardsHeader />` y renderizar `{children}` debajo. El header persiste como chrome del segmento entre transiciones de `{children}` (loading, error, navegación a hijos como `/cards/[id]`).
- `apps/web/app/(app)/cards/loading.tsx` SHALL renderizar los skeletons shape-matched de las tres secciones (month hero skeleton + wallet skeleton + archived cards skeleton) en la misma disposición que el cuerpo de la ruta. Actúa como fallback del `{children}` del layout durante la transición de segmento.
- `apps/web/app/(app)/cards/page.tsx` SHALL renderizar el scaffold de `<Suspense>` envuelto por el Client Component error boundary (`CardsErrorBoundary`), SIN remontar el header. El page MAY seguir siendo async para `await getTranslations()` si las strings de los `<SectionFallback>` se resuelven server-side ahí, o MAY migrarlas a containers async dedicados para volverse sync; ambas opciones son válidas siempre que el header no se duplique.
- El page NO SHALL preguntar por su cuenta quién está logueado ni hacer `redirect('/login')`: el auth check ya lo cubre `(app)/layout.tsx`.

**Web — header (`<CardsHeader />`), comportamiento sin cambios:**

El header (título "Tarjetas", subtítulo `"{count} tarjetas de crédito · resúmenes de {mes}"`, botón "Agregar tarjeta") SHALL ser un Client Component que ejecuta sus propias queries con el cliente de datos del browser y SHALL exhibir un estado de carga mientras esas queries no resuelven:

- El **count** del subtítulo SHALL renderizarse como `"-"` (guion) mientras la query no resuelve. Cuando resuelve, SHALL pasar al número real de tarjetas activas. Si la query falla, SHALL permanecer en `"-"` indefinidamente para no bloquear la lectura del resto del header.
- El **mes** del subtítulo SHALL derivarse de `getTodayAR()` (idéntico criterio que el header del dashboard) y NO SHALL depender de ninguna query — está disponible desde el primer render.
- El botón "Agregar tarjeta" SHALL renderizarse en estado **disabled** mientras las queries de catálogos necesarias para abrir el drawer (`institutions`, `card_networks`) no resuelvan. SHALL aparecer con su tipografía e ícono completos pero sin abrir el drawer al click. Cuando esas queries resuelven, SHALL pasar a habilitado. Si esas queries fallan, el botón SHALL permanecer disabled para no abrir un drawer sin data.

**Web — cuerpo (scaffold de Suspense):**

El cuerpo de la ruta web SHALL renderizarse como un scaffold de `<Suspense>` boundaries, cada uno con un fallback visualmente coherente (estilo `SectionFallback` ya usado en dashboard: borde dashed, mensaje de carga, min-height que aproxima el tamaño del contenido final). Cada sección SHALL fetchar su propia data en un container server async aislado:

- `CardsMonthHeroContainer` SHALL llamar `getCardsMonthSummary()`.
- `WalletContainer` SHALL llamar `getCreditCards` filtrando tarjetas activas únicamente.
- `ArchivedCardsContainer` SHALL llamar `getCreditCards` filtrando tarjetas archivadas únicamente.

Cada container web SHALL envolver su fetch en un `try/catch`. Si la query falla, el container SHALL devolver `<SectionFallback message={<mensaje de error de esa sección>} />` en vez de propagar el throw. Esto SHALL aislar errores entre secciones.

La ruta web SHALL incluir un Client Component error boundary (`CardsErrorBoundary`) que envuelva el scaffold de Suspense como red de seguridad para cualquier throw que escape al try/catch de los containers. Cuando ese boundary captura, SHALL renderizar `<RouteError>` en el área del contenido **sin tapar el header** (que vive en el layout y queda fuera del boundary), con un `onRetry` que resetea el state del boundary.

**Mobile (`apps/mobile/app/(app)/(tabs)/cards/index.tsx`).** Sin cambios respecto a la versión previa. El header SHALL ser un componente que envuelve el `PageHeader` custom del app mobile (nunca el header nativo del stack), con:

- Título "Tarjetas".
- Subtítulo `"{count} tarjetas de crédito · resúmenes de {mes}"`. Mientras la query del count no resuelve (o si falla), el subtítulo SHALL mostrar `-` en el slot del número. El mes se deriva de `getTodayAR()` y NO depende de ninguna query.
- Acción derecha: CTA "Agregar tarjeta" en estado **disabled placeholder** mientras la ruta `/cards/new` mobile no exista. SHALL renderizarse con su ícono y label, sin onPress activo. Cuando aterrice `/cards/new` mobile, pasará a habilitado vía actualización del propio componente.

El cuerpo mobile SHALL componerse de tres secciones independientes, cada una con su propia query react-query y su propio fallback de carga/error:

- `CardsMonthHero`: react-query con key `['cards', 'month-summary']` llamando `getCardsMonthSummary()`. Mientras `isPending`, SHALL renderizar `<SectionFallback message="Cargando resumen del mes…" />`. Si `isError`, SHALL renderizar `<SectionFallback message="No pudimos cargar el resumen del mes" />`.
- `Wallet`: react-query con key `['cards']` llamando `getCreditCards({ includeArchived: false })`. Mientras `isPending`, SHALL renderizar `<SectionFallback message="Cargando tarjetas…" />`. Si `isError`, SHALL renderizar `<SectionFallback message="No pudimos cargar las tarjetas" />`. Si la query resuelve con cero tarjetas activas, SHALL renderizar el estado vacío del wallet (mismo copy que web).
- `ArchivedCardsSection`: react-query con key `['cards', 'archived']` llamando `getCreditCards({ archivedOnly: true })`. Mientras `isPending`, NO SHALL ocupar espacio visible (la sección entera es opcional). Si `isError`, SHALL renderizar un `<SectionFallback>` discreto al final del scroll. Si resuelve con cero, NO SHALL renderizar nada.

Un error en una sección NO SHALL afectar el render de las otras ni del header. Mobile NO usa un error boundary global para esta ruta; el aislamiento se logra porque cada query react-query maneja su propio error sin throw al render parent.

Esta receta SHALL seguir el patrón "in-page loading y error para mantener el chrome visible" descripto en el spec `route-loading-and-errors`. La versión web es consumidor de **Variant C** (junto con `/dashboard`, `/transactions` y `/accounts`); la versión mobile lo implementa con el toolkit del app mobile.

#### Scenario: El header se ve antes de que resuelvan las queries del módulo (web)

- **WHEN** un usuario web navega a `/cards` y las queries del header (count, institutions, card_networks) todavía no resolvieron
- **THEN** el header ya está montado con el título "Tarjetas" y el subtítulo `"- tarjetas de crédito · resúmenes de {mes}"`
- **AND** el botón "Agregar tarjeta" está visible pero disabled
- **AND** el cuerpo del módulo muestra los `<SectionFallback>` (durante el render del page) o los skeletons shape-matched (durante la transición de segmento, cuando `cards/loading.tsx` cubre el área del contenido)

#### Scenario: El header persiste durante navegación entre rutas hermanas del shell (web)

- **WHEN** un usuario está en `/dashboard` y navega a `/cards`
- **THEN** durante la transición del segmento, el `<CardsHeader />` aparece desde el primer paint del nuevo segmento (proviene de `cards/layout.tsx`)
- **AND** el área del contenido muestra los skeletons shape-matched de `cards/loading.tsx` mientras el `page.tsx` resuelve
- **AND** el header NO se reemplaza por un spinner full-screen del layout group `(app)` en ningún momento

#### Scenario: Resolver las queries del header actualiza el count y habilita el botón (web)

- **WHEN** las queries del header resuelven con 3 tarjetas activas
- **THEN** el subtítulo del header pasa a `"3 tarjetas de crédito · resúmenes de {mes}"`
- **AND** el botón "Agregar tarjeta" pasa a habilitado y abre el drawer al click

#### Scenario: Fallo de la query de catálogos deja el botón disabled (web)

- **WHEN** la query de `institutions` o `card_networks` falla
- **THEN** el botón "Agregar tarjeta" permanece disabled
- **AND** el resto del header (título, mes, count cuando resuelva) sigue visible y funcional

#### Scenario: Fallo del count deja el subtítulo en guion sin afectar el resto (web)

- **WHEN** la query del count de tarjetas activas falla
- **THEN** el subtítulo del header sigue mostrando `"- tarjetas de crédito · resúmenes de {mes}"` indefinidamente
- **AND** el botón "Agregar tarjeta" puede igual estar habilitado si las queries de catálogos resolvieron

#### Scenario: Cada sección muestra su propio fallback de carga mientras la otra ya cargó (web)

- **WHEN** el hero del mes ya resolvió pero la query del wallet aún no
- **THEN** el hero se muestra con su data
- **AND** el wallet sigue mostrando su `<SectionFallback>` con mensaje de carga
- **AND** la sección de archivadas muestra independientemente su propio estado (loading o ya resuelto)

#### Scenario: Un error en una sección no tira la ruta ni esconde el header (web)

- **WHEN** la query de `getCardsMonthSummary()` falla en web
- **THEN** el área del hero muestra `<SectionFallback>` con un mensaje de error
- **AND** el header permanece visible y completamente funcional
- **AND** el wallet y las archivadas siguen renderizándose normalmente con su propia data
- **AND** el `error.tsx` del layout group `(app)` NO se monta

#### Scenario: Un throw fuera de los containers es capturado por el error boundary in-page (web)

- **WHEN** un throw ocurre durante el render del page (no del layout) fuera de los `try/catch` de los containers
- **THEN** el `CardsErrorBoundary` captura el throw
- **AND** el área del contenido se reemplaza por `<RouteError>` con su botón "Reintentar"
- **AND** el header de la ruta (que vive en el layout) sigue visible
- **AND** presionar "Reintentar" resetea el state del boundary y vuelve a intentar el render del page

#### Scenario: La sección de archivadas no se renderiza cuando el usuario no tiene archivadas (web)

- **WHEN** la query de tarjetas archivadas resuelve con cero filas
- **THEN** el `ArchivedCardsContainer` no renderiza ni el header ni el contenedor de la sección
- **AND** el `<SectionFallback>` de archivadas deja de mostrarse al resolver la query (no queda un slot vacío visible)

#### Scenario: El PageHeader mobile se ve antes de que resuelvan las queries del módulo

- **WHEN** un usuario mobile abre `/cards` y las queries de count, month-summary y cards todavía no resolvieron
- **THEN** el `PageHeader` ya está montado con título "Tarjetas" y subtítulo `"- tarjetas de crédito · resúmenes de {mes}"`
- **AND** el CTA "Agregar tarjeta" está visible en estado disabled
- **AND** cada una de las secciones del cuerpo muestra su propio `<SectionFallback>` de carga

#### Scenario: Resolver la query del count en mobile actualiza el subtítulo

- **WHEN** la query del count mobile resuelve con 3 tarjetas activas
- **THEN** el subtítulo del header pasa a `"3 tarjetas de crédito · resúmenes de {mes}"`
- **AND** el CTA "Agregar tarjeta" permanece en estado disabled (la ruta `/cards/new` mobile aún no existe en este change)

#### Scenario: Fallo del count en mobile deja el subtítulo en guion sin afectar el resto

- **WHEN** la query del count mobile falla
- **THEN** el subtítulo del header sigue mostrando `"- tarjetas de crédito · resúmenes de {mes}"` indefinidamente
- **AND** las otras secciones siguen renderizándose normalmente con su propia data

#### Scenario: Falla la query del hero del mes en mobile sin tirar la ruta

- **WHEN** la query `getCardsMonthSummary()` mobile falla
- **THEN** la sección del hero muestra `<SectionFallback>` con su mensaje de error
- **AND** el header permanece visible y completamente funcional
- **AND** el wallet y las archivadas siguen renderizándose normalmente con su propia data
- **AND** la pantalla `/cards` mobile no muestra una pantalla de error global

#### Scenario: Falla la query del wallet en mobile sin tirar la ruta

- **WHEN** la query `getCreditCards({ includeArchived: false })` mobile falla
- **THEN** la sección del wallet muestra `<SectionFallback>` con su mensaje de error
- **AND** el header, el hero del mes y la sección de archivadas siguen renderizándose normalmente

#### Scenario: La sección de archivadas mobile no se renderiza cuando el usuario no tiene archivadas

- **WHEN** la query mobile de tarjetas archivadas resuelve con cero filas
- **THEN** la sección "Archivadas" mobile no renderiza ni el encabezado ni el contenedor
- **AND** no queda un slot vacío ni un `<SectionFallback>` visible al final del scroll

#### Scenario: Cargando archivadas en mobile no ocupa espacio visible

- **WHEN** la query mobile de tarjetas archivadas todavía está `isPending`
- **THEN** la sección "Archivadas" mobile no renderiza un fallback ni ocupa espacio en el scroll
- **AND** el resto de las secciones se ven sin gap reservado

### Requirement: El estilo visual de `/cards` (raíz) sigue el handoff `docs/design/cards/` y respeta sus no-goals

El sistema SHALL renderizar la ruta `/cards` (raíz, sin segmentos hijos) como la **vista compacta agrupada por banco** descripta en el requirement del listado, siguiendo el mockup de referencia `docs/mockups/cards-compact-final.png` como referencia **normativa de jerarquía y composición**, no de pixel-perfect: la implementación SHALL usar los tokens, primitivos y componentes existentes del codebase, no copiar valores literales del mock.

**Hero navy.** El hero del mes se renderiza como una **card oscura navy** (mismo patrón de superficie que el hero del dashboard: `bg-surface-dark`/`bg-navy`, texto blanco): a la izquierda **dos cifras** en Bimoneda (ARS primario + USD subordinado por separado; si una moneda es 0, su línea USD MAY omitirse, pero la cifra ARS sigue mostrando `$ 0`):
- **A pagar (ahora)** — resúmenes cerrados e impagos.
- **En curso** — resúmenes abiertos con saldo; acumulado del ciclo, con caption "se sigue sumando hasta el cierre".
A la derecha, **"Próximos cierres"** — una tarjeta por fila (`fecha de cierre · nombre`, sin monto), ordenada por fecha de cierre y capada en `NEXT_CLOSES_CAP` (6). NO muestra otros KPIs separados.

**Reglas de presentación de la vista compacta.**

- **Web**: grupos por banco **desplegables** con encabezado (chevron, dot del banco, nombre, "N tarjetas · M en uso", total a pagar del banco, badge de urgencia). Default "Por banco". Los controles de vista se componen según el ancho: en `md+` un segmentado único de cinco opciones; bajo `md`, el segmentado `Por banco` / `Lista` más los chips de filtro con conteo visibles solo en `Lista`, según fija el requirement del listado. Auto-colapso de bancos 100% al día y en $0. Cada tarjeta en **2 filas** (identidad + resumen + estado; etiquetas apiladas Cierre/Vence/Uso, con Uso = % del resumen o "Sin límite"). NO SHALL renderizarse como wallet de cards grandes ni como carrusel.
- **Mobile**: lista densa equivalente (filas de ~2 líneas) agrupada por banco y desplegable, sin tabla horizontal, con dot de estado por fila. NO SHALL renderizarse como carrusel de cards grandes. Los controles de vista son **dos** (segmented `Por banco` / `Lista` + chips de filtro con conteo, visibles solo en `Lista`) —la misma composición que web adopta bajo `md`— y el encabezado de grupo ocupa **dos líneas**, según fija el requirement del listado; el dot de estado y el badge de urgencia usan tokens existentes de `@grana/ui-tokens`.

**Datos habilitados (actualizado).** Además de los datos que ya devolvían `getCreditCards()` y `getCardsMonthSummary()`, este requirement HABILITA y REQUIERE:
- `institution.name` en el embed de `getCreditCards()`, expuesto en `CreditCardSummary`, para agrupar y labelar por banco.
- `inUse: boolean` en `CreditCardSummary`, derivado como `activePeriod.tx_count > 0 || activeInstallmentsCount > 0`, para el contador "M en uso" y el filtro `En uso`.
- Resolución de `networkNames` en mobile, para el monograma/red de cada fila.
- En `getCardsMonthSummary()`: la cifra **"En curso"** por moneda (`inProgressARS` / `inProgressUSD`), agregando el resumen abierto con saldo de cada tarjeta activa (incluido el resumen siguiente de una tarjeta que también tiene un "a pagar"), y el **monto** por fila de `nextCloses`. Esto SHALL resolverse sin introducir N+1 (extendiendo la data por-tarjeta que ya alimenta `getCreditCards()`).
No SHALL agregarse migraciones de base de datos (`institutions.name` ya existe); todo lo anterior es read-path y presentación. La lógica de agrupar/ordenar/auto-colapsar/agregar MAY vivir como helpers puros en `lib/cards/`.

**Bimoneda y montos.** Los montos de dinero usan los tonos editoriales (`text-income`/`text-expense`); ARS y USD nunca se suman ni convierten; no se ocultan negativos ni valores clamped.

**Uso del resumen honesto.** El stat Uso SHALL representar el uso del resumen vigente (no cupo disponible) y mostrar "Sin límite" cuando `credit_limit` es null.

**Acciones del header.** El botón "+ Agregar tarjeta" SHALL seguir usando el primitivo `Button`. El CTA mobile permanece disabled placeholder mientras `/cards/new` mobile no exista.

**Web y mobile son implementaciones nativas en paralelo.** La paridad se mantiene en estructura y jerarquía visual (hero unificado con sus dos cifras, grupos desplegables, 2 filas por tarjeta, estado por fila, bimoneda), NO en JSX compartido. JSX SHALL NO compartirse entre `apps/web` y `apps/mobile`; la lógica pura de agrupar/ordenar/derivar/auto-colapsar/agregar MAY compartirse a nivel de helpers en `lib/cards/`. La implementación mobile del hero de dos cifras MAY quedar como follow-up, manteniendo la paridad estructural cuando se haga.

**No-goals (actualizado, vinculantes).** El rediseño SHALL:
- Permitir filtros/orden, agrupación por banco y colapso de grupos como controles de vista (esto **deroga** el no-goal previo "NO agrega búsqueda, filtros ni ordenamiento" en lo que respecta a filtros/orden/agrupado/colapso; un input de búsqueda de texto libre SIGUE fuera de alcance).
- Permitir los campos y queries nuevos enumerados arriba (esto **deroga** el no-goal previo "NO introduce datos ni queries nuevas").
- Extender el hero con la cifra **"En curso"** y ampliar la lista de "Próximos cierres" (esto **deroga**, acotado a eso, el no-goal previo "NO rediseñar el hero ni agregar KPIs nuevos").

El rediseño NO SHALL:
- Sumar o convertir ARS y USD en un único número.
- Agregar al hero cifras/KPIs más allá de "A pagar (ahora)" y "En curso", ni rediseñar el resto del listado (wallet, grupos, filas).
- Agregar acciones de tarjeta nuevas: el único gesto sobre la fila sigue siendo navegar a `/cards/[id]` (sin kebab, share, duplicar, exportar). El tap sobre el encabezado de grupo solo colapsa/expande.
- Introducir, en v1, persistencia del estado de colapso entre sesiones, "uso de límite real" con cuotas futuras de todos los períodos, ni un rail lateral de bancos.

Cualquier propuesta que viole un no-goal vigente SHALL abrir un change OpenSpec nuevo y modificar este requirement antes de implementarse.

#### Scenario: La ruta sigue el mockup de la vista compacta

- **WHEN** un desarrollador implementa el rediseño visual de `/cards`
- **THEN** la composición sigue la estructura del mockup `docs/mockups/cards-compact-final.png`: header con título + acción primaria, hero unificado (A pagar + En curso, ARS/USD; próximos cierres), controles de vista (en web `md+` el segmented único de cinco opciones; en mobile nativo y en web bajo `md` el segmented `Por banco` / `Lista` más los chips de filtro), vista compacta de grupos desplegables con filas de 2 líneas, y sección archivadas opcional al final
- **AND** los valores visuales se derivan de tokens y primitivos existentes, no de hex literales copiados del mock

#### Scenario: El hero navy muestra "A pagar" y "En curso", y próximos cierres con monto

- **WHEN** el usuario tiene `$200.000` ARS a pagar (cerrados-impagos), `US$ 200` en curso, y dos tarjetas que cierran `18/06`
- **THEN** el hero, en una card navy, muestra "A pagar" y "En curso" como dos cifras separadas, cada una con ARS primario y USD subordinado
- **AND** los valores NO se suman ni se convierten en un único número
- **AND** muestra "Próximos cierres" (una tarjeta por fila, `fecha · nombre`, sin monto, capada en 6), sin otros chips/KPIs separados

#### Scenario: La vista compacta reemplaza el wallet de cards

- **WHEN** se revisa la ruta implementada bajo este requirement
- **THEN** en web `/cards` se renderiza como grupos por banco desplegables con filas de 2 líneas (no como grilla ni carrusel de cards grandes)
- **AND** en mobile se renderiza como lista densa agrupada por banco (no como carrusel de cards grandes)

#### Scenario: Filtros, agrupación y colapso están permitidos; la búsqueda de texto no

- **WHEN** se revisa la ruta implementada
- **THEN** existen controles de orden/filtro (al menos el modo agrupado "Por banco" y el modo plano sin predicado) y los grupos de banco se pueden colapsar/expandir
- **AND** NO existe un input de búsqueda de texto libre en el header ni en las secciones

#### Scenario: Los campos y queries nuevos están habilitados

- **WHEN** se inspecciona la implementación tras este change
- **THEN** `getCreditCards()` embebe `institution.name` y `CreditCardSummary` expone el nombre del banco y `inUse`
- **AND** `getCardsMonthSummary()` expone la cifra "En curso" por moneda y el monto por fila de próximos cierres, sin N+1
- **AND** en mobile las filas resuelven `networkNames`
- **AND** NO se agregan migraciones de base de datos

#### Scenario: El rediseño NO agrega acciones de tarjeta nuevas

- **WHEN** se revisa una fila de la vista compacta
- **THEN** el único gesto que dispara acción sobre la fila es el click/tap, que navega a `/cards/[id]`
- **AND** el tap sobre el encabezado de grupo solo colapsa/expande, sin navegar
- **AND** NO aparece un kebab por fila, ni botones de share / duplicar / exportar

#### Scenario: Las acciones tipo CTA usan el primitivo Button

- **WHEN** se renderiza la acción "+ Agregar tarjeta" del header
- **THEN** composa el primitivo `Button`, sin clases `bg-primary` / `bg-emerald` ni paddings ad-hoc inline
- **AND** el CTA "Agregar tarjeta" mobile permanece disabled placeholder mientras `/cards/new` mobile no exista

#### Scenario: Web y mobile se implementan en paralelo

- **WHEN** se implementa el rediseño
- **THEN** los componentes web y mobile viven en árboles paralelos sin compartir JSX
- **AND** la paridad se mantiene en estructura (header → hero unificado → controles → grupos desplegables → archivadas) y jerarquía visual (estado por fila, agrupación por banco, ARS primario / USD subordinado)
- **AND** la lógica pura de agrupar/ordenar/derivar/auto-colapsar MAY compartirse a nivel de helpers en `lib/cards/`

### Requirement: Cada tarjeta recuerda su alícuota de impuesto de sellos

El sistema SHALL almacenar por tarjeta una alícuota de impuesto de sellos (`stamp_tax_rate`), oculta para el usuario. El valor `NULL` significa que la tarjeta todavía no tiene alícuota conocida. La alícuota solo puede tener valor en cuentas de tipo crédito.

#### Scenario: Tarjeta sin alícuota conocida

- **WHEN** se crea una tarjeta de crédito
- **THEN** su `stamp_tax_rate` es `NULL` (todavía no conocida)

#### Scenario: La alícuota se persiste al confirmarse el primer sello

- **WHEN** el usuario confirma un monto de impuesto de sellos mayor a cero al pagar un resumen de una tarjeta cuya `stamp_tax_rate` es `NULL`
- **THEN** el sistema deriva la alícuota como `monto ÷ base` (base = total ARS del resumen) y la persiste en la tarjeta

#### Scenario: Una cuenta que no es de crédito no puede tener alícuota

- **WHEN** se intenta asignar una `stamp_tax_rate` a una cuenta cuyo `type` no es `credit`
- **THEN** la operación es rechazada por la restricción de integridad

### Requirement: El pago de un resumen incorpora el impuesto de sellos

Al pagar un resumen, el sistema SHALL ofrecer registrar el impuesto de sellos y, si el usuario confirma un monto mayor a cero, incluirlo en el monto total pagado. El monto del sello SHALL ser siempre editable antes de confirmar el pago.

La base de cálculo SHALL ser el total ARS del resumen —consumos `pending` en ARS menos reintegros—, **más las percepciones sobre consumos en dólares que se registran en el mismo pago**, si las hay. Es lo que hace el banco: el sello en pesos alcanza también a esas percepciones. Cuando los dólares se pagan con dólares no hay percepciones, y la base es la de hoy. La base SHALL determinarse **antes** de registrar cualquier movimiento de sello, de modo que ninguno de los dos sellos, el de pesos ni el de dólares, entre en esa base.

#### Scenario: Primera vez — selector de monto sin mencionar el porcentaje

- **WHEN** el usuario va a pagar un resumen de una tarjeta cuya `stamp_tax_rate` es `NULL`
- **THEN** el sistema muestra un selector de montos en pesos (sugerencias calculadas a partir de las alícuotas más comunes, una opción de monto libre y una opción «Sin sellos»)
- **AND** muestra un aviso de que el dato se pide solo esta vez y que en los próximos resúmenes se sugerirá solo
- **AND** no se menciona ningún porcentaje al usuario

#### Scenario: Próximas veces — monto pre-cargado y editable

- **WHEN** el usuario va a pagar un resumen de una tarjeta con `stamp_tax_rate` conocida
- **THEN** el campo de impuesto de sellos viene pre-cargado con `round(base × stamp_tax_rate)`
- **AND** el usuario puede editar ese monto antes de confirmar

#### Scenario: El monto del sello se suma al total pagado

- **WHEN** el usuario confirma el pago con un monto de sello mayor a cero
- **THEN** el monto total pagado (la expensa en la cuenta de pago) es `consumos + sello`

#### Scenario: Las percepciones del pago entran en la base del sello en pesos

- **WHEN** una tarjeta con `stamp_tax_rate = 0,001` paga un resumen que debe $27.856,20 en pesos, y el usuario confirma percepciones por $327,96, $2.295,73 y $3.279,62
- **THEN** el sello sobre pesos se sugiere en $33,76, que es 0,1% de $33.759,51
- **AND** el sello sobre dólares no forma parte de esa base

### Requirement: El impuesto de sellos se registra como movimiento dentro del resumen pagado

Cuando el usuario confirma un monto de impuesto de sellos mayor a cero al pagar, el sistema SHALL registrar una transacción de la tarjeta asignada a ese período, con fecha igual al último día del resumen (`end_date` del período), categoría sistema `impuestos` y subcategoría `impuesto-de-sellos`, en ARS, y SHALL dejarla dentro del resumen pagado.

#### Scenario: El sello queda como movimiento pagado del período

- **WHEN** el usuario confirma el pago con un monto de sello mayor a cero
- **THEN** se inserta una transacción de tipo gasto en la tarjeta, asignada a ese período (`card_period_id`), con fecha igual al `end_date` del período, categoría `impuestos` / subcategoría `impuesto-de-sellos`, en ARS
- **AND** esa transacción queda en estado `paid` junto con el resto del resumen

#### Scenario: Monto cero no registra movimiento ni cambia la alícuota

- **WHEN** el usuario indica "No me cobraron sellos" o deja el monto en cero
- **THEN** no se inserta ningún movimiento de sello
- **AND** la `stamp_tax_rate` de la tarjeta no se modifica

#### Scenario: La base excluye el propio sello

- **WHEN** se calcula el monto del sello a partir de la alícuota
- **THEN** la base usada es el total del resumen previo a la inserción del sello, de modo que el sello no se incluye en su propia base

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
- **THEN** el shell invoca los `revalidatePath` que esa action invocaba antes (`/cards`, `/transactions`, `/shared` según corresponda)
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

### Requirement: El pago de resumen sugiere la cuenta de débito del mismo banco

Al abrir la pantalla de pago de un resumen, el sistema SHALL preseleccionar como cuenta de débito una cuenta activa del **mismo banco (institución) que la tarjeta** que se paga, cuando exista una con ARS activo. Si no existe una cuenta de esa institución, SHALL caer en la primera cuenta de débito disponible. La lista completa sigue disponible para que el usuario elija otra.

#### Scenario: Hay una cuenta del mismo banco que la tarjeta

- **WHEN** el usuario abre el pago del resumen de una tarjeta del banco X y tiene una cuenta activa del banco X con ARS
- **THEN** la cuenta de débito viene preseleccionada con esa cuenta del banco X

#### Scenario: No hay cuenta del mismo banco

- **WHEN** el usuario abre el pago y no tiene ninguna cuenta de la institución de la tarjeta
- **THEN** la cuenta de débito cae en la primera cuenta de débito disponible (comportamiento anterior)

### Requirement: La ruta de detalle de tarjeta nativa (mobile) muestra el overview del ciclo de vida y expone las acciones de escritura

La app mobile SHALL exponer una ruta `/cards/[id]` nativa que renderiza el detalle de una tarjeta de crédito consumiendo el read layer y el builder puro de `@grana/cards` — los reads `getCreditCardDetail` / `getCardPeriods` / `getActiveInstallments` (parametrizados por el client nativo) y `resolveCardDetailState({ cardDetail, periods, installments, todayISO })` — sin re-derivar el view-model ni re-implementar los reads en `apps/mobile/lib/`.

La ruta SHALL renderizar las cuatro ramas del discriminated union que devuelve `resolveCardDetailState`: `not-found` (tarjeta inexistente o no `credit`), `new-card` (sin historial → estado informativo, **con** CTA de registro de primer consumo), `archived-empty` (archivada sin pendientes → estado informativo, con acción **reactivar**), y `active` (overview). El overview activo SHALL mostrar: el timeline del ciclo de vida seleccionable (a pagar / en curso / próximo), el monto a pagar y los días a vencimiento, el total en curso, el próximo cierre, el panel de límite, y — dentro de un control segmentado `[Movimientos | Cuotas]` (default **Movimientos**) — los movimientos del período seleccionado y las cuotas en curso.

La ruta SHALL exponer las acciones de escritura de la tarjeta, cada una especificada en su propio requirement nativo: una acción **Editar** en el header (→ `/cards/[id]/edit`), un **CTA de pago** en el componente "a pagar" (→ el pago del resumen a pagar), un acceso a la **lista de períodos** (→ `/cards/[id]/periods`), el **CTA de registro de primer consumo** en la rama `new-card` (deep-link al alta de movimiento con la tarjeta preseleccionada), y **reactivar** en la rama `archived-empty`. El componente "a pagar" deja de ser display-only: es el disparador del flujo de pago.

La ruta SHALL mostrar el pane de movimientos por período (la pestaña `Movimientos` del segmented): la lista de consumos y reintegros recibidos del período, agrupada por fecha, con el chip "Cuota X de Y" en las filas de cuota. Renderiza consumiendo un `MovementList`/`MovementRow` nativos (acotados a los kinds `expense`/`reimbursement`) sobre `FinancialMovement`s mapeados desde `period.transactions` con `cardPeriodTransactionToMovement` de `@grana/cards`. Las filas del pane SHALL ser **navegables** al detalle nativo del movimiento (`/transactions/[txId]`, que ya existe). El detalle de período y el pago viven en las rutas anidadas especificadas por sus propios requirements.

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
- **AND** tocar una fila navega al detalle del movimiento (`/transactions/[txId]`)
- **AND** al elegir otra pestaña ve las cuotas en curso, y al seleccionar otro período en el timeline el pane muestra los movimientos de ese período

#### Scenario: Período sin movimientos muestra el empty state del pane

- **WHEN** el período seleccionado no tiene consumos
- **THEN** la pestaña `Movimientos` muestra el empty state ("sin movimientos") en vez de una lista

#### Scenario: Id inexistente o cuenta no-credit resuelve a no encontrado

- **WHEN** la ruta nativa recibe un `id` que no corresponde a una tarjeta de crédito del usuario
- **THEN** `resolveCardDetailState` devuelve `kind: 'not-found'` y la pantalla muestra un estado de no encontrado
- **AND** el header chrome permanece visible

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

### Requirement: La app nativa permite pagar un resumen de tarjeta

La app mobile SHALL exponer una pantalla nativa `/cards/[id]/periods/[periodId]/pay` para pagar un resumen, thin consumer de la mutación compartida `payCardPeriod` de `@grana/cards`. La pantalla SHALL ser un único formulario scrolleable de dos secciones y NO SHALL reimplementar ninguna lógica de sellos, impuestos, FX ni confirmación de período: toda esa lógica vive en `payCardPeriod` y en las funciones compartidas de `@grana/money-logic`. La pantalla solo **arma el payload** y reproduce los defaults y la validación client-side de web. Los reads SHALL ser `getCreditCardDetail`, `getCardPeriodDetail`, `getAccounts` y `suggestNextPeriodDates` (`@grana/money-logic`).

La **Sección 1 (datos del pago)** SHALL exponer, en este orden:

1. **Cómo se pagan los dólares**: solo cuando `pendingAmountUSD > 0`; la pregunta corta con «En dólares» / «En pesos» en el `Segmented` chico, en la misma línea si entra. Arriba del formulario, la nota «Consumos en dólares: US$ …», y en el encabezado la tarjeta y las fechas de cierre y vencimiento, como la web en el celular.
2. **Cotización FX**: solo cuando los dólares se pagan en pesos; campo chico a la derecha del título; 6 decimales sin agrupado; requerida; recalcula el monto; muestra `USD × TC = $ARS`.
3. **Impuestos sobre consumos en dólares**: solo cuando los dólares se pagan en pesos. Empieza por la base en pesos, con su ícono de información y el ejemplo, y sigue con el sello sobre dólares, el IIBB, el IVA servicios digitales y la RG 5617, cada uno en una fila baja con su monto editable. Recalcula el monto.
4. **Impuesto de sellos sobre pesos**: monto en la línea de la etiqueta, y debajo los chips de sugerencia y «Sin sellos» en una sola línea, sin el aviso de alícuota aprendida. Recalcula el monto.
5. **Cuenta de débito**: `AccountSelectField` en su fila compacta (ícono chico, nombre y banco, disponible a la derecha); por defecto la cuenta ARS del mismo banco de la tarjeta o la primera elegible; solo cash/bank; con aviso suave de saldo negativo. Con los dólares pagados en dólares, también la cuenta en dólares.
6. **Monto a pagar**: el total a la derecha del título, por defecto `pendingAmountARS + impuestos` o el total con USD; con la caja de desglose debajo cuando se pesifican dólares, y con los dos débitos cuando se pagan en dólares.
7. **Fecha de pago**: a la derecha del título, el ícono que abre el selector del sistema, la fecha y los chips «Hoy» y «Ayer»; por defecto hoy.

La **Sección 2 (próximo resumen)** SHALL pedir la confirmación de `next_end_date` y `next_due_date`. Vienen pre-llenadas con las fechas del período en curso (min = cierre del período pagado / próximo cierre), con un único texto de una línea que nombra el cierre del período pagado como ancla («Confirmalas con las de tu resumen del {fecha}») y la marca "estimada" cuando corresponde.

La validación client-side SHALL espejar web exactamente:

- monto > 0;
- FX requerido si los dólares se pagan en pesos;
- base en pesos requerida si algún impuesto sobre dólares es mayor a cero;
- cuenta, fecha y fechas próximas requeridas;
- `next_end_date` posterior al cierre pagado;
- `next_due_date` posterior a `next_end_date`.

El submit SHALL llamar `payCardPeriod` con el `PayCardPeriodInput` completo y, en éxito, invalidar `cards`/`transactions`/`accounts`/`dashboard` y volver al detalle. El footer SHALL avisar que el pago se puede deshacer desde el resumen.

#### Scenario: Pagar un resumen ARS-only

- **WHEN** el usuario abre el pago de un resumen sin deuda USD, confirma el monto, la cuenta de débito, la fecha y las fechas del próximo período, y confirma
- **THEN** la pantalla llama `payCardPeriod` con `{ period_id, amount, payment_account_id, payment_date, next_end_date, next_due_date }` (sin `fx_rate_to_ars`)
- **AND** NO se muestran el campo de cotización FX ni los impuestos sobre consumos en dólares

#### Scenario: Pagar un resumen con deuda USD exige la cotización

- **WHEN** el resumen tiene `pendingAmountUSD > 0` y el usuario elige «En pesos»
- **THEN** la pantalla muestra el campo de cotización FX (requerido) y la caja de desglose ARS + USD×TC + impuestos = total
- **AND** el submit falla con error localizado si la cotización está vacía o no es positiva

#### Scenario: Pesificar los dólares ofrece los impuestos sobre dólares

- **WHEN** el resumen tiene `pendingAmountUSD > 0` y el usuario elige «En pesos»
- **THEN** la pantalla muestra el campo de base en pesos y los cuatro impuestos sobre dólares, con las mismas sugerencias y validaciones que web
- **AND** al elegir «En dólares» esos campos desaparecen y no viajan en el pago

#### Scenario: El próximo resumen se pre-llena y se confirma

- **WHEN** el usuario abre el pago y el período en curso tiene fechas persistidas o proyectadas
- **THEN** las fechas de la Sección 2 vienen pre-llenadas y el copy nombra el cierre del período pagado como ancla
- **AND** la validación rechaza un `next_end_date` que no sea posterior a ese cierre

#### Scenario: La pantalla no reimplementa la lógica de sellos ni FX

- **WHEN** se arma el pago
- **THEN** la pantalla solo compone el `PayCardPeriodInput` y delega en `payCardPeriod`
- **AND** la derivación de las tasas de impuestos, la persistencia de `fx_rate_to_ars` y la confirmación del período estimado ocurren server-side, no en la pantalla

### Requirement: El usuario puede deshacer el pago de un resumen

El sistema SHALL permitir deshacer el pago de un resumen, revirtiendo de forma **atómica** todo lo que el pago escribió del lado del dinero:

- SHALL borrar las patas de pago del resumen;
- SHALL devolver a `pending` los movimientos del período que el pago barrió a `paid`;
- SHALL borrar **todos** los movimientos de impuestos registrados por ese pago, si existen: el sello sobre pesos, el sello sobre dólares y las percepciones sobre consumos en dólares;
- SHALL borrar **todos** los gastos registrados en las cuentas de pago, en la moneda en que se registraron.

La reversión SHALL alcanzar el **grupo de pago** completo —todas las patas nacidas de una misma operación—, y NO SHALL revertir una pata sola cuando su operación creó varias: deshacer media operación deja un pago que el usuario nunca hizo así. El orden de las patas SHALL ser determinístico por `(created_at, id)`.

La operación SHALL serializar contra pagos y reversiones concurrentes sobre el mismo resumen.

Tras la reversión, el resumen SHALL volver a derivar su estado como impago, su deuda SHALL reaparecer en los cálculos de pendiente, y el saldo de cada cuenta de pago SHALL recuperar el monto de su gasto, **en su moneda**.

La operación SHALL ser todo-o-nada: si cualquier paso falla, el sistema SHALL dejar el período exactamente como estaba y comunicar el error, sin estados intermedios observables.

La reversión NO SHALL deshacer los efectos del pago sobre el **calendario** de la tarjeta: las fechas confirmadas del ciclo en curso, el período estimado creado y las reasignaciones de consumos entre períodos SHALL permanecer. Tampoco SHALL modificar ninguna tasa de impuestos aprendida por la tarjeta: ni la alícuota de sellos ni las tasas de los impuestos sobre consumos en dólares.

Solo el dueño de la tarjeta SHALL poder deshacer el pago.

#### Scenario: Deshacer un pago devuelve el resumen a impago

- **WHEN** el usuario deshace el pago de un resumen que tenía tres consumos y una cuota, pagado con un gasto-débito de $120.000 desde "Banco Galicia"
- **THEN** los cuatro movimientos del período vuelven a `pending`
- **AND** el gasto-débito de $120.000 desaparece y el saldo de "Banco Galicia" aumenta $120.000
- **AND** el resumen vuelve a figurar como impago, con su deuda incluida en el pendiente de la tarjeta

#### Scenario: Deshacer un pago de dos monedas revierte los dos débitos

- **WHEN** el usuario deshace un pago que canceló $265.805,42 en pesos y US$ 1.932,40 en dólares
- **THEN** las dos patas y sus dos gastos se revierten juntos
- **AND** el saldo en dólares de esa cuenta aumenta US$ 1.932,40 y ningún otro saldo en dólares cambia

#### Scenario: Deshacer un pago con impuesto de sellos borra el sello

- **WHEN** el usuario deshace un pago que había registrado un impuesto de sellos de $1.800 dentro del período
- **THEN** el movimiento de impuesto de sellos se elimina

#### Scenario: Deshacer un pago con impuestos sobre dólares los borra todos

- **WHEN** el usuario deshace el pago del resumen BBVA que había registrado los dos sellos y las tres percepciones
- **THEN** los cinco movimientos de impuestos se eliminan
- **AND** la deuda del resumen vuelve a ser $27.856,20 y US$ 7,01

#### Scenario: La alícuota aprendida sobrevive a la reversión

- **WHEN** el usuario deshace el pago que le hizo aprender a la tarjeta su alícuota de sellos o una tasa de impuestos sobre dólares
- **THEN** la tarjeta conserva esas tasas

#### Scenario: Las fechas confirmadas del ciclo en curso se mantienen

- **WHEN** el usuario deshace un pago que había confirmado las fechas del ciclo en curso y creado el período estimado siguiente
- **THEN** el ciclo en curso conserva sus fechas confirmadas y sigue sin ser estimado

#### Scenario: La reversión es atómica

- **WHEN** la reversión falla al borrar uno de los gastos
- **THEN** los movimientos del período siguen como estaban y el resumen sigue figurando pagado
- **AND** el sistema informa el error

### Requirement: Deshacer un pago exige orden cronológico inverso

El sistema NO SHALL permitir deshacer el pago de un resumen si existe un resumen **posterior** de la misma tarjeta que ya tenga patas de pago. El usuario SHALL deshacer los pagos del más nuevo al más viejo.

Cuando la operación se bloquea por esta regla, el sistema SHALL comunicarlo con un mensaje que identifique cuál es el resumen que hay que deshacer primero, sin exponer detalles técnicos.

#### Scenario: Bloqueo por resumen posterior pagado

- **WHEN** el usuario intenta deshacer el pago del resumen de marzo, y el de abril de la misma tarjeta ya está pagado
- **THEN** el sistema rechaza la operación
- **AND** informa que primero debe deshacerse el pago del resumen de abril

#### Scenario: El resumen más reciente pagado se puede deshacer

- **WHEN** el usuario deshace el pago del resumen de abril, siendo el más reciente con pagos de esa tarjeta
- **THEN** la operación se ejecuta normalmente
- **AND** a continuación el pago de marzo también puede deshacerse

### Requirement: El pago de un resumen registra el vínculo con su movimiento de impuesto de sellos

Cuando un pago registra movimientos de impuestos —el sello sobre pesos, el sello sobre dólares y las percepciones sobre consumos en dólares—, el sistema SHALL guardar el vínculo entre el pago y **cada uno** de esos movimientos, con el tipo de impuesto que representa. Así, para identificarlos no hace falta adivinar por categoría y período.

Si un movimiento de impuesto se borra por separado, SHALL desaparecer solo su vínculo, sin bloquear ese borrado ni afectar al resto del pago.

Los vínculos SHALL escribirse únicamente desde la operación de pago y borrarse únicamente al deshacerlo. Son la misma restricción y el mismo nivel de protección que las patas de pago.

Para pagos registrados **antes** de que existiera el vínculo del sello, la reversión SHALL identificar el sello por su período y subcategoría, y SHALL borrarlo únicamente si encuentra **exactamente un** candidato. Si encuentra más de uno, NO SHALL borrar ninguno y SHALL completar la reversión informando que el movimiento de sello quedó en el resumen para revisión manual. Los pagos que se registraron con el vínculo de sello único anterior a este cambio SHALL seguir revirtiéndose por ese vínculo.

#### Scenario: Un pago nuevo con sello queda vinculado

- **WHEN** el usuario paga un resumen confirmando un monto de sello mayor a cero
- **THEN** el pago queda vinculado al movimiento de sello registrado
- **AND** al deshacer ese pago el sello se identifica por el vínculo, sin heurística

#### Scenario: Un pago con varios impuestos queda vinculado a cada uno

- **WHEN** el usuario paga un resumen confirmando los dos sellos y las tres percepciones
- **THEN** el pago queda vinculado a los cinco movimientos, cada uno con su tipo de impuesto

#### Scenario: Borrar a mano un impuesto no rompe el pago

- **WHEN** el usuario borra el movimiento de IVA de un resumen ya pagado
- **THEN** el borrado se completa y el vínculo de ese movimiento desaparece
- **AND** los vínculos de los demás impuestos y las patas del pago se mantienen

#### Scenario: Pago viejo con un único sello candidato

- **WHEN** el usuario deshace un pago anterior al vínculo, cuyo período contiene un solo movimiento con subcategoría de impuesto de sellos
- **THEN** ese movimiento se elimina como parte de la reversión

#### Scenario: Pago viejo con sello ambiguo

- **WHEN** el usuario deshace un pago anterior al vínculo, y el período contiene dos movimientos con subcategoría de impuesto de sellos (uno cargado a mano)
- **THEN** la reversión se completa sin borrar ninguno de los dos
- **AND** el sistema informa que quedó un movimiento de sello en el resumen para revisar

### Requirement: El detalle de período expone la acción "Deshacer pago"

En un período pagado, la pantalla `/cards/[id]/periods/[periodId]` SHALL ofrecer la acción **"Deshacer pago"**, junto a la información del pago ya existente. La acción SHALL requerir confirmación explícita.

El diálogo de confirmación SHALL enumerar los efectos con los números reales de ese pago:

- el monto que vuelve a la cuenta de pago y su nombre;
- la cantidad de movimientos que vuelven a pendiente;
- los movimientos de impuestos que se eliminan, cuando existen. Si es uno solo, dice cuál; si son varios, dice cuántos.

SHALL además aclarar que las fechas confirmadas del ciclo en curso se mantienen.

En un período impago la acción NO SHALL renderizarse. En la web ancha la acción va a la derecha de los montos del resumen; en el celular, debajo.

La información del pago SHALL mostrar un renglón por débito real. Cuando un débito en pesos canceló también los dólares del resumen, SHALL decir debajo cuántos dólares, a qué cotización y cuánto fueron en pesos, para que el débito cierre contra el total del resumen. Los totales del resumen se siguen mostrando por moneda, sin convertir.

#### Scenario: Confirmación enumera los efectos reales

- **WHEN** el usuario toca "Deshacer pago" en un período pagado con $120.000 desde "Banco Galicia", con cuatro movimientos y un sello
- **THEN** el diálogo indica que $120.000 vuelven a "Banco Galicia", que cuatro movimientos vuelven a pendiente y que se elimina el impuesto de sellos
- **AND** aclara que las fechas ya confirmadas del ciclo en curso no se modifican

#### Scenario: Confirmación con varios impuestos

- **WHEN** el usuario toca "Deshacer pago" en el resumen BBVA pagado con los dos sellos y las tres percepciones
- **THEN** el diálogo indica que se eliminan los cinco impuestos registrados con el pago

#### Scenario: El pago en pesos explica los dólares que pesificó

- **WHEN** el usuario abre el resumen BBVA pagado en pesos con cotización `1649`
- **THEN** el resumen muestra $33.808,87 y US$ 7,01
- **AND** el renglón del pago dice «Pagado el … · CA/CC · $45.368,36» y debajo «Incluye US$ 7,01 a $ 1.649 ($ 11.559,49)»

#### Scenario: Período impago no ofrece la acción

- **WHEN** el usuario abre un período `closed` sin pago
- **THEN** la pantalla no muestra la acción "Deshacer pago"

#### Scenario: Tras deshacer, la pantalla refleja el nuevo estado

- **WHEN** el usuario confirma "Deshacer pago"
- **THEN** la pantalla deja de mostrar la información del pago
- **AND** los movimientos del período aparecen como pendientes, sin recarga manual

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
- **AND** cuando se renderiza el listado global `/transactions`, la madre MAY mostrarse como una única compra en cuotas en la fecha original de compra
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

### Requirement: El pago de un resumen se registra como patas, y cada pata declara qué deuda cancela

El sistema SHALL registrar cada pago de resumen como una o más **patas de pago**: filas de
`period_payments` que vinculan cada débito real con la deuda que cancela. `period_id` NO SHALL ser
único: un pago puede tener varias patas.

Cada pata SHALL persistir:

- `transaction_id` — el gasto real, **en la moneda de la que sale el dinero**;
- `payment_group_id` — qué patas nacieron de una misma operación del usuario;
- `settles_currency` — la moneda de la **deuda del resumen** que la pata cancela (`ARS` o `USD`);
- `settles_amount` — cuánto de esa deuda cancela, expresado en `settles_currency`, mayor a cero;
- `fx_rate_to_ars` — la cotización usada, en el único cruce de monedas permitido.

El sistema NO SHALL deducir qué deuda cancela una pata a partir del monto de su transacción: la
imputación SHALL ser un dato declarado, nunca inferido.

La cotización de una pata que pesifica SHALL coincidir con la que persiste su transacción, y todas
las patas pesificadas de una **misma** transacción SHALL compartir la misma cotización: un débito
ocurre un día y a un tipo de cambio.

**Los cruces de moneda SHALL ser una lista cerrada**, no una regla general: la transacción en ARS
cancelando deuda ARS (sin cotización), en USD cancelando deuda USD (sin cotización), y en ARS
cancelando deuda USD (**con** cotización obligatoria). El sistema NO SHALL aceptar una transacción
en USD que cancele deuda en ARS: eso es un canje de moneda, para lo que existe el movimiento
`exchange`.

Ninguna pata SHALL cancelar más que el saldo pendiente de su moneda. Ese piso SHALL sostenerse **en
la base de datos**, serializando los inserts concurrentes sobre un mismo resumen, y NO SHALL depender
de una validación previa en la aplicación.

Una transacción de pago SHALL poder tener **más de una pata**: un único débito bancario puede
cancelar deuda en pesos y deuda en dólares pesificada a la vez, y el sistema NO SHALL partirlo en
varios gastos para representarlo. Las patas que comparten una transacción SHALL pertenecer al mismo
resumen y al mismo grupo de pago.

El monto de la transacción SHALL ser igual a la suma de sus patas expresadas en su moneda,
computando una pata pesificada como `settles_amount × fx_rate_to_ars` **redondeado a dos decimales**
con la misma regla que usa el sistema para multiplicar dinero. Esa identidad SHALL verificarse
cuando la operación está completa, NO fila por fila: con dos patas sobre un mismo gasto, la primera
todavía no llega al total y rechazarla ahí bloquearía un pago legítimo.

La operación de pago SHALL recibir las patas **agrupadas por transacción** —cada pago con su cuenta,
su fecha y sus imputaciones—, y NO SHALL recibir una lista plana de patas.

Toda lectura de las patas de un resumen SHALL contemplar **varias filas**.

#### Scenario: Una pata en pesos que cancela deuda en pesos

- **WHEN** el usuario paga $265.805,42 de un resumen desde una cuenta en pesos
- **THEN** se registra una pata con `settles_currency='ARS'`, `settles_amount=265805.42` y `fx_rate_to_ars` nula

#### Scenario: Un pago en pesos que cancela pesos y dólares es un solo gasto

- **WHEN** el usuario paga en pesos, desde una sola cuenta, un resumen que debe $265.805,42 y US$ 1.932,40 con cotización `1230,50`
- **THEN** se registra **una** transacción en ARS con dos patas: una `ARS` por $265.805,42 y una `USD` por US$ 1.932,40
- **AND** el monto de esa transacción es la suma de las dos patas expresadas en pesos
- **AND** el listado de movimientos muestra una sola fila para ese pago

#### Scenario: Pagar deuda en pesos desde una cuenta en dólares se rechaza

- **WHEN** llega una pata con `settles_currency='ARS'` cuya transacción está en USD
- **THEN** el sistema la rechaza y el mensaje remite al movimiento de canje de moneda

#### Scenario: Dos cotizaciones distintas dentro del mismo gasto se rechazan

- **WHEN** se intenta registrar dos patas pesificadas sobre una misma transacción con cotizaciones distintas
- **THEN** el sistema rechaza la operación

#### Scenario: Un gasto imputado a dos resúmenes distintos se rechaza

- **WHEN** se intenta registrar una pata sobre una transacción que ya tiene otra pata en un resumen distinto
- **THEN** el sistema rechaza la operación

#### Scenario: Dos pagos concurrentes no pueden sobrepasar el pendiente

- **WHEN** dos pedidos simultáneos intentan cancelar la misma deuda
- **THEN** exactamente uno se registra y el otro es rechazado por la base
- **AND** el saldo pendiente del resumen nunca queda negativo

---

### Requirement: Una operación de pago salda el resumen entero, o no ocurre

El sistema SHALL rechazar toda operación de pago que no deje el saldo pendiente del resumen en
**cero en ambas monedas**. Una operación PUEDE tener varios débitos reales —uno por cuenta y
moneda—, pero entre todos SHALL cubrir la deuda completa.

Esa regla SHALL vivir en la base de datos, no en la aplicación: es lo que sostiene que **la
existencia de un pago siga siendo equivalente a que el resumen esté saldado**, que es como lo leen
el estado del período, los totales, la clasificación del ciclo de vida, el hero de tarjetas, el
resumen del mes y los compromisos del dashboard. Un pago que cancelara solo una de las dos monedas
dejaría ese equivalente convertido en una afirmación falsa en todas esas superficies a la vez.

El sistema NO SHALL ofrecer pago parcial ni pago mínimo, y NO SHALL exponer un estado "parcial".
El **modelo** de patas admite una pata menor al pendiente; lo que no lo admite es el camino de
escritura.

El monto que sale de cada cuenta SHALL derivarse de las imputaciones declaradas, y NO SHALL ser un
importe libre que pueda no corresponder a ninguna deuda.

#### Scenario: Pagar solo los pesos de un resumen mixto se rechaza

- **WHEN** un resumen debe $265.805,42 y US$ 1.932,40 y la operación solo cancela los pesos
- **THEN** el sistema rechaza la operación entera
- **AND** no se registra ninguna pata ni ningún débito, y el resumen sigue impago por sus dos monedas

#### Scenario: Pagar de menos se rechaza

- **WHEN** la operación cancela $40.000 de un resumen que debe $265.805,42
- **THEN** el sistema la rechaza indicando lo que quedaría pendiente
- **AND** los consumos del resumen conservan su estado

#### Scenario: El impuesto de sellos entra en el total que hay que cubrir

- **WHEN** el usuario registra un sello de $1.200 sobre un resumen de $100.000 y la operación cancela solo $100.000
- **THEN** el sistema la rechaza: el sello es un cargo del resumen y sube la deuda

---

### Requirement: La porción en dólares de un resumen se puede pagar en dólares

El sistema SHALL permitir cancelar la deuda en dólares de un resumen **con dólares**, desde una
cuenta de efectivo o bancaria con la moneda `USD` activa, además de la opción existente de
pesificarla.

Cuando la porción USD se paga en dólares, la pata SHALL registrar una transacción de tipo gasto con
`currency_code='USD'` en la cuenta elegida, sin `fx_rate_to_ars`, y el saldo en dólares de esa cuenta
SHALL disminuir en ese monto. El sistema NO SHALL exigir cotización en ese caso.

El formulario de pago SHALL ofrecer un selector de cuenta en dólares independiente del de pesos,
mostrando el saldo disponible en USD, y SHALL advertir de forma no bloqueante cuando la operación
dejaría ese saldo en negativo, con la misma semántica que ya aplica a la cuenta en pesos.

El impuesto de sellos SHALL registrarse siempre en ARS y SHALL salir de un débito en pesos.

#### Scenario: Resumen mixto pagado con dos débitos

- **WHEN** un resumen debe $265.805,42 y US$ 1.932,40, y el usuario paga los pesos desde su cuenta en pesos y los dólares desde su caja de ahorro en dólares
- **THEN** se registran dos patas: una `ARS` y una `USD`, en la misma operación
- **AND** el saldo en pesos de la primera cuenta baja $265.805,42 y el saldo en dólares de la segunda baja US$ 1.932,40
- **AND** en ningún momento se muestra un total que sume o convierta las dos monedas

#### Scenario: Pagar dólares con dólares no pide cotización

- **WHEN** el usuario elige pagar en dólares la porción USD del resumen
- **THEN** el formulario oculta el campo de cotización y no lo exige para confirmar

#### Scenario: Resumen íntegramente en dólares pagado en dólares

- **WHEN** un resumen no tiene deuda en pesos, debe US$ 300 y no se cargó impuesto de sellos, y el usuario lo paga desde su cuenta en dólares
- **THEN** se registra una única pata `USD` y ninguna transacción en pesos
- **AND** el resumen queda saldado

---

### Requirement: El registro de un pago de resumen es atómico en la base, y el calendario queda afuera

El sistema SHALL escribir el lado del **dinero** de un pago de resumen en una única operación atómica
en la base de datos: el cálculo de la deuda por moneda, la inserción de las transacciones y sus
patas, la inserción del impuesto de sellos cuando corresponde, la verificación de que la operación
salda el resumen, y el barrido `pending → paid` de los consumos. La operación SHALL serializar los
pagos concurrentes sobre un mismo resumen desde su inicio, antes de cualquier efecto que dependa de
que el resumen todavía no tenga pagos.

El sistema NO SHALL sostener esa atomicidad con una cadena de rollbacks manuales desde la aplicación.

El lado del **calendario** —la confirmación de las fechas del ciclo en curso, la creación o
re-proyección del período estimado siguiente y la reasignación de consumos entre períodos— NO SHALL
formar parte de esa transacción, y SHALL ejecutarse antes, en su propia operación atómica.

Esa operación SHALL revalidar, antes de escribir, los anclajes que la decisión da por ciertos: la
propiedad de la tarjeta, la identidad y las fechas del período siguiente, el estado del período que
le sigue —fechas, si es estimado, si tiene pagos y si tiene consumos— y que el período pagado siga
sin pagos. Si el estado cambió desde que la decisión se calculó, el sistema NO SHALL aplicarla.

#### Scenario: Un fallo en el registro del dinero no deja nada a medias

- **WHEN** la inserción de la segunda pata de un pago falla
- **THEN** ninguna de las transacciones ni de las patas de esa operación queda registrada
- **AND** los consumos del resumen conservan el estado que tenían

#### Scenario: Un fallo en el dinero no revierte las fechas confirmadas

- **WHEN** el usuario confirma las fechas del ciclo en curso y el registro del dinero falla después
- **THEN** las fechas confirmadas del ciclo en curso se mantienen, con `is_estimated=false`

#### Scenario: Un plan de fechas calculado sobre un estado que ya cambió no se aplica

- **WHEN** el período siguiente al que se va a confirmar dejó de ser estimado, o recibió consumos, entre el cálculo y la escritura
- **THEN** el sistema no aplica el plan y lo informa, sin dejar el calendario a medias

---

### Requirement: Las patas de pago no se escriben directamente

El sistema NO SHALL permitir crear, modificar ni borrar una pata de pago por fuera de las
operaciones de registrar un pago y deshacerlo. Corregir un pago SHALL hacerse deshaciéndolo y
volviéndolo a registrar.

La restricción SHALL sostenerse a nivel de base de datos. Las tres escrituras rompen el modelo de
maneras distintas y ninguna tiene caso de uso: un alta directa saltea la atomicidad y la regla de
saldado, una modificación del monto imputado esquiva el piso de cobertura, y un borrado directo deja
la transacción de pago **huérfana** —un gasto que ya no figura como pago de tarjeta, que libera la
protección contra su propio borrado, y que reabre la deuda del resumen aunque la plata ya haya
salido.

#### Scenario: Modificar el monto imputado de una pata se rechaza

- **WHEN** se intenta modificar el `settles_amount` de una pata ya registrada
- **THEN** la base rechaza la operación

#### Scenario: Borrar una pata sin deshacer el pago se rechaza

- **WHEN** se intenta borrar directamente la fila de una pata de pago
- **THEN** la base rechaza la operación
- **AND** la transacción de pago sigue figurando como pago de resumen, protegida contra su borrado

---

### Requirement: La app nativa permite pagar en dólares, con paridad de reglas

La app nativa SHALL exponer las mismas capacidades de pago que la web: elegir en qué moneda se
cancela la porción en dólares del resumen, con los mismos selectores de cuenta por moneda y los
mismos avisos. Ambas SHALL delegar en las mismas mutaciones de `@grana/cards` y en los mismos
schemas de `@grana/validation`: las shells NO SHALL reimplementar ninguna regla de imputación, de
cobertura ni de cotización.

#### Scenario: Pago multimoneda desde la app nativa

- **WHEN** el usuario paga desde la app nativa un resumen con deuda en pesos y en dólares, eligiendo dólares para la porción USD
- **THEN** se registran las dos patas con la misma semántica que en web
- **AND** ninguna validación de cobertura ni de cotización se resuelve en la shell nativa

---

### Requirement: Pesificar los dólares de un resumen registra los impuestos sobre esos consumos

Cuando el resumen que se paga tiene deuda en dólares y el usuario elige pagar esos dólares **en pesos**, el pago SHALL ofrecer registrar los impuestos que el banco cobra sobre esos consumos. Es una lista cerrada:

- **Sello sobre dólares**: impuesto de sellos sobre la porción en dólares, distinto del sello sobre pesos.
- **Percepción RG 5617**: percepción a cuenta de Ganancias.
- **IVA servicios digitales**: IVA RG 4240.
- **Percepción de Ingresos Brutos**: percepción provincial.

El usuario SHALL poder informar **la base en pesos** de sus consumos en dólares: el importe que el banco imprime en el resumen, que corresponde a los dólares convertidos con la cotización **del cierre**. Cuando la tarjeta ya conoce la tasa de un impuesto, el sistema SHALL sugerir su monto a partir de esa base. La percepción RG 5617 (30%) y el IVA de servicios digitales (21%) tienen tasa fija por ley y se sugieren desde el primer pago; el sello sobre dólares y la percepción de IIBB dependen del banco y la provincia, y la primera vez el usuario los copia del resumen (ver «Cada tarjeta recuerda las tasas…»). NO SHALL calcularlos con la cotización del día de pago.

Cada monto SHALL ser editable antes de confirmar y SHALL poder dejarse en cero o vacío, y entonces no se registra. La base SHALL ser obligatoria cuando al menos uno de estos impuestos es mayor a cero, y opcional en otro caso.

Cada impuesto confirmado con un monto mayor a cero SHALL registrarse como un **movimiento propio**:

- un gasto de la tarjeta, en ARS;
- asignado al período que se paga, con fecha igual al `end_date` del período;
- en la categoría sistema `impuestos`, con su subcategoría:
  - `impuesto-de-sellos` para el sello sobre dólares;
  - `percepcion-ganancias` para la RG 5617;
  - `iva-servicios-digitales` para el IVA;
  - `percepcion-iibb` para Ingresos Brutos.

Estos movimientos SHALL formar parte del resumen pagado y SHALL sumarse a la deuda en pesos que cubre el único débito en pesos. Igual que el sello sobre pesos, SHALL registrarse solo en el primer pago del resumen y siempre en ARS.

Si el resumen no tiene deuda en dólares, o el usuario paga los dólares **con dólares**, el banco no cobra estos impuestos: el pago NO SHALL mostrar estos campos y NO SHALL registrar ninguno de ellos. Ese camino queda exactamente como hoy, con el sello sobre pesos como único impuesto. El sistema SHALL rechazar un pago que registre alguno de estos impuestos y a la vez pague los dólares con dólares.

#### Scenario: Caso real — resumen BBVA con un consumo en dólares

- **WHEN** el usuario paga en pesos un resumen que debe $27.856,20 y US$ 7,01, informa la base $10.932,09 y confirma: sello sobre pesos $33,76, sello sobre dólares $15,60, RG 5617 $3.279,62, IVA $2.295,73 e IIBB $327,96, con cotización `1649`
- **THEN** se registran cinco movimientos de impuestos en la tarjeta, dentro del resumen pagado
- **AND** el débito en pesos es $45.368,36: los $27.856,20 de deuda en pesos, los $5.952,67 de impuestos y los US$ 7,01 × 1.649 = $11.559,49
- **AND** el resumen queda saldado

#### Scenario: Los impuestos se sugieren con la base del resumen, no con la cotización del pago

- **WHEN** la tarjeta ya aprendió una tasa de RG 5617 de 0,30, el usuario informa una base de $10.932,09 y la cotización del pago es `1649`
- **THEN** la RG 5617 viene sugerida en $3.279,63, calculada sobre la base
- **AND** cambiar la cotización del pago no cambia ninguna sugerencia de estos impuestos

#### Scenario: Un impuesto en cero no se registra

- **WHEN** el usuario deja el IVA en cero y confirma los demás
- **THEN** no se registra ningún movimiento de IVA
- **AND** la tasa de IVA de la tarjeta no cambia

#### Scenario: Impuestos sin base se rechazan en el formulario

- **WHEN** el usuario confirma una RG 5617 mayor a cero sin informar la base en pesos
- **THEN** el formulario pide la base y no envía el pago

#### Scenario: Resumen sin dólares no muestra el bloque

- **WHEN** el usuario paga un resumen con deuda solo en pesos
- **THEN** la pantalla muestra solo el sello sobre pesos, como hasta ahora
- **AND** no pide base en pesos ni ofrece percepciones

#### Scenario: Pagar los dólares con dólares no registra impuestos sobre dólares

- **WHEN** el usuario paga el resumen BBVA eligiendo «En dólares», con el sello sobre pesos sugerido
- **THEN** la pantalla no muestra la base ni los impuestos sobre dólares
- **AND** el sello sobre pesos es $27,86, calculado sobre los $27.856,20 de deuda en pesos
- **AND** se debitan $27.884,06 de la cuenta en pesos y US$ 7,01 de la cuenta en dólares

#### Scenario: Un pago en dólares con impuestos sobre dólares se rechaza

- **WHEN** llega un pago que cancela los dólares con una cuenta en dólares y además incluye una RG 5617
- **THEN** el sistema lo rechaza sin registrar nada


### Requirement: Cada tarjeta recuerda las tasas de los impuestos sobre consumos en dólares

El sistema SHALL guardar, para cada tarjeta, una tasa por cada impuesto sobre consumos en dólares: sello sobre dólares, RG 5617, IVA servicios digitales e Ingresos Brutos. Las tasas están ocultas para el usuario.

Cada tasa:

- vale `NULL` mientras no se conozca;
- solo puede tener valor en cuentas de tipo crédito;
- es un número entre 0 y 1, sin incluir ninguno de los dos.

La primera vez que el usuario confirma un monto mayor a cero para un impuesto de una tarjeta cuya tasa es `NULL`, el sistema SHALL derivarla como `monto ÷ base informada` y guardarla. Las tasas fijadas por ley (RG 5617 e IVA de servicios digitales) NO SHALL aprenderse: su sugerencia SHALL usar siempre la tasa legal, porque una tasa derivada de un monto con centavos descartados se correría un centavo en otros meses. Una corrección posterior del monto NO SHALL reescribir una tasa ya conocida.

Con la tasa aprendida, el monto SHALL venir precargado con `base × tasa`, redondeado a centavos. Además:

- la percepción RG 5617 y el IVA de servicios digitales SHALL venir siempre precargados con la tasa legal (30% y 21%) aplicada a la base, **descartando la fracción de centavo** como hace el banco (10.932,09 × 30% = 3.279,627 → $3.279,62);
- mientras su tasa sea `NULL`, el sello sobre dólares y la percepción de IIBB SHALL venir vacíos, y la pantalla SHALL indicar que se copian del resumen y que desde el próximo pago se calculan solos con la base.

Todo monto precargado SHALL ser editable, y cualquier impuesto SHALL poder dejarse en blanco: un campo en blanco no registra ese impuesto ni aprende su tasa. En ningún caso se muestran porcentajes.

Deshacer un pago NO SHALL modificar estas tasas.

#### Scenario: La primera vez se aprende la tasa

- **WHEN** el usuario paga el primer resumen con dólares de una tarjeta, informa la base $10.932,09 y confirma IIBB $327,96
- **THEN** la tarjeta guarda una tasa de IIBB de 327,96 ÷ 10.932,09
- **AND** el próximo resumen con dólares sugiere el IIBB con esa tasa

#### Scenario: RG 5617 e IVA se calculan desde el primer pago

- **WHEN** el usuario paga el primer resumen con dólares de una tarjeta e informa la base $10.932,09
- **THEN** la percepción RG 5617 viene precargada con $3.279,62 y el IVA de servicios digitales con $2.295,73
- **AND** el sello sobre dólares y la percepción de IIBB vienen vacíos

#### Scenario: Un impuesto que el resumen no trae se deja en blanco

- **WHEN** el resumen no cobra percepción de IIBB y el usuario deja ese campo en blanco
- **THEN** el pago se registra sin movimiento de IIBB
- **AND** la tarjeta no aprende tasa de IIBB

#### Scenario: Una corrección puntual no cambia lo aprendido

- **WHEN** la tarjeta ya tiene tasa de IVA y el usuario corrige a mano el IVA sugerido antes de pagar
- **THEN** se registra el monto corregido
- **AND** la tasa de IVA de la tarjeta no cambia

#### Scenario: Una cuenta que no es de crédito no puede tener tasas

- **WHEN** se intenta guardar una tasa de impuestos sobre dólares en una cuenta cuyo `type` no es `credit`
- **THEN** la base de datos rechaza la operación

### Requirement: La pantalla de pago de un resumen es una sola columna, en el orden en que se responde

La pantalla de pago SHALL conservar el diseño actual: una sola columna, con las mismas etiquetas, campos y caja de desglose, todo en una sola tarjeta y sin un título de sección arriba de los campos —la pantalla ya se llama «Pagar resumen»—. Esto vale para web de escritorio, web en el celular y la app nativa. Los cambios SHALL limitarse a los siguientes.

**Orden de los campos.** La pantalla SHALL mostrarlos en este orden:

1. La pregunta de cómo se pagan los dólares, con las opciones «En dólares» / «En pesos» en un selector segmentado en la misma línea, a la medida de la pregunta: chico (`Segmented` `size="sm"`) en el celular y del tamaño normal en la web ancha. Es lo primero, porque de la respuesta depende qué se completa después. En la web ancha la pregunta lleva el monto —«¿Cómo pagás los US$ 7,01 del resumen?»— y reemplaza a la nota de dólares de arriba, que no se muestra. En el celular (web y app) la pregunta va corta, «¿Cómo pagás los USD?», y el monto lo dice la nota de una línea arriba del formulario, «Consumos en dólares: US$ 7,01.». Si el selector no entra al lado de la pregunta, baja a la línea siguiente: nunca se sale del borde.
2. Solo con «En pesos»: la cotización del día, con un campo chico a la derecha de su título y el cálculo `USD × TC` debajo, y el bloque «Impuestos sobre tus consumos en dólares». El bloque empieza por la base en pesos, porque los demás montos se sugieren a partir de ella.
3. El impuesto de sellos sobre pesos, con la etiqueta «Impuesto de sellos» seguida de «ARS» en el gris de las ayudas: el monto en la misma línea que su etiqueta, a cualquier ancho, y los chips de montos sugeridos y «Sin sellos» (antes «No me cobraron sellos») siempre visibles. Los chips sugeridos SHALL ser dos: el monto de la tasa aprendida de la tarjeta, cuando la hay, y después las alícuotas comunes en orden de frecuencia; se muestran de mayor a menor. En la web ancha la etiqueta, los chips y el monto SHALL ocupar un solo renglón —la columna de la pantalla es lo bastante ancha para eso—; donde no entran (el celular, web y app) los chips van en el renglón de abajo, alineados a la derecha bajo el monto. Los chips nunca empujan el campo del monto fuera de su renglón, y el campo es angosto, a la medida de un importe, sin un hueco entre el «$» y los dígitos.
4. «Pagás desde»: un único título para las cuentas de las que sale el dinero —la de pesos y, con «En dólares», también la de dólares—. No nombra la moneda: cada cuenta la dice en su saldo. Cada cuenta va en una fila baja: ícono chico, nombre y banco, y a la derecha el saldo, solo el monto, sin la palabra «disponible», como en el selector de cuenta del alta de movimientos. El título va siempre arriba de las cuentas; en la web ancha las dos cuentas van lado a lado, y en el celular (web y app) una debajo de la otra. El saldo nunca se pisa con el nombre: cuando no entra todo, primero se oculta el banco y después el nombre se corta con «…». Los avisos de saldo negativo van debajo de las cuentas, a todo su ancho.
5. «Monto a pagar», con el total a la derecha del título y la caja de desglose debajo. Con «En dólares», a la derecha van los dos débitos, el de pesos y el de dólares. Mientras falte la cotización no hay total: en su lugar, y en la fila de los dólares del desglose, SHALL decir «Falta la cotización», nunca una raya sin explicación.
6. «Fecha del pago», con la fecha a la derecha del título: el ícono que abre el calendario, la fecha, y los chips «Hoy» y «Ayer», como en el formulario de alta de movimientos. En un teléfono angosto donde no entran, bajan debajo del título: nunca se salen del borde.

**El ciclo en curso.** Va al final de la misma tarjeta, separado por una línea y con su propio título «Ciclo en curso», porque habla del próximo resumen y no de este pago. Sobre las fechas de cierre y vencimiento SHALL haber un único texto de una línea, que nombra el cierre del resumen pagado: «Confirmalas con las de tu resumen del {fecha}». Reemplaza los dos textos de hoy. En la web ancha va en la línea del título de la sección, alineado a la derecha; en el celular, debajo. Cada fecha va pegada a su etiqueta («Cierre», «Vencimiento»), no en la otra punta de la fila.

**Estilo.** Las etiquetas, montos y chips SHALL usar la tipografía de los formularios de Grana (el `Label` del sistema y su escala), no tamaños ni pesos propios de esta pantalla. La pantalla SHALL buscar entrar sin scroll en una pantalla de escritorio.

**Dos escalas.** En el celular (web y app) la pantalla SHALL ser compacta, para entrar con el menor scroll posible: etiquetas de 14 px. En la web ancha SHALL usar la escala del detalle de la tarjeta del que se llega, para que las dos pantallas se lean como una misma app: etiquetas y fechas al tamaño de texto normal (16 px), montos a pagar más grandes y en negrita, chips y ayudas un escalón más grandes, y el mismo aire a los costados que las tarjetas del detalle; arriba y abajo de la tarjeta, un escalón menos, para que la pantalla entre sin scroll.

**El bloque de impuestos sobre dólares.**

- Cada impuesto ocupa una fila baja, con el nombre a la izquierda y el monto editable a la derecha.
- La base en pesos tiene un ícono de información. Al pasar el mouse en web, o al tocarlo en el celular, SHALL mostrar un ejemplo de dónde aparece la base en el resumen: el número entre paréntesis junto a las percepciones.

**Lo que sale.** La pantalla NO SHALL mostrar:

- el aviso «Lo aprendimos de tus pagos…» del sello sobre pesos;
- ningún control para verificar el total contra el saldo del resumen.

#### Scenario: Elegir «En dólares» deja la pantalla como hoy

- **WHEN** el usuario abre el pago de un resumen con dólares y elige «En dólares»
- **THEN** no ve la cotización ni el bloque de impuestos sobre dólares
- **AND** ve el sello sobre pesos, las dos cuentas, el monto a pagar con los dos débitos y la fecha

#### Scenario: Elegir «En pesos» muestra los impuestos sin pasos extra

- **WHEN** el usuario elige «En pesos» en un resumen con dólares
- **THEN** ve la cotización y, debajo, el bloque de impuestos con la base primero, sin tocar nada más ni abrir otro panel

#### Scenario: La fecha del pago se elige con un toque

- **WHEN** el usuario toca «Ayer» junto a «Fecha del pago»
- **THEN** la fecha del pago pasa a ser la de ayer en su zona horaria financiera
- **AND** el ícono de calendario sigue abriendo el selector para cualquier otra fecha

#### Scenario: Sin cotización, el monto dice qué falta

- **WHEN** el usuario elige «En pesos» y todavía no cargó la cotización del día
- **THEN** en lugar del monto a pagar ve «Falta la cotización»
- **AND** si confirma igual, el formulario pide la cotización y no envía el pago

#### Scenario: El ejemplo de la base se pide, no ocupa lugar

- **WHEN** el usuario toca el ícono de información de la base en pesos
- **THEN** ve un ejemplo del renglón del resumen donde aparece la base
- **AND** sin tocarlo, el ejemplo no ocupa lugar en la pantalla

#### Scenario: En la web ancha la pantalla de pago usa la escala del detalle de la tarjeta (web)

- **WHEN** el usuario toca «Registrar pago» en el detalle de una tarjeta, en una pantalla de escritorio
- **THEN** las etiquetas de la pantalla de pago tienen el tamaño del texto normal del detalle, no uno más chico
- **AND** el monto a pagar se destaca en negrita por encima de las etiquetas

#### Scenario: El monto del sello queda en el renglón de su etiqueta

- **WHEN** el usuario ve el impuesto de sellos con sus sugerencias, a cualquier ancho
- **THEN** el campo del monto está en el mismo renglón que «Impuesto de sellos», a la derecha
- **AND** en el celular las sugerencias van debajo, alineadas a la derecha

#### Scenario: El sello entra en un renglón en la web ancha (web)

- **WHEN** el usuario paga un resumen en una pantalla de escritorio
- **THEN** ve en un mismo renglón «Impuesto de sellos», dos montos sugeridos, «Sin sellos» y el campo del monto
- **AND** si la app ya conoce la tasa de la tarjeta, uno de los dos sugeridos es el monto con esa tasa, que es también el que llega completo en el campo

#### Scenario: Las cuentas comparten un solo título (web)

- **WHEN** el usuario elige «En dólares» en una pantalla de escritorio
- **THEN** ve «Pagás desde» y debajo la cuenta en pesos y la cuenta en dólares, lado a lado
- **AND** si el nombre de una cuenta es largo, se corta con «…» antes que pisar su saldo

#### Scenario: Volver lleva a donde se abrió el pago (web)

- **WHEN** el usuario abre «Pagar resumen» desde el detalle de la tarjeta y toca volver
- **THEN** vuelve al detalle de la tarjeta, y el enlace lleva el nombre de la tarjeta
- **AND** si lo abrió desde el resumen, vuelve al resumen
