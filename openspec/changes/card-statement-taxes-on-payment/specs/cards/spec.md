## ADDED Requirements

### Requirement: El pago de un resumen con deuda en dólares registra los impuestos sobre esos consumos

Cuando el resumen que se paga tiene deuda en dólares, el pago SHALL ofrecer registrar los impuestos que el banco cobra sobre esos consumos. Es una lista cerrada:

- **Sello sobre dólares**: impuesto de sellos sobre la porción en dólares, distinto del sello sobre pesos.
- **Percepción RG 5617**: percepción a cuenta de Ganancias.
- **IVA servicios digitales**: IVA RG 4240.
- **Percepción de Ingresos Brutos**: percepción provincial.

El usuario SHALL poder informar **la base en pesos** de sus consumos en dólares: el importe que el banco imprime en el resumen, que corresponde a los dólares convertidos con la cotización **del cierre**. El sistema SHALL sugerir el monto de cada impuesto a partir de esa base. NO SHALL calcularlos con la cotización del día de pago.

Cada monto SHALL ser editable antes de confirmar y SHALL poder ponerse en cero («Sin cobro»). La base SHALL ser obligatoria cuando al menos uno de estos impuestos es mayor a cero, y opcional en otro caso.

Cada impuesto confirmado con un monto mayor a cero SHALL registrarse como un **movimiento propio**:

- un gasto de la tarjeta, en ARS;
- asignado al período que se paga, con fecha igual al `end_date` del período;
- en la categoría sistema `impuestos`, con su subcategoría:
  - `impuesto-de-sellos` para el sello sobre dólares;
  - `percepcion-ganancias` para la RG 5617;
  - `iva-servicios-digitales` para el IVA;
  - `percepcion-iibb` para Ingresos Brutos.

Estos movimientos SHALL formar parte del resumen pagado y SHALL sumarse a la deuda en pesos que la operación tiene que cubrir. Igual que el sello sobre pesos, SHALL registrarse solo en el primer pago del resumen, siempre en ARS, y SHALL salir de un débito en pesos aunque la porción en dólares se pague con dólares.

Sin deuda en dólares en el resumen, el pago NO SHALL mostrar estos campos y NO SHALL registrar ninguno de estos impuestos.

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

- **WHEN** el usuario marca «Sin cobro» en el IVA y confirma los demás
- **THEN** no se registra ningún movimiento de IVA
- **AND** la tasa de IVA de la tarjeta no cambia

#### Scenario: Impuestos sin base se rechazan en el formulario

- **WHEN** el usuario confirma una RG 5617 mayor a cero sin informar la base en pesos
- **THEN** el formulario pide la base y no envía el pago

#### Scenario: Resumen sin dólares no muestra el bloque

- **WHEN** el usuario paga un resumen con deuda solo en pesos
- **THEN** la pantalla muestra solo el sello sobre pesos, como hasta ahora
- **AND** no pide base en pesos ni ofrece percepciones

#### Scenario: Pagar los dólares con dólares no saca los impuestos de los pesos

- **WHEN** un resumen debe solo US$ 300, el usuario confirma una RG 5617 de $140.000 y paga los dólares desde su cuenta en dólares
- **THEN** la operación registra además un débito en pesos por $140.000 que cubre ese impuesto
- **AND** ningún impuesto sale de la cuenta en dólares

---

### Requirement: Cada tarjeta recuerda las tasas de los impuestos sobre consumos en dólares

El sistema SHALL guardar, para cada tarjeta, una tasa por cada impuesto sobre consumos en dólares: sello sobre dólares, RG 5617, IVA servicios digitales e Ingresos Brutos. Las tasas están ocultas para el usuario.

Cada tasa:

- vale `NULL` mientras no se conozca;
- solo puede tener valor en cuentas de tipo crédito;
- es un número entre 0 y 1, sin incluir ninguno de los dos.

