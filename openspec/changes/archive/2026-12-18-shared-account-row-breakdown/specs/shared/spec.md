## ADDED Requirements

### Requirement: Cada grupo de la cuenta despliega los movimientos que lo forman

En "¿De dónde sale?" y en "Meses anteriores", las filas **Pagaste vos**, **Pagó {name}** y **Reintegros** SHALL poder desplegarse. El texto de la cantidad ("de Ana (11)", "tu parte (7)", "2 movimientos") SHALL verse como tocable, con una flecha que indica si la lista está abierta o cerrada, y tocar la fila SHALL abrir debajo de ella, dentro de la misma fila, la lista de los movimientos que la forman. Tocarla de nuevo SHALL plegarla.

La lista SHALL salir del **mismo cálculo** que la fila: tiene exactamente tantas líneas como dice el paréntesis, y sus montos suman exactamente el monto de la fila. Cada línea SHALL mostrar:

- la **fecha con la que entra en el mes** (el vencimiento del resumen cuando lo hay; si no, para un reintegro la fecha en que se cobró y para un gasto su propia fecha), en formato corto ("5 dic");
- el **nombre** del movimiento: su descripción; si no tiene, su subcategoría; si tampoco, su categoría (un reintegro toma el nombre del gasto que devuelve);
- para una cuota, "cuota {n} de {total}";
- el **monto que cuenta en la deuda**: la parte del otro o la propia de ese movimiento, y para una cuota, la de esa cuota sola. En "Pagaste vos" y "Pagó {name}" el monto va sin signo, porque la fila ya lo lleva; en "Reintegros" cada línea lleva su signo y su color, porque un reintegro puede mover la cuenta para cualquiera de los dos lados.

Las líneas SHALL ordenarse por esa fecha, de la más nueva a la más vieja, como las demás listas de la app. Tocar una línea SHALL abrir el detalle de ese movimiento (el de una cuota abre la cuota), el mismo que se abre desde Actividad, también cuando el movimiento lo cargó el otro miembro. «Volver» desde ese detalle SHALL regresar a la pantalla de la que salió («Las cuentas entre ustedes» o «Meses anteriores»), no a Actividad, y la SHALL mostrar como la dejó: en la misma moneda, con el mismo mes abierto en "Meses anteriores" y con la misma lista desplegada. Entrar a la pantalla de cualquier otra forma la abre con las listas plegadas.

SHALL haber una sola lista abierta por vez en la pantalla: abrir otra pliega la anterior. Al cambiar de moneda, o al plegar un mes en "Meses anteriores", las listas SHALL quedar plegadas. La lista SHALL mostrarse al instante, sin una espera de carga propia. La fila de arranque, las filas de pago y la fila "=" NO SHALL desplegarse.

El comportamiento SHALL ser el mismo en la web en computadora, en la web en el teléfono y en la app nativa.

#### Scenario: La lista suma lo mismo que la fila

- **WHEN** la fila dice "Pagaste vos · de Ana (11)" `+ $91.900` y el usuario toca "de Ana (11)"
- **THEN** debajo de la fila aparecen 11 líneas
- **AND** sus montos suman `$91.900`

#### Scenario: Una cuota cuenta sola

- **WHEN** en diciembre vence la cuota 3 de 6 de una heladera compartida, cuya parte de Ana en esa cuota es `$15.000`
- **THEN** la lista de "Pagaste vos" de diciembre muestra "Heladera · cuota 3 de 6" con `$15.000`
- **AND** la compra no aparece por su total

#### Scenario: Un reintegro lleva su signo

- **WHEN** en noviembre el usuario cobró un reintegro de un gasto compartido que había pagado él
- **THEN** la línea del reintegro en "Reintegros" muestra su monto con `−` y en terracota

#### Scenario: Una sola lista abierta

- **WHEN** la lista de "Pagaste vos" está abierta y el usuario toca "tu parte (7)"
- **THEN** se abre la lista de "Pagó Ana" y la de "Pagaste vos" se pliega

#### Scenario: Una línea abre el movimiento

- **WHEN** el usuario toca la línea de un gasto que cargó Ana
- **THEN** se abre el detalle de ese movimiento
- **AND** «Volver» lo devuelve a «Las cuentas entre ustedes»

#### Scenario: Volver encuentra la lista abierta

- **WHEN** el usuario, en dólares, despliega "tu parte (7)", toca una línea y desde el detalle toca «Volver»
- **THEN** vuelve a «Las cuentas entre ustedes» en dólares, con la lista de "tu parte (7)" desplegada

#### Scenario: Las filas de pago no se despliegan

- **WHEN** el usuario toca una fila "Ana te pagó"
- **THEN** no se despliega ninguna lista

## MODIFIED Requirements

### Requirement: El usuario ve el saldo del hogar explicado en una cuenta corta

