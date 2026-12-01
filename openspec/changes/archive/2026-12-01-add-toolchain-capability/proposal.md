## Why

Desde la migración a TypeScript 7 (#198) el repo tiene dos compiladores de TypeScript a propósito: TS 7 chequea los tipos y TS 6 queda instalado bajo el nombre `typescript` para las herramientas que lo usan como librería. Esa decisión vive sólo en `AGENTS.md`. Dos versiones de lo mismo es justo lo que alguien "limpia" más adelante, y dejar una sola rompe el lint y el build de web. Una spec se revisa en cada change; una nota en `AGENTS.md` sólo la lee quien edita código (#205).

Para la persona que usa la app no cambia nada: es una regla sobre cómo se chequea el repo.

## What Changes

- Nace la capability `toolchain`: las herramientas que chequean, arman y prueban el repo, y qué versión usa cada una. Arranca con un solo requirement: el chequeo de tipos corre con TS 7, y las herramientas que cargan `typescript` como librería reciben TS 6 hasta que TS 7.1 publique su API y esas herramientas la soporten. Incluye el escenario de cuándo se revisa.
- `project-conventions` suma `toolchain` a su tabla de capabilities meta, como exige su propio requirement cuando nace una capability meta nueva.
- `AGENTS.md` mantiene la nota de los dos compiladores y pasa a apuntar a la spec; las dos listas de capabilities meta de § Modules suman `toolchain`.

Fuera de alcance: llevar a `toolchain` otras reglas de herramientas que hoy viven sólo en `AGENTS.md` (los tests en la zona horaria de Argentina, `pnpm verify` como espejo de CI). La capability les deja lugar, pero cada una es su propia decisión.

## Capabilities

### New Capabilities

- `toolchain`: las herramientas que chequean, arman y prueban el repo — compilador, linter, runner de tests — y la versión que usa cada una. Responde "¿con qué se chequea esto y por qué esa versión?". No cubre dónde vive el código (`repo-architecture`) ni cómo se trabaja sobre el repo (`project-conventions`).

### Modified Capabilities

- `project-conventions`: el requirement "Una capability meta sólo admite requirements cuyo sujeto es el suyo" suma `toolchain` a la tabla de capabilities meta.

## Impact

- Sólo documentación: `openspec/specs/toolchain/spec.md` (nueva), `openspec/specs/project-conventions/spec.md` y `AGENTS.md`.
- Sin cambios de código, dependencias ni configuración.
