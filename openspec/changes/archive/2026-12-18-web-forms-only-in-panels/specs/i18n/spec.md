## MODIFIED Requirements

### Requirement: Cobertura i18n completa en rutas autenticadas web

Toda ruta bajo `apps/web/app/(app)/**` SHALL renderizar texto exclusivamente vía `next-intl` (`getTranslations` en Server Components, `useTranslations` en Client Components). Ningún string visible al usuario en estas rutas SHALL estar hardcoded en código JSX o en `string` literales de TypeScript que se rendereen al DOM.

Quedan explícitamente cubiertas, sin que esta lista sea taxativa: `accounts/**` (lista, alta, detalle y todos sus componentes), `cards/**` (lista, alta, detalle y todos sus componentes), `transactions/**` (lista, alta, detalle y todos sus componentes). El `<Footer />` y el `<Header />` ya están cubiertos por el requirement de language switcher existente. Esta cobertura SHALL incluir además los componentes compartidos que viven fuera del árbol de rutas pero son consumidos por ellas — en particular `apps/web/lib/transactions/components/**` y `apps/web/lib/recurrences/components/**`.

Toda clave nueva referenciada por `useTranslations`/`getTranslations` SHALL existir tanto en `packages/i18n-messages/src/es.json` como en `packages/i18n-messages/src/en.json`. La paridad SHALL estar enforced en tiempo de compilación por el type `Messages = typeof es` ya exportado por `@grana/i18n-messages`.

Excepciones permitidas (no se consideran "strings hardcoded"):
- Contenido provisto por el usuario (nombres de cuenta, monto, fecha mostrada en formato locale-aware).
- Nombres propios y siglas (`Grana`, `ARS`, `USD`).
- Identificadores técnicos no visibles (clases CSS, atributos `data-*`, `id`).
- Mensajes de log/audit/console no expuestos al usuario.

#### Scenario: Cambiar a inglés traduce la página de cuentas

- **WHEN** un usuario autenticado tiene `NEXT_LOCALE=en` y navega a `/accounts`
- **THEN** la página renderiza el título, el botón de crear, el estado vacío, las secciones (efectivo, bancarias, archivadas) y cada componente de fila en inglés
- **AND** no aparece ningún string en español originado en código (los datos propios del usuario sí pueden estar en cualquier idioma, eso no es responsabilidad del switcher)

#### Scenario: Cambiar a inglés traduce la página de tarjetas

- **WHEN** un usuario autenticado tiene `NEXT_LOCALE=en` y navega a `/cards` o `/cards/<id>`
- **THEN** la página renderiza encabezados, labels, CTAs, copy del card hero, el resumen de límite, las fechas de cierre/vencimiento y los banners en inglés

#### Scenario: Cambiar a inglés traduce la página de movimientos

- **WHEN** un usuario autenticado tiene `NEXT_LOCALE=en` y navega a `/activity` o `/activity/<id>`, o abre el panel de alta de movimiento
- **THEN** la página renderiza encabezados, labels, filtros y CTAs en inglés
- **AND** los componentes compartidos consumidos por la ruta (`MovementFilters`, `GlobalMovementList`, `PendingRecurrencesBlock`, `RecurrenceSuggestionBanner`) también renderean en inglés

#### Scenario: Una clave i18n usada en un componente debe existir en ambos catálogos

- **WHEN** un desarrollador agrega `t('cards.detail.limit_summary.over_limit_warning')` en un componente nuevo
- **AND** la clave existe solo en `es.json`
- **THEN** el build de TS (`pnpm --filter web build`) falla porque el type `Messages = typeof es` no contiene la clave en una rama que el código fuerza
