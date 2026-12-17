## Context

`ci.yml` tiene cinco jobs independientes que corren en paralelo en cada PR a `main` y en cada push a `main`. El ruleset de `main` exige los cinco por nombre (`Lint & typecheck`, `Web production build`, `Web tests`, `Monorepo health (lockfile + peer dep dedup)`, `OpenSpec validation`). Los comentarios de `web-test` y `monorepo-health` ya avisan que renombrar un check requerido deja al PR trabado esperando un check que nunca llega.

`.github/scripts/check-unarchived-change.mjs` ya resuelve el problema de "qué archivos cambió esta rama". Exporta `resolveBase` (acepta `GITHUB_BASE_REF`, una ref completa o nada, y prueba `origin/<base>`) y `changedPaths`, que junta el diff de tres puntos contra la base más `git status` (modificados y sin trackear). Corre sin dependencias instaladas.

La regla de qué cuenta como documentación está fijada en la spec (`specs/toolchain/spec.md`).

## Goals / Non-Goals

**Goals:**
- Que la regla viva en un solo archivo, con tests, y que CI y lo local la lean de ahí.
- Que cualquier falla en la clasificación termine corriendo todo, nunca salteando.

**Non-Goals:**
- Saltear checks de forma más fina (por ejemplo, que un cambio solo en `apps/mobile` no corra el build de web). Es otra regla y otro change.
- Tocar el ruleset de `main` o los nombres de los checks.

## Decisions

**1. Un script nuevo, `.github/scripts/docs-only.mjs`, con la regla.**
Exporta una función pura `isDocsOnly(paths)` (lista vacía → `false`) y, ejecutado directamente, sale con código `0` si el cambio es de solo documentación y con código distinto de `0` en cualquier otro caso, incluido no encontrar base o un error. Reusa `resolveBase` importándolo de `check-unarchived-change.mjs`. La lista de archivos NO sale de `changedPaths`: ese diff junta un archivo movido en su destino, así que mover `apps/web/x.ts` a `docs/x.ts` se leería como un cambio de solo documentación. El script arma su propia lista con `--no-renames` y cuenta las dos puntas de cada movimiento. Se le escribe `docs-only.test.mjs` con `node --test`, igual que los demás scripts de esa carpeta.
Usar el código de salida como respuesta hace que el modo de falla sea el seguro: cualquier cosa que no sea un "sí" explícito se lee como "hay código".

**2. En CI, un job `changes` que corre primero, y los cuatro jobs de código dependen de él.**
`changes` hace checkout con `fetch-depth: 0` (lo necesita el diff de tres puntos), instala solo Node, sin `pnpm install`, y publica `docs_only=true` solamente si el evento es `pull_request` **y** el script salió con `0`. En cualquier otro caso publica `false`. El step en sí no falla.
Cada job de código lleva `needs: changes` y `if: ${{ !cancelled() && needs.changes.outputs.docs_only != 'true' }}`.
El `!cancelled()` es la parte importante: sin él, si `changes` falla, GitHub saltea los jobs que dependen de él, y un job salteado cuenta como aprobado para un check requerido. Un PR con código quedaría mergeable sin haber corrido nada. Con `!cancelled()`, un `changes` caído deja la salida vacía, la condición da verdadero y corre todo.
`specs` no depende de `changes` y corre siempre.
Se descartó `paths-ignore` a nivel workflow: si el workflow no corre, los checks requeridos nunca se reportan y el PR queda trabado (issue #275).
Costo aceptado: los jobs de código arrancan unos segundos más tarde, lo que tarda `changes`.

**3. `pnpm verify` se parte en `verify:docs` y `verify:code`.**
- `verify:docs`: los chequeos del job `specs` (`check:openspec-workflows`, `check:doc-budgets`, `check:unarchived`, `openspec:check`).
- `verify:code`: los de los otros cuatro jobs (`check:test-timezone`, `check:duplicate-deps`, lint, typecheck, test y build).
- `verify` corre `verify:docs` y después, si el script dice "solo documentación", imprime una línea diciendo que saltea los chequeos de código y por qué; si no, corre `verify:code`.

Así lo local reproduce exactamente lo que corre CI para la misma rama. `pnpm verify:code` sigue disponible para correr todo a mano. Eso no contradice la spec: forzar *más* chequeos está permitido, saltearlos no. El orden cambia apenas: `check:test-timezone` y `check:duplicate-deps` pasan a correr después de `openspec:check`, y siguen antes de lint.

**4. `/grana-create-pr` corre `pnpm verify` en vez de la lista de comandos sueltos.**
La lista del skill ya estaba desalineada de `verify` (no incluía `check:doc-budgets`, `check:unarchived` ni `check:openspec-workflows`). Si la rama es de solo documentación, el skill tilda `pnpm verify pasa` y saca del checklist del PR las líneas de lint, typecheck, tests y build, igual que hoy saca las de dependencias cuando no se tocaron. No las tilda, porque no corrieron.

## Risks / Trade-offs

- [Que un check salteado no cuente como aprobado en el ruleset de `main`] → La documentación de GitHub dice que sí cuenta. Solo se puede confirmar después del merge: cualquier PR a `main` armado antes arrastra el `ci.yml` nuevo y corre todo. Se confirma con el primer PR de solo documentación. Si quedara trabado, se revierte el commit de este change y se vuelve al comportamiento de hoy.
- [Un archivo de `docs/` u `openspec/` que algún test o build lea como entrada] → Hoy solo los scripts del job `specs` leen esos archivos, y ese job corre siempre. Si en el futuro un test de código leyera algo de ahí, la regla tendría que cambiar. Lo deja escrito el comentario del script.
- [Un PR de solo docs que rompa algo que solo atrapa un check de código] → No existe hoy por lo anterior. Además, el push a `main` corre todo, así que lo atraparía igual después del merge.
