## 1. La regla

- [x] 1.1 Crear `.github/scripts/docs-only.mjs`: `isDocsOnly(paths)` pura (`.md` en cualquier carpeta, todo lo de `docs/` y `openspec/`; lista vacía → `false`) y, ejecutado directamente, sale con `0` solo si el cambio es de solo documentación. Reusa `resolveBase` de `check-unarchived-change.mjs`; la lista de archivos la arma él mismo, para que un archivo movido cuente con su ubicación vieja y la nueva. El comentario de cabecera explica por qué se lista lo que es documentación y no lo que es código, y que la regla supone que ningún test de código lee archivos de `docs/` u `openspec/`. Verificar: corrido en una copia temporal con solo un `.md` cambiado sale con `0`, y con un `.ts` agregado sale con `1`.
- [x] 1.2 Crear `.github/scripts/docs-only.test.mjs` con `node --test`: un caso por scenario de la spec (specs + `AGENTS.md`; `.html` en `docs/design/`; spec + `.tsx`; `ci.yml`; `pnpm-lock.yaml`; `package.json`; un `.json` de `packages/i18n-messages/`; lista vacía) y un caso para un `.md` en `.claude/skills/`. Verificar: `node --test .github/scripts/docs-only.test.mjs` pasa.
- [x] 1.3 Agregar `check:docs-only` en `package.json`, con la forma de los otros `check:*` (`node --test … && node …`). Verificar: `pnpm check:docs-only` corre los tests y después la clasificación.

## 2. CI

- [x] 2.1 En `ci.yml`, agregar el job `changes`: checkout con `fetch-depth: 0`, Node sin `pnpm install`, publica `docs_only=true` solo si el evento es `pull_request` y el script salió con `0`, y `false` en cualquier otro caso, sin que el step falle. Verificar: el YAML parsea (`node -e` con el parser que ya esté en el repo, o `actionlint` si está disponible).
- [x] 2.2 Agregar a `quality`, `web-build`, `web-test` y `monorepo-health` `needs: changes` y `if: ${{ !cancelled() && needs.changes.outputs.docs_only != 'true' }}`, sin tocar ningún `name:`. Actualizar el comentario de cabecera del workflow. Verificar: `git diff` muestra los cuatro `name:` intactos.

## 3. Local

- [x] 3.1 Partir `verify` en `verify:docs` y `verify:code` según design.md § 3, y que `verify` imprima por qué saltea los chequeos de código cuando lo hace. Actualizar `comment:verify`. Verificar: `pnpm verify` en esta rama, antes de tocar código, saltea lint/typecheck/test/build; con un `.ts` modificado sin commitear, corre todo.
- [x] 3.2 Cambiar § Validations de `.claude/skills/grana-create-pr/SKILL.md` para que corra `pnpm verify` y, en una rama de solo docs, saque del checklist las líneas de lint, typecheck, tests y build. Copiar el mismo cambio a `.agents/skills/grana-create-pr/SKILL.md`. Verificar: `diff` entre las dos copias no muestra diferencias en esa sección.
- [x] 3.3 En `.github/pull_request_template.md`, sumar al comentario de "Validaciones locales" que en un PR de solo docs CI saltea cuatro checks y `pnpm verify` también. Verificar con una lectura del archivo.
- [x] 3.4 En `AGENTS.md` § Commands, una línea: en una rama de solo docs `pnpm verify` saltea los chequeos de código (regla en spec `toolchain`), y `pnpm verify:code` corre todo. Verificar: `pnpm check:doc-budgets` pasa.

## 4. Comprobación de punta a punta

- [ ] 4.1 Con el PR de este change abierto (toca código, así que deben correr los cinco checks), confirmar en GitHub que corrieron los cinco.
- [x] 4.2 `pnpm verify` pasa en la rama del change.
- [ ] 4.3 Dejar escrito en la descripción del PR el paso que solo se puede hacer **después** del merge: abrir un PR a `main` que solo toque un `.md` y confirmar que corre `OpenSpec validation`, que los otros cuatro aparecen como salteados y que GitHub lo muestra mergeable. Antes del merge no se puede probar: un PR a `main` que salga de esta rama arrastra el `ci.yml` nuevo, que es código, y corre todo. Verificar: la descripción del PR tiene ese paso.
