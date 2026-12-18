# transactions Specification

## Purpose

Define las reglas del libro de movimientos de Grana: ingresos, gastos, transferencias entre cuentas propias, ajustes de saldo y cambios de moneda en cuentas `cash` y `bank`, y los consumos de tarjeta —en una cuota o en cuotas— con el pago atómico de un resumen. Fija cómo se editan y eliminan, quién puede leerlos, el orden determinístico de cálculo y de display, y cómo un saldo se deriva del historial sin persistirse.

Las superficies y los temas que se apoyan en estas reglas viven en sus propias capabilities: el alta y la edición (`movement-form`), la lista de Actividad (`activity`), la ficha de un movimiento (`movement-detail`), los reintegros (`reimbursements`), las recurrencias (`recurring-rules` y `recurring-occurrences`) y la pantalla de una cuenta (`account-detail`).

## Requirements

### Requirement: El usuario puede registrar un ingreso en una cuenta

El sistema SHALL permitir registrar un ingreso (plata que entra) en una cuenta de tipo `cash` o `bank`. El ingreso requiere: cuenta, moneda activa en esa cuenta, monto mayor a cero, fecha y categoría. La descripción y subcategoría son opcionales.

#### Scenario: Ingreso creado correctamente

- **WHEN** el usuario completa el formulario con cuenta, moneda, monto > 0 y fecha válida y confirma
- **THEN** el sistema inserta una fila en `transactions` con `type='income'`, `amount > 0`, y el saldo de la cuenta aumenta en ese monto para la moneda indicada

#### Scenario: Monto cero o negativo es rechazado

- **WHEN** el usuario ingresa un monto ≤ 0
- **THEN** el sistema muestra un error de validación y no inserta la transacción

#### Scenario: Moneda no habilitada en la cuenta es rechazada

- **WHEN** el usuario intenta registrar un ingreso en una moneda que no tiene una `account_currencies` activa en la cuenta seleccionada
- **THEN** el sistema retorna un error y no inserta la transacción

#### Scenario: Ingreso sin categoría es rechazado

- **WHEN** el usuario intenta crear un ingreso sin seleccionar categoría
- **THEN** el sistema muestra un error de validación y no inserta la transacción

#### Scenario: Ingreso con fecha en el pasado

- **WHEN** el usuario ingresa una fecha anterior a hoy
- **THEN** el sistema acepta la transacción con esa fecha histórica (el backdating es válido)

---

### Requirement: El usuario puede registrar un gasto en una cuenta

El sistema SHALL permitir registrar un gasto (plata que sale) en una cuenta. Para `type='cash'` o `type='bank'`, el gasto requiere: cuenta, moneda activa, monto mayor a cero, fecha y categoría; la subcategoría y descripción son opcionales; el sistema persiste con `status=NULL` (no aplica) e impacta saldo según el corte temporal del requirement "El saldo de la cuenta refleja las transacciones en tiempo real": inmediatamente si `date <= hoy_AR`, y recién cuando la fecha llegue si `date > hoy_AR`. Para `type='credit'` (tarjeta), el gasto sigue el requirement específico de consumos en tarjeta (con `status='pending'`, `card_period_id`, eventualmente cuotas, y SIN impacto al saldo disponible) — ver requirement separado.

#### Scenario: Gasto en cash creado correctamente

- **WHEN** el usuario completa el formulario con cuenta cash, moneda, monto > 0, fecha de hoy y categoría válidos y confirma
- **THEN** el sistema inserta una fila en `transactions` con `type='expense'`, `status=NULL`, `amount > 0`, y el saldo de la cuenta disminuye en ese monto para la moneda indicada

#### Scenario: Gasto con fecha futura se persiste pero no descuenta saldo todavía

- **WHEN** el usuario registra un gasto con `date` posterior a la fecha financiera AR de hoy
- **THEN** el sistema inserta la fila en `transactions` con `type='expense'`, `status=NULL`
- **AND** el saldo de la cuenta no cambia hasta que `date` llegue

#### Scenario: Gasto sin categoría es rechazado

- **WHEN** el usuario intenta crear un gasto sin seleccionar categoría
- **THEN** el sistema muestra un error de validación y no inserta la transacción

#### Scenario: Subcategoría pertenece a la categoría seleccionada

- **WHEN** el usuario selecciona una subcategoría que no pertenece a la categoría elegida
- **THEN** el sistema rechaza el input con error de validación

#### Scenario: Gasto en cuenta credit (tarjeta) se dispatcha al requirement específico

- **WHEN** el usuario selecciona una cuenta `type='credit'` al registrar un gasto
- **THEN** la operación se rige por el requirement "El usuario puede registrar un consumo en una tarjeta de crédito"
- **AND** el saldo de la tarjeta y de cuentas cash/bank no cambia
---

### Requirement: El saldo de la cuenta refleja las transacciones en tiempo real

El sistema SHALL calcular el saldo de cada cuenta como `initial_balance + Σ income − Σ expense − Σ transfer saliente + Σ transfer entrante + Σ adjustment` en la moneda correspondiente, considerando únicamente transacciones con `date <= hoy_AR` (la fecha calendario en `America/Argentina/Buenos_Aires`, el mismo "hoy" que `getTodayAR()`). Una transacción con fecha futura NO SHALL aportar al saldo hasta que su fecha llegue; ese día entra automáticamente. No existe columna de saldo cacheada.

El **saldo corriente** por fila del listado de movimientos (running balance) NO cambia con este corte: sigue siendo la proyección cronológica "saldo después de este movimiento" en orden `date ASC, created_at ASC, id ASC`, de modo que una fila futura muestra el saldo proyectado a su fecha. Por construcción, cuando existen movimientos futuros el saldo del header de la cuenta (corte a hoy) puede diferir del saldo corriente de la fila más reciente (proyección).

#### Scenario: Saldo después de crear un ingreso

- **WHEN** el usuario crea un ingreso de $100 ARS con fecha de hoy en una cuenta con `initial_balance_ars = 500`
- **THEN** la pantalla de detalle de esa cuenta muestra saldo ARS = $600

#### Scenario: Saldo después de crear un gasto

- **WHEN** el usuario crea un gasto de $200 ARS con fecha de hoy en una cuenta con `initial_balance_ars = 500` y sin transacciones previas
- **THEN** la pantalla de detalle muestra saldo ARS = $300

#### Scenario: Saldo después de crear una transferencia saliente

- **WHEN** el usuario crea una transferencia de `$150 ARS` con fecha de hoy desde la cuenta A (saldo $500) hacia la cuenta B (saldo $0)
- **THEN** la pantalla de detalle de A muestra saldo ARS = `$350` y la de B muestra saldo ARS = `$150`

#### Scenario: Saldo después de crear un ajuste

