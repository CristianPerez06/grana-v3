## ADDED Requirements

### Requirement: Todo formulario de crear o editar cumple la regla

La regla SHALL valer para todo formulario en el que la persona crea algo nuevo o edita algo existente. Hoy son estos:

| Formulario | Web | App nativa |
| --- | --- | --- |
| Alta y edición de movimiento | panel | pantalla |
| Alta y edición de tarjeta | panel | pantalla |
| Alta y edición de cuenta | panel, desde la lista y desde el detalle | pantalla |
| Alta de recurrencia | panel | pantalla |
| Edición de recurrencia | panel | panel |
| Alta y edición de categoría | panel | pantalla |
| Alta de subcategoría | panel | pantalla |

Todo formulario nuevo de crear o editar SHALL cumplir la regla desde el primer día. En la app nativa, una pantalla de crear o editar vive en el grupo de formularios (capability `mobile-app-shell`); en la web, se abre en un panel y nunca en una página (capability `web-app-shell`).

Quedan afuera las **preguntas cortas**: elegir una opción, filtrar, confirmar una acción o cambiar un único dato. Perder una de esas respuestas cuesta un toque, y preguntar ahí molestaría más de lo que protege. Hoy son: el selector de mes del inicio, la lista para vincular un movimiento con una recurrencia, el nombre del hogar, el reparto por defecto del hogar, saldar una deuda del hogar, las acciones de Ahorro e inversión, las fechas de un resumen, el pago por adelantado de una recurrencia, los filtros de movimientos y los selectores de banco.

#### Scenario: Un formulario que antes no preguntaba ahora pregunta

- **WHEN** la persona completa el monto en «Nueva recurrencia», en la web, y toca la ✕
- **THEN** aparece la pregunta antes de cerrar

#### Scenario: Una pregunta corta no pregunta

- **WHEN** la persona cambia el nombre del hogar en su panel y lo cierra sin guardar
- **THEN** el panel se cierra sin preguntar

## REMOVED Requirements

### Requirement: La regla alcanza a todo formulario de crear o editar

**Reason**: la web ya no tiene páginas completas de respaldo para crear o editar (spec `web-app-shell`), así que el apartado que las regulaba y su escenario no tienen a qué aplicar.

**Migration**: el requirement «Todo formulario de crear o editar cumple la regla» conserva la tabla de formularios, la regla para los nuevos y las preguntas cortas, sin el apartado de páginas completas.
