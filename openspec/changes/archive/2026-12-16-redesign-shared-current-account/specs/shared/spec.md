## ADDED Requirements

### Requirement: El usuario ve el saldo del hogar explicado en una cuenta corta

El sistema SHALL ofrecer una pantalla (`/shared/cuenta-corriente`) que explica la deuda entre los dos miembros **por moneda**, derivada de los mismos gastos compartidos, reintegros y pagos que la deuda (nunca persistida). De cara al usuario se titula en **lenguaje llano** ("Las cuentas entre ustedes"); "cuenta corriente" queda como nombre interno y de ruta.

La pantalla SHALL mostrar una sola moneda por vez, elegida con un selector **Pesos / Dólares**; ARS y USD NO SHALL sumarse ni convertirse. Al abrir, el selector SHALL mostrar Pesos, salvo que en pesos estén a mano y en dólares haya deuda, en cuyo caso SHALL mostrar Dólares.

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

#### Scenario: Abre en la moneda que tiene deuda

- **WHEN** en pesos están a mano y en dólares hay deuda
- **THEN** la pantalla abre mostrando Dólares

#### Scenario: El saldo coincide con la deuda derivada

- **WHEN** el usuario abre la pantalla en una moneda
- **THEN** el monto del saldo de hoy es exactamente la deuda neta derivada del hogar en esa moneda

### Requirement: La pantalla de detalle de la deuda existe en la app nativa con sus caminos de escritura (mobile)

En `apps/mobile`, la pantalla de cuenta corriente SHALL mostrar lo mismo que la web en el teléfono — saldo de hoy con su dibujo, "¿De dónde sale?" y el acceso a "Meses anteriores" — y SHALL soportar sus caminos de escritura desde la fila de cada pago: revertir uno completado (contraasiento vía `reverse_settlement`) y cancelar uno pendiente, cumpliendo el comportamiento de dominio ya definido (la reversión es contraasiento, no borrado). "Meses anteriores" SHALL ser una pantalla nativa propia, empujada desde esta.

#### Scenario: Ver la cuenta por moneda en mobile

- **WHEN** un usuario abre la pantalla en la app nativa
- **THEN** ve el saldo de hoy y la cuenta del mes de la moneda elegida
- **AND** puede pasar de Pesos a Dólares y viceversa

#### Scenario: Revertir un pago completado desde mobile

- **WHEN** un usuario revierte un pago completado desde su fila
- **THEN** se registra un contraasiento (no se borra el pago original)

#### Scenario: Ver un mes anterior en mobile

- **WHEN** un usuario toca "Meses anteriores"
- **THEN** se abre una pantalla con la cuenta de cada mes cerrado

### Requirement: La cuenta del mes explica el saldo de hoy

La sección "¿De dónde sale?" SHALL presentar, por moneda, la cuenta del **mes en curso hasta hoy** como una lista corta de filas, cada una con su monto **firmado desde el punto de vista del usuario** (+ lo que lo favorece, − lo que va en su contra), y una fila final **"="** igual al saldo de hoy. Las filas SHALL ser:

- **Saldo al 1 de {mes}**: el saldo con el que abrió el mes. La fila SHALL encabezarse con la dirección del saldo ("Arrancaste a favor" / "Arrancaste debiendo"), en el color de su dirección y con fondo del mismo tono, como las demás filas; la fecha va debajo. SHALL mostrarse **solo si ese saldo no es cero**.
- **Pagaste vos**: la suma de la parte del otro miembro en los gastos compartidos que pagó el usuario e impactan en el mes, con la cantidad de gastos entre paréntesis ("la parte de Ana (11)"). Fondo y monto en verde (`emerald`). SHALL omitirse si no hay ninguno.
- **Pagó {name}**: la suma de la parte del usuario en los gastos compartidos que pagó el otro, con la cantidad entre paréntesis ("tu parte (7)"). Fondo y monto en terracota. SHALL omitirse si no hay ninguno.
- **Reintegros**: la suma del efecto de los reintegros recibidos sobre gastos compartidos que impactan en el mes, con la cantidad entre paréntesis, con el signo y color de su efecto. SHALL omitirse si no hay ninguno.
- **Un pago por fila**, en orden de fecha, con las caras de quien paga y quien cobra ("{name} te pagó" / "Le pagaste a {name}") y su fecha, en gris (`navy` sobre `border-soft`).

Un gasto o reintegro SHALL entrar en el mes de su **mes de impacto** (el del vencimiento del período de tarjeta cuando lo hay; si no, el de su fecha) y un pago en el mes de **su propia fecha**, con la misma regla que la descomposición de apertura y movimiento del mes. La identidad `al 1 del mes + filas del mes = saldo de hoy` SHALL valer por construcción, y el "Al 1 del mes" SHALL coincidir con la apertura de la card de deuda del Hogar. Las cuotas y gastos con impacto en un mes futuro NO SHALL aparecer.

Las filas NO SHALL ser tocables en este cambio (llevar a Actividad filtrada queda para una fase posterior), salvo las acciones sobre un pago (ver «Un pago se revierte o se cancela desde su fila»). La fila "=" es solo información.

#### Scenario: La cuenta cierra con el saldo de hoy

- **WHEN** el mes abrió con Ana debiéndole `$43.000` al usuario, el usuario pagó gastos cuya parte de Ana suma `$91.900`, Ana pagó gastos cuya parte del usuario suma `$37.500`, y Ana le pagó `$40.000`
- **THEN** ve las filas `+ $43.000`, `+ $91.900`, `− $37.500`, `− $40.000`
- **AND** la fila "=" dice "Hoy Ana te debe" `$57.400`

