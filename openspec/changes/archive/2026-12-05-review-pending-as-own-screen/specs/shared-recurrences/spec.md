## ADDED Requirements

### Requirement: Las superficies de recurrencias señalan las instancias compartidas pendientes

El sistema SHALL marcar visualmente las instancias compartidas pendientes con un sello
"Compartido" en toda superficie de recurrencias que las liste para confirmar —el hub y la
pantalla «Vencimientos por revisar», a la que llevan los avisos de Movimientos, del inicio y del
hub—, de modo que el usuario sepa
antes de confirmar que el movimiento se va a repartir con el hogar. La acción de confirmar
SHALL vivir en esas superficies de recurrencias y NO SHALL ofrecerse en el módulo
Compartido, que sólo avisa y lleva al hub; el módulo Compartido refleja el gasto recién
cuando la instancia se confirma (base caja).

#### Scenario: Instancia compartida pendiente muestra el sello

- **WHEN** el hub de recurrencias lista una instancia pendiente con `household_id`
- **THEN** la fila muestra un sello "Compartido"; una instancia individual no lo muestra

#### Scenario: La pantalla de por revisar también muestra el sello

- **WHEN** la pantalla «Vencimientos por revisar» lista una instancia pendiente con `household_id`
- **THEN** la fila muestra el sello "Compartido" y ofrece confirmarla desde ahí
- **AND** el módulo Compartido no ofrece confirmarla: sólo avisa que hay compartidos por confirmar

## REMOVED Requirements

### Requirement: El hub de recurrencias señala las instancias compartidas
**Reason**: El bloque «Vencimientos por revisar» de Movimientos e Inicio pasa a ser una pantalla propia. El sello y la regla de dónde se confirma no cambian.
**Migration**: Reemplazado por «Las superficies de recurrencias señalan las instancias compartidas pendientes». Sin migración de datos.
