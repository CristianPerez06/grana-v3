## MODIFIED Requirements

### Requirement: Una lectura buena carga un borrador que la persona revisa antes de guardar

Cuando el servicio responde `ok`, la app SHALL cargar el borrador en el formulario abierto así:

- `total` → Monto.
- `currency` → Moneda, solo si la cuenta elegida opera esa moneda.
- `date` → Fecha.
- `merchant` → Descripción.
- `category` y `subcategory` → Categoría y Subcategoría, buscadas por `canonical_name` en el catálogo de la persona. Una subcategoría sin categoría usa la categoría a la que pertenece.
- `reimbursement.amount` → Reintegro encendido con ese monto, como reintegro pendiente con el destino por defecto del formulario.

El escaneo SHALL reemplazar esos campos aunque la persona ya hubiera escrito algo en ellos, y MUST NOT tocar la cuenta, las cuotas, la recurrencia ni el compartido. Cualquier otro dato que traiga el borrador MUST NOT llenar ningún campo. La app MUST NOT guardar el gasto por su cuenta: el borrador cuenta como cambios sin guardar, y el gasto se guarda solo cuando la persona toca Guardar, con las mismas validaciones de siempre.

#### Scenario: Ticket legible

- **WHEN** el servicio lee un ticket de supermercado de $9.299,05 en pesos del 6 de noviembre, de COTO, categoría comida › supermercado
- **THEN** el formulario muestra Monto 9.299,05, Moneda ARS, Fecha 6 de noviembre, Descripción «COTO» y la categoría Comida › Supermercado
- **AND** el gasto no existe hasta que la persona toca Guardar

#### Scenario: Ticket con reintegro

- **WHEN** el ticket trae una línea de reintegro de $1.500 después del total
- **THEN** el Reintegro queda encendido con $1.500, como pendiente
- **AND** el Monto sigue siendo el total cobrado, sin restarle el reintegro

#### Scenario: Ticket en dólares

- **WHEN** el servicio devuelve la moneda USD y la cuenta elegida opera dólares
- **THEN** la Moneda queda en USD con el monto en dólares

#### Scenario: La cuenta no opera la moneda leída

- **WHEN** el servicio devuelve USD y la cuenta elegida opera solo pesos
- **THEN** el Monto y la Moneda no se llenan y la Moneda queda resaltada
- **AND** si el ticket traía reintegro, tampoco se carga, porque está en la misma moneda
- **AND** la app no cambia de cuenta por su cuenta

#### Scenario: Categoría que la persona no tiene

- **WHEN** el servicio devuelve un `canonical_name` que no está en el catálogo de la persona
- **THEN** la Categoría queda vacía

#### Scenario: La cuenta elegida se respeta

- **WHEN** la persona eligió una cuenta antes de escanear
- **THEN** después del escaneo sigue elegida la misma cuenta
