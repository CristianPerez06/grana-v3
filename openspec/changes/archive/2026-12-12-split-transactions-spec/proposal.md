## Why

Cada vez que se trabaja en Grana con un agente, la sesión se queda sin contexto muy rápido. La causa principal es que la spec `transactions` pesa 486 KB (154 requisitos, 740 escenarios) y se lee entera en casi todos los cambios: unos 120.000 tokens antes de escribir una línea. Mezcla siete temas distintos —el formulario, la lista, la ficha, los reintegros, las recurrencias— y nada impide que siga creciendo.

Para quien usa la app no cambia nada. Cambia cuánto cuesta trabajar en ella: un cambio en los filtros de Actividad pasa de leer 486 KB a leer unos 95.

## What Changes

- **Se parte `transactions` por tema.** Cada requisito se muda tal cual, con sus escenarios, a la spec de su tema. No se reescribe ninguno. `transactions` conserva solo las reglas del libro (26 requisitos, ~51 KB).
- **Siete specs nuevas**: `activity`, `movement-form`, `movement-detail`, `reimbursements`, `recurring-rules`, `recurring-occurrences` y `account-detail`.
- **Dos requisitos sobre el donut de gastos** pasan a `spending-by-category`, que ya existe.
- **Un chequeo en CI impide que vuelva a pasar**: falla si una spec supera 120 KB o si `AGENTS.md` supera su techo. `cards` y `dashboard` ya están pasadas, así que entran con su tamaño actual como techo: pueden achicarse, no crecer.
- **Dos reglas nuevas de cómo se escribe**: una spec cubre un tema, no un módulo entero; y la fila de un módulo en `AGENTS.md` es una línea, con el detalle en la spec.
- **Cambia cómo se lee una spec**: se listan los títulos de sus requisitos y se leen completos solo los del tema en cuestión. Las búsquedas dejan de mirar los changes archivados salvo que se pregunte por la historia.

Una diferencia con lo conversado: lo de la pantalla de una cuenta (`/accounts/[id]`) iba a `accounts`, pero esa spec ya pesa 97 KB y con esos 27 KB quedaba por encima del techo el mismo día que se estrena. Va a una spec propia, `account-detail`.

**Fuera de alcance** (ticket #249): acortar las filas que ya existen en la tabla de módulos de `AGENTS.md`, y partir `cards` y `dashboard`.

**Orden con otros trabajos**: hay un rediseño de Actividad por proponerse. Este change se mergea primero, y aquel se escribe contra la spec `activity` nueva.

## Capabilities

### New Capabilities

- `activity`: la lista global de movimientos — fila, paginado, encabezado, barra de acciones, filtros, búsqueda, vacíos, rutas (29 requisitos mudados).
- `movement-form`: el alta y la edición de un movimiento en web y nativo (29 requisitos mudados).
- `movement-detail`: la ficha de un movimiento (10 requisitos mudados).
- `reimbursements`: reintegros y cashback, de la declaración a la acreditación (12 requisitos mudados).
- `recurring-rules`: la regla recurrente — crearla, su calendario, cómo termina, el hub, cómo se nombra (22 requisitos mudados).
- `recurring-occurrences`: el vencimiento — generarlo y resolverlo, y la pantalla «Vencimientos por revisar» (16 requisitos mudados).
- `account-detail`: la pantalla de detalle de una cuenta (8 requisitos mudados).

### Modified Capabilities

- `transactions`: salen 128 requisitos hacia las specs de arriba; quedan los 26 de las reglas del libro. Ninguno cambia de texto.
- `spending-by-category`: recibe los 2 requisitos del donut que vivían en `transactions`.
- `project-conventions`: tres reglas nuevas — qué abarca una capability y su techo de tamaño, el techo de `AGENTS.md` y la fila de módulo de una línea, y cómo se lee una spec.

## Impact

- `openspec/specs/`: una spec que se achica, siete que nacen, dos que reciben requisitos.
- `.github/scripts/` + `package.json` + `.github/workflows/ci.yml`: el chequeo nuevo, también dentro de `pnpm verify`.
- `AGENTS.md`: las reglas nuevas y las filas de `transactions` y `recurring-movements` apuntando a las specs nuevas. No se recorta nada más.
- `.claude/skills/grana-lightweight-explore/` y su copia en `.agents/skills/`: el paso de lectura de specs.
- Comentarios de código y docs que nombran «spec `transactions`» para una regla que se mudó (unos 20 archivos): pasan a nombrar la spec nueva.
- Ningún cambio en la app, en la base ni en los tests de producto.
