## REMOVED Requirements

### Requirement: Una capability cubre un tema, y su spec tiene un techo de tamaño que CI hace cumplir

**Reason**: Se reemplaza por «Una capability cubre un tema, y su spec tiene un techo de tamaño único que CI hace cumplir». La regla es la misma; lo que cambia es que ya no hay excepciones: `cards` y `dashboard` se partieron y quedaron por debajo del techo.

**Migration**: Leer el requisito nuevo en esta misma spec. Ninguna spec tiene ya un techo propio.

## ADDED Requirements

### Requirement: Una capability cubre un tema, y su spec tiene un techo de tamaño único que CI hace cumplir

Una capability SHALL cubrir **un tema o una superficie** del producto —la lista de Actividad, el formulario de movimiento, la ficha de un movimiento, los reintegros—, no un módulo entero. El nombre de un módulo en `AGENTS.md` NO SHALL leerse como el nombre de la única capability donde van sus requisitos: un módulo puede repartirse en varias.

Un change que agrega un tema que ninguna capability existente cubre SHALL crear la capability de ese tema, con un `Purpose` real, en vez de sumar sus requisitos a la capability más cercana del mismo módulo.

Cada spec maestra en `openspec/specs/<capability>/spec.md` SHALL pesar **120.000 bytes o menos**. El techo es el mismo para todas las specs: NO SHALL existir una lista de excepciones con techos propios, ni agregarse una para dejar pasar una spec que creció. (Hubo una mientras `cards` y `dashboard` seguían sin partir; se eliminó cuando las dos quedaron por debajo del techo.)

El techo SHALL hacerlo cumplir un chequeo que corre en CI sobre cada pull request dirigido a `main` y que también forma parte de `pnpm verify`. Su mensaje de falla SHALL nombrar la spec, su tamaño, su techo y qué hacer: partir la capability por tema moviendo los requisitos sin reescribirlos.

Cuando una spec se parte, cada requisito SHALL mudarse con su texto y sus escenarios intactos, y la cantidad total de requisitos y de escenarios entre las specs de destino SHALL ser igual a la de la spec de origen antes del corte.

La razón del techo es el costo de lectura: una spec se lee para trabajar sobre ella, y `transactions` llegó a 486 KB —unos 120.000 tokens— sumando de a un change por vez, sin que ningún diff individual se viera mal.

#### Scenario: Un tema nuevo crea su capability

- **WHEN** un change agrega una superficie o un tema que ninguna capability existente describe
- **THEN** el change crea una capability nueva para ese tema, con su `Purpose`
- **AND** NO agrega esos requisitos a otra capability solo porque pertenece al mismo módulo

#### Scenario: CI rechaza una spec que supera el techo

- **WHEN** un pull request deja cualquier spec maestra por encima de 120.000 bytes
- **THEN** el chequeo de tamaño falla y el check del pull request queda en rojo
- **AND** el mensaje nombra la spec, su tamaño, el techo y la indicación de partirla por tema

#### Scenario: Ninguna spec tiene un techo propio

- **WHEN** una spec supera el techo y alguien propone dejarla pasar con un techo propio o una excepción
- **THEN** el chequeo no ofrece ese mecanismo: el techo de 120.000 bytes vale igual para todas
- **AND** el arreglo es achicar o partir la spec, no subir su techo

#### Scenario: Partir una spec conserva todos sus requisitos

- **WHEN** un change parte una spec en varias
- **THEN** cada requisito aparece en exactamente una spec de destino, con el mismo texto y los mismos escenarios
- **AND** la suma de requisitos y de escenarios de las specs de destino es igual a la de la spec de origen antes del corte

