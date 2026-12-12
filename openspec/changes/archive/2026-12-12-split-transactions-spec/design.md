## Context

Ver `proposal.md` para el motivo. Lo que condiciona el cómo:

- OpenSpec no tiene una operación «mover un requisito a otra capability». Una mudanza se expresa como `REMOVED` en el origen y `ADDED` en el destino.
- Son 128 requisitos y ~435 KB de texto que cambian de archivo. Copiarlos a mano es justo el trabajo donde se pierde un escenario sin que nadie lo note.
- Los archivos `openspec-*` y `/opsx:*` son generados: `openspec update` los reescribe. El de propose pide leer cada spec relevante entera.
- `grana-deep-explore` es, por decisión previa, una copia palabra por palabra del explore generado.
- Hay otro agente trabajando en el mismo checkout (`docs/design/activity-redesign/`), por proponer un rediseño de Actividad.

## Goals / Non-Goals

**Goals:**

- Que ningún requisito cambie una letra ni se pierda al mudarse, y que eso se pueda comprobar con un comando.
- Que el techo de tamaño lo haga cumplir CI, no la memoria de nadie.

**Non-Goals:**

- Mejorar, fusionar o corregir requisitos al pasar. Lo que se vea mal va a `findings.md`.
- Tocar `openspec/changes/archive/`.

## Decisions

### 1. El mapa es la decisión; los deltas se generan

`split-map.tsv` dice a qué capability va cada uno de los 154 requisitos, por su número de orden en la spec actual. `build-deltas.mjs` lee ese mapa y la spec maestra y escribe los deltas de la mudanza, copiando cada bloque byte por byte. Los deltas no se editan a mano.

`node build-deltas.mjs --check` no escribe nada: falla si los deltas en disco ya no coinciden con la spec maestra más el mapa, o si los totales no dan 154 requisitos y 740 escenarios. Es la verificación de «no se perdió nada».

El único delta escrito a mano es `specs/project-conventions/spec.md`; el script no lo toca.

Por qué: el riesgo de este change no es de diseño, es de transcripción. Un script que copia y cuenta lo elimina; una revisión humana de 435 KB no.

### 2. La mudanza es `REMOVED` + `ADDED`, y el archivado la aplica solo

Cada requisito mudado figura como `REMOVED` en `transactions` (con el destino en `Reason` y `Migration`) y como `ADDED`, completo, en su spec nueva. Así `openspec validate` lo acepta y el archivado arma las specs maestras nuevas a partir de los deltas, sin un segundo copiado.

Después del archivado, `--check` ya no sirve (la spec de origen cambió). La comprobación final es contar sobre las specs maestras: `transactions` más las siete specs nuevas suman 152 requisitos y 734 escenarios, y `spending-by-category` pasa de 6 a 8 requisitos (los 2 y 6 escenarios restantes). La tarea 4.3 lo deja escrito como comando.

### 3. La pantalla de una cuenta va a `account-detail`, no a `accounts`

`accounts` pesa 97 KB. Sumarle los 27 KB de `/accounts/[id]` la dejaba en ~124 KB: por encima del techo de 120 KB que este mismo change estrena. Una spec propia respeta además la regla nueva: una capability es una superficie.

### 4. Un solo chequeo para specs y `AGENTS.md`

`.github/scripts/check-doc-budgets.mjs`, con su test (`node --test`), siguiendo a `check-openspec-workflows.mjs`: sin dependencias, lee el árbol de trabajo. Mide **bytes**, no caracteres ni líneas — es lo que `wc -c` muestra y lo que se aproxima al costo en tokens. Los techos son constantes en el script: 120.000 general, 75.000 para `AGENTS.md`, y la lista de excepciones (`cards` 186.000, `dashboard` 128.000).

Comando `pnpm check:doc-budgets`, primero en la cadena de `pnpm verify` junto a los que responden en milisegundos, y paso propio en el job `specs` de CI — no un eslabón de `openspec:check`, por la misma razón que `check:openspec-workflows`: un check rojo tiene que decir cuál de las reglas falló.

`AGENTS.md` pesa hoy 71.379 bytes y este change le suma las reglas nuevas (~2 KB). El techo de 75.000 deja ese margen y nada más.

### 5. La regla de lectura vive en `AGENTS.md` y en `grana-lightweight-explore`; lo generado y `grana-deep-explore` no se tocan

- `AGENTS.md` gana una regla corta, junto a las de OpenSpec: listar los requisitos y leer completos los del tema, que gana sobre lo que digan los workflows generados. Es el mismo mecanismo que ya usa § Talking to the user.
- `grana-lightweight-explore` cambia su paso 3 (hoy: «read every relevant one **in full**»), y su copia en `.agents/skills/`.
- `grana-deep-explore` queda igual: existe para ser el texto original, y se usa solo cuando se lo pide por nombre.

Para listar títulos: `grep -n '^### Requirement:' openspec/specs/<capability>/spec.md`, y leer por rango de líneas. No hace falta herramienta nueva.

### 6. El archivo de changes queda fuera de las búsquedas con un `.ignore` en la raíz

Un archivo `.ignore` con `openspec/changes/archive/` hace que ripgrep —lo que usan las búsquedas de los agentes— lo saltee por defecto. No se usa `.gitignore`: el archivo sigue versionado. La regla escrita en `AGENTS.md` cubre a cualquier herramienta que no respete `.ignore`, y dice cómo buscar en la historia cuando hace falta (`rg --no-ignore`, o pasar el archivo puntual).

## Risks / Trade-offs

- **`transactions` cambia antes de aplicar** (por ejemplo, el rediseño de Actividad se mergea primero) → los números del mapa dejan de corresponder. `--check` lo detecta; se corrige el mapa y se regenera. Por eso este change va primero y conviene aplicarlo pronto.
- **Comentarios de código que citan «spec `transactions`»** quedan apuntando a un requisito que ya no está ahí → la tarea 5 los recorre; son unos 20 archivos y solo cambia el nombre de la spec en el comentario.
- **Otras specs citan requisitos de `transactions` por nombre** (`cards`, `web-data-access`, `accounts`) → misma tarea: se actualiza la cita, no la regla.
- **`.ignore` también afecta la búsqueda del editor** de quien lo tenga configurado para respetarlo → buscar en el archivo pide desactivar los ignore files en esa búsqueda. Es el comportamiento buscado, pero es un cambio para la persona, no solo para los agentes.
- **`activity` nace en 95 KB, cerca del techo** → el rediseño de Actividad probablemente la haga crecer; si pasa de 120 KB, el chequeo va a pedir partirla (filtros y búsqueda son el candidato natural). Es el chequeo funcionando, no un defecto de este corte.
- **El `Purpose` de `transactions`** hoy describe los siete temas → se reescribe a mano en la spec maestra al archivar, y es el único texto de esa spec que cambia.

## Migration Plan

Todo ocurre en una rama y entra a `main` en un commit. No hay nada que desplegar ni base que tocar. Volver atrás es revertir ese commit.
