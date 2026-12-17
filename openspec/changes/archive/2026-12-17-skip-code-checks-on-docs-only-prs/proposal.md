## Why

Hoy todo PR corre los cinco checks de CI, aunque no toque una sola línea de código. Un PR de specs como el #274 espera el build de producción y la suite completa de tests para nada, y lo mismo pasa en local con `pnpm verify` y `/grana-create-pr`. Es tiempo perdido en cada cambio de documentación (issue #275).

## What Changes

- Un PR que **solo** cambia documentación corre únicamente las validaciones de documentación (`OpenSpec validation`). Los otros cuatro checks (`Lint & typecheck`, `Web production build`, `Web tests`, `Monorepo health`) aparecen como salteados y no traban el merge.
- «Solo documentación» significa que **todos** los archivos del PR son: un `.md` en cualquier carpeta, o cualquier archivo dentro de `docs/` o de `openspec/`. Un solo archivo de otro tipo —un `.tsx`, un `.sql`, un `.json`, `package.json`, `pnpm-lock.yaml`, algo en `.github/`— hace correr los cinco checks, aunque el cambio sea un comentario.
- La regla lista lo que es documentación, no lo que es código: un archivo que nadie previó cuenta como código y hace correr todo.
- Los push a `main` corren siempre los cinco checks.
- Si no se puede decidir qué archivos cambiaron (falla la clasificación, no hay base contra la cual comparar, la lista sale vacía), corre todo.
- `pnpm verify` y `/grana-create-pr` siguen la misma regla, leída del mismo lugar que CI, para que lo local no sea más lento ni distinto.

Lo que **no** se hace: no se renombra ni se agrega ningún check requerido, no se toca el ruleset de `main`, y no hay forma de forzar a mano que un PR de código se saltee los checks.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `toolchain`: nuevo requirement sobre qué checks corren según los archivos que cambia un PR, y que CI y lo local leen la misma regla.

## Impact

- `.github/workflows/ci.yml`: un job nuevo que clasifica el PR, y una condición en los cuatro jobs de código.
- `.github/scripts/`: un script nuevo con la regla y sus tests.
- `package.json`: `verify` usa la regla; su `comment:verify` lo explica.
- `.claude/skills/grana-create-pr/SKILL.md` y su copia en `.agents/skills/grana-create-pr/`: las validaciones siguen la regla.
- `.github/pull_request_template.md`: el comentario de las validaciones locales menciona el caso de solo docs.
- `AGENTS.md` § Commands: una línea sobre `pnpm verify` en ramas de solo docs.
