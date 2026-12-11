## MODIFIED Requirements

### Requirement: El usuario puede saldar deuda registrando una liquidación

El sistema SHALL permitir que el miembro deudor registre una liquidación (total o parcial) mediante un **drawer** (primitivo `Drawer` de `overlay-primitives`, mismo patrón que el alta de movimiento), disparado desde la home o la cuenta corriente. El drawer SHALL ofrecer **montos rápidos** (Total y parciales; el resto queda registrado en la cuenta corriente), la cuenta cash/bank de origen **con su saldo disponible** y su **identidad visual heredada** (color e icono resueltos server-side, igual que el resto de los selectores de cuenta — nunca una paleta propia por posición), la **fecha del movimiento** (editable, por defecto hoy y con piso en la fecha de alta del usuario, mismo control `DatePicker` que el alta de movimiento), una **anotación pedagógica** del monto por persona ("la parte de {otro} se registra como deuda a tu favor"), y un **aviso no bloqueante de saldo negativo** cuando la cuenta elegida quedaría en `disponible < 0`. El registro SHALL ejecutarse mediante una operación privilegiada atómica que crea la pata del pagador (movimiento `settlement`, `payer_id` server-side, en la fecha elegida) y la fila `settlement` (pendiente de asignación), sin pata huérfana. El movimiento `settlement` impacta el saldo pero NO cuenta como gasto. El monto SHALL ser mayor a cero. Un monto **mayor a la deuda vigente** en esa moneda SHALL estar permitido: salda la deuda e **invierte el saldo** por el excedente (el otro miembro queda debiéndolo), coherente con la deuda derivada; el drawer SHALL explicitar esa inversión tanto en el preview como en el estado de "enviado".

El campo de monto SHALL abrir **con la deuda vigente ya cargada**, en las dos plataformas: «Total precarga la deuda» (handoff de diseño del módulo). El valor se calcula siempre contra **la moneda activa**, nunca contra un total que mezcle ARS y USD. Cuando hay deuda en una sola moneda, el campo abre con la deuda en esa moneda, sin importar cuál sea; cuando hay deuda en las dos, aparece el selector de moneda y el campo abre con la deuda de la primera. Si la deuda llega de forma asincrónica, el campo SHALL cargarse **cuando llega**, una sola vez: nunca con un valor intermedio (un `0`, o una moneda supuesta antes de conocer la deuda), nunca pisando lo que la persona ya escribió, y nunca de nuevo porque la deuda se vuelva a leer. **Cambiar de moneda** en el selector es un pedido explícito y SHALL reemplazar el monto por la deuda de la moneda elegida: ni lo vacía ni conserva el número de la otra moneda.

El formulario de saldar SHALL entrar **sin scroll** en el caso común, con el botón de pagar a la vista, en las tres superficies: web en escritorio, web en el teléfono y la app nativa. Para eso SHALL seguir el **espaciado de los demás formularios de la app**, no uno propio: en web, el armazón del drawer de alta de movimiento (encabezado, cuerpo que scrollea y **pie fijo** con el botón de pagar —sin Cancelar, que no entra al lado en un teléfono: se cierra con la X del encabezado, como el alta de movimiento—, con el mismo padding y la misma separación entre bloques, más ajustada en el teléfono); en nativo, las filas agrupadas del formulario de movimiento nativo. En concreto:

- **Pagar desde** y **Fecha** SHALL ir en la misma línea que su título.
- La fecha SHALL ofrecer los atajos **Hoy** y **Ayer**, como el alta de movimiento, además del calendario. Ayer no se ofrece cuando cae antes de la fecha de alta del usuario.
- El campo de fecha SHALL medir lo que mide su contenido, no estirarse para llenar la fila, y SHALL ir **junto a Hoy y Ayer, alineado a la derecha**. En el teléfono la fecha va en formato corto (`11/12/26`).
- La cuenta de origen SHALL mostrar su saldo como **importe solo**, sin la palabra «disponible»: debajo del nombre de la cuenta, el número ya se lee como lo que tiene.
- La cuenta de origen SHALL mostrar su **ícono y color** (su identidad visual, la misma del listado de cuentas) en la fila de «Pagar desde» y en la lista para elegirla, en las dos plataformas.
- En el **teléfono** (web y nativo) NO SHALL mostrarse la línea «Le debés {monto} a {nombre}» sobre el monto: el chip Total ya muestra la deuda, y el monto gana aire. En escritorio se mantiene.
- El encabezado SHALL ser sólo el título «Saldar deuda», sin la línea «Compartido · {nombre}» encima.
- El selector de moneda SHALL usar la variante fina (`size="sm"`) del primitivo `Segmented`.
- Nada SHALL recortarse ni desbordar a lo ancho en un teléfono de **360 px**, en pesos ni en dólares: el saldo disponible de la cuenta, la fecha y los montos de las tarjetas entran completos.
- El símbolo junto al monto grande SHALL corresponder a la moneda activa (`$` o `U$D`, como en el alta de movimiento).
- Los montos rápidos (**Total** y **Mitad**) SHALL ocupar una sola línea cada uno, con el monto al lado del rótulo.
- **Qué pasa al pagar** SHALL conservar sus dos tarjetas (la cuenta y la deuda), con el valor de antes tachado y el de después, y una flecha entre ellas, en las dos plataformas: el espacio para eso se gana en el resto del formulario.
- El aviso de abajo SHALL aparecer sólo cuando dice algo que la tarjeta de la deuda no dice: el **resto** que queda por pagar, o la **inversión** cuando se paga de más. Cuando la deuda queda saldada, el `$0` de la tarjeta ya lo muestra y el aviso no se repite.
- La explicación de que el otro miembro confirma en qué cuenta lo recibió SHALL mostrarse en las dos plataformas.
- El formulario SHALL abrir con la **primera cuenta ya elegida**, en las dos plataformas, para que «Qué pasa al pagar» y el botón de pagar estén listos desde el primer momento; la persona la cambia si paga desde otra.
- El monto SHALL ofrecer la **calculadora** a su lado, en las dos plataformas, como el alta de movimiento.
- Un mismo monto SHALL leerse igual en web y en la app nativa: el redondeo para mostrarlo es siempre «la mitad hacia arriba» (la Mitad de $31.993 se lee $15.997 en las dos), sin depender de cómo redondea el motor de cada plataforma.

