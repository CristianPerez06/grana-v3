## 1. Preparación

- [x] 1.1 Crear la rama `chore/split-transactions-spec` desde `main` (hoy el trabajo está en `main`; otro agente usa el mismo checkout, avisar antes de cambiar de rama). Verificar con `git branch --show-current`.
- [x] 1.2 Correr `openspec list --json` y confirmar que no hay otro change activo que toque `transactions`. Si lo hay, frenar y resolver el orden con el usuario.
- [x] 1.3 Correr `node openspec/changes/split-transactions-spec/build-deltas.mjs --check`. Debe terminar en 0 con «154/154 reqs, 740/740 scen». Si falla, `transactions` cambió: corregir `split-map.tsv`, regenerar sin `--check` y volver a verificar.

## 2. Chequeo de tamaño

- [x] 2.1 Escribir `.github/scripts/check-doc-budgets.mjs` según design §4 (bytes; 120.000 general; `AGENTS.md` 75.000; excepciones `cards` 186.000 y `dashboard` 128.000; mensaje con archivo, tamaño, techo y qué hacer). Verificar corriéndolo: hoy debe fallar solo por `transactions`.
- [x] 2.2 Escribir `.github/scripts/check-doc-budgets.test.mjs` (`node --test`): spec dentro del techo pasa, spec pasada falla, excepción dentro de su techo pasa, excepción que creció falla, `AGENTS.md` pasado falla. Verificar que los tests pasan.
- [x] 2.3 Agregar `check:doc-budgets` a `package.json` y sumarlo a `verify` junto a los chequeos rápidos; actualizar `comment:verify` si enumera los pasos. Verificar con `pnpm check:doc-budgets`.
- [x] 2.4 Agregar el paso al job `specs` de `.github/workflows/ci.yml`, como paso propio con un comentario de por qué no va dentro de `openspec:check`. Verificar que el YAML es válido y el paso aparece después de `check:openspec-workflows`.

## 3. Reglas y lectura

- [x] 3.1 `AGENTS.md`: agregar la regla de lectura por tema (gana sobre los workflows generados) y la de no buscar en el archivo; en el checklist de archivado, que la fila del módulo es una línea; mencionar `pnpm check:doc-budgets` donde se describe `verify`/CI. Corregir «Specs live in `openspec/specs/<module>/spec.md`» para decir que un módulo puede vivir en varias specs. En las filas `transactions` y `recurring-movements`, solo agregar los nombres de las specs nuevas, sin reescribir el resto. Verificar con `wc -c AGENTS.md` ≤ 75.000.
- [x] 3.2 `grana-lightweight-explore`: cambiar el paso 3 a «listar títulos y leer completos los del tema» y aclarar que el archivo de changes no se consulta salvo por historia. Aplicar el mismo cambio a `.agents/skills/grana-lightweight-explore/`. Verificar con `diff` que las dos copias dicen lo mismo en ese paso. No tocar `grana-deep-explore`.
- [x] 3.3 Crear `.ignore` en la raíz con `openspec/changes/archive/`. Verificar que `rg -l "Requirement" openspec/changes` no devuelve nada del archivo y que `rg --no-ignore` sí.

## 4. Archivado (aplica la mudanza)

- [x] 4.1 Archivar el change para que los deltas se apliquen a las specs maestras: nacen las siete specs nuevas, `spending-by-category` recibe 2 requisitos y `transactions` queda con 26. Verificar que ninguna spec maestra contiene secciones `## ADDED/REMOVED Requirements`.
- [x] 4.2 Reescribir el `Purpose` de `openspec/specs/transactions/spec.md` para que describa solo las reglas del libro y nombre las specs a donde se mudó el resto. Verificar que las siete specs nuevas tienen su `Purpose` real (sin `TBD`).
- [x] 4.3 Verificar el conteo sobre las specs maestras: `grep -c '^### Requirement:'` y `grep -c '^#### Scenario:'` sumados entre `transactions`, `activity`, `movement-form`, `movement-detail`, `reimbursements`, `recurring-rules`, `recurring-occurrences` y `account-detail` deben dar 152 y 734; `spending-by-category` debe tener 8 requisitos (6 + 2). Anotar los números en el PR.
- [x] 4.4 Aplicar las tres reglas nuevas a `openspec/specs/project-conventions/spec.md` si el archivado no lo hizo, y verificar que quedó en la sección plana `## Requirements`.

## 5. Referencias vivas

- [x] 5.1 Buscar fuera de `openspec/changes/` las menciones a la spec `transactions` (`rg -l 'spec .transactions.|specs/transactions'` sobre `apps/`, `packages/`, `docs/`, `.claude/`, `.agents/`, `openspec/specs/`). Para cada una que cite una regla mudada, cambiar el nombre de la spec por el de destino según `split-map.tsv`. Verificar repitiendo la búsqueda: las que queden deben hablar de reglas del libro.
- [x] 5.2 Verificar que `.claude/skills/` y `.agents/skills/` siguen en paridad (`ls` de ambas) después de los cambios en `grana-checkpoint` u otros skills tocados en 5.1.

## 6. Cierre

- [x] 6.1 Correr `pnpm check:doc-budgets`: debe pasar, con `cards` y `dashboard` como únicas excepciones.
- [x] 6.2 Correr `pnpm openspec:check` y `pnpm check:openspec-workflows`: ambos en 0.
- [x] 6.3 Correr `pnpm verify` completo: en 0 (los comentarios de código tocados en 5.1 pasan por lint y typecheck).
- [x] 6.4 Avisar al usuario que la spec `activity` ya existe, para que el rediseño de Actividad se escriba contra ella.