La primera vez que el usuario confirma un monto mayor a cero para un impuesto de una tarjeta cuya tasa es `NULL`, el sistema SHALL derivarla como `monto ÷ base informada` y guardarla. Una corrección posterior del monto NO SHALL reescribir una tasa ya conocida.

Mientras una tasa sea `NULL`, el sistema SHALL ofrecer montos sugeridos con las tasas habituales de ese impuesto, la opción de escribir otro monto y la opción «Sin cobro», sin mostrar porcentajes. Con la tasa conocida, el monto SHALL venir precargado con `base × tasa`, redondeado a centavos.

Deshacer un pago NO SHALL modificar estas tasas.

#### Scenario: La primera vez se aprende la tasa

- **WHEN** el usuario paga el primer resumen con dólares de una tarjeta, informa la base $10.932,09 y confirma IIBB $327,96
- **THEN** la tarjeta guarda una tasa de IIBB de 327,96 ÷ 10.932,09
- **AND** el próximo resumen con dólares sugiere el IIBB con esa tasa

#### Scenario: Una corrección puntual no cambia lo aprendido

- **WHEN** la tarjeta ya tiene tasa de IVA y el usuario corrige a mano el IVA sugerido antes de pagar
- **THEN** se registra el monto corregido
- **AND** la tasa de IVA de la tarjeta no cambia

#### Scenario: Una cuenta que no es de crédito no puede tener tasas

- **WHEN** se intenta guardar una tasa de impuestos sobre dólares en una cuenta cuyo `type` no es `credit`
- **THEN** la base de datos rechaza la operación

### Requirement: La pantalla de pago de un resumen es compacta y en web aprovecha el ancho

La pantalla de pago SHALL priorizar que el formulario entero se vea sin desplazarse.

En **web de escritorio** SHALL organizarse en dos columnas:

- **Izquierda, qué se paga:** cómo se pagan los dólares, la cotización, los impuestos sobre dólares y el sello sobre pesos.
- **Derecha, de dónde sale y cuándo:** la cuenta de débito, la fecha, el desglose con el total, el ciclo en curso y el botón de confirmar.

Con un resumen como el caso BBVA, la pantalla SHALL verse completa sin scroll en una ventana de 1366×768.

En **ancho de teléfono**, tanto la web como la app nativa SHALL usar una sola columna con la misma disposición compacta.

En las dos plataformas:

- las opciones de una pregunta («En dólares» / «En pesos») van en la misma línea que la pregunta;
- la base en pesos se escribe en la misma línea que su etiqueta;
- cada impuesto muestra su monto editable junto al nombre, y sus montos sugeridos con «Sin cobro» en una sola fila;
- las explicaciones de cada campo van detrás de un ícono de información, no como texto fijo.

La pantalla NO SHALL mostrar el aviso de que el sello sobre pesos fue aprendido de pagos anteriores.

#### Scenario: Web de escritorio sin scroll

- **WHEN** el usuario abre en web, en una ventana de 1366×768, el pago del resumen BBVA con dólares pesificados
- **THEN** ve en dos columnas todos los campos, el total y el botón «Confirmar pago» sin desplazarse

#### Scenario: Teléfono en una columna

- **WHEN** el usuario abre el mismo pago en la app nativa o en web a 390px de ancho
- **THEN** ve una sola columna, con cada pregunta, sus opciones, cada impuesto y su monto en el mismo orden que en escritorio

#### Scenario: Las explicaciones se piden, no ocupan lugar

- **WHEN** el usuario toca el ícono de información de la RG 5617
- **THEN** ve que es a cuenta de Ganancias y que se puede recuperar
- **AND** sin tocarlo, ese texto no ocupa lugar en la pantalla

## MODIFIED Requirements

### Requirement: El pago de un resumen incorpora el impuesto de sellos