#### Scenario: Saldar total desde el drawer

- **WHEN** A debe `$50 ARS` y elige "Total" en el drawer desde su cuenta cash
- **THEN** se registra la liquidación de `$50 ARS` (pata del pagador + fila pendiente), su saldo baja, y la deuda con B queda saldada

#### Scenario: Saldar parcial deja el resto en la cuenta corriente

- **WHEN** A debe `$50 ARS` y registra una liquidación parcial de `$30 ARS`
- **THEN** se registra `$30 ARS` y el resto (`$20 ARS`) queda como saldo vivo en la cuenta corriente

#### Scenario: Anotación pedagógica del monto por persona

- **WHEN** A abre el drawer de saldar
- **THEN** ve el detalle pedagógico de qué representa el monto (la parte del otro como deuda a su favor)

#### Scenario: Aviso de saldo negativo al saldar

- **WHEN** A elige una cuenta cuyo `disponible` quedaría en negativo tras pagar
- **THEN** el drawer muestra el aviso no bloqueante de saldo negativo, sin impedir el pago

#### Scenario: Monto que excede la deuda invierte el saldo

- **WHEN** A debe `$50 ARS` y registra una liquidación de `$70 ARS`
- **THEN** se registra la liquidación de `$70 ARS`, la deuda con B queda saldada y el saldo se invierte: B le queda debiendo `$20 ARS` a A, coherente con la deuda derivada
- **AND** el drawer explicita la inversión en el preview y en el estado de "enviado", en lugar de mostrar un `$0` silencioso

#### Scenario: Elegir la fecha de la liquidación

- **WHEN** A abre el drawer de saldar y elige una fecha anterior a hoy (no previa a su alta)
- **THEN** la pata del pagador (`settlement`) se registra con esa fecha, igual que cualquier otro movimiento

#### Scenario: El monto abre con la deuda cargada

- **WHEN** A debe `$50 ARS` (y nada en dólares) y abre la pantalla de saldar
- **THEN** el campo de monto ya muestra `50`, sin selector de moneda

#### Scenario: Deuda sólo en dólares abre en dólares

- **WHEN** A debe `US$ 30` (y nada en pesos) y abre la pantalla de saldar
- **THEN** el campo de monto muestra `30` en dólares, sin selector de moneda y sin un `0` en pesos

#### Scenario: Cambiar de moneda muestra la deuda de la moneda elegida

- **WHEN** A debe `$50 ARS` y `US$ 30`, abre la pantalla de saldar y elige USD en el selector
- **THEN** el campo abre con `50` (pesos) y, al elegir USD, pasa a mostrar `30`, no un campo vacío ni el `50` anterior

#### Scenario: La deuda que llega tarde no pisa lo escrito (mobile)

- **WHEN** la deuda se lee de forma asincrónica y se vuelve a leer mientras A está en la pantalla
- **THEN** el campo se carga una sola vez, cuando la deuda llega, y una nueva lectura no reemplaza lo que A haya escrito

#### Scenario: El formulario de saldar entra sin scroll

- **WHEN** A abre saldar en web (escritorio o teléfono) o en la app nativa, debiendo en una o en dos monedas
- **THEN** ve el monto, la cuenta, la fecha, qué pasa al pagar y el botón de pagar sin tener que scrollear

#### Scenario: Hoy y Ayer cambian la fecha

- **WHEN** A toca «Ayer» en la fila de la fecha
- **THEN** la fecha pasa a ser la de ayer, y «Hoy» la devuelve a hoy

#### Scenario: Abre con una cuenta elegida

- **WHEN** A abre saldar teniendo una o más cuentas
- **THEN** la primera cuenta aparece elegida en «Pagar desde», «Qué pasa al pagar» se muestra y el botón de pagar está habilitado
- **AND** si A elige otra cuenta, la liquidación sale de esa

#### Scenario: La Mitad se lee igual en web y en la app nativa

- **WHEN** A debe $31.993 y mira el chip Mitad
- **THEN** lee `$ 15.997` tanto en web como en la app nativa

#### Scenario: Saldar todo no repite el aviso

- **WHEN** el monto cubre exactamente la deuda
- **THEN** la tarjeta de la deuda muestra `$0` y no aparece el aviso de abajo
- **AND** con un monto menor aparece «Seguís debiéndole…», y con uno mayor aparece la inversión