El sistema SHALL ofrecer una pantalla (`/shared/cuenta-corriente`) que explica la deuda entre los dos miembros **por moneda**, derivada de los mismos gastos compartidos, reintegros y pagos que la deuda (nunca persistida). De cara al usuario se titula en **lenguaje llano** ("Las cuentas entre ustedes"); "cuenta corriente" queda como nombre interno y de ruta.

La pantalla SHALL mostrar una sola moneda por vez; ARS y USD NO SHALL sumarse ni convertirse. Cuando el hogar comparte algo en dólares (un gasto, un reintegro o un pago en USD), la pantalla SHALL ofrecer un selector **ARS / USD** — el mismo control compacto que el de saldar, con los códigos de moneda como en el resto de la app — **arriba, dentro de la primera card** (la del saldo de hoy), nunca en el encabezado; en "Meses anteriores", arriba de los meses. Cuando el hogar no comparte nada en dólares, el selector NO SHALL mostrarse y la pantalla muestra pesos. Al abrir, SHALL mostrar pesos, salvo que en pesos estén a mano y en dólares haya deuda, en cuyo caso SHALL mostrar dólares.

La pantalla SHALL tener, en este orden:

1. **El saldo de hoy**: una frase que expresa la relación entre personas ("Hoy le debés a {name}" / "Hoy {name} te debe" / "Hoy están a mano"), sin coma después de "Hoy"; el **monto**; y un **dibujo** con la cara de cada miembro (con su nombre) unidas por una flecha que va del que debe al que cobra — verde (`emerald`) cuando te deben, terracota cuando debés, y una línea gris sin dirección con un "=" o "$0" cuando están a mano. Cuando el usuario debe, SHALL ofrecer el botón **"Pagarle a {name}"**, que abre el flujo de saldar existente.
2. **"¿De dónde sale?"**: la cuenta del mes en curso, hasta hoy (ver «La cuenta del mes explica el saldo de hoy»).
3. **"Meses anteriores"**: el acceso a los meses cerrados (ver «Los meses anteriores se ven como la misma cuenta, encadenados»).

Cuando la proyección del hogar indica que el mes siguiente cambia el saldo, la pantalla SHALL mostrar **una sola línea de aviso** con lo que entra y cómo quedaría el saldo (p. ej. "En enero entra la cuota 4 de 6 de la heladera: {name} te pasaría a deber $67.400"). Cuando hay un pago pendiente de confirmación, el saldo de hoy SHALL ir acompañado de una línea que lo dice ("Tu pago de $30.000 espera que {name} confirme que lo recibió").

Los colores SHALL ser los de la paleta de Grana; la cara del usuario SHALL usar `slate` y la del otro miembro `plum`, en todas las superficies.

#### Scenario: El saldo de hoy se lee como una relación entre personas

- **WHEN** el usuario le debe `$18.600` a Ana en pesos
- **THEN** ve "Hoy le debés a Ana", el monto `$18.600` y la flecha terracota que va de su cara a la de Ana
- **AND** ve el botón "Pagarle a Ana"

#### Scenario: Cuando te deben no hay botón de pago

- **WHEN** Ana le debe al usuario
- **THEN** ve "Hoy Ana te debe", el monto y la flecha verde de la cara de Ana a la suya
- **AND** no ve ningún botón de pago

#### Scenario: A mano

- **WHEN** en la moneda elegida nadie le debe a nadie
- **THEN** ve "Hoy están a mano" y el dibujo sin dirección, en gris

#### Scenario: Una moneda por vez, sin fusionar

- **WHEN** el hogar tiene deuda en pesos y en dólares
- **THEN** la pantalla muestra una moneda por vez y el selector permite pasar a la otra
- **AND** ningún número de la pantalla suma pesos y dólares

#### Scenario: Sin dólares no hay selector

- **WHEN** el hogar nunca compartió nada en dólares
- **THEN** la pantalla muestra pesos y no muestra el selector ARS / USD

#### Scenario: Abre en la moneda que tiene deuda

- **WHEN** en pesos están a mano y en dólares hay deuda
- **THEN** la pantalla abre mostrando dólares

#### Scenario: El saldo coincide con la deuda derivada

- **WHEN** el usuario abre la pantalla en una moneda
- **THEN** el monto del saldo de hoy es exactamente la deuda neta derivada del hogar en esa moneda

### Requirement: La cuenta del mes explica el saldo de hoy

La sección "¿De dónde sale?" SHALL presentar, por moneda, la cuenta del **mes en curso hasta hoy** como una lista corta de filas, cada una con su monto **firmado desde el punto de vista del usuario** (+ lo que lo favorece, − lo que va en su contra), y una fila final **"="** igual al saldo de hoy. Las filas SHALL ser:

- **Saldo al 1 de {mes}**: el saldo con el que abrió el mes. La fila SHALL encabezarse con la dirección del saldo ("Arrancaste a favor" / "Arrancaste debiendo"), en el color de su dirección y con fondo del mismo tono, como las demás filas; la fecha va debajo. SHALL mostrarse **solo si ese saldo no es cero**.
- **Pagaste vos**: la suma de la parte del otro miembro en los gastos compartidos que pagó el usuario e impactan en el mes, con la cantidad de gastos entre paréntesis ("de Ana (11)"). Fondo y monto en verde (`emerald`). SHALL omitirse si no hay ninguno.
- **Pagó {name}**: la suma de la parte del usuario en los gastos compartidos que pagó el otro, con la cantidad entre paréntesis ("tu parte (7)"). Fondo y monto en terracota. SHALL omitirse si no hay ninguno.
- **Reintegros**: la suma del efecto de los reintegros recibidos sobre gastos compartidos que impactan en el mes, con la cantidad de reintegros ("2 movimientos"; que son de gastos compartidos se sobreentiende en la pantalla), con el signo y color de su efecto. SHALL omitirse si no hay ninguno.
- **Un pago por fila**, en orden de fecha, con las caras de quien paga y quien cobra ("{name} te pagó" / "Le pagaste a {name}") y su fecha, en gris (`navy` sobre `border-soft`).

Un gasto o reintegro SHALL entrar en el mes de su **mes de impacto** (el del vencimiento del período de tarjeta cuando lo hay; si no, el de su fecha) y un pago en el mes de **su propia fecha**, con la misma regla que la descomposición de apertura y movimiento del mes. La identidad `al 1 del mes + filas del mes = saldo de hoy` SHALL valer por construcción, y el "Al 1 del mes" SHALL coincidir con la apertura de la card de deuda del Hogar. Las cuotas y gastos con impacto en un mes futuro NO SHALL aparecer.

Las filas de gastos y de reintegros SHALL desplegar los movimientos que las forman (ver «Cada grupo de la cuenta despliega los movimientos que lo forman»). Las filas de pago solo ofrecen sus acciones (ver «Un pago se revierte o se cancela desde su fila»). La fila de apertura y la fila "=" son solo información y NO SHALL ser tocables.

#### Scenario: La cuenta cierra con el saldo de hoy

- **WHEN** el mes abrió con Ana debiéndole `$43.000` al usuario, el usuario pagó gastos cuya parte de Ana suma `$91.900`, Ana pagó gastos cuya parte del usuario suma `$37.500`, y Ana le pagó `$40.000`
- **THEN** ve las filas `+ $43.000`, `+ $91.900`, `− $37.500`, `− $40.000`
- **AND** la fila "=" dice "Hoy Ana te debe" `$57.400`

#### Scenario: Sin arrastre no hay fila de apertura

- **WHEN** al 1 del mes estaban a mano
- **THEN** la fila "Al 1 de {mes}" no aparece

#### Scenario: La cantidad va entre paréntesis

- **WHEN** el usuario pagó 11 gastos compartidos en el mes
- **THEN** la fila "Pagaste vos" dice "de Ana (11)" y muestra un solo monto: la suma de las partes

#### Scenario: Una cuota futura no entra

- **WHEN** existe una cuota compartida cuyo vencimiento cae el mes que viene
- **THEN** no suma en ninguna fila del mes en curso

#### Scenario: Un pago sin confirmar se ve marcado y cuenta

- **WHEN** el usuario envió un pago que Ana todavía no confirmó
- **THEN** la fila del pago lleva el borde punteado y la marca "Falta que Ana lo confirme"
- **AND** su monto entra en la cuenta, como en la deuda

#### Scenario: Un pago revertido se ve tachado junto a su reversión

- **WHEN** un pago del mes fue revertido en el mismo mes
- **THEN** se ve una sola caja con el pago original tachado y debajo "Se revirtió el {fecha} · no cuenta" con el monto opuesto
- **AND** el par no cambia el resultado de la cuenta

### Requirement: La pantalla de detalle de la deuda entra sin scroll en el caso común

En las tres superficies — web en escritorio (1280×720), web en el teléfono y la app nativa (390×844) — la pantalla SHALL mostrar el saldo de hoy, la cuenta del mes completa y el acceso a "Meses anteriores" **sin scroll** cuando el mes tiene hasta un pago, ningún aviso extra además del de pago pendiente o de la próxima cuota, y **todas las listas de movimientos plegadas**. Con más filas, o con una lista desplegada, la pantalla MAY scrollear, pero las filas de gastos SHALL seguir siendo como máximo tres (agrupadas por quién pagó), de modo que con las listas plegadas la longitud dependa solo de la cantidad de pagos del mes.

#### Scenario: El caso común entra en el teléfono

- **WHEN** el usuario abre la pantalla en un teléfono de 390×844 con apertura, gastos de los dos y un pago en el mes
- **THEN** ve el saldo, la cuenta completa con su "=" y el acceso a meses anteriores sin hacer scroll

#### Scenario: Cincuenta gastos no alargan la cuenta

- **WHEN** el mes tiene cincuenta gastos compartidos
- **THEN** "¿De dónde sale?" sigue mostrando una fila por quién pagó, con la cantidad entre paréntesis
- **AND** los cincuenta gastos solo aparecen si el usuario despliega esa fila
