## MODIFIED Requirements

### Requirement: Segmented control de selección única con opciones deshabilitables

El sistema SHALL proveer un primitivo `Segmented` controlado (`value` + `onValueChange`) que muestre N opciones en un grupo, con exactamente una activa. La opción activa SHALL distinguirse visualmente (superficie elevada). Cada opción SHALL poder marcarse `disabled` individualmente, y una opción deshabilitada SHALL NO invocar `onValueChange` al interactuarla.

El primitivo SHALL ofrecer dos tamaños por el contract compartido (`size`): `md`, el de siempre y el default, que ocupa el ancho de su contenedor; y `sm`, compacto, con el texto de las opciones al tamaño del de una etiqueta de campo, para ir en la misma línea que esa etiqueta sin verse más grande que ella. En `sm` el texto de una opción NO SHALL partirse en dos líneas.

#### Scenario: Seleccionar una opción

- **WHEN** el usuario interactúa una opción no activa y habilitada
- **THEN** `Segmented` invoca `onValueChange` con el value de esa opción

#### Scenario: Opción deshabilitada no cambia la selección

- **WHEN** una opción está `disabled` y el usuario la interactúa
- **THEN** `Segmented` no invoca `onValueChange` y la selección no cambia

#### Scenario: El tamaño chico acompaña a una etiqueta

- **WHEN** una pantalla usa `Segmented` con `size="sm"` al lado de la etiqueta de un campo
- **THEN** las opciones se ven con el texto del tamaño de la etiqueta, cada una en una sola línea
- **AND** sin `size`, el control se ve como siempre
