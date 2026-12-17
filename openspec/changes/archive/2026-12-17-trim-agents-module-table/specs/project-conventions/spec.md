## MODIFIED Requirements

### Requirement: AGENTS.md tiene un techo de tamaño y la fila de un módulo es una línea

`AGENTS.md` se carga entero en cada sesión de agente y en cada subagente, así que su tamaño es un costo fijo de todo trabajo sobre el repo. `AGENTS.md` SHALL pesar **63.000 bytes o menos**, y el mismo chequeo que mide las specs SHALL hacerlo cumplir en CI y en `pnpm verify`. El techo SHALL bajarse cuando el archivo se achique, y NO SHALL subirse para dejar pasar texto nuevo.

En la tabla de módulos de `AGENTS.md`, la fila de un módulo SHALL ser **una línea**: su estado, qué es en una frase y en qué specs vive. Una fila PUEDE omitir sus specs cuando vive en una sola capability con el mismo nombre que el módulo; la tabla SHALL decirlo en una nota. Las reglas de comportamiento del módulo SHALL escribirse en su spec, no en la fila. Al archivar un change, actualizar `AGENTS.md` «cuando corresponda» SHALL significar ajustar esa línea —un estado que cambió, una spec que se sumó—, NO agregarle la descripción de lo que el change hizo.

Sacar texto de una fila SHALL hacerse cotejando cada frase contra las specs antes de borrarla: lo que no esté escrito en ninguna SHALL pasar a la spec que corresponde, de modo que acortar la tabla no pierda ninguna regla.

#### Scenario: CI rechaza un AGENTS.md que supera el techo

- **WHEN** un pull request deja `AGENTS.md` por encima de 63.000 bytes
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

#### Scenario: Acortar una fila no pierde una regla

- **WHEN** un colaborador saca de una fila una frase que describe una regla
- **THEN** antes de borrarla busca esa regla en las specs del módulo
- **AND** si no está escrita en ninguna, la agrega a la spec que corresponde en el mismo change