#### Scenario: Sin arrastre no hay fila de apertura

- **WHEN** al 1 del mes estaban a mano
- **THEN** la fila "Al 1 de {mes}" no aparece

#### Scenario: La cantidad va entre paréntesis

- **WHEN** el usuario pagó 11 gastos compartidos en el mes
- **THEN** la fila "Pagaste vos" dice "la parte de Ana (11)" y muestra un solo monto: la suma de las partes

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

### Requirement: Los meses anteriores se ven como la misma cuenta, encadenados

"Meses anteriores" SHALL mostrar cada mes cerrado con la **misma cuenta** que "¿De dónde sale?": su "Al 1", sus filas y una fila final "= Al {último día} {relación} {monto}". El "Al 1" de cada mes SHALL ser exactamente el cierre del mes anterior. Los meses SHALL listarse del más reciente al más viejo, desde el mes anterior al actual hasta el primer mes con movimientos; un mes sin movimientos NO SHALL listarse (su cierre es el del mes anterior).

En todas las superficies (web de escritorio, web en el teléfono y nativo) SHALL ser una pantalla propia, a la que se llega desde el acceso «Meses anteriores ›» de "¿De dónde sale?", con un mes abierto por vez y los demás plegados mostrando su cierre en el color de su dirección. Tocar el mes abierto SHALL plegarlo, sin abrir otro. La pantalla principal NO SHALL mostrar chips ni una tira de meses: muestra sólo la cuenta del mes en curso.

#### Scenario: Los meses se encadenan

- **WHEN** noviembre cerró con Ana debiéndole `$43.000` al usuario
- **THEN** diciembre abre con "Arrancaste a favor · Saldo al 1 de diciembre `+ $43.000`", en verde
- **AND** la cuenta de noviembre termina en "= Al 30 nov Ana te debía `$43.000`"

#### Scenario: Un mes sin movimientos no se lista

- **WHEN** en octubre no hubo gastos, reintegros ni pagos en la moneda elegida
- **THEN** octubre no aparece en "Meses anteriores"

#### Scenario: Un pago revertido en otro mes

- **WHEN** un pago de noviembre se revirtió en diciembre
- **THEN** noviembre muestra el pago como contado, con la nota de que se revirtió el {fecha}
- **AND** diciembre muestra la reversión como una fila propia con su monto

### Requirement: Un pago se revierte o se cancela desde su fila

En "¿De dónde sale?" y en "Meses anteriores", la fila de un pago **completado** SHALL ofrecer "Revertir" y la de un pago **pendiente** SHALL ofrecer "Cancelar pago", cada una con una confirmación en la misma fila antes de ejecutarse. Revertir SHALL registrar el contraasiento; cancelar SHALL quitar el pago pendiente. Un pago ya revertido o una reversión NO SHALL ofrecer ninguna acción. Tras la acción, la pantalla SHALL mostrar el saldo y la cuenta recalculados.

#### Scenario: Cancelar un pago pendiente

- **WHEN** el usuario toca "Cancelar pago" en un pago pendiente y confirma
- **THEN** el pago deja de figurar y el saldo de hoy se recalcula sin él

#### Scenario: Revertir pide confirmación

- **WHEN** el usuario toca "Revertir" en un pago completado
- **THEN** la fila pide confirmar antes de registrar el contraasiento

### Requirement: La pantalla de detalle de la deuda entra sin scroll en el caso común

En las tres superficies — web en escritorio (1280×720), web en el teléfono y la app nativa (390×844) — la pantalla SHALL mostrar el saldo de hoy, la cuenta del mes completa y el acceso a "Meses anteriores" **sin scroll** cuando el mes tiene hasta un pago y ningún aviso extra además del de pago pendiente o de la próxima cuota. Con más filas la pantalla MAY scrollear, pero las filas de gastos SHALL seguir siendo como máximo tres (agrupadas por quién pagó), de modo que la longitud dependa solo de la cantidad de pagos del mes.

#### Scenario: El caso común entra en el teléfono

- **WHEN** el usuario abre la pantalla en un teléfono de 390×844 con apertura, gastos de los dos y un pago en el mes
- **THEN** ve el saldo, la cuenta completa con su "=" y el acceso a meses anteriores sin hacer scroll

#### Scenario: Cincuenta gastos no alargan la cuenta

- **WHEN** el mes tiene cincuenta gastos compartidos
- **THEN** "¿De dónde sale?" sigue mostrando una fila por quién pagó, con la cantidad entre paréntesis

## REMOVED Requirements

### Requirement: El usuario puede ver la cuenta corriente del hogar

**Reason**: El extracto por columnas, el desglose de cuatro cajas, la vista simultánea de las dos monedas y el tramo «Lo que se viene» eran difíciles de entender para alguien sin formación en finanzas. Se reemplazan por la cuenta corta del mes.
**Migration**: Ver «El usuario ve el saldo del hogar explicado en una cuenta corta», «La cuenta del mes explica el saldo de hoy» y «Los meses anteriores se ven como la misma cuenta, encadenados». El detalle gasto por gasto queda en Actividad con el filtro «Compartido».

### Requirement: La cuenta corriente existe en la app nativa con sus caminos de escritura (mobile)

**Reason**: Describía el extracto con ecuación y filtros por tipo y persona, que dejan de existir.
**Migration**: Ver «La pantalla de detalle de la deuda existe en la app nativa con sus caminos de escritura (mobile)».
