## 1. AGENTS.md

- [x] 1.1 En § "TypeScript — two compilers, on purpose", agregar una línea que apunte a la spec `toolchain` como fuente normativa, dejando el resto de la nota como está; verificar con `grep -n "toolchain" AGENTS.md`
- [x] 1.2 En § Modules, sumar `toolchain` a las dos listas de capabilities meta (la de "Cross-cutting modules" y la de "Meta capabilities … deliberately have no rows"); verificar que ambas líneas la nombran

## 2. Validación

- [x] 2.1 `npx @fission-ai/openspec@1.13.0 validate add-toolchain-capability --strict` pasa
- [x] 2.2 Verificar el escenario "El chequeo de tipos reporta TypeScript 7": `pnpm --filter web exec tsc -v` y `pnpm --filter mobile exec tsc -v` dicen 7.x

## 3. Archive (en la branch, antes del merge)

- [x] 3.1 Archivar la change: `openspec/specs/toolchain/spec.md` existe con su `Purpose` real (sin `TBD`), y `openspec/specs/project-conventions/spec.md` muestra `toolchain` en la tabla de capabilities meta y en el escenario de "por descarte"
- [x] 3.2 `grep -rE '^## (ADDED|MODIFIED|REMOVED|RENAMED) Requirements' openspec/specs/` no devuelve nada, y `openspec validate --specs --strict` pasa (`pnpm openspec:check` completo puede fallar en local sólo por la carpeta sin commitear `openspec/changes/delete-confirmed-recurrence-movement/`, que no es de esta branch; CI corre el check completo)