- **WHEN** el usuario crea un ajuste de `+$30 ARS` con fecha de hoy en una cuenta con saldo de `$500`
- **THEN** la pantalla de detalle muestra saldo ARS = `$530`

#### Scenario: Saldo puede ser negativo

- **WHEN** los gastos acumulados superan el `initial_balance` de una moneda
- **THEN** el sistema muestra el saldo negativo (no lo clampea a cero)

#### Scenario: ARS y USD se calculan por separado

- **WHEN** la cuenta tiene transacciones en ARS y en USD
- **THEN** el sistema muestra saldos independientes por moneda; nunca los convierte ni combina

#### Scenario: Un movimiento futuro no altera el saldo de hoy

- **WHEN** hoy es `2026-07-31` y existe un gasto de `$200 ARS` con `date = 2026-08-05` en una cuenta con saldo `$500`
- **THEN** el saldo mostrado (header de cuenta, Hero/Disponible, "Dónde está") sigue siendo `$500`
- **AND** la fila futura del listado muestra su saldo corriente proyectado (`$300`)
---

### Requirement: El usuario puede editar una transacción

El sistema SHALL permitir editar los campos mutables de una transacción según su tipo:

- **Ingresos y gastos en cash/bank**: monto, fecha, descripción, categoría y subcategoría. Los campos `type`, `account_id` y `currency_code` son inmutables.
- **Transferencias**: ver requirement específico.
- **Ajustes**: ver requirement específico.
- **Consumos en tarjeta (1 cuota, `status='pending'`)**: monto, fecha, descripción, categoría, subcategoría. NO editable: cuenta, moneda, cuotas. Si `status='paid'`, sólo editables descripción y categoría — el consumo **sigue siendo editable, no se congela**: el detalle SHALL ofrecer la acción Editar y el formulario SHALL mostrar monto y fecha como contexto read-only. Recategorizar un gasto ya pagado es una corrección corriente. **Borrarlo** sí SHALL quedar bloqueado: deshacer un resumen liquidado se hace desde el período, y `period_payments` lo impide con una FK `RESTRICT`.
- **Compras en cuotas (madre)**: ver requirement específico "Editar una compra en cuotas".

Los campos `type`, `account_id`, `currency_code`, `is_parent` y `parent_id` SHALL ser siempre inmutables post-creación.

#### Scenario: Edición de monto actualiza el saldo

- **WHEN** el usuario cambia el monto de un gasto cash/bank de $100 a $150
- **THEN** el saldo de la cuenta disminuye $50 adicionales respecto al saldo previo

#### Scenario: Cambio de tipo es rechazado

- **WHEN** el usuario intenta cambiar un ingreso a gasto mediante la acción de edición
- **THEN** el sistema rechaza el input; el tipo es inmutable

#### Scenario: Cambio de cuenta es rechazado

- **WHEN** el usuario intenta mover la transacción a otra cuenta mediante la acción de edición
- **THEN** el sistema rechaza el input; la cuenta es inmutable

#### Scenario: Edición de consumo en tarjeta pending

- **WHEN** el usuario edita el monto de un consumo de tarjeta con `status='pending'`
- **THEN** la action acepta el cambio
- **AND** se recalcula el período asignado si la fecha cambió (con potencial reubicación al período correspondiente)

#### Scenario: Edición de consumo en tarjeta paid solo permite descripción y categoría

- **WHEN** el usuario intenta editar el monto de un consumo con `status='paid'`
- **THEN** el sistema rechaza el cambio de monto (campo inmutable post-pago)
- **AND** acepta cambios de descripción o categoría

#### Scenario: Un consumo pagado se puede recategorizar

- **WHEN** el dueño abre el detalle de un consumo de tarjeta cuyo resumen ya se pagó (`status='paid'`)
- **THEN** el detalle ofrece la acción Editar
- **AND** NO ofrece la acción Borrar
- **AND** el formulario de edición muestra monto y fecha como contexto read-only, y permite cambiar categoría, subcategoría y descripción

### Requirement: El usuario puede eliminar una transacción

El sistema SHALL permitir eliminar permanentemente una transacción. El sistema solicita confirmación antes de ejecutar. El saldo de la cuenta se recalcula automáticamente tras la eliminación.

El sistema NO SHALL permitir eliminar desde el detalle del movimiento aquellas transacciones cuyo borrado aislado rompería una operación mayor de la que forman parte. En esos casos SHALL rechazar la operación con un mensaje que indique **dónde** se resuelve, sin exponer detalles técnicos:

- una **cuota hija** de una compra en cuotas se elimina desde el movimiento padre;
- un **consumo ya pagado** en un resumen no se elimina: el mensaje SHALL decir que primero hay que deshacer el pago del resumen desde la tarjeta;
- una **pata de liquidación** del hogar se revierte desde la cuenta corriente;
- un **pago de resumen de tarjeta** se deshace desde el detalle del período de la tarjeta.

El pago de un resumen NO SHALL eliminarse desde el detalle del movimiento: es la contrapartida de una operación que también dejó movimientos del resumen en `paid`, un registro en el pago del período y, eventualmente, un impuesto de sellos. Deshacerlo es la operación de la capability `card-payment`.

Un movimiento que **sembró una regla recurrente** (existe una regla con `created_from_transaction_id` apuntándolo) NO SHALL borrarse en silencio dejando la regla huérfana. La garantía SHALL vivir en la base: `recurrences.created_from_transaction_id` es `ON DELETE RESTRICT`, de modo que el bloqueo aplica a todos los clientes (web, mobile, SQL manual) y no depende de que cada frontend lo recuerde. Antes de intentar el borrado, el sistema SHALL detectar la regla sembrada y ofrecer al usuario dos salidas explícitas:

- **eliminar también la regla** — se elimina la regla (con sus instancias pendientes) y luego el movimiento;
- **conservar la regla, desvincularla** — se pone `created_from_transaction_id = NULL` deliberadamente y luego se borra el movimiento.

Al desvincular, si la regla queda con `last_generated_date` igual a su `start_date` y esa fecha es **futura**, el sistema SHALL además poner `last_generated_date = NULL`: la ocurrencia que ese cursor decía cubrir es justamente el movimiento que se está borrando, y sin la corrección la regla perdería ese período. Sin una de las dos confirmaciones, ni el movimiento ni la regla SHALL modificarse.

