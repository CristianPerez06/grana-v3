# toolchain Specification

## Purpose
Capability meta sobre las herramientas que chequean, arman y prueban el repo de Grana V3 —compilador, linter, runner de tests— la versión que usa cada una, con la razón de esa versión, y qué chequeos corren según los archivos que cambia un pull request. Responde la pregunta "¿con qué se chequea esto, y por qué esa versión?". No cubre dónde vive el código (ver `repo-architecture`) ni cómo se trabaja sobre el repo (ver `project-conventions`).

## Requirements

### Requirement: El chequeo de tipos corre con TypeScript 7 y las herramientas que cargan TypeScript como librería reciben TypeScript 6

El repo SHALL tener dos compiladores de TypeScript instalados a propósito en cada workspace que chequea tipos, cada uno con un rol distinto:

- **El chequeo de tipos** —el que corren `pnpm typecheck`, `pnpm typecheck:mobile` y CI— SHALL correr con TypeScript 7, el compilador nativo. Es el que da los errores de tipos del repo.
- **Las herramientas que cargan TypeScript como librería** —el parser de ESLint, el chequeo de tipos propio del build de web, la documentación de props de Storybook y el cargador de configuración de Expo— SHALL recibir TypeScript 6 cuando piden el paquete `typescript`.

La razón es que TypeScript 7.0 no publica API de JavaScript, y esas herramientas la necesitan. Dejar una sola versión SHALL considerarse una regresión, no una limpieza: con sólo TS 7 se rompen el lint y el build de web; con sólo TS 6 se pierde la velocidad del chequeo de tipos, que fue el motivo del cambio.

Esta convivencia SHALL ser transitoria y tiene una condición de salida explícita: cuando TypeScript 7.1 publique su nueva API **y** las herramientas listadas arriba la soporten, el segundo compilador SHALL quitarse, el paquete `typescript` SHALL pasar a ser TypeScript 7, y este requirement SHALL actualizarse en la misma change.

#### Scenario: El chequeo de tipos reporta TypeScript 7

- **WHEN** un colaborador corre `pnpm typecheck` o `pnpm typecheck:mobile`, o CI corre su chequeo de tipos
- **THEN** el compilador que chequea es TypeScript 7

#### Scenario: El lint y el build de web usan TypeScript 6

- **WHEN** el parser de ESLint o el build de web cargan el paquete `typescript`
- **THEN** reciben TypeScript 6
- **AND** `pnpm lint`, `pnpm lint:mobile` y `pnpm build` pasan

#### Scenario: Un colaborador intenta dejar una sola versión de TypeScript

- **WHEN** un colaborador propone quitar uno de los dos compiladores antes de que se cumpla la condición de salida
- **THEN** el cambio se rechaza, porque rompe el lint y el build de web o vuelve lento el chequeo de tipos
- **AND** los dos compiladores siguen instalados

#### Scenario: Sale TypeScript 7.1 y las herramientas lo soportan

- **WHEN** TypeScript 7.1 publicó su nueva API y el parser de ESLint, el build de web, Storybook y el cargador de configuración de Expo la soportan
- **THEN** una change quita el segundo compilador y el paquete `typescript` pasa a ser TypeScript 7
- **AND** esa misma change actualiza este requirement

### Requirement: Un cambio que solo toca documentación corre solo los chequeos de documentación

Un cambio SHALL considerarse **de solo documentación** cuando **todos** los archivos que cambia son documentación. Un archivo es documentación cuando cumple al menos una de estas condiciones:

- su nombre termina en `.md`, en cualquier carpeta del repo;
- está dentro de `docs/`;
- está dentro de `openspec/`.

Cualquier otro archivo SHALL contar como código, sin excepción por tipo de cambio: un comentario en un `.tsx`, una migración `.sql`, un `.json` de textos de la app, `package.json`, `pnpm-lock.yaml` o cualquier archivo de `.github/` hacen que el cambio NO sea de solo documentación. La regla SHALL listar lo que es documentación y NO lo que es código, para que un tipo de archivo que nadie previó caiga del lado de correr todo.

En un pull request dirigido a `main` que sea de solo documentación, CI SHALL correr el check `OpenSpec validation` y SHALL saltear los otros cuatro checks requeridos (`Lint & typecheck`, `Web production build`, `Web tests`, `Monorepo health (lockfile + peer dep dedup)`). Los checks salteados SHALL seguir reportándose con su mismo nombre, de modo que el pull request se pueda mergear sin cambiar la protección de `main`. En cualquier otro pull request, CI SHALL correr los cinco checks.

Un push a `main` SHALL correr siempre los cinco checks, sin mirar qué archivos cambió.

Cuando no se puede determinar con certeza que el cambio es de solo documentación —la clasificación falla, no hay una base contra la cual comparar, o la lista de archivos cambiados sale vacía— SHALL correr todo. No SHALL existir una forma manual de hacer que un cambio con código se saltee los chequeos de código.

La regla SHALL escribirse en un solo lugar del repo, y CI, `pnpm verify` y `/grana-create-pr` SHALL leerla de ahí, de modo que lo que corre en local para un cambio sea lo mismo que correría CI. En local, los archivos cambiados SHALL incluir los commits de la rama respecto de `main` y también los archivos modificados o nuevos todavía sin commitear.

#### Scenario: Un PR que solo toca specs saltea los checks de código

- **WHEN** un pull request a `main` cambia únicamente `openspec/specs/cards/spec.md` y `AGENTS.md`
- **THEN** corre `OpenSpec validation`
- **AND** `Lint & typecheck`, `Web production build`, `Web tests` y `Monorepo health (lockfile + peer dep dedup)` se reportan como salteados
- **AND** el pull request se puede mergear

#### Scenario: Un diseño HTML de docs/ cuenta como documentación

- **WHEN** un pull request a `main` cambia únicamente un archivo `.html` dentro de `docs/design/`
- **THEN** el cambio es de solo documentación y se saltean los cuatro checks de código

#### Scenario: Una spec junto a un archivo de código corre todo

- **WHEN** un pull request a `main` cambia una spec y un archivo `.tsx`, aunque en el `.tsx` solo cambie un comentario
- **THEN** corren los cinco checks

#### Scenario: Un cambio en CI o en dependencias corre todo

- **WHEN** un pull request a `main` cambia `.github/workflows/ci.yml` o `pnpm-lock.yaml`, aunque el resto sean archivos `.md`
- **THEN** corren los cinco checks

#### Scenario: Un push a main corre todo

- **WHEN** se pushea un commit a `main` que solo cambia archivos `.md`
- **THEN** corren los cinco checks

#### Scenario: Si la clasificación falla, corre todo

- **WHEN** el paso que decide si el cambio es de solo documentación falla o no encuentra una base contra la cual comparar
- **THEN** corren los cinco checks
- **AND** ninguno de los cuatro checks de código se reporta como salteado

#### Scenario: pnpm verify en una rama de solo documentación

- **WHEN** un colaborador corre `pnpm verify` en una rama cuyos commits y archivos sin commitear respecto de `main` son todos documentación
- **THEN** corren los chequeos de documentación
- **AND** no corren lint, typecheck, tests ni el build, y el comando lo dice en su salida

#### Scenario: pnpm verify con un archivo de código sin commitear

- **WHEN** la rama solo tiene commits de documentación, pero hay un `.ts` modificado sin commitear
- **THEN** `pnpm verify` corre todo
