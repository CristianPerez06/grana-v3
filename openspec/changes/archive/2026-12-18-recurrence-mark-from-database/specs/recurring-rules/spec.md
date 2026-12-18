## MODIFIED Requirements

### Requirement: El sistema puede sugerir recurrencias por patrones repetidos

El sistema MAY detectar movimientos similares repetidos y sugerir al usuario crear una regla recurrente. Una sugerencia SHALL NOT crear reglas ni instancias por si sola. El usuario SHALL poder aceptar, editar antes de crear, o descartar la sugerencia. El sistema SHOULD calcular sugerencias on-the-fly a partir del historial y SHALL persistir los descartes por patron para no insistir. Los movimientos que ya confirmaron una ocurrencia de una regla SHALL quedar fuera de la evidencia de un patrón nuevo, y ese dato SHALL venir con cada movimiento del historial que se analiza, sin mandarle a la base la lista de ids de ese historial. Si el sistema no puede saber cuáles están vinculados, NO SHALL mostrar una sugerencia.

La sugerencia SHALL mostrarse en la sección **Sugerencias** de la pantalla «Por revisar», la última de sus tres secciones (ver «Lo que espera una respuesta vive en la pantalla «Por revisar», anunciada por un botón» en la spec `recurring-occurrences`), en web y en la app nativa. La sección SHALL mostrar una sugerencia a la vez, con cuántas más quedan detrás cuando hay más de una. Ninguna otra pantalla SHALL mostrar la sugerencia como banner o bloque: en Actividad aparecía arriba del listado, tarde, y empujaba la lista.

Una sugerencia NO SHALL sumar al número del botón «Por revisar» ni destacarlo: es una idea de la app, no algo que espera una respuesta.

#### Scenario: Sugerencia por movimientos repetidos

- **WHEN** el sistema detecta varios movimientos con descripcion normalizada, cuenta o tarjeta, categoria, moneda, monto similar y periodicidad compatibles
- **THEN** puede mostrar una sugerencia de recurrencia en la sección Sugerencias de «Por revisar»
- **AND** la sugerencia requiere confirmacion del usuario antes de crear la regla

#### Scenario: Sugerencia descartada

- **WHEN** el usuario descarta una sugerencia
- **THEN** el sistema recuerda el descarte para no insistir con el mismo patron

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
