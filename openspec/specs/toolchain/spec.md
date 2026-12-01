# toolchain Specification

## Purpose
Capability meta sobre las herramientas que chequean, arman y prueban el repo de Grana V3 —compilador, linter, runner de tests— y la versión que usa cada una, con la razón de esa versión. Responde la pregunta "¿con qué se chequea esto, y por qué esa versión?". No cubre dónde vive el código (ver `repo-architecture`) ni cómo se trabaja sobre el repo (ver `project-conventions`).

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
