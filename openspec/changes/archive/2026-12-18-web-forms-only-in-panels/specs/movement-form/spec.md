## ADDED Requirements

### Requirement: El alta y la edición de movimientos se presentan siempre en el drawer (web)

El sistema SHALL presentar el formulario de **alta y edición** de movimientos en un drawer lateral derecho que se desliza sobre el contenido actual, sin perder el contexto. El drawer SHALL abrirse en modo **creación** desde todos los entry points del producto (el «+» de la barra inferior en mobile-web, `RegisterMovementButton` del header de `/activity`, botón "Nuevo movimiento" del header del dashboard en desktop-web, CTA "+ Agregar transacción" del detalle de cuenta, CTA equivalente del detalle de tarjeta y del header de tarjeta, empty state del listado global). El modo edición NO SHALL abrirse desde la fila del listado: el click en una fila navega a la página de **detalle** del movimiento (donde viven reintegros/cuotas), y es el botón "Editar" de ese detalle el que abre el drawer en modo edición. Ni el alta ni la edición tienen dirección propia en la web: las dos viven solo en el drawer (spec `web-app-shell`).

El drawer SHALL tener header fijo, body scrolleable y footer fijo. Al abrir en modo creación, el campo de monto SHALL recibir el foco automáticamente una vez completada la animación de entrada.

La lógica del formulario (estado, validaciones, mutators) SHALL ser la misma para creación y edición — el drawer es una capa de presentación, no una reimplementación. En la web, el formulario no se renderiza fuera del drawer.

#### Scenario: Abrir el drawer de alta desde el listado

- **WHEN** el usuario, en `/activity`, elige Escribir en el «+» de la barra inferior o activa el botón "Registrar movimiento"
- **THEN** el drawer entra desde la derecha sobre el listado
- **AND** el listado permanece visible detrás del scrim
- **AND** el campo de monto toma el foco al terminar la animación

#### Scenario: Abrir el drawer de alta desde otras pantallas

- **WHEN** el usuario activa el botón "Nuevo movimiento" del header del dashboard, el CTA "+ Agregar transacción" del detalle de cuenta, o el CTA equivalente del detalle/header de tarjeta
- **THEN** el drawer entra desde la derecha sobre la pantalla actual, sin navegación
- **AND** la pantalla actual permanece visible detrás del scrim
- **AND** cuando el call-site lo invoca con una cuenta pre-seleccionada, el drawer arranca con esa cuenta elegida

#### Scenario: Abrir el drawer de edición desde el detalle

- **WHEN** el usuario hace click en una fila del listado de movimientos
- **THEN** navega a la página de detalle de ese movimiento (no al drawer de edición)
- **WHEN** en el detalle activa el botón "Editar"
- **THEN** el drawer abre en modo edición precargado con los datos reales de ese movimiento

#### Scenario: La dirección de edición no existe

- **WHEN** el usuario navega directamente a `/activity/[txId]/edit` en la web
- **THEN** ve «no encontrado»
- **AND** la edición se abre desde «Editar» en el detalle del movimiento

## REMOVED Requirements

### Requirement: El alta y edición de movimientos se presenta como drawer lateral en desktop

**Reason**: la web ya no tiene la página `/activity/[txId]/edit`; el formulario vive solo en el drawer (spec `web-app-shell`).

**Migration**: el requirement «El alta y la edición de movimientos se presentan siempre en el drawer (web)» conserva todo lo demás.
