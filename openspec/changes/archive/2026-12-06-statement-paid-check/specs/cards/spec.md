## MODIFIED Requirements

### Requirement: El detalle de período muestra movimientos del período e info del pago

El sistema SHALL renderizar una pantalla `/cards/[id]/periods/[periodId]` con: rango de fechas del período, monto total, lista de movimientos imputados ordenados por `date ASC, created_at ASC, id ASC`, información del pago si el período está pagado, y link "Editar fechas" si las fechas son editables según las reglas del requirement de edición.

El **monto total** del resumen SHALL netear los reintegros "en resumen" recibidos (`reimbursement_target='statement'`, `received_at` seteado, `cancelled_at` nulo): `total = Σ consumos − Σ reintegros recibidos`, por moneda. Como los consumos de un período son homogéneos en estado (`pending` mientras el resumen está impago, `paid` una vez pagado), el reintegro descuenta el total que efectivamente se muestra: el **pagado** cuando el período está pagado, el **pendiente** en caso contrario. Un reintegro pendiente o cancelado NO descuenta el total.

La información de pago SHALL listar **todos los débitos** del pago —fecha, cuenta, monto en la moneda de la que salió el dinero y, cuando hubo conversión, la cotización usada—, no solo el primero: un resumen mixto pagado en dos monedas tiene dos.

Cada consumo **pagado** de la lista SHALL mostrar un tilde verde dentro de un círculo pegado a su monto, que se nombra «Pagado» (al pasar el mouse en web y para lectores de pantalla en web y nativo). Un consumo pendiente NO SHALL llevar marca ni una línea de estado: todos los consumos de un resumen comparten estado y la cabecera ya lo dice. Un reintegro NO SHALL llevar el tilde. La app nativa SHALL mostrar el mismo tilde en su lista de movimientos del resumen.

#### Scenario: Detalle de período pagado muestra info del pago

- **WHEN** el usuario abre un período pagado el `2026-05-15` desde la cuenta "Banco Galicia"
- **THEN** la pantalla muestra "Pagado el 15-may desde Banco Galicia"

#### Scenario: El total de un resumen pagado descuenta el reintegro recibido

- **WHEN** el usuario abre un período pagado cuyos consumos suman `$128.841,06` y tiene un reintegro "en resumen" recibido de `$3.155,55`
- **THEN** el monto total del resumen muestra `$125.685,51`, no `$128.841,06`

#### Scenario: Un resumen pagado en dos monedas muestra sus dos débitos

- **WHEN** el usuario abre un período que se pagó con un débito en pesos y otro en dólares
- **THEN** la pantalla lista los dos, cada uno con su cuenta y su monto en su moneda
- **AND** no muestra un total que sume o convierta las dos

#### Scenario: Detalle de período open muestra link "Editar fechas"

- **WHEN** el usuario abre un período `open` con cero transacciones imputadas
- **THEN** la pantalla muestra el link "Editar fechas" activo

#### Scenario: Un consumo pagado lleva el tilde junto al monto

- **WHEN** el usuario abre un resumen pagado
- **THEN** cada consumo muestra un tilde verde al lado de su monto, que se anuncia como «Pagado»
- **AND** la fila no tiene una línea extra con la palabra «Pagado»

#### Scenario: Un consumo pendiente no lleva marca

- **WHEN** el usuario abre un resumen impago
- **THEN** los consumos muestran solo su monto, sin tilde ni la palabra «Pendiente»

#### Scenario: La app nativa muestra el mismo tilde (mobile)

- **WHEN** el usuario abre un resumen pagado en la app nativa
- **THEN** cada consumo muestra el tilde verde junto al monto, con la etiqueta accesible «Pagado»