Un movimiento que **resuelve un vencimiento** de una regla recurrente —porque la recurrencia lo creó al registrar el pago, o porque el usuario lo vinculó— SHALL poder eliminarse desde su detalle, con las mismas guardas que cualquier otro movimiento. Eliminarlo SHALL devolver ese vencimiento a *sin resolver* en la misma operación, con las reglas del requirement «El usuario puede deshacer un pago registrado de una recurrencia». La confirmación SHALL avisar, además de que el saldo cambia, qué vencimiento de qué regla vuelve a quedar por revisar. La garantía SHALL vivir en la base: cualquier borrado de un movimiento que resuelve un vencimiento, venga del cliente que venga, deja el vencimiento sin resolver o —si es un pago anterior a la identidad de las ocurrencias— lo saca del historial. Nunca SHALL fallar por el vínculo con la recurrencia.

#### Scenario: Eliminar transacción actualiza el saldo

- **WHEN** el usuario confirma la eliminación de un gasto de $200 ARS
- **THEN** el sistema borra la fila y el saldo ARS de la cuenta aumenta $200

#### Scenario: Eliminación requiere confirmación

- **WHEN** el usuario toca "Eliminar" en el detalle de la transacción
- **THEN** el sistema muestra un diálogo de confirmación antes de ejecutar el borrado

#### Scenario: Eliminar un pago de resumen redirige a la tarjeta

- **WHEN** el usuario toca "Eliminar" en el detalle de un movimiento que es el pago de un resumen de tarjeta
- **THEN** el sistema rechaza la eliminación
- **AND** informa que se trata del pago de un resumen y que debe deshacerse desde el detalle del período de la tarjeta

#### Scenario: La confirmación no promete una reversión que no ocurre

- **WHEN** el usuario abre el diálogo de eliminación de un pago de resumen
- **THEN** el sistema NO afirma que las cuotas del período volverán a pendientes

#### Scenario: Borrar un movimiento semilla pide resolver la regla primero

- **WHEN** el usuario elimina un movimiento que tiene una regla recurrente apuntándolo por `created_from_transaction_id`
- **THEN** el sistema informa que ese movimiento creó una recurrencia, nombrándola
- **AND** ofrece eliminar también la regla o conservarla desvinculándola
- **AND** no borra nada hasta que el usuario elija

#### Scenario: Eliminar también la regla

- **WHEN** el usuario elige "eliminar también la regla"
- **THEN** el sistema elimina la regla y sus instancias pendientes, y luego borra el movimiento
- **AND** las transacciones reales ya confirmadas por esa regla se conservan

#### Scenario: Conservar la regla desvinculándola

- **WHEN** el usuario elige "conservar la regla" sobre una regla con `start_date = 2026-05-10` y `last_generated_date = 2026-06-10`
- **THEN** el sistema pone `created_from_transaction_id = NULL`, deja `last_generated_date` intacto y borra el movimiento
- **AND** la regla sigue generando en su próxima fecha normal

#### Scenario: Desvincular una semilla futura repara el cursor

- **WHEN** hoy es `2026-08-04` y el usuario elige "conservar la regla" sobre una regla con `start_date = 2026-08-07` y `last_generated_date = 2026-08-07`
- **THEN** el sistema pone `created_from_transaction_id = NULL` **y** `last_generated_date = NULL`, y borra el movimiento
- **AND** el generador produce una instancia pendiente el `2026-08-07` que pasa por el gate de confirmación

#### Scenario: La base rechaza el borrado aunque el cliente no lo verifique

- **WHEN** un cliente cualquiera (mobile, SQL manual) intenta borrar directamente un movimiento apuntado por `created_from_transaction_id` de una regla existente
- **THEN** la base rechaza el DELETE por violación de la foreign key
- **AND** la regla no queda huérfana

#### Scenario: Eliminar un movimiento que resuelve un vencimiento lo devuelve a revisión

- **WHEN** el usuario elimina desde su detalle el gasto de $14.482 que la regla «Celular» creó al registrar el vencimiento del `2026-09-10`
- **THEN** el movimiento se borra y el saldo de la cuenta sube $14.482
- **AND** el vencimiento del `2026-09-10` de «Celular» queda *sin resolver*, en «Vencimientos por revisar»
- **AND** el sistema NO muestra «Algo salió mal»

#### Scenario: La confirmación nombra el vencimiento que vuelve a revisión

- **WHEN** el usuario toca «Eliminar» en el detalle de un movimiento que resuelve el vencimiento del `2026-09-10` de «Celular»
- **THEN** el diálogo avisa que el saldo cambia
- **AND** avisa que el vencimiento del 10 sep de «Celular» vuelve a quedar por revisar

#### Scenario: Eliminar un movimiento vinculado lo devuelve a revisión

- **WHEN** el usuario elimina desde su detalle un movimiento que había vinculado al vencimiento del `2026-11-15` con «Ya lo tengo cargado»
- **THEN** el movimiento se borra
- **AND** el vencimiento del `2026-11-15` queda *sin resolver*, con los datos de la regla

#### Scenario: Eliminar un consumo pagado dice dónde se resuelve

- **WHEN** un consumo de tarjeta está en un resumen ya pagado
- **THEN** el detalle del movimiento no ofrece «Eliminar»
- **AND** si se intenta borrarlo por otra puerta, como «Deshacer» en la ficha de la regla, el sistema lo rechaza y dice que primero hay que deshacer el pago del resumen desde la tarjeta

### Requirement: Solo el dueño de la transacción puede leerla y modificarla

El sistema SHALL aplicar Row Level Security sobre `transactions` de forma que `user_id = public.current_user_id()` para toda operación INSERT, UPDATE y DELETE. Para SELECT, un usuario SHALL poder leer sus propias transacciones (`user_id = public.current_user_id()`) y, adicionalmente, las transacciones compartidas (`is_shared = true`) cuyo `household_id` corresponda a un hogar del que el usuario es miembro. La escritura (INSERT/UPDATE/DELETE) sigue restringida al dueño: ningún miembro puede crear, editar ni eliminar una transacción de otro miembro, aunque sea compartida.

#### Scenario: RLS bloquea acceso cross-user a transacciones no compartidas

- **WHEN** un usuario autenticado realiza una query directa contra `transactions` sin filtro de `user_id`
- **THEN** la base retorna las filas donde `user_id = public.current_user_id()` más las filas compartidas (`is_shared = true`) de su hogar, y ninguna otra

#### Scenario: Un miembro lee el gasto compartido del otro

- **WHEN** A registró un gasto con `is_shared = true` y `household_id` del hogar de A y B, y B consulta sus transacciones
- **THEN** B puede leer ese gasto compartido aunque su `user_id` sea el de A

#### Scenario: Un miembro no puede modificar el gasto del otro

- **WHEN** B intenta editar o eliminar un gasto compartido cuyo `user_id` es el de A
- **THEN** la base rechaza la operación de escritura

#### Scenario: Un miembro lee el reintegro compartido del otro

- **WHEN** A tiene un `reimbursement` (`type='reimbursement'`, `is_shared = true`, `household_id` del hogar) sobre un gasto compartido, y B consulta sus transacciones
- **THEN** B puede leer ese reintegro para que la deuda se derive correctamente, sin poder modificarlo

