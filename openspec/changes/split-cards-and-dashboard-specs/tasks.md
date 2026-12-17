## 1. Preparación

- [ ] 1.1 Confirmar la rama con `git branch --show-current`: debe ser `chore/249-split-cards-and-dashboard-specs`. Correr `openspec list --json` y confirmar que no hay otro change activo que toque `cards`, `dashboard` o `project-conventions`; si lo hay, frenar y resolver el orden con el usuario.
- [ ] 1.2 Correr `node openspec/changes/split-cards-and-dashboard-specs/build-deltas.mjs --check`. Debe terminar en 0 con «52/52 reqs, 252/252 scen» para `cards` y «25/25 reqs, 144/144 scen» para `dashboard`. Si falla, una spec de origen cambió: corregir `split-map.tsv`, regenerar sin `--check` y volver a verificar.

## 2. Chequeo de tamaño sin excepciones

- [ ] 2.1 En `.github/scripts/check-doc-budgets.mjs`, eliminar `EXCEPTIONS` y su uso, de modo que toda spec se mida contra `SPEC_BUDGET`. Actualizar el comentario de cabecera si menciona las excepciones. Verificar con `rg -n 'EXCEPTIONS|186_000|128_000' .github/scripts/`, que no debe devolver nada.
- [ ] 2.2 En `.github/scripts/check-doc-budgets.test.mjs`, reemplazar los casos de excepción por uno que confirme que una spec con el nombre `cards` por encima de 120.000 bytes falla como cualquier otra. Verificar con `node --test .github/scripts/check-doc-budgets.test.mjs`.

## 3. Archivado (aplica la mudanza)

- [ ] 3.1 Archivar el change para que los deltas se apliquen a las specs maestras: nacen `card-payment`, `card-wallet`, `card-detail`, `dashboard-balance`, `dashboard-spending` y `dashboard-commitments`; `cards` queda con 21 requisitos y `dashboard` con 17. Verificar que ninguna spec maestra contiene secciones `## ADDED/REMOVED/MODIFIED Requirements`.
- [ ] 3.2 Reescribir el `Purpose` de `openspec/specs/cards/spec.md` y de `openspec/specs/dashboard/spec.md` para que describan solo lo que se queda y nombren las specs nuevas (design §4). Verificar que las seis specs nuevas tienen un `Purpose` real (sin `TBD`).
- [ ] 3.3 Verificar el conteo sobre las specs maestras con `grep -c '^### Requirement:'` y `grep -c '^#### Scenario:'`: `cards` + `card-payment` + `card-wallet` + `card-detail` deben dar 52 y 252; `dashboard` + `dashboard-balance` + `dashboard-spending` + `dashboard-commitments` deben dar 25 y 144. Anotar los números en el PR.
- [ ] 3.4 Verificar que en `openspec/specs/project-conventions/spec.md` quedó el requisito «…techo de tamaño único…», que no quedó el viejo, y que no se menciona ninguna excepción (`rg -n 'excepci' openspec/specs/project-conventions/spec.md`, revisando cada resultado).

## 4. Referencias vivas

- [ ] 4.1 Buscar fuera de `openspec/changes/` las citas a `cards` y `dashboard` como spec (`rg -n "spec .?.cards|specs/cards|spec .?.dashboard|specs/dashboard|specs .?.dashboard" apps packages docs .claude .agents .github openspec/specs AGENTS.md`). Buscar también las citas por título de requisito, con cada título mudado del mapa. Para cada cita a una regla mudada, cambiar el nombre de la spec por el de destino según `split-map.tsv`. Verificar repitiendo la búsqueda: las citas que queden deben apuntar a reglas que se quedaron.
- [ ] 4.2 En `AGENTS.md`, quitar de § Reading specs la mención a las excepciones de `cards` y `dashboard` (#249), y agregar a las filas de `cards` y `dashboard` de la tabla de módulos solo los nombres de sus specs nuevas, sin reescribir el resto de la fila. Verificar con `pnpm check:doc-budgets`.
- [ ] 4.3 Si 4.1 tocó algún skill, verificar que `.claude/skills/` y `.agents/skills/` siguen en paridad (`ls` de ambas y `diff` de los archivos tocados).

## 5. Cierre

- [ ] 5.1 Correr `pnpm check:doc-budgets`: debe pasar sin excepciones, con todas las specs por debajo de 120.000 bytes.
- [ ] 5.2 Correr `pnpm openspec:check` y `pnpm check:openspec-workflows`: ambos deben terminar en 0.
- [ ] 5.3 Correr `pnpm verify` completo: debe terminar en 0, incluidos lint y typecheck de los comentarios tocados en 4.1.
