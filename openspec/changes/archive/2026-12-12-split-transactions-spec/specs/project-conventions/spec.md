## ADDED Requirements

### Requirement: Una capability cubre un tema, y su spec tiene un techo de tamaño que CI hace cumplir

Una capability SHALL cubrir **un tema o una superficie** del producto —la lista de Actividad, el formulario de movimiento, la ficha de un movimiento, los reintegros—, no un módulo entero. El nombre de un módulo en `AGENTS.md` NO SHALL leerse como el nombre de la única capability donde van sus requisitos: un módulo puede repartirse en varias.

Un change que agrega un tema que ninguna capability existente cubre SHALL crear la capability de ese tema, con un `Purpose` real, en vez de sumar sus requisitos a la capability más cercana del mismo módulo.

Cada spec maestra en `openspec/specs/<capability>/spec.md` SHALL pesar **120.000 bytes o menos**. Una spec que al entrar en vigor esta regla ya superaba ese tamaño SHALL figurar en una lista explícita de excepciones, con su tamaño de ese momento como techo propio: puede achicarse, NO SHALL crecer. Las excepciones iniciales son `cards` (186.000 bytes) y `dashboard` (128.000 bytes). Una excepción SHALL salir de la lista cuando la spec quede por debajo del techo general, y NO SHALL agregarse una nueva para dejar pasar una spec que creció.

El techo SHALL hacerlo cumplir un chequeo que corre en CI sobre cada pull request dirigido a `main` y que también forma parte de `pnpm verify`. Su mensaje de falla SHALL nombrar la spec, su tamaño, su techo y qué hacer: partir la capability por tema moviendo los requisitos sin reescribirlos.

Cuando una spec se parte, cada requisito SHALL mudarse con su texto y sus escenarios intactos, y la cantidad total de requisitos y de escenarios entre las specs de destino SHALL ser igual a la de la spec de origen antes del corte.

La razón del techo es el costo de lectura: una spec se lee para trabajar sobre ella, y `transactions` llegó a 486 KB —unos 120.000 tokens— sumando de a un change por vez, sin que ningún diff individual se viera mal.

#### Scenario: Un tema nuevo crea su capability

- **WHEN** un change agrega una superficie o un tema que ninguna capability existente describe
- **THEN** el change crea una capability nueva para ese tema, con su `Purpose`
- **AND** NO agrega esos requisitos a otra capability solo porque pertenece al mismo módulo

#### Scenario: CI rechaza una spec que supera el techo

- **WHEN** un pull request deja una spec maestra por encima de 120.000 bytes y esa spec no está en la lista de excepciones
- **THEN** el chequeo de tamaño falla y el check del pull request queda en rojo
- **AND** el mensaje nombra la spec, su tamaño, el techo y la indicación de partirla por tema

#### Scenario: Una spec exceptuada no puede crecer

- **WHEN** un pull request deja `cards` o `dashboard` por encima del techo propio que tienen en la lista de excepciones
- **THEN** el chequeo de tamaño falla
- **AND** el arreglo es achicar o partir la spec, no subir su techo

#### Scenario: Partir una spec conserva todos sus requisitos

- **WHEN** un change parte una spec en varias
- **THEN** cada requisito aparece en exactamente una spec de destino, con el mismo texto y los mismos escenarios
- **AND** la suma de requisitos y de escenarios de las specs de destino es igual a la de la spec de origen antes del corte

### Requirement: AGENTS.md tiene un techo de tamaño y la fila de un módulo es una línea

`AGENTS.md` se carga entero en cada sesión de agente y en cada subagente, así que su tamaño es un costo fijo de todo trabajo sobre el repo. `AGENTS.md` SHALL pesar **75.000 bytes o menos**, y el mismo chequeo que mide las specs SHALL hacerlo cumplir en CI y en `pnpm verify`. El techo SHALL bajarse cuando el archivo se achique, y NO SHALL subirse para dejar pasar texto nuevo.

En la tabla de módulos de `AGENTS.md`, la fila de un módulo SHALL ser **una línea**: su estado, qué es en una frase y en qué specs vive. Las reglas de comportamiento del módulo SHALL escribirse en su spec, no en la fila. Al archivar un change, actualizar `AGENTS.md` «cuando corresponda» SHALL significar ajustar esa línea —un estado que cambió, una spec que se sumó—, NO agregarle la descripción de lo que el change hizo.

Las filas que ya eran más largas cuando esta regla entró en vigor NO SHALL crecer; acortarlas es un trabajo aparte, que coteja cada frase contra la spec antes de borrarla.

#### Scenario: CI rechaza un AGENTS.md que supera el techo

- **WHEN** un pull request deja `AGENTS.md` por encima de 75.000 bytes
- **THEN** el chequeo de tamaño falla
- **AND** el mensaje indica mover el detalle a la spec que corresponde en vez de subir el techo

#### Scenario: Un archivado no engorda la fila del módulo

- **WHEN** un colaborador archiva un change que agrega comportamiento a un módulo que ya está en la tabla
- **THEN** las reglas nuevas quedan en la spec de la capability
- **AND** la fila del módulo no recibe texto nuevo, salvo un cambio de estado o el nombre de una spec que se sumó

#### Scenario: Un módulo nuevo entra a la tabla con una línea

- **WHEN** un change completa un módulo que no estaba en la tabla
- **THEN** su fila tiene el estado, una frase que dice qué es y las specs donde vive
- **AND** no enumera sus reglas de comportamiento

### Requirement: Una spec se lee por tema, y los changes archivados no se consultan por defecto

Quien necesita las reglas vigentes sobre un tema —una persona o un agente— SHALL primero listar los títulos de los requisitos de las capabilities relevantes, y después leer **completos, con sus escenarios**, los requisitos que tocan el tema. NO SHALL leer una spec entera cuando el tema ocupa una parte de ella. Un requisito que sí toca el tema SHALL leerse completo: leer solo su título no alcanza para decidir sobre él.

Esta regla SHALL prevalecer sobre las instrucciones generadas de OpenSpec que piden leer cada spec relevante entera, del mismo modo que las reglas de `AGENTS.md` sobre cómo hablar con el usuario prevalecen sobre ellas. Esos archivos generados NO SHALL editarse para reflejarla: la regla vive en `AGENTS.md` y en los skills propios del repo.

Las reglas vigentes viven en `openspec/specs/`. `openspec/changes/archive/` es historia: una búsqueda de cómo se comporta hoy la app NO SHALL incluirlo, y SHALL consultarse solo cuando la pregunta es por qué una regla es como es o cuándo cambió.

#### Scenario: Un agente explora un cambio en los filtros de Actividad

- **WHEN** un agente necesita las reglas vigentes para un cambio en los filtros de Actividad
- **THEN** lista los títulos de los requisitos de `activity`
- **AND** lee completos, con escenarios, los que tratan de filtros
- **AND** NO lee las specs de reintegros ni de recurrencias

#### Scenario: Una instrucción generada pide leer la spec entera

- **WHEN** un workflow generado de OpenSpec indica leer cada spec relevante entera
- **THEN** el agente sigue esta regla: lista los requisitos y lee completos los del tema
- **AND** el archivo generado no se modifica

#### Scenario: Una búsqueda de comportamiento vigente no mira el archivo

- **WHEN** alguien busca en el repo cómo se comporta hoy una regla
- **THEN** la búsqueda cubre `openspec/specs/` y el código, no `openspec/changes/archive/`

#### Scenario: Una pregunta por la historia sí mira el archivo

- **WHEN** la pregunta es por qué una regla quedó así o qué change la introdujo
- **THEN** la búsqueda incluye `openspec/changes/archive/`