### Requirement: El usuario puede registrar una transferencia entre dos cuentas propias

El sistema SHALL permitir registrar una transferencia (movimiento de plata entre dos cuentas del usuario, sin cambio de patrimonio total). Una transferencia requiere: cuenta origen, cuenta destino distinta a la origen, una moneda activa en **ambas** cuentas, monto mayor a cero, y fecha. La descripción es opcional. No tiene categoría.

#### Scenario: Transferencia creada correctamente

- **WHEN** el usuario completa el formulario con cuenta origen, cuenta destino distinta, moneda activa en ambas, monto > 0, fecha y confirma
- **THEN** el sistema inserta una fila en `transactions` con `type='transfer'`, `account_id=origen`, `transfer_destination_account_id=destino`, `amount > 0`; el saldo de la cuenta origen disminuye en ese monto y el de la cuenta destino aumenta en el mismo monto, en la moneda indicada

#### Scenario: Cuenta destino igual a cuenta origen es rechazada

- **WHEN** el usuario intenta crear una transferencia con la misma cuenta como origen y destino
- **THEN** el sistema muestra un error de validación y no inserta la transacción

#### Scenario: Moneda no activa en la cuenta destino es rechazada

- **WHEN** el usuario intenta transferir ARS desde una cuenta con ARS activo hacia una cuenta que solo tiene USD activo
- **THEN** el sistema retorna un error de validación y no inserta la transacción

#### Scenario: Transferencia con monedas distintas es rechazada

- **WHEN** el usuario intenta especificar una "moneda destino" distinta a la "moneda origen"
- **THEN** la UI no permite el caso (selector único de moneda) y la action enforza `currency_code` único — no existe conversión automática

---

### Requirement: El usuario puede registrar un ajuste de saldo en una cuenta

El sistema SHALL permitir registrar un ajuste (reconciliación entre saldo registrado y saldo real). El ajuste requiere: cuenta, moneda activa, monto distinto de cero (positivo o negativo), y fecha. La descripción es opcional. No tiene categoría. Un ajuste positivo suma al saldo; un ajuste negativo resta.

#### Scenario: Ajuste positivo aumenta el saldo

- **WHEN** el usuario registra un ajuste de `+$50 ARS` en una cuenta con saldo derivado de `$500 ARS`
- **THEN** la pantalla de detalle de la cuenta muestra saldo ARS = `$550` y la transacción aparece con `type='adjustment'` y `amount=50`

#### Scenario: Ajuste negativo disminuye el saldo

- **WHEN** el usuario registra un ajuste de `-$50 ARS` en una cuenta con saldo derivado de `$500 ARS`
- **THEN** la pantalla de detalle muestra saldo ARS = `$450` y la transacción aparece con `type='adjustment'` y `amount=-50`

#### Scenario: Ajuste con monto cero es rechazado

- **WHEN** el usuario intenta registrar un ajuste con monto igual a cero
- **THEN** el sistema muestra un error de validación

#### Scenario: Ajuste con moneda inactiva es rechazado

- **WHEN** el usuario intenta registrar un ajuste en una moneda que no tiene `account_currencies` activa en la cuenta
- **THEN** el sistema retorna un error y no inserta la transacción

---

### Requirement: El usuario puede editar una transferencia

El sistema SHALL permitir editar los campos mutables de una transferencia: monto (> 0), fecha y descripción. Los campos `type`, `account_id`, `transfer_destination_account_id` y `currency_code` son inmutables post-creación. Si el usuario quiere cambiar la cuenta o moneda, debe eliminar y crear de nuevo.

#### Scenario: Edición de monto actualiza ambos saldos

- **WHEN** el usuario cambia el monto de una transferencia A → B de `$100` a `$150`
- **THEN** el saldo de A disminuye `$50` adicionales y el de B aumenta `$50` adicionales

#### Scenario: Intento de cambiar cuenta destino es rechazado

- **WHEN** el usuario intenta cambiar `transfer_destination_account_id` mediante el form de edición
- **THEN** el campo está deshabilitado en la UI y la action lo rechaza si se envía vía API directa

---

### Requirement: El usuario puede editar un ajuste

El sistema SHALL permitir editar los campos mutables de un ajuste: monto (distinto de cero, con signo), fecha y descripción. Los campos `type`, `account_id` y `currency_code` son inmutables post-creación.

#### Scenario: Edición de monto actualiza el saldo

- **WHEN** el usuario cambia el monto de un ajuste de `+$50` a `+$80`
- **THEN** el saldo de la cuenta aumenta `$30` adicionales respecto al saldo previo

#### Scenario: Cambio de signo es válido

- **WHEN** el usuario cambia un ajuste de `+$50` a `-$50`
- **THEN** el sistema acepta el cambio; el saldo de la cuenta se ajusta en `-$100` respecto al saldo previo

---

### Requirement: El usuario puede eliminar una transferencia o un ajuste

El sistema SHALL permitir eliminar permanentemente una transferencia o un ajuste. El sistema solicita confirmación antes de ejecutar. Los saldos de las cuentas afectadas se recalculan automáticamente tras la eliminación.

#### Scenario: Eliminar transferencia recalcula ambos saldos

- **WHEN** el usuario confirma la eliminación de una transferencia A → B por `$200`
- **THEN** el sistema borra la fila, el saldo de A aumenta `$200` y el de B disminuye `$200`

#### Scenario: Eliminar ajuste positivo disminuye el saldo

- **WHEN** el usuario confirma la eliminación de un ajuste de `+$50`
- **THEN** el sistema borra la fila y el saldo de la cuenta disminuye `$50`

#### Scenario: Eliminar ajuste negativo aumenta el saldo

- **WHEN** el usuario confirma la eliminación de un ajuste de `-$50`
- **THEN** el sistema borra la fila y el saldo de la cuenta aumenta `$50`

### Requirement: El usuario puede registrar un consumo en una tarjeta de crédito

El sistema SHALL permitir registrar un consumo (`type='expense'`) en una cuenta `accounts.type='credit'`. El consumo requiere: cuenta (tarjeta), moneda activa en esa tarjeta, monto mayor a cero, fecha, y categoría. La descripción y subcategoría son opcionales. El consumo SHALL persistirse con `status='pending'`, `due_date` igual a la `due_date` del `card_periods` al que se asigna, `card_period_id` apuntando a ese período, y `fx_rate_to_ars` populado si la moneda del consumo no es ARS.

#### Scenario: Consumo en pesos en tarjeta

