## ADDED Requirements

### Requirement: Las rutas hijas bajo (app) muestran un «Volver» con label hacia su padre (web)

Toda ruta hija de una section bajo `apps/web/app/(app)/<section>/**` (es decir, cualquier path distinto a la section root) SHALL mostrar arriba de todo un «Volver» hacia la pantalla de la que cuelga. Lo que esta regla fija es lo que la persona ve y hace, no qué componente lo dibuja:

- El «Volver» SHALL ser un link con una flecha hacia la izquierda **y un texto visible** que nombra el destino (la sección, la tarjeta, la cuenta o el resumen al que vuelve). NO SHALL ser un ícono solo, sin texto.
- El destino SHALL ser determinístico: un `href` al padre (o al origen declarado en la URL, como el `?from=` del detalle de un movimiento), nunca `history.back()`, para que un deep link vuelva al mismo lugar que una navegación desde la app.
- SHALL implementarse con `next/link`.
- SHALL estar visible desde el primer paint, sin esperar datos (chrome siempre visible, capability `route-loading-and-errors`).

La forma por defecto es la de `PageHeader` con `backLink={{ href, label }}`: `← {label}` en texto chico y apagado, arriba del título. Toda ruta hija cuyo encabezado es un título de página SHOULD usarla.

Hoy conviven otras dos formas, que esta regla admite porque su pantalla no tiene un título de página sino otro encabezado:

- **Fichas con encabezado propio** (el detalle de una cuenta y el de una tarjeta): el «Volver» es una línea propia arriba del encabezado de la ficha, con el texto `← {label}` en negrita y apagado. En el detalle de una tarjeta, bajo `md`, esa misma línea lleva a la derecha las acciones de la tarjeta.
- **Fichas con barra superior** (el detalle de un movimiento y el de una regla recurrente): una sola fila con el «Volver» a la izquierda —un chevron y el label en negrita, por ejemplo «Actividad»— y las acciones de la ficha a la derecha. Bajo `sm` la fila queda fija arriba al hacer scroll.

Una ruta hija nueva SHALL usar una de estas tres formas; NO SHALL inventar una cuarta.

#### Scenario: Una ruta hija con título de página usa PageHeader.backLink

- **WHEN** se renderiza una ruta hija cuyo encabezado es un título de página (por ejemplo `/cards/[id]/periods` o `/settings/password`)
- **THEN** el back-link es el de `PageHeader`: `← {label}` arriba del título
- **AND** el `href` apunta a la pantalla padre

#### Scenario: El detalle de una cuenta o de una tarjeta muestra el «Volver» arriba de su encabezado

- **WHEN** se navega a `/accounts/[id]` o a `/cards/[id]`
- **THEN** arriba del encabezado de la ficha aparece una línea con `← Cuentas` o `← Tarjetas`, en negrita
- **AND** presionarlo lleva a `/accounts` o a `/cards`

#### Scenario: El detalle de un movimiento muestra el «Volver» con label en su barra superior

- **WHEN** se navega a `/activity/[txId]` (con cualquier `from` query param o sin él)
- **THEN** la barra superior muestra a la izquierda un chevron y el texto «Actividad»
- **AND** a la derecha muestra las acciones de la ficha (ver capability `movement-detail`)
- **AND** el «Volver» NO es un ícono solo, sin texto

#### Scenario: Ningún «Volver» depende del historial

- **WHEN** una persona abre una ruta hija como deep link, sin historial previo
- **THEN** el «Volver» lleva igualmente a la pantalla padre (o al origen del `?from=`)

## MODIFIED Requirements

### Requirement: Las pantallas raíz de las secciones del Menú usan el back-link canónico (mobile)

El requirement "Las rutas hijas bajo (app) muestran un «Volver» con label hacia su padre (web)" cubre las rutas **hijas** de web. Esta regla cubre las pantallas raíz de las secciones que se abren desde el `AppMenu` en `apps/mobile` (ver capability `mobile-app-shell`). Esas secciones muestran el tab bar, con Menú marcado; el back-link al dashboard se mantiene como salida directa a Inicio desde el header.

Toda pantalla raíz de una sección del `AppMenu` de `apps/mobile/app/(app)/<section>/index.tsx` SHALL renderizar un back-link al dashboard con el estilo canónico de `PageHeader`:

- Prop: `backLink={{ href: '/(app)/dashboard', label: t('nav.dashboard') }}`.
- Texto visible: `← {label}` (`← Inicio` en `es`, `← Home` en `en`), con clases `text-sm text-navy-muted`, tal como `PageHeader` ya lo renderiza.
- El `href` SHALL ser fijo al dashboard. NO SHALL usarse `onBackPress` con `router.back()`: el destino tiene que ser determinístico venga la navegación del `AppMenu`, de un deep link o de las cards del dashboard que linkean a estas secciones.
- Cuando la sección compone su header en un componente propio en lugar de montar `PageHeader` en la pantalla (por ejemplo `CardsHeader`), la prop SHALL pasarse dentro de ese componente, sin renderizar un back-link suelto encima.

