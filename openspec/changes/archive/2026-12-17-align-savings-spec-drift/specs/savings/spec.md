## RENAMED Requirements

- FROM: `### Requirement: El guardado tiene una vista de detalle, y no entra en la navegación`
- TO: `### Requirement: El módulo muestra el total, el neto del mes y el historial del guardado`

## MODIFIED Requirements

### Requirement: El módulo muestra el total, el neto del mes y el historial del guardado

El módulo **Ahorro e inversión** SHALL mostrar: el **total guardado por moneda** (stock), el **neto del mes en curso** (flujo) y el **historial** de reservas y liberaciones con su fecha, y SHALL ofrecer las acciones **Guardar** y **Volver a usar**.

Cómo se llega al módulo —el menú, la fila de Guardado del dashboard— lo fija el requisito «El ahorro tiene un módulo propio, con entrada de navegación».

Esta lectura existe por una razón de fondo: como guardar no es un movimiento, **no aparece en Actividad**, y sin ella el usuario no podría auditar su propia decisión — lo que contradiría el pilar de confianza contable.

El historial SHALL incluir las operaciones de meses anteriores, pero el módulo NO SHALL seguir el selector de mes del dashboard ni presentar ese historial como una reconciliación mensual. *"Guardaste $200.000 en mayo"* es un **dato histórico** y NO SHALL restarse del saldo al cierre de mayo en ninguna superficie: el saldo al cierre de un mes es un hecho del ledger, y una decisión tomada en mayo —que el usuario pudo haber revertido en junio— no puede deformarlo hacia atrás. La reconciliación del guardado vive en el mes corriente y en ningún otro.

#### Scenario: El historial pasado no deforma un mes cerrado

- **WHEN** el usuario guardó $200.000 en mayo y navega el dashboard a mayo
- **THEN** el historial del módulo sigue mostrando esa operación con su fecha
- **AND** el saldo al cierre de mayo que muestra la card es el mismo que sería si nunca hubiera guardado

#### Scenario: El historial distingue stock de flujo

- **WHEN** el usuario venía con $200.000 guardados y este mes guardó $150.000
- **THEN** el módulo muestra $350.000 como total y `+$150.000` como neto del mes
- **AND** el historial lista las dos operaciones con su fecha

### Requirement: El alta de guardado es contextual y no pide lo que puede inferir

El sistema SHALL ofrecer el alta de guardado en un **drawer**. Cuando el alta se origina en un ingreso recién registrado, el drawer SHALL **heredar la moneda de ese ingreso**, prellenar el monto con el porcentaje sugerido y NO SHALL preguntar la fecha, que es hoy por definición del acto. Abierto fuera de ese contexto, SHALL ofrecer la moneda **solo si el usuario tiene saldo en más de una**, y la fecha con hoy por defecto.

El drawer SHALL mostrar el cálculo **al momento de la operación** —disponible actual, monto a guardar, remanente— y NO SHALL calcularlo contra el monto del ingreso: eso implicaría que la reserva sale de ese movimiento, y una reserva es fungible y no pertenece a ninguno.

Abierto desde el módulo, sin venir de un ingreso, el drawer SHALL comportarse como abierto suelto: el módulo se organiza por propósito y no por moneda, así que no tiene una moneda que heredar. Abierto suelto NO SHALL prellenar ningún monto: sin un ingreso del cual sacar el porcentaje, un número prellenado sería una cifra recomendada por Grana, que es justamente lo que el producto no hace.

**Liberar NO SHALL pedir una cuenta de destino, y el copy SHALL decir explícitamente que la plata no se mueve.** Es el punto donde el modelo se puede malentender: el usuario puede esperar elegir adónde va.

Por lo mismo, la UI NO SHALL llamar a esta operación *"Sacar"*, *"Retirar"* ni ningún verbo que la gente use para **retirar plata del banco**: sugerir movimiento es exactamente la confusión que el modelo combate. El verbo de la UI es **"Volver a usar"** —dice lo que pasa, que esa plata vuelve a contar como gastable— mientras que en el código la operación se sigue llamando `releaseAvailability`. No va a ninguna parte — estuvo todo el tiempo en las mismas cuentas. Lo único que cambia es cuánto de eso Grana cuenta como gastable. Un selector de cuenta ahí enseñaría el modelo equivocado en el momento exacto en que el usuario lo está aprendiendo.

El copy NO SHALL sugerir que hubo una transferencia. Grana **nunca inventa un movimiento financiero para representar una intención**.

#### Scenario: Guardar desde un ingreso no pregunta moneda ni fecha

- **WHEN** el usuario llega al drawer desde un ingreso en pesos
- **THEN** la moneda es pesos y no se ofrece elegirla
- **AND** no se pide la fecha
- **AND** el monto viene prellenado con el porcentaje sugerido

#### Scenario: Liberar no pregunta adónde va la plata

- **WHEN** el usuario libera $50.000 de su guardado en pesos
- **THEN** el drawer no ofrece elegir una cuenta de destino
- **AND** el copy dice que esa plata vuelve a estar disponible para gastar, sin moverse de donde está
- **AND** ningún saldo de cuenta cambia

#### Scenario: Abierto suelto, el monto viene vacío

- **WHEN** el usuario abre el drawer de Guardar desde el módulo, sin venir de un ingreso
- **THEN** el monto viene vacío
- **AND** la moneda se ofrece con la misma regla que abierto suelto

#### Scenario: El cálculo es del momento, no del cierre del mes

- **WHEN** el usuario abre el drawer el día 5, con $2.000.000 arrastrados y un ingreso de $2.000.000 recién registrado
- **THEN** el drawer muestra $4.000.000 disponibles, no el saldo que tendrá a fin de mes

### Requirement: El detalle se organiza por propósito, no por moneda

El módulo **Ahorro e inversión** SHALL organizar el guardado por **propósito**, y cada grupo SHALL mostrar sus
montos en todas las monedas en que tenga algo, sin sumarlos y sin convertirlos. NO SHALL partir el
guardado por moneda ni obligar a cambiar de moneda para conocer el total de un propósito.

La elección de moneda SHALL vivir en los formularios de operación, donde determina el tope o el piso
aplicable.

La explicación de la diferencia con el saldo bancario SHALL seguir disponible, y PUEDE presentarse
plegada. El **disponible** NO SHALL competir como número principal de esta lectura: el módulo contesta
cuánto hay guardado y para qué; el disponible es el número del dashboard.

#### Scenario: Un propósito bimoneda se lee de una vez

- **GIVEN** "Viaje" con $90.000 y US$ 10
- **WHEN** el usuario abre el módulo
- **THEN** la fila de "Viaje" muestra los dos montos
- **AND** no aparece ningún número que los combine

#### Scenario: Un propósito de una sola moneda no ocupa de más

- **GIVEN** "Emergencia" con $50.000 y nada en dólares
- **THEN** su fila muestra un solo monto

#### Scenario: La moneda se elige al operar

- **WHEN** el usuario destina un monto
- **THEN** puede elegir la moneda en el formulario
- **AND** el piso mostrado corresponde a la moneda elegida