- **WHEN** el usuario registra un gasto de `$50.000 ARS` en su tarjeta de crédito con fecha `2026-05-20`
- **THEN** se inserta una fila en `transactions` con `type='expense'`, `status='pending'`, `account_id=<tarjeta>`, `currency_code='ARS'`, `card_period_id=<período cuyo rango contiene 2026-05-20>`, `fx_rate_to_ars=NULL`
- **AND** ningún saldo de cuentas cash/bank cambia

#### Scenario: Consumo en dólares en tarjeta

- **WHEN** el usuario registra un gasto de `US$100` en tarjeta con cotización del día `1400` ARS/USD
- **THEN** se inserta `transactions` con `currency_code='USD'`, `amount=100`, `fx_rate_to_ars=1400`
- **AND** el cálculo de "% límite disponible" usa `100 * 1400 = $140.000` ARS imputado al límite

#### Scenario: Consumo en moneda no activa en la tarjeta es rechazado

- **WHEN** el usuario intenta registrar un consumo USD en una tarjeta que solo tiene ARS activa
- **THEN** la action retorna error y no inserta

---

### Requirement: El usuario puede registrar un consumo en cuotas en una tarjeta de crédito

El sistema SHALL permitir registrar un consumo en N cuotas (N ≥ 2) en una tarjeta. El consumo en cuotas SHALL aplicar únicamente a `currency_code='ARS'` (las tarjetas argentinas no operan cuotas en monedas extranjeras). El sistema SHALL crear una transacción "madre" (`is_parent=true`, `account_id=NULL`, `status=NULL`, `card_period_id=NULL`, sin `due_date`) y N transacciones "hijas" (`is_parent=false`, `parent_id=<madre.id>`, `account_id=<tarjeta>`, `status='pending'`, `installment_n=i`, `installments_total=N`).

La distribución de montos SHALL ser: `cuota_base = floor(amount_total * 100 / N) / 100` (en centavos), `residuo = amount_total − cuota_base * N`, `cuota_1 = cuota_base + residuo`, cuotas 2..N = `cuota_base`. La cuota `i` SHALL tener `date = madre.date + (i-1) meses` (date virtual de imputación al resumen) y `card_period_id` del período cuyo rango contenga esa fecha. El período SHALL auto-generarse por rolling **solo cuando la fecha de la cuota supera el `end_date` del último resumen conocido**; si la fecha de una cuota cae dentro de un resumen **pagado**, la operación completa SHALL rechazarse con `period_already_paid` (ver "El sistema rechaza registrar un consumo con fecha dentro de un período pagado") sin insertar nada.

#### Scenario: Compra en 3 cuotas de $1000

- **WHEN** el usuario registra una compra en 3 cuotas de `$1000` con fecha `2026-05-30`
- **THEN** se crea una madre con `is_parent=true`, `amount=1000`, `account_id=NULL`, `status=NULL`
- **AND** se crean tres hijas con `amount=333.34, 333.33, 333.33` (residuo a la primera)
- **AND** cada hija tiene `date='2026-05-30'`, `2026-06-30'`, `2026-07-30'` respectivamente
- **AND** cada hija tiene `installment_n=1, 2, 3` y `installments_total=3`

#### Scenario: Compra en cuotas en USD es rechazada

- **WHEN** el usuario intenta registrar una compra en USD en 3 cuotas
- **THEN** la action retorna error de validación con copy "Las cuotas solo están disponibles en pesos"
- **AND** no se inserta nada

#### Scenario: Compra en cuotas que sobrepasa el último período conocido dispara rolling

- **WHEN** el usuario registra una compra en 6 cuotas el `2026-05-30` y solo existen períodos hasta `2026-07-15`
- **THEN** el sistema auto-genera los períodos que falten (con `is_estimated=true`) para imputar todas las cuotas
- **AND** la transacción completa se inserta atómicamente

#### Scenario: Compra en cuotas cuya primera cuota cae en un resumen pagado es rechazada

- **WHEN** el usuario registra una compra en cuotas con fecha `2026-06-25` y esa fecha cae en un `card_periods` en estado `paid`
- **THEN** la operación se rechaza con `period_already_paid`
- **AND** no se inserta ni la madre ni ninguna hija
- **AND** no se crea ningún `card_periods` nuevo

---

### Requirement: El usuario paga un resumen de tarjeta como operación atómica

El sistema SHALL exponer una operación `payCardPeriod(periodId, data)` que ejecute, en una única transacción DB, los siguientes cinco efectos:

1. INSERT de una transacción `expense` en la cuenta de pago (cash o bank) con `amount`, `payment_date`, sin categoría, sin `card_period_id`.
2. INSERT de una fila en `period_payments` vinculando el período con la transacción.
3. UPDATE `status='paid'` de todas las transacciones con `card_period_id=periodId` y `status='pending'`.
4. INSERT de un nuevo `card_periods` con `start_date = current.end_date + 1 día`, `end_date = next_end_date` (input), `due_date = next_due_date` (input), `is_estimated=false`.

El pago SHALL ejecutarse sobre un período cuyo estado derivado sea `closed` u `overdue`. Si cualquier paso falla, SHALL hacerse rollback completo y el sistema SHALL devolver error.

El operacion `payCardPeriod` SHALL retornar `{ paymentId, newPeriodId, expenseId }`.

#### Scenario: Pago exitoso de resumen cerrado

- **WHEN** el usuario paga un resumen `closed` por `$150.000` desde su cuenta "Galicia" en fecha `2026-06-25`, cargando `next_end_date='2026-07-20'` y `next_due_date='2026-08-05'`
- **THEN** se inserta el expense en "Galicia" (que baja su saldo en `$150.000`)
- **AND** se inserta `period_payments`
- **AND** todas las cuotas del período pagado pasan a `status='paid'`
- **AND** se inserta un nuevo `card_periods` para el siguiente resumen

#### Scenario: Pago bloqueado en período open o paid

- **WHEN** el usuario intenta pagar un período cuyo estado derivado es `open` o `paid`
- **THEN** la action retorna error `invalid_period_state`
- **AND** no modifica nada

#### Scenario: Cuotas de períodos posteriores no se marcan paid

- **WHEN** se paga el período P1 que contiene la cuota 1 de una compra en 6 cuotas; las cuotas 2..6 están imputadas a P2..P6
- **THEN** sólo la cuota 1 pasa a `paid`
- **AND** las cuotas 2..6 siguen `pending` en sus períodos respectivos

#### Scenario: Falla en cualquier paso hace rollback

- **WHEN** durante la operación atómica falla el INSERT del nuevo `card_periods` (ej.: violación de UNIQUE)
- **THEN** se hace rollback de todos los pasos anteriores
- **AND** el resumen queda sin pago registrado

---

### Requirement: El sistema rechaza registrar un consumo con fecha dentro de un período pagado

