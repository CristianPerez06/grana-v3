# Grana V3

Aplicación de finanzas personales.

## Primeros pasos

### 1. Instalar pnpm

Si no tenés pnpm instalado todavía, elegí una de estas opciones:

- **Rápido (recomendado si tenés Node ≥ 16.13)**:
  ```bash
  corepack enable pnpm
  ```
- **Canónico**: seguir las instrucciones de [pnpm.io/installation](https://pnpm.io/installation).

Verificá que quedó disponible:

```bash
pnpm --version
```

### 2. Instalar dependencias

```bash
pnpm install
```

> **Si ves un warning tipo `[ERR_PNPM_IGNORED_BUILDS]`** mencionando paquetes como `@parcel/watcher` o `@swc/core`, no es un error: pnpm pide tu autorización explícita para correr los build scripts de esas dependencias (es una protección contra paquetes maliciosos). En este repo ya dejamos preaprobados los paquetes seguros en la sección `pnpm.onlyBuiltDependencies` de `package.json`, así que normalmente no debería aparecer. Si igual aparece (por ejemplo después de agregar una dependencia nueva), corré:
>
> ```bash
> pnpm approve-builds
> ```
>
> Te va a abrir un menú interactivo: con la barra espaciadora seleccionás los paquetes a aprobar y con Enter confirmás. Para los paquetes que ya están en el proyecto (`@parcel/watcher`, `@swc/core`) es seguro aprobarlos.

### 3. Configurar variables de entorno

Copia los archivos de ejemplo y completá las direcciones de la rama `production` de Neon (hoy todo el trabajo va contra esa rama):

```bash
cp apps/web/.env.example apps/web/.env
cp apps/mobile/.env.example apps/mobile/.env
```

> Next.js carga el `.env` desde el cwd de la app, por eso vive en `apps/web/`, no en la raíz del repo.

Qué es cada variable y de dónde sale está en [`NEON_SETUP.md`](./NEON_SETUP.md) § 2. Ninguna es una cadena de conexión a la base.

### 4. La base

Grana usa una base online en Neon, sin instancia local. La rama `production` ya existe, así que no hay nada que hacer: tu cuenta se crea registrándote en la app. Para armar una rama desde cero, seguí [`NEON_SETUP.md`](./NEON_SETUP.md) § 3.

### 5. Ejecutar la aplicación

```bash
pnpm dev
```

La app estará disponible en [http://localhost:3000](http://localhost:3000).

### 6. (Opcional) Instalar el CLI de OpenSpec

El repo está configurado para usar [OpenSpec](https://github.com/Fission-AI/OpenSpec) como flujo de spec-driven development. Los skills y slash commands ya vienen versionados en `.claude/` (Claude Code) y `.agents/` (Codex), pero el CLI se instala aparte:

```bash
pnpm add -g @fission-ai/openspec
```

Una vez instalado, dentro de Claude Code podés usar:

- `/grana-lightweight-explore` — pensar / refinar una idea antes de proponerla: corto y sin escribir nada
- `/grana-deep-explore` — el `/opsx:explore` original de OpenSpec, palabra por palabra: largo, con diagramas, y puede escribir artefactos de OpenSpec si le decís que sí
- `/opsx:propose "<idea>"` — crear una nueva propuesta de cambio
- `/opsx:apply` — implementar las tasks de un cambio
- `/opsx:update` — revisar los artefactos de un cambio ya propuesto
- `/opsx:sync` — bajar las deltas del cambio a las specs maestras
- `/opsx:archive` — archivar un cambio ya completado

Las propuestas viven en `openspec/changes/` y las specs en `openspec/specs/`.

## Scripts disponibles

Los comandos sin sufijo apuntan a `apps/web`. Para mobile usá los sufijos `:mobile` o `pnpm --filter mobile <script>`.

| Script                    | Descripción                                                   |
| ------------------------- | ------------------------------------------------------------- |
| `pnpm dev`                | Inicia el servidor de desarrollo de web                       |
| `pnpm build`              | Compila la app web para producción                            |
| `pnpm start`              | Ejecuta la build de producción de web                         |
| `pnpm lint`               | Ejecuta ESLint sobre `apps/web`                               |
| `pnpm typecheck`          | Type-check de `apps/web`                                      |
| `pnpm test`               | Tests (Vitest) de `apps/web`                                  |
| `pnpm storybook`          | Levanta Storybook en el puerto 6006 (web)                     |
| `pnpm dev:mobile`         | Inicia Expo dev server                                        |
| `pnpm lint:mobile`        | Lint de `apps/mobile`                                         |
| `pnpm typecheck:mobile`   | Type-check de `apps/mobile`                                   |
| `pnpm eas:android`        | Build de Android con EAS (remoto)                             |
| `pnpm eas:ios`            | Build de iOS con EAS (remoto)                                 |
| `pnpm openspec:check`     | Valida que ningún spec maestro tenga `Purpose: TBD` residual  |
| `pnpm check:openspec-workflows` | Valida que los workflows generados por OpenSpec sigan siendo cinco |
| `pnpm check:duplicate-deps` | Falla si `react` o `react-native` quedaron duplicados en el workspace |
| `pnpm check:test-timezone` | Falla si algún script `test` no corre en la zona horaria financiera |
| `pnpm verify`             | Todo lo que corre CI y se puede correr local, en un comando  |

## Convenciones

- **Componentes reusables** viven en `apps/web/components/ui/` con su Storybook story al lado. Antes de inventar un wrapper compuesto, ver si se puede componer con los primitivos existentes.
- **Estilos**: solo Tailwind v4, usando los tokens semánticos del tema (`bg-background`, `text-foreground`, `text-destructive`, etc.). Los tokens viven en `packages/ui-tokens/src/theme.css` y `apps/web/app/globals.css` los importa. Nada de `bg-zinc-*`/`text-gray-*` directos — rompen el dark mode.
- **i18n**: la app usa [`next-intl`](https://next-intl.dev) con cookie `NEXT_LOCALE` (sin segmento `[locale]` en la URL). Los locales soportados están en `apps/web/lib/i18n/config.ts`; los catálogos en `packages/i18n-messages/src/<locale>.json` (consumidos vía `@grana/i18n-messages`). El switcher vive en el footer.
- **Validación**: schemas Yup y helpers cross-platform viven en `packages/validation/src/` (paquete `@grana/validation`), compartidos entre los forms (`react-hook-form` + `yupResolver`) y los server actions (`validateActionInput`). El bridge React/`next-intl` (`setup-yup-locale.tsx`) se queda en `apps/web/lib/validation/` porque depende del runtime de next-intl.
- **Cliente de datos y sign-in**: el paquete `@grana/backend` (`packages/backend/`) arma el cliente de la API de datos de Neon, tiene el tipo `Database` y las operaciones de cuenta que comparten web y nativo. Lo propio de cada app vive en `apps/web/lib/backend/` (cookies de sesión, cliente de navegador y de servidor) y en `apps/mobile/lib/backend.ts`.
- **Server actions de auth** devuelven `ActionResult<T> = { ok: true } | { ok: false, fieldErrors?, formError? }`. Los errores se muestran en la ruta con estado local, no por querystring.

---

## Estructura del proyecto

El repo es un **monorepo pnpm** con dos apps: web (`apps/web`, Next.js App Router) y mobile (`apps/mobile`, Expo). Comparten datos en Neon y código vía los paquetes `packages/*`.

```
grana-v3/
├── apps/
│   ├── web/                       # Next.js App Router
│   │   ├── app/                   # rutas, layouts, server actions
│   │   ├── components/            # primitivos UI (HTML) + features web
│   │   ├── lib/                   # código específico de web (sesión y cliente de datos, i18n runtime, etc.)
│   │   ├── .storybook/
│   │   ├── public/                # activos estáticos
│   │   ├── .env / .env.example    # vars de entorno (Next las lee desde el cwd de la app)
│   │   ├── next.config.ts         # config de Next (los @grana/* no se registran acá: ver AGENTS.md)
│   │   └── tsconfig.json          # extiende `../../tsconfig.base.json`
│   └── mobile/                    # Expo (React Native) — espejo funcional del web
│       ├── app/                   # rutas Expo Router
│       ├── components/            # primitivos UI (RN) + features mobile
│       ├── lib/                   # código específico de mobile (sesión y cliente de datos, i18n RN)
│       └── app.json               # config de Expo
├── packages/
│   ├── validation/                # @grana/validation — schemas Yup + helpers (cross-platform)
│   ├── i18n-messages/             # @grana/i18n-messages — catálogos JSON
│   ├── backend/                   # @grana/backend — cliente de la API de datos, tipo Database y operaciones de cuenta
│   ├── ui-tokens/                 # @grana/ui-tokens — design tokens (CSS variables, web + mobile)
│   └── dashboard/                 # @grana/dashboard — queries + agregaciones del dashboard
├── database/                      # migraciones SQL, validate_schema.sql y scripts (backend, no es una app)
├── openspec/                      # workflow spec-driven
├── AGENTS.md                      # instrucciones canónicas para LLMs (Claude Code, Codex, Cursor, …)
├── CLAUDE.md                      # stub que apunta a AGENTS.md (compat con tooling que carga CLAUDE.md)
├── NEON_SETUP.md
├── README.md
├── package.json                   # orquestador con scripts para web y mobile
├── pnpm-workspace.yaml            # declara `apps/*` y `packages/*`
├── tsconfig.base.json             # base TS que extienden las apps y los paquetes
└── .npmrc                         # hoist patterns necesarios para eslint-config-next
```

Reglas rápidas:
- Código específico de una plataforma vive en `apps/<name>/`.
- Código reutilizable entre apps **y sin deps de plataforma** vive en `packages/<name>/`.
- La raíz **no tiene código de producto**.
- Política web↔mobile: dos implementaciones nativas paralelas con API idéntica (ver `AGENTS.md` → "Web ↔ Mobile policy"). No se comparte JSX entre web y React Native.

## Deploy en Vercel

Por ser monorepo, Vercel necesita saber qué subdirectorio buildear. En el dashboard del proyecto → **Settings → Build & Development Settings → Root Directory**, setear `apps/web`. Las env vars del proyecto son las de `NEON_SETUP.md` § 2, con las direcciones de la rama `production` de Neon, más las del escaneo de tickets. Vercel detecta el `pnpm-workspace.yaml` en la raíz y corre `pnpm install` desde ahí.

> Acción única por entorno: hay que cambiarlo **antes** del primer push post-migración para evitar un build rojo. Sin Root Directory ajustado, Vercel buildea la raíz y no encuentra Next.

## Stack tecnológico

- [Next.js 16](https://nextjs.org) (App Router)
- [React 19](https://react.dev)
- [TypeScript](https://www.typescriptlang.org) (modo estricto)
- [Tailwind CSS v4](https://tailwindcss.com)
- [Neon](https://neon.tech) — base Postgres, sign-in (Neon Auth) y API de datos (ver [`NEON_SETUP.md`](./NEON_SETUP.md))
- [pnpm](https://pnpm.io) — gestor de paquetes
- [OpenSpec](https://github.com/Fission-AI/OpenSpec) — spec-driven development asistido por IA