Al pagar un resumen, el sistema SHALL ofrecer registrar el impuesto de sellos y, si el usuario confirma un monto mayor a cero, incluirlo en el monto total pagado. El monto del sello SHALL ser siempre editable antes de confirmar el pago.

La base de cálculo SHALL ser el total ARS del resumen —consumos `pending` en ARS menos reintegros—, **más las percepciones sobre consumos en dólares que se registran en el mismo pago**. Es lo que hace el banco: el sello en pesos alcanza también a esas percepciones. La base SHALL determinarse **antes** de registrar cualquier movimiento de sello, de modo que ninguno de los dos sellos, el de pesos ni el de dólares, entre en esa base.

#### Scenario: Primera vez — selector de monto sin mencionar el porcentaje

- **WHEN** el usuario va a pagar un resumen de una tarjeta cuya `stamp_tax_rate` es `NULL`
- **THEN** el sistema muestra un selector de montos en pesos (sugerencias calculadas a partir de las alícuotas más comunes, una opción de monto libre y una opción "No me cobraron sellos")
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

### Requirement: El detalle de período expone la acción "Deshacer pago"

En un período pagado, la pantalla `/cards/[id]/periods/[periodId]` SHALL ofrecer la acción **"Deshacer pago"**, junto a la información del pago ya existente. La acción SHALL requerir confirmación explícita.

El diálogo de confirmación SHALL enumerar los efectos con los números reales de ese pago:

- el monto que vuelve a la cuenta de pago y su nombre;
- la cantidad de movimientos que vuelven a pendiente;
- los movimientos de impuestos que se eliminan, cuando existen. Si es uno solo, dice cuál; si son varios, dice cuántos.

SHALL además aclarar que las fechas confirmadas del ciclo en curso se mantienen.

En un período impago la acción NO SHALL renderizarse.

#### Scenario: Confirmación enumera los efectos reales

- **WHEN** el usuario toca "Deshacer pago" en un período pagado con $120.000 desde "Banco Galicia", con cuatro movimientos y un sello
- **THEN** el diálogo indica que $120.000 vuelven a "Banco Galicia", que cuatro movimientos vuelven a pendiente y que se elimina el impuesto de sellos
- **AND** aclara que las fechas ya confirmadas del ciclo en curso no se modifican

#### Scenario: Confirmación con varios impuestos

- **WHEN** el usuario toca "Deshacer pago" en el resumen BBVA pagado con los dos sellos y las tres percepciones
- **THEN** el diálogo indica que se eliminan los cinco impuestos registrados con el pago

#### Scenario: Período impago no ofrece la acción

- **WHEN** el usuario abre un período `closed` sin pago
- **THEN** la pantalla no muestra la acción "Deshacer pago"

#### Scenario: Tras deshacer, la pantalla refleja el nuevo estado

- **WHEN** el usuario confirma "Deshacer pago"
- **THEN** la pantalla deja de mostrar la información del pago
- **AND** los movimientos del período aparecen como pendientes, sin recarga manual

### Requirement: La app nativa permite pagar un resumen de tarjeta

La app mobile SHALL exponer una pantalla nativa `/cards/[id]/periods/[periodId]/pay` para pagar un resumen, thin consumer de la mutación compartida `payCardPeriod` de `@grana/cards`. La pantalla SHALL ser un único formulario scrolleable de dos secciones y NO SHALL reimplementar ninguna lógica de sellos, impuestos, FX ni confirmación de período: toda esa lógica vive en `payCardPeriod` y en las funciones compartidas de `@grana/money-logic`. La pantalla solo **arma el payload** y reproduce los defaults y la validación client-side de web. Los reads SHALL ser `getCreditCardDetail`, `getCardPeriodDetail`, `getAccounts` y `suggestNextPeriodDates` (`@grana/money-logic`).

La **Sección 1 (datos del pago)** SHALL exponer, en este orden:

1. **Cotización FX**: solo cuando `pendingAmountUSD > 0`; 6 decimales sin agrupado; requerida; recalcula el monto; muestra `USD × TC = $ARS`.
2. **Impuestos sobre consumos en dólares**: solo cuando `pendingAmountUSD > 0`. Incluye la base en pesos y el sello sobre dólares, la RG 5617, el IVA servicios digitales y el IIBB, cada uno con sugerencias y «Sin cobro». Recalcula el monto.
3. **Impuesto de sellos sobre pesos**: chips de sugerencia y «Sin cobro», sin el aviso de alícuota aprendida. El hint de primera vez queda en un ícono de información. Recalcula el monto.
4. **Monto a pagar**: por defecto `pendingAmountARS + impuestos`, o el total con USD; editable para pago parcial; con caja de desglose cuando hay USD.
5. **Cuenta de débito**: `AccountSelectField`; por defecto la cuenta ARS del mismo banco de la tarjeta o la primera elegible; solo cash/bank; con aviso suave de saldo negativo.
6. **Fecha de pago**: por defecto hoy.

La **Sección 2 (próximo resumen)** SHALL pedir la confirmación de `next_end_date` y `next_due_date`. Vienen pre-llenadas con las fechas del período en curso (min = cierre del período pagado / próximo cierre), con el copy de contexto que nombra el cierre del período pagado como ancla y la marca "estimada" cuando corresponde.

La validación client-side SHALL espejar web exactamente:

- monto > 0;
- FX requerido si hay deuda USD;
- base en pesos requerida si algún impuesto sobre dólares es mayor a cero;
- cuenta, fecha y fechas próximas requeridas;
- `next_end_date` posterior al cierre pagado;
- `next_due_date` posterior a `next_end_date`.

El submit SHALL llamar `payCardPeriod` con el `PayCardPeriodInput` completo y, en éxito, invalidar `cards`/`transactions`/`accounts`/`dashboard` y volver al detalle. El footer SHALL mostrar el aviso de irreversibilidad del pago.

#### Scenario: Pagar un resumen ARS-only

- **WHEN** el usuario abre el pago de un resumen sin deuda USD, confirma el monto, la cuenta de débito, la fecha y las fechas del próximo período, y confirma
- **THEN** la pantalla llama `payCardPeriod` con `{ period_id, amount, payment_account_id, payment_date, next_end_date, next_due_date }` (sin `fx_rate_to_ars`)
- **AND** NO se muestran el campo de cotización FX ni los impuestos sobre consumos en dólares

#### Scenario: Pagar un resumen con deuda USD exige la cotización

- **WHEN** el resumen tiene `pendingAmountUSD > 0`
- **THEN** la pantalla muestra el campo de cotización FX (requerido) y la caja de desglose ARS + USD×TC + impuestos = total
- **AND** el submit falla con error localizado si la cotización está vacía o no es positiva

#### Scenario: Pagar un resumen con deuda USD ofrece los impuestos sobre dólares

- **WHEN** el resumen tiene `pendingAmountUSD > 0`
- **THEN** la pantalla muestra el campo de base en pesos y los cuatro impuestos sobre dólares, con las mismas sugerencias y validaciones que web

#### Scenario: El próximo resumen se pre-llena y se confirma

- **WHEN** el usuario abre el pago y el período en curso tiene fechas persistidas o proyectadas
- **THEN** las fechas de la Sección 2 vienen pre-llenadas y el copy nombra el cierre del período pagado como ancla
- **AND** la validación rechaza un `next_end_date` que no sea posterior a ese cierre

#### Scenario: La pantalla no reimplementa la lógica de sellos ni FX

- **WHEN** se arma el pago
- **THEN** la pantalla solo compone el `PayCardPeriodInput` y delega en `payCardPeriod`
- **AND** la derivación de las tasas de impuestos, la persistencia de `fx_rate_to_ars` y la confirmación del período estimado ocurren server-side, no en la pantalla