El sistema SHALL rechazar la inserción de cualquier transacción de tarjeta cuya `date` caiga dentro del rango (`start_date`, `end_date`) de un `card_periods` cuyo estado derivado sea `paid`. El sistema SHALL devolver un error tipado (`period_already_paid`) explicativo y ofrecer al usuario alternativas (elegir otra fecha, registrar como ajuste manual, o consultar un flujo futuro de corrección).

Este rechazo SHALL aplicarse en el **punto de asignación de período** (`getOrCreatePeriodForDate`), compartido por el consumo simple, las cuotas y la confirmación de instancias recurrentes. La asignación SHALL clasificar la fecha así:

- existe un `card_periods` **no pagado** cuyo rango contiene la fecha (día de cierre incluido) → se imputa a ese período;
- existe un `card_periods` **pagado** cuyo rango contiene la fecha → se **rechaza** con `period_already_paid`;
- la fecha es **anterior** al primer resumen conocido → se rechaza como fecha previa al historial de la tarjeta;
- la fecha es **estrictamente posterior** al `end_date` del último resumen conocido → se crea un período nuevo por rolling (`is_estimated=true`) y se imputa ahí;
- cualquier otra fecha no cubierta (un hueco entre resúmenes) → se rechaza.

El sistema NO SHALL crear un `card_periods` nuevo para una fecha que no sea estrictamente posterior al último resumen conocido. En particular, una fecha cubierta por un resumen pagado NO SHALL provocar la creación de un resumen en la frontera: eso imputaría el consumo a un resumen que no contiene su fecha.

#### Scenario: Backdating en período paid es rechazado

- **WHEN** el usuario intenta registrar un consumo con `date='2026-04-20'` y existe un `card_periods` con rango `2026-04-01` a `2026-04-30` en estado `paid`
- **THEN** la action retorna error tipado `period_already_paid`
- **AND** no inserta la transacción
- **AND** no crea ningún `card_periods` nuevo

#### Scenario: Backdating en período no-paid es aceptado

- **WHEN** el usuario registra un consumo con `date='2026-05-05'` y el período de mayo está en estado `open`
- **THEN** la transacción se inserta normalmente

#### Scenario: Consumo en el día de cierre de un resumen pagado es rechazado, no imputado a futuro

- **WHEN** el usuario registra un consumo con `date='2026-06-25'`, existe un `card_periods` `2026-05-26 → 2026-06-25` en estado `paid`, y el último resumen conocido termina el `2026-10-23`
- **THEN** la action retorna error tipado `period_already_paid`
- **AND** no se crea ningún `card_periods` nuevo (ni en la frontera `2026-10-24 →` ni en ningún otro lado)
- **AND** el consumo no se inserta

#### Scenario: Consumo en el día de cierre de un resumen abierto entra en ese resumen

- **WHEN** el usuario registra un consumo con `date='2026-06-25'` y existe un `card_periods` `2026-05-26 → 2026-06-25` en estado `open` o `closed` (no pagado)
- **THEN** el consumo se imputa a ese período (`card_period_id` = ese resumen)
- **AND** no se crea ningún `card_periods` nuevo

#### Scenario: Consumo posterior al último resumen dispara rolling legítimo

- **WHEN** el usuario registra un consumo con `date='2026-08-01'` y el último `card_periods` conocido termina el `2026-07-16`
- **THEN** el sistema crea un `card_periods` nuevo (`is_estimated=true`) contiguo a partir del `2026-07-17`
- **AND** el consumo se imputa a ese período

#### Scenario: Confirmar una instancia recurrente con fecha en un resumen pagado es rechazado

- **WHEN** el usuario confirma una instancia recurrente cuya fecha (`2026-06-25`) cae en un `card_periods` en estado `paid`
- **THEN** la confirmación falla con un mensaje que indica que la fecha cae en un resumen ya pagado
- **AND** no se crea ninguna transacción ni ningún `card_periods` nuevo
- **AND** la instancia sigue `pending`, y el usuario puede editar su fecha antes de confirmarla

---

### Requirement: Las transacciones de tarjeta NO impactan el saldo disponible del usuario

La regla normativa completa del off-ledger de tarjetas es el invariante `I-CRED-1`, y vive en la capability `cards` (requirement "Las tarjetas no descuentan disponible hasta el pago del resumen"). Este requirement NO la redefine: fija su consecuencia sobre el motor de saldos de esta capability y remite a la fuente para el enunciado completo.

El sistema SHALL excluir del cálculo de saldo de cualquier cuenta a las transacciones de `type='expense'` con `account.type='credit'`, **en cualquier status** (`pending` y `paid` por igual). El saldo de las cuentas `cash`/`bank` SHALL afectarse únicamente por:

- Sus propias transacciones `income` y `expense` (no de tarjeta).
- Transferencias entrantes/salientes con esa cuenta.
- Ajustes con esa cuenta.
- El `expense` generado por el flujo de "pago de resumen" (que vive en cash/bank, no en credit).

#### Scenario: 100 consumos en tarjeta no cambian el saldo de "Galicia"

- **WHEN** el usuario tiene `$500.000` en "Galicia" y registra 100 consumos por un total de `$2.000.000` en su tarjeta
- **THEN** "Galicia" sigue mostrando `$500.000`

#### Scenario: Pago de resumen por `$300.000` desde "Galicia" baja el saldo

- **WHEN** el usuario paga el resumen por `$300.000` desde "Galicia"
- **THEN** "Galicia" baja a `$200.000`

#### Scenario: Un consumo de tarjeta ya pagado tampoco vuelve al saldo

- **WHEN** un consumo de tarjeta pasa de `status='pending'` a `status='paid'` al pagarse el resumen
- **THEN** ese `expense` sigue excluido del cálculo de saldo de toda cuenta
- **AND** el único movimiento que afecta el saldo es el `expense` de pago en la cuenta `cash`/`bank`

### Requirement: Editar una compra en cuotas propaga campos no monetarios y bloquea cambios monetarios si hay cuotas paid

El sistema SHALL permitir editar la transacción madre de una compra en cuotas. Los campos `category_id`, `subcategory_id` y `description` SHALL propagarse automáticamente a todas las hijas. Los campos `amount`, `date` y la cantidad de cuotas (`installments_total`) SHALL ser editables únicamente si TODAS las hijas están en estado `pending` (ninguna `paid`); si alguna cuota ya pasó a `paid`, esos campos SHALL ser rechazados por la action.

#### Scenario: Edición de categoría propaga a hijas

- **WHEN** el usuario cambia la categoría de una compra en 6 cuotas
- **THEN** las 6 cuotas hijas reflejan la nueva categoría

#### Scenario: Edición de monto rechazada si alguna cuota está paid

- **WHEN** el usuario intenta cambiar el monto de una compra cuya cuota 1 ya está `paid`
- **THEN** la action retorna error
- **AND** el resto de los campos editables (categoría, descripción) sí se aceptan

