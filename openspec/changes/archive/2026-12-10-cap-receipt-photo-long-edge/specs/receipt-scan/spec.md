## MODIFIED Requirements

### Requirement: La foto se achica, se manda una sola vez y no se guarda

Antes de mandarla, la app (web o nativa) SHALL achicar la foto para que su lado más largo mida 1568 píxeles como máximo, conservando la proporción y la orientación correcta, y MUST NOT agrandar una foto más chica. El tope va sobre el lado más largo de la foto ya enderezada, no sobre el ancho: el lector achica por su cuenta toda imagen que pase de ese lado, así que mandar más píxeles solo hace más lenta la subida. La app SHALL mandar al servicio la foto, la fecha de hoy en Argentina (`getTodayAR()`, nunca el reloj del dispositivo sin zona) y el catálogo de categorías de gasto de la persona identificado por `canonical_name`, con sus nombres y subcategorías activas. La app MUST NOT guardar la foto ni la respuesta del servicio en ninguna de las dos plataformas, y MUST NOT escribir en el log el contenido de la foto ni del borrador.

#### Scenario: Un ticket largo se topea por el alto

- **WHEN** la persona saca una foto vertical de un ticket de 2252 × 4000 píxeles
- **THEN** la foto se manda de 883 × 1568 píxeles

#### Scenario: Una foto chica no se agranda

- **WHEN** la foto elegida mide menos de 1568 píxeles en su lado más largo
- **THEN** se manda con su tamaño original

#### Scenario: Se manda el catálogo propio de la persona

- **WHEN** la persona tiene categorías propias o del hogar además de las del sistema
- **THEN** el pedido incluye todas sus categorías de gasto activas con sus subcategorías activas
- **AND** cada una va identificada por su `canonical_name`

#### Scenario: Nada queda guardado

- **WHEN** termina una lectura, salga bien o mal
- **THEN** la foto y la respuesta no quedan guardadas por la app ni en el movimiento