El back-link SHALL estar visible **desde el primer paint**, antes de que resuelvan los datos del header (el conteo de tarjetas, el catálogo de instituciones), por la regla de chrome siempre visible de `route-loading-and-errors`. Es chrome estático: no depende de ninguna query.

Las pantallas raíz de los tres tabs reales (`dashboard`, `transactions`, `home`) NO SHALL declarar `backLink`: su navegación es el tab bar. Siguen renderizando el spacer `h-5` del requirement de altura constante.

Agregar el back-link a una pantalla que antes no lo tenía NO SHALL cambiar la altura del bloque superior: la fila del link reemplaza exactamente al spacer `<View className="h-5" />` que `PageHeader` renderiza cuando `backLink` está ausente.

#### Scenario: Las tres secciones del Menú muestran el back-link al dashboard

- **WHEN** un usuario abre Cuentas (`/accounts`), Tarjetas (`/cards`) o Configuración (`/settings`)
- **THEN** el header muestra `← Inicio` arriba del título, con clases `text-sm text-navy-muted`
- **AND** presionarlo navega a `/(app)/dashboard` en las tres

#### Scenario: El back-link se ve antes de que resuelvan los datos del header

- **WHEN** se abre `/cards` y el conteo de tarjetas del subtítulo todavía está cargando
- **THEN** el back-link `← Inicio` ya está visible y es presionable
- **AND** el subtítulo muestra su copy de carga sin ocultar el back-link

#### Scenario: Agregar el back-link no mueve el contenido

- **WHEN** se compara el header de una sección antes y después de declarar `backLink`
- **THEN** la altura total del bloque navy superior es la misma
- **AND** el contenido scrolleable de la pantalla no salta verticalmente

#### Scenario: Las pantallas de los tabs reales no llevan back-link

- **WHEN** un usuario está en `dashboard`, `transactions` o `home`
- **THEN** el header no muestra ningún `← …`
- **AND** el slot vertical sigue reservado por el spacer `h-5`

### Requirement: Las rutas raíz de las secciones del menú usan el back-link canónico (web)

Espejo del requirement equivalente de mobile. Bajo `md`, las secciones alcanzadas desde el menú (`/accounts`, `/cards`, `/savings`, `/settings`) muestran la tab bar con Menú marcado (ver capability `web-app-shell`); el back-link del `PageHeader` se mantiene como salida directa a Inicio desde el header.

La ruta raíz de cada una de esas secciones SHALL declarar `backLink` en su `PageHeader`, con:

- `href` **fijo** a `/dashboard` — no un `history.back()` ni un href derivado del referrer, para que el destino sea el mismo viniendo del menú, de un deep link o de un link del dashboard.
- `label` leído de `nav.dashboard`.

El `backLink` SHALL declararse aunque en `md+` la sección tenga sidebar: el componente es el mismo en los dos anchos, y el link es inocuo en desktop.

Este requirement cubre las **raíces** de sección. Las rutas hijas ya están cubiertas por el requirement "Las rutas hijas bajo (app) muestran un «Volver» con label hacia su padre (web)", cuyo `backLink` apunta al padre y no al dashboard.

#### Scenario: La raíz de Cuentas declara su salida

- **WHEN** un usuario llega a `/accounts` desde el menú en un viewport de 375px
- **THEN** el `PageHeader` muestra un back-link con label "Inicio" apuntando a `/dashboard`
- **AND** la tab bar se muestra debajo, con Menú marcado

#### Scenario: El back-link no depende de cómo se llegó

- **WHEN** un usuario abre `/cards` como deep link, sin historial previo
- **THEN** el back-link apunta igualmente a `/dashboard`
- **AND** la navegación no depende de `history.length`

#### Scenario: En desktop el back-link convive con el sidebar

- **WHEN** el mismo header se renderiza en un viewport de 1280px
- **THEN** el back-link sigue presente
- **AND** el sidebar también, sin que ninguno de los dos invalide al otro

## REMOVED Requirements

### Requirement: Las rutas hijas bajo (app) usan el back-link canónico de PageHeader (web)

**Reason**: Nombraba componentes y archivos que ya no existen y pedía un único estilo que hoy no usan todas las pantallas hijas. Lo reemplaza «Las rutas hijas bajo (app) muestran un «Volver» con label hacia su padre (web)», que describe lo que ve la persona y las formas vigentes.

**Migration**: Las rutas hijas siguen las reglas del requirement nuevo; las que ya usan `PageHeader` con `backLink` no cambian.