---

### Requirement: Eliminar una compra en cuotas sólo es posible si todas las hijas están pending

El sistema SHALL permitir eliminar una transacción madre con `is_parent=true` únicamente si TODAS sus hijas están en estado `pending`. La eliminación SHALL cascadear: borra la madre y todas las hijas en una sola operación (vía `ON DELETE CASCADE` del FK `parent_id`).

#### Scenario: Eliminación válida con todas las cuotas pendientes

- **WHEN** el usuario elimina una compra en 6 cuotas donde todas las cuotas están `pending`
- **THEN** la madre y las 6 hijas se borran permanentemente
- **AND** ningún saldo cambia (las cuotas pending no afectaban al disponible)

#### Scenario: Eliminación rechazada si hay cuota paid

- **WHEN** el usuario intenta eliminar una compra en cuotas donde al menos una cuota está `paid`
- **THEN** la action retorna error con copy "No se puede eliminar — al menos una cuota ya fue pagada"

#### Scenario: Eliminar cuota individual no es posible

- **WHEN** un usuario o API intenta eliminar directamente una cuota hija (no la madre)
- **THEN** la action retorna error con copy "Para eliminar esta compra, eliminá la operación completa desde el detalle de la compra"

---

### Requirement: El sistema enforza que `fx_rate_to_ars` se popule solo y solamente en consumos de tarjeta no-ARS

El sistema SHALL respetar el invariante `I-CRED-11`: `transactions.fx_rate_to_ars` SHALL estar populado (NOT NULL, > 0) si y solo si `account.type='credit'` AND `currency_code != 'ARS'` AND `type='expense'` AND `is_parent=false`. En cualquier otro caso, `fx_rate_to_ars` SHALL ser `NULL`.

El sistema SHALL enforzar esto vía constraint `CHECK` con subquery sobre `accounts.type` (o trigger equivalente) y vía validación en las actions de inserción.

#### Scenario: Consumo USD en tarjeta exige fx_rate_to_ars

- **WHEN** se intenta insertar `expense` en tarjeta con `currency_code='USD'` y `fx_rate_to_ars=NULL`
- **THEN** la DB o action rechaza con error

#### Scenario: Consumo ARS en tarjeta no debe tener fx_rate_to_ars

- **WHEN** se intenta insertar `expense` en tarjeta con `currency_code='ARS'` y `fx_rate_to_ars=1400`
- **THEN** la DB o action rechaza con error

#### Scenario: Income en cuenta cash no debe tener fx_rate_to_ars

- **WHEN** se intenta insertar `income` con `fx_rate_to_ars` no nulo
- **THEN** la DB o action rechaza

### Requirement: Las transacciones de pago de resumen y reversión preservan el orden determinístico

El sistema SHALL preservar el ordering determinístico de los movimientos generados por el pago de resumen y por la reversión, según la regla general del proyecto (ver el requirement "El ordenamiento de transacciones en queries distingue uso de cálculo y uso de display" de esta misma capability): las queries de **cálculo** (saldos, totales corrientes) usan `date ASC, created_at ASC, id ASC` y las queries de **display** (listados mostrados al usuario) usan `date DESC, created_at DESC, id DESC`. Los `expense` de pago SHALL aparecer en la cuenta de pago con la fecha del pago.

#### Scenario: Lista de movimientos de "Galicia" muestra el pago como expense ordinario

- **WHEN** el usuario abre el detalle de "Galicia" después de pagar un resumen
- **THEN** la lista muestra ese `expense` en la posición correspondiente a su `date` (no agrupado aparte)
- **AND** el ordering del listado (display) respeta `date DESC, created_at DESC, id DESC`

### Requirement: El usuario puede registrar un cambio de moneda (exchange)

El sistema SHALL permitir registrar un movimiento `type='exchange'` (en la UI: "Cambio") que representa una conversión entre monedas: sale un monto en una moneda de una cuenta y entra otro monto en otra moneda. Un exchange requiere: cuenta origen (`account_id`), monto origen (`amount` > 0) y moneda origen (`currency_code`); cuenta destino (`transfer_destination_account_id`), monto destino (`destination_amount` > 0) y moneda destino (`destination_currency`); y fecha. La descripción es opcional. Las monedas origen y destino MUST ser distintas. La cuenta destino MAY ser la misma que la origen (cambio intra-cuenta) o distinta. Solo cuentas `cash`/`bank` son elegibles (las tarjetas de crédito no aplican). Un exchange no tiene categoría, no es ingreso ni gasto, y no admite recurrencia.

#### Scenario: Comprar dólares entre dos cuentas

- **WHEN** el usuario registra un exchange con origen "Galicia" `$150.000 ARS` y destino "Caja USD" `US$100`
- **THEN** el sistema persiste un movimiento `type='exchange'` con `amount=150000`, `currency_code='ARS'`, `destination_amount=100`, `destination_currency='USD'`

#### Scenario: Comprar dólares dentro de la misma cuenta

- **WHEN** el usuario registra un exchange con origen y destino en la misma cuenta "Billetera" (`$150.000 ARS` → `US$100`)
- **THEN** el sistema lo acepta (la cuenta origen y destino pueden coincidir si las monedas difieren)

#### Scenario: Vender dólares

- **WHEN** el usuario registra un exchange con origen `US$100` y destino `$160.000 ARS`
- **THEN** el sistema persiste el movimiento con las monedas invertidas respecto a una compra

#### Scenario: Monedas iguales es rechazado

- **WHEN** el usuario intenta registrar un exchange con `currency_code = destination_currency`
- **THEN** la operación es rechazada (un cambio requiere monedas distintas)

#### Scenario: La cotización se deriva y no se persiste

- **WHEN** se muestra un exchange de `$150.000 ARS` por `US$100`
- **THEN** la cotización mostrada es `1.500` (`150000 / 100`), calculada al vuelo
- **AND** no existe ninguna columna persistida con la cotización del exchange

#### Scenario: Una cuenta de crédito no es elegible

- **WHEN** el usuario intenta usar una cuenta `type='credit'` como origen o destino de un exchange
- **THEN** el sistema no la ofrece como opción (las tarjetas son off-ledger)

### Requirement: El cambio de moneda impacta los saldos por moneda y no cuenta como ingreso ni gasto

El cálculo de saldos SHALL tratar un `exchange` restando `amount` del ledger de `currency_code` de la cuenta origen y sumando `destination_amount` al ledger de `destination_currency` de la cuenta destino. ARS y USD se calculan por separado y nunca se combinan. Un exchange NO SHALL contar como ingreso ni como gasto en ninguna métrica (no infla gasto/ingreso del mes).

#### Scenario: La pata de origen resta y la de destino suma

