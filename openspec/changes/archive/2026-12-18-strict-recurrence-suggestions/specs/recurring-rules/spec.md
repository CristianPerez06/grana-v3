## MODIFIED Requirements

### Requirement: El sistema puede sugerir recurrencias por patrones repetidos

El sistema MAY detectar movimientos similares repetidos y sugerir al usuario crear una regla recurrente. Una sugerencia SHALL NOT crear reglas ni instancias por si sola. El usuario SHALL poder aceptar, editar antes de crear, o descartar la sugerencia. El sistema SHOULD calcular sugerencias on-the-fly a partir del historial y SHALL persistir los descartes por patron para no insistir. Los movimientos que ya confirmaron una ocurrencia de una regla SHALL quedar fuera de la evidencia de un patrón nuevo, y ese dato SHALL venir con cada movimiento del historial que se analiza, sin mandarle a la base la lista de ids de ese historial. Si el sistema no puede saber cuáles están vinculados, NO SHALL mostrar una sugerencia.

**Qué es un patrón.** Un patrón SHALL agrupar solo movimientos del mismo tipo, la misma cuenta, la misma categoría (o la misma cuenta destino, en una transferencia), la misma moneda y la **misma descripción normalizada**: sin distinguir mayúsculas, tildes ni espacios sobrantes. Un movimiento sin descripción, o con una de menos de dos caracteres, NO SHALL contar como evidencia de ningún patrón. Compartir categoría y cuenta NO SHALL alcanzar: dos gastos de comida con descripciones distintas son dos patrones distintos.

**Montos parecidos.** Dentro de un patrón, SHALL contar como evidencia solo el movimiento cuyo monto está a no más del **20 %** del monto habitual del patrón (la mediana de sus montos). El margen es ancho a propósito: un pago fijo sube con la inflación de un mes a otro.

**Repetición real.** Un patrón SHALL sugerirse solo con **al menos tres** movimientos de evidencia, cada uno en un **período distinto** de la frecuencia detectada (semanal, quincenal, mensual o anual): dos movimientos más cerca que el mínimo de esa frecuencia NO SHALL contar como dos apariciones. Al menos dos de los intervalos entre apariciones consecutivas SHALL caer en el rango de esa frecuencia. El nombre que muestra la sugerencia SHALL ser la descripción que comparten esos movimientos.

**Reglas existentes.** Una regla activa o pausada SHALL silenciar un patrón solo si coincide en tipo, cuenta, categoría o cuenta destino y moneda, **y además** tiene la misma descripción normalizada o un monto a no más del 20 % del monto habitual del patrón. Una regla NO SHALL silenciar todos los patrones de su categoría.

**Descartes.** Descartar una sugerencia SHALL silenciar ese patrón **en cualquier frecuencia**: el mismo patrón NO SHALL volver a sugerirse con otra frecuencia. Los descartes que la persona hizo antes de este cambio, que se guardaron por categoría y frecuencia, SHALL seguir silenciando todos los patrones de esa cuenta, categoría o cuenta destino y moneda, en cualquier frecuencia: lo ya descartado no vuelve.

La sugerencia SHALL mostrarse en la sección **Sugerencias** de la pantalla «Por revisar», la última de sus tres secciones (ver «Lo que espera una respuesta vive en la pantalla «Por revisar», anunciada por un botón» en la spec `recurring-occurrences`), en web y en la app nativa. La sección SHALL mostrar una sugerencia a la vez, con cuántas más quedan detrás cuando hay más de una. Ninguna otra pantalla SHALL mostrar la sugerencia como banner o bloque: en Actividad aparecía arriba del listado, tarde, y empujaba la lista.

Una sugerencia NO SHALL sumar al número del botón «Por revisar» ni destacarlo: es una idea de la app, no algo que espera una respuesta.

#### Scenario: Sugerencia por movimientos repetidos

- **WHEN** la persona pagó «Netflix» desde la misma cuenta, en la misma categoría y moneda, en enero, febrero y marzo, por montos de $10.000, $10.500 y $11.000
- **THEN** puede mostrar una sugerencia de recurrencia mensual «Netflix» en la sección Sugerencias de «Por revisar»
- **AND** la sugerencia requiere confirmacion del usuario antes de crear la regla

