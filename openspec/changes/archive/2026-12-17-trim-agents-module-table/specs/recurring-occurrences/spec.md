## ADDED Requirements

### Requirement: Borrar el movimiento que resolvía un vencimiento lo reabre, por cualquier camino

Cuando se borra un movimiento que resolvía un vencimiento, ese vencimiento SHALL volver a *sin resolver*, igual que al deshacer un pago registrado. Vale para cualquier borrado:

- el botón «Deshacer» de la ficha de la regla;
- «Eliminar» en el detalle del movimiento;
- cualquier otro camino que borre la fila del movimiento.

La garantía SHALL vivir **en la base de datos**, al borrarse el movimiento, y NO en cada pantalla ni en cada app. Una regla que depende de que cada cliente se acuerde de aplicarla se rompe con el primer camino que no lo hace. El vencimiento quedaría resuelto por un movimiento que ya no existe y nunca volvería a «Por revisar».

Al reabrirse, el vencimiento SHALL quedar como lo describen «El usuario puede deshacer un pago registrado de una recurrencia» y «Un vencimiento que vuelve a revisión recupera los datos de la regla»:

- conserva su fecha de vencimiento y recupera los datos de la regla;
- NO queda omitido;
- un vencimiento sin fecha recuperable, o uno de una regla eliminada, sale del historial.

#### Scenario: Un borrado fuera de las dos puertas también reabre el vencimiento

- **WHEN** el movimiento que resolvía el vencimiento del `2026-11-15` de una regla activa se borra por un camino que no es «Deshacer» ni «Eliminar»
- **THEN** el vencimiento del `2026-11-15` vuelve a «Vencimientos por revisar», con los datos de la regla
- **AND** no queda omitido

#### Scenario: El movimiento de una regla eliminada no deja un vencimiento huérfano

- **WHEN** se borra el movimiento que resolvía un vencimiento de una regla que ya fue eliminada
- **THEN** esa ocurrencia sale del historial
- **AND** no aparece en «Por revisar»
