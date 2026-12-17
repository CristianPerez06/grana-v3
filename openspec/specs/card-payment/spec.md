# card-payment Specification

## Purpose
Define el pago de un resumen de tarjeta en web y nativo: la pantalla de pago, las patas que saldan la deuda en pesos y en dólares, la cotización y la pesificación de los dólares, el impuesto de sellos y los impuestos sobre consumos en dólares, la cuenta sugerida, el registro atómico en la base y cómo se deshace un pago.

## Requirements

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

### Requirement: El pago de resumen sugiere la cuenta de débito del mismo banco

Al abrir la pantalla de pago de un resumen, el sistema SHALL preseleccionar como cuenta de débito una cuenta activa del **mismo banco (institución) que la tarjeta** que se paga, cuando exista una con ARS activo. Si no existe una cuenta de esa institución, SHALL caer en la primera cuenta de débito disponible. La lista completa sigue disponible para que el usuario elija otra.

#### Scenario: Hay una cuenta del mismo banco que la tarjeta

- **WHEN** el usuario abre el pago del resumen de una tarjeta del banco X y tiene una cuenta activa del banco X con ARS
- **THEN** la cuenta de débito viene preseleccionada con esa cuenta del banco X

#### Scenario: No hay cuenta del mismo banco

- **WHEN** el usuario abre el pago y no tiene ninguna cuenta de la institución de la tarjeta
- **THEN** la cuenta de débito cae en la primera cuenta de débito disponible (comportamiento anterior)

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