#### Scenario: Un gasto único no se sugiere aunque su categoría tenga movimiento

- **WHEN** la persona tiene varios gastos de comida en la misma cuenta con descripciones distintas («Rappi», «Café», «Súper») y ayer cargó una sola vez «Moneda Japonesa» en esa categoría
- **THEN** el sistema no muestra ninguna sugerencia con el nombre «Moneda Japonesa»
- **AND** tampoco sugiere un patrón que junte gastos con descripciones distintas

#### Scenario: La descripción se compara sin mayúsculas, tildes ni espacios

- **WHEN** la persona cargó «Café Martínez», «cafe martinez» y «CAFE  MARTINEZ » en tres semanas seguidas, desde la misma cuenta y categoría
- **THEN** el sistema los cuenta como el mismo patrón

#### Scenario: Movimientos sin descripción no son evidencia

- **WHEN** la persona tiene cinco gastos mensuales en la misma cuenta y categoría, todos sin descripción
- **THEN** el sistema no sugiere ninguna recurrencia con ellos

#### Scenario: Un monto muy distinto no cuenta

- **WHEN** la persona pagó «Gimnasio» $20.000 en enero, $21.000 en febrero y $60.000 en marzo
- **THEN** el pago de $60.000 no cuenta como evidencia
- **AND** con solo dos apariciones que cuentan, el sistema no sugiere el patrón

#### Scenario: Dos apariciones en el mismo período cuentan como una

- **WHEN** la persona cargó «Verdulería» el 2, el 4 y el 30 de un mes
- **THEN** el sistema no lo sugiere como recurrencia semanal ni mensual, porque no hay tres apariciones en períodos distintos

#### Scenario: Sugerencia descartada

- **WHEN** el usuario descarta una sugerencia
- **THEN** el sistema recuerda el descarte para no insistir con el mismo patron

#### Scenario: Un patrón descartado no vuelve con otra frecuencia

- **WHEN** la persona descartó la sugerencia semanal de «Verdulería» y después sus compras de «Verdulería» pasan a ser cada quince días
- **THEN** el sistema no vuelve a sugerir «Verdulería», ni como quincenal ni con ninguna otra frecuencia

#### Scenario: Lo descartado antes de este cambio sigue silenciado

- **WHEN** la persona había descartado, antes de este cambio, la sugerencia mensual de gastos de comida en su cuenta «Banco»
- **THEN** el sistema no sugiere ningún patrón de comida en «Banco» en esa moneda, con ninguna descripción ni frecuencia

#### Scenario: Una regla silencia solo su propio pago

- **WHEN** la persona tiene una regla activa «Netflix» de $11.000 en la categoría Suscripciones de su cuenta «Banco», y además pagó «Spotify» $4.000 tres meses seguidos en esa misma cuenta y categoría
- **THEN** el sistema no sugiere «Netflix»
- **AND** sí puede sugerir «Spotify»

#### Scenario: La sugerencia no aparece en Actividad

- **WHEN** el sistema tiene una sugerencia de recurrencia y el usuario abre Actividad
- **THEN** sobre el listado no hay ningún banner de sugerencia
- **AND** la sugerencia está en la sección Sugerencias de «Por revisar»

#### Scenario: Con varias sugerencias se ve una y cuántas quedan

- **WHEN** el sistema tiene tres sugerencias sin descartar
- **THEN** la sección Sugerencias muestra una y dice que quedan dos más
- **AND** descartarla o aceptarla muestra la siguiente

#### Scenario: Lo ya vinculado no cuenta como patrón nuevo

- **WHEN** la persona pagó Netflix seis meses seguidos y cada pago confirmó una ocurrencia de su regla «Netflix»
- **THEN** el sistema no sugiere crear una regla para Netflix
- **AND** esto vale aunque el historial analizado tenga cientos de movimientos

#### Scenario: El mismo criterio en web y en la app nativa

- **WHEN** la persona abre «Por revisar» en web, en web a ancho de teléfono y en la app nativa, con el mismo historial
- **THEN** las tres superficies muestran las mismas sugerencias, en el mismo orden