- **WHEN** existe un exchange origen "Galicia" `$150.000 ARS` → destino "Caja USD" `US$100`
- **THEN** el `disponible` ARS de "Galicia" baja `$150.000` y el `disponible` USD de "Caja USD" sube `US$100`

#### Scenario: Intra-cuenta mueve entre los dos buckets de la misma cuenta

- **WHEN** existe un exchange dentro de "Billetera" (`$150.000 ARS` → `US$100`)
- **THEN** el `disponible` ARS de "Billetera" baja `$150.000` y su `disponible` USD sube `US$100`
- **AND** ninguna otra cuenta cambia

#### Scenario: No aparece como gasto ni ingreso del mes

- **WHEN** el usuario revisa sus métricas de gasto e ingreso del mes
- **THEN** el exchange no figura en ninguna de las dos (no es plata que se gastó ni que entró)

### Requirement: El cambio de moneda dispara el aviso de saldo negativo en la pata de origen

Cuando un exchange dejaría el `disponible` de la cuenta origen (en la moneda origen) por debajo de 0, el sistema SHALL mostrar el aviso no bloqueante de saldo negativo antes de confirmar, igual que las demás salidas cash/bank. El aviso informa; no impide registrar.

#### Scenario: Comprar más de lo disponible avisa pero no bloquea

- **WHEN** "Galicia" tiene `disponible` ARS = `$100.000` y el usuario registra un exchange que saca `$150.000 ARS`
- **THEN** el sistema muestra el aviso de que "Galicia" queda en negativo
- **AND** permite registrar igual; el `disponible` ARS de "Galicia" queda en `-$50.000`

### Requirement: El usuario puede editar y eliminar un cambio de moneda

El sistema SHALL permitir editar los montos (origen y destino), la fecha y la descripción de un exchange; las cuentas y las monedas son inmutables vía edición (como en transferencias). El sistema SHALL permitir eliminar un exchange. Editar o eliminar recalcula los saldos de ambos ledgers afectados.

#### Scenario: Editar los montos recalcula ambos ledgers

- **WHEN** el usuario edita un exchange y cambia el monto origen y/o destino
- **THEN** los `disponible` de la moneda origen y de la moneda destino se recalculan según los nuevos montos

#### Scenario: Eliminar un cambio recalcula ambos ledgers

- **WHEN** el usuario elimina un exchange
- **THEN** el `disponible` de la moneda origen vuelve a subir `amount` y el de la moneda destino vuelve a bajar `destination_amount`

### Requirement: Las mutations invalidan caches granulares vía helpers semánticos en el cliente y revalidan paths RSC en el servidor

`apps/web` SHALL definir helpers semánticos de invalidación en `lib/transactions/invalidation.ts` que reciben un `QueryClient` y disparan invalidaciones por familia de mutación. Los componentes que disparan mutaciones SHALL llamar el helper correspondiente en el `onSuccess` de la mutación. NO SHALL llamar `router.refresh()` para invalidación de queries locales.

Las server actions de mutación que afectan data visible en otras rutas (`/dashboard`, `/accounts`, `/cards`) SHALL invocar `revalidatePath` para esas rutas antes de retornar, centralizado en helpers en `app/_actions/_helpers.ts` para evitar duplicación y desincronización.

Los helpers mínimos a definir:

- `invalidateAfterMovementMutation(qc)`: para create / update / delete de movimientos (income, expense, transfer, adjustment, exchange).
- `invalidateAfterRecurrenceInstanceMutation(qc, { confirmed })`: para confirmar o saltar una instancia recurrente pendiente.
- `invalidateAfterReimbursementMutation(qc)`: para confirmar o cancelar un reembolso.
- `invalidateAfterSuggestionMutation(qc)`: para aceptar o descartar una sugerencia de recurrencia.

#### Scenario: Crear un movimiento invalida la página, los breakdowns y otras queries relacionadas

- **WHEN** el usuario crea un gasto desde el drawer y la mutation completa
- **THEN** el helper `invalidateAfterMovementMutation` invalida las query keys de la lista de movimientos, los breakdowns del mes, las filter-options, `has-any`, los reembolsos pendientes, la top-suggestion, y los balances de cuentas
- **AND** las secciones afectadas refetchean automáticamente y muestran los datos actualizados
- **AND** las secciones no afectadas (ej. árbol de categorías cacheado) NO refetchean

#### Scenario: Saltar una instancia recurrente solo invalida pending-instances

- **WHEN** el usuario saltea una instancia recurrente pendiente y la mutation completa
- **THEN** el helper `invalidateAfterRecurrenceInstanceMutation` con `{ confirmed: false }` invalida solo la query de pending-instances
- **AND** la lista de movimientos NO refetchea (no se creó ningún movimiento)
- **AND** los breakdowns NO refetchean

#### Scenario: Una mutation desde /activity deja /dashboard fresco al navegar

- **WHEN** el usuario crea un movimiento desde `/activity` y luego navega a `/dashboard`
- **THEN** el dashboard muestra el balance, el hero y los breakdowns con la data nueva
- **AND** no es necesario recargar la página manualmente

### Requirement: El ordenamiento de transacciones en queries distingue uso de cálculo y uso de display

El sistema SHALL usar dos criterios de ordenamiento distintos para transacciones según el propósito de la query:

**Para cálculo de saldos y balances** (running totals, balance history, sumarización):
- `ORDER BY date ASC, created_at ASC, id ASC`
- Razón: los saldos se computan cronológicamente; el orden determinístico garantiza resultados consistentes ante transacciones del mismo día.

**Para display al usuario** (listas de movimientos en pantalla, cualquier UI que muestre transacciones):
- `ORDER BY date DESC, created_at DESC, id DESC`
- Razón: el usuario espera ver primero el movimiento más reciente. Para transacciones del mismo día, el último ingresado debe aparecer primero.

Esta regla aplica en todos los módulos: `transactions`, `cards`, `accounts`, y cualquier módulo futuro que muestre listas de movimientos.

#### Scenario: Lista de movimientos de una cuenta muestra el más reciente primero

- **WHEN** el usuario abre el listado de movimientos de cualquier cuenta o resumen
- **THEN** la transacción con la fecha más reciente aparece en la primera posición
- **AND** si dos transacciones tienen la misma fecha, la ingresada más tarde aparece primero

#### Scenario: Query de cálculo de saldo no se ve afectada por la regla de display

- **WHEN** el sistema calcula el saldo disponible de una cuenta sumando transacciones
- **THEN** la query interna usa `ORDER BY date ASC, created_at ASC, id ASC` para consistencia determinística
- **AND** el resultado no varía si se invierte el orden (la suma es conmutativa, pero el orden explícito evita bugs sutiles en running totals)

---
