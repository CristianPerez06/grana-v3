## MODIFIED Requirements

### Requirement: La fila de movimiento muestra marcadores de estado

El sistema SHALL mostrar en la fila, en web y en nativo, los marcadores de estado aplicables al movimiento, sin alterar su impacto contable:

- **Recurrente**: una flecha ↻ en violeta (`--indigo`), sin texto, inmediatamente después del título. Aplica a los movimientos que confirmaron una ocurrencia de una regla recurrente. Lleva la etiqueta accesible «Recurrente». Si el movimiento es recurrente SHALL llegar con la fila, en la misma lectura que la trae, en Actividad (lista general y drill de categoría) y en el detalle de cuenta; la app NO SHALL averiguarlo con un pedido aparte que lleve los ids de las filas cargadas.
- **Compartido**: el ícono de dos personas en azul pizarra (`--slate`), después de la marca de recurrente si la hay. Lleva la etiqueta accesible «Compartido».
- **Revisión**: chip corto «Revisar» con ícono de alerta, en color warning.
- **Cuota**: para una cuota de tarjeta, debajo del monto, una barra de segmentos con la cuota en curso marcada y la posición («1/6»).
- **Pendiente**: para un consumo de tarjeta cuyo período no se pagó, la etiqueta «pendiente».

Las marcas SHALL aparecer igual en Actividad y en el detalle de cuenta. Los grupos de fecha SHALL usar etiquetas relativas («Hoy», «Ayer», «Mañana · programado») y la fecha para los demás días.

#### Scenario: La marca de recurrente es la flechita violeta

- **WHEN** el sistema renderiza el pago de Netflix que confirmó una ocurrencia de su regla recurrente
- **THEN** a continuación del título «Netflix» aparece la flecha ↻ violeta, sin la palabra «Recurrente»

#### Scenario: La app nativa también marca lo recurrente

- **WHEN** la persona abre Actividad en la app nativa y tiene un movimiento recurrente
- **THEN** la fila muestra la misma flecha ↻ violeta que en web

#### Scenario: Recurrente y compartido juntos

- **WHEN** el sistema renderiza la luz, compartida con el hogar y generada por una regla recurrente
- **THEN** después del título aparecen primero la flecha ↻ y luego el ícono de dos personas

#### Scenario: Una cuota muestra su posición

- **WHEN** el sistema renderiza la primera cuota de una compra en 6
- **THEN** debajo del monto aparece la barra de seis segmentos con el primero marcado y el texto «1/6»

#### Scenario: Un consumo de tarjeta no pagado se marca pendiente

- **WHEN** el sistema renderiza un consumo de tarjeta cuyo período no fue pagado
- **THEN** la fila muestra el marcador «pendiente»

#### Scenario: Los grupos de fecha usan etiquetas relativas

- **WHEN** el listado agrupa movimientos de hoy, de ayer y de días anteriores
- **THEN** los encabezados muestran «Hoy», «Ayer» y la fecha respectivamente

#### Scenario: El marcador de recurrencia es un chip con label

- **WHEN** el sistema renderiza un movimiento generado por una regla recurrente
- **THEN** la marca es la flecha ↻ violeta junto al título, sin chip ni la palabra «Recurrente»
- **AND** su etiqueta accesible dice «Recurrente»

#### Scenario: Movimiento recurrente y a revisar conservan sus marcadores en ambas vistas

- **WHEN** un gasto recurrente y sin categoría se muestra en `/activity` y en el detalle de su cuenta
- **THEN** en ambas vistas la fila muestra la flecha ↻ y el chip «Revisar»

#### Scenario: La marca llega con la fila

- **WHEN** la persona abre Actividad y la lista muestra el pago de Netflix que confirmó una ocurrencia de su regla
- **THEN** la fila aparece desde el primer momento con la flecha ↻, sin un instante en que la fila está y la marca no

#### Scenario: Un historial largo no pierde la marca

- **WHEN** la persona tiene cientos de movimientos cargados en Actividad o en el detalle de una cuenta
- **THEN** cada movimiento recurrente muestra su ↻
- **AND** la app no hace ningún pedido que incluya los ids de las filas cargadas para saber cuáles son recurrentes
