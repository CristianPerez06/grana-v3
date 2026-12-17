## Why

Las specs `cards` (185 KB) y `dashboard` (128 KB) son las dos únicas que superan el techo de 120 KB, y entraron como excepción cuando se estrenó el chequeo de tamaño. Mientras sigan así, una sesión que toca tarjetas o el dashboard tiene que leer bastante más de lo que su tema necesita. Con el corte de `transactions` (12/12), lo que leía una sesión que trabajaba en movimientos bajó aproximadamente a la mitad. Este change aplica el mismo método a las dos specs que quedan (issue #249, primera parte).

Para quien usa la app no cambia nada. Cambia cuánto cuesta trabajar en ella: por ejemplo, un cambio en la pantalla de pago pasa de una spec de 185 KB a una de 60 KB.

## What Changes

- **Se parte `cards` por tema.** Cada requisito se muda tal cual, con sus escenarios, a la spec de su tema. No se reescribe ninguno. `cards` conserva las reglas de base: períodos y sus fechas, cuotas, que la tarjeta no descuenta del disponible, alta, edición y archivo de una tarjeta (21 requisitos, ~49 KB).
- **Se parte `dashboard` igual.** Conserva la estructura de la pantalla: encabezado, selector de mes, carga y fallas, el ojo, la tira Compartido y los atajos (17 requisitos, ~61 KB).
- **Seis specs nuevas**: `card-payment`, `card-wallet`, `card-detail`, `dashboard-balance`, `dashboard-spending` y `dashboard-commitments`.
- **Se elimina la lista de excepciones del chequeo de tamaño.** Ya no queda ninguna spec por encima del techo, y la regla prohíbe agregar excepciones nuevas. A partir de este change el techo de 120 KB vale igual para todas las specs.
- Los comentarios de código, docs y otras specs que citan una regla mudada pasan a nombrar la spec nueva.

**Fuera de alcance** (issue #249, segunda parte, en otro change): dejar la tabla de módulos de `AGENTS.md` en una línea por fila y bajar su techo. Este change solo agrega a las filas de `cards` y `dashboard` los nombres de las specs nuevas.

## Capabilities

### New Capabilities

- `card-payment`: pagar un resumen —la pantalla, las patas en pesos y en dólares, la pesificación, los impuestos de sellos y sobre consumos en dólares, la cuenta sugerida, el registro atómico— y deshacer un pago (20 requisitos mudados).
- `card-wallet`: la pantalla de tarjetas `/cards` —el wallet con su hero, la carga por secciones y el estilo visual— (3 requisitos mudados).
- `card-detail`: la ficha de una tarjeta y de sus resúmenes, en web y nativo (8 requisitos mudados).
- `dashboard-balance`: la card de saldo —disponible bimoneda, «Dónde está», «Resumen del mes» y Entró/Se fué por concepto— (4 requisitos mudados).
- `dashboard-spending`: la card «Cuánto gastaste» y su tira de ritmo (2 requisitos mudados).
- `dashboard-commitments`: la card de compromisos del mes próximo y su detalle (2 requisitos mudados).

### Modified Capabilities

- `cards`: salen 31 requisitos hacia las specs de arriba; quedan 21. Ninguno cambia de texto.
- `dashboard`: salen 8 requisitos; quedan 17. Ninguno cambia de texto.
- `project-conventions`: el requisito del techo de tamaño deja de nombrar excepciones; el techo es uno solo para todas las specs.

## Impact

- `openspec/specs/`: dos specs que se achican, seis que nacen, `project-conventions` con un requisito ajustado.
- `.github/scripts/check-doc-budgets.mjs` y su test: sale la lista de excepciones.
- `AGENTS.md`: la frase que menciona las excepciones y las filas de `cards` y `dashboard`, que pasan a nombrar sus specs. Nada más.
- Comentarios en unos 10 archivos de `apps/`, `docs/` y otras specs que citan `cards` o `dashboard` para una regla que se mudó.
- Ningún cambio en la app, en la base ni en los tests de producto.
