## ADDED Requirements

### Requirement: Apagar el módulo controla la superficie, nunca los números

Hoy el módulo «Ahorro e inversión» está **siempre prendido**: no existe un dato que lo apague, ni por usuario ni por plan. Apagarlo es una decisión de monetización, y queda para el change que agregue esa forma de apagarlo. Lo que este requisito fija es qué SHALL pasar **cuando** se apague. Esa entrega NO SHALL rediseñarlo.

Apagar el módulo NO SHALL cambiar ningún número. El guardado SHALL seguir restando del disponible con el módulo prendido o apagado, porque `disponible = saldo de cuentas propias − guardado` es un hecho sobre la plata y no depende de una pantalla. Si apagarlo escondiera el guardado y nada más, una persona con plata guardada tendría menos para gastar y ninguna forma de recuperarla: su plata quedaría rehén de la bandera.

El módulo SHALL tener tres estados, decididos en un solo lugar para las dos plataformas:

- **Prendido:** el módulo completo.
- **Apagado, sin nada guardado:** el módulo no existe para esa persona. No hay entrada en el menú, la ruta no responde y la fila de guardado del dashboard no se dibuja.
- **Apagado, con algo guardado (degradado):** la fila del dashboard SHALL quedarse y SHALL llevar al módulo. La ruta SHALL responder aunque no haya entrada en el menú. El módulo SHALL mostrar lo guardado y sus grupos en solo lectura, y ofrecer **una sola acción, volver a usar**. NO SHALL permitir guardar más, crear propósitos, ni destinar o quitar destino. La lista de grupos sigue porque volver a usar necesita elegir de qué grupo sale la plata.

El estado degradado SHALL ser el mismo módulo con menos cosas, NO una superficie paralela como el drawer que antes vivía en el dashboard.

#### Scenario: Hoy el módulo no se puede apagar

- **WHEN** cualquier persona abre Grana, en web o en la app nativa
- **THEN** el módulo «Ahorro e inversión» está prendido, con su entrada en el menú

#### Scenario: Apagado con plata guardada, la plata sigue al alcance

- **WHEN** el módulo está apagado para una persona que tiene $180.000 guardados
- **THEN** la fila de guardado del dashboard sigue apareciendo y lleva al módulo
- **AND** el módulo muestra lo guardado y ofrece solo volver a usar
- **AND** el disponible sigue descontando los $180.000

#### Scenario: Apagado sin nada guardado, el módulo no aparece

- **WHEN** el módulo está apagado para una persona que no tiene nada guardado
- **THEN** no hay entrada en el menú, la ruta del módulo no responde y el dashboard no muestra la fila de guardado

#### Scenario: Apagar el módulo no mueve el disponible

- **WHEN** el módulo pasa de prendido a apagado para una persona con guardado mayor a cero
- **THEN** el disponible que muestra el dashboard es el mismo antes y después
