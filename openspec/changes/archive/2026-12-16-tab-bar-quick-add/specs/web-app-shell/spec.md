## MODIFIED Requirements

### Requirement: La app web es mobile-first bajo el breakpoint `md`

`apps/web` SHALL ser usable en viewports menores a 768px. Bajo ese ancho, la navegación SHALL espejar la de la app nativa: el chrome de web-mobile y el de `apps/mobile` presentan la misma estructura, aunque cada plataforma la implemente con sus primitivos.

Bajo 768px:

- El sidebar de desktop SHALL ocultarse.
- NO SHALL renderizarse una topbar con logo y botón hamburger. El componente `TopBarMobile` SHALL ser eliminado del repositorio.
- NO SHALL renderizarse un drawer lateral de navegación. El `Drawer` de navegación del shell SHALL ser eliminado del repositorio.
- Una **tab bar fija** SHALL renderizarse anclada al borde inferior del viewport, con exactamente cinco posiciones en este orden: `Inicio` (`/dashboard`), `Actividad` (`/activity`), el **«+»** de alta, `Hogar` (`/shared`) y `Menú`. Inicio, Actividad y Hogar son tabs de navegación; Menú es una pestaña con el mismo aspecto que las otras —ícono de hamburguesa y la etiqueta «Menú»— que abre el menú en lugar de navegar.
- El **«+»** SHALL ocupar la posición central y ser el **único elemento verde** de la barra en reposo, aparte del color de la pestaña activa: un círculo con fondo `--positive` e ícono blanco, **más grande** que los íconos de las pestañas, **elevado** de modo que su centro cae sobre el borde superior de la barra (sobresale la mitad), rodeado por un borde del color de la barra que lo despega del contenido, y con la etiqueta «Nuevo» debajo, alineada con las de las otras cuatro posiciones. Lo que pasa al tocarlo lo fija la spec `movement-form`.
- La tab bar SHALL tener fondo `bg-card`, borde superior `border-border-soft`, esquinas superiores redondeadas, y un padding inferior igual a `max(14px, env(safe-area-inset-bottom))`.
- El slot activo SHALL marcarse con una barra indicadora de 3px sobre el ícono, más color `--positive` en ícono y label. Mientras el menú está abierto, y en las secciones que se abren desde el menú, SHALL marcarse `Menú` y ningún otro slot.
- `Menú` SHALL abrir un **bottom sheet** que contiene, en orden: la identidad del usuario (nombre y email), los destinos `Cuentas`, `Tarjetas` y `Configuración`, un divisor, y `Logout` en color `--error`. El sheet SHALL cerrarse al tocar el scrim o su botón de cierre.
- El item de logout del sheet SHALL seguir siendo un `<form>` con el server action `logoutAction`, no un handler de click.
- El estado activo de las tabs SHALL seguir la misma regla de prefix-match con prioridad al match más largo que el sidebar de desktop.

En anchos ≥ 768px (`md` y mayores), la tab bar y el menú sheet NO SHALL renderizarse; el sidebar de desktop ocupa su lugar.

#### Scenario: Bajo 768px aparece la tab bar fija

- **WHEN** un usuario carga la app en un viewport de 375px de ancho
- **THEN** el sidebar de desktop NO está visible
- **AND** NO se renderiza ninguna topbar con botón hamburger
- **AND** una tab bar fija aparece anclada al borde inferior con cinco posiciones: Inicio, Actividad, «+», Hogar y Menú

#### Scenario: El «+» es lo único verde y sobresale de la barra

- **WHEN** un usuario observa la tab bar en reposo en el dashboard
- **THEN** el «+» está al centro, más grande que los íconos de las pestañas, sobresaliendo la mitad por encima del borde de la barra, con la etiqueta «Nuevo»
- **AND** Menú se ve como una pestaña más, con ícono de hamburguesa y la etiqueta «Menú», sin fondo verde

#### Scenario: El botón de menú abre un bottom sheet

- **WHEN** el usuario presiona Menú en la tab bar
- **THEN** un bottom sheet sube desde el borde inferior por encima de la tab bar
- **AND** el sheet contiene la identidad del usuario, Cuentas, Tarjetas, Configuración, un divisor y Logout
- **AND** mientras el sheet está abierto, Menú se muestra activo y ninguna otra pestaña

#### Scenario: El logout del sheet conserva el server action

- **WHEN** el usuario presiona Logout dentro del sheet
- **THEN** se envía un `<form>` cuyo action es `logoutAction`
- **AND** la sesión se cierra por el mismo camino que lo hacía desde el sidebar

#### Scenario: Una ruta hija activa la tab padre

- **WHEN** el usuario está en `/activity/recurring`
- **THEN** la tab "Actividad" se muestra activa
- **AND** ninguna otra tab se muestra activa

#### Scenario: Sobre 768px no se renderiza tab bar ni sheet

- **WHEN** un usuario carga la app en un viewport de 1280px de ancho
- **THEN** la tab bar NO se renderiza
- **AND** el menú sheet NO está disponible
- **AND** el sidebar de desktop se renderiza en su lugar

## ADDED Requirements

### Requirement: La acción de crear de una ruta vive en su header, y no hay botones flotantes

El producto NO SHALL tener **ningún botón flotante**, en ningún ancho. Registrar un movimiento, que era el único, se hace desde el «+» de la tab bar en el celular (spec `movement-form`) y desde los botones de cada pantalla en desktop.

La acción de crear la entidad que una ruta lista —una cuenta, una tarjeta, una categoría, una subcategoría, una recurrencia— SHALL renderizarse en el slot `actions` del `PageHeader` de esa ruta, **visible en todos los anchos**. NO SHALL alternarse entre un botón de header en desktop y un botón flotante en mobile.

El fundamento es el mismo que sostiene el resto de esta capability: la acción primaria de una ruta es parte de su chrome, y el chrome no cambia de forma según el viewport. Espeja además lo que hace `apps/mobile`, donde ninguna pantalla tiene botón flotante.

Mientras la acción no está disponible (catálogos cargando), el botón SHALL renderizarse `disabled`, no ausente — igual que el resto del chrome del header.

#### Scenario: Crear una cuenta se ofrece desde el header en mobile

- **WHEN** un usuario abre `/accounts` en un viewport de 375px
- **THEN** el header muestra el botón de crear cuenta en su slot `actions`, arriba a la derecha
- **AND** NO se renderiza ningún botón flotante sobre el contenido

#### Scenario: El botón de crear no cambia de forma al ensanchar el viewport

- **WHEN** el mismo usuario ensancha el viewport por encima de `md`
- **THEN** el botón sigue siendo el mismo elemento en el mismo slot
- **AND** no aparece ni desaparece ningún control

#### Scenario: Ninguna pantalla tiene botón flotante

- **WHEN** un usuario abre `/dashboard`, `/activity`, `/shared`, el detalle de una cuenta o el detalle de una tarjeta en un viewport de 375px
- **THEN** no se renderiza ningún botón flotante sobre el contenido
- **AND** registrar un movimiento se ofrece desde el «+» de la tab bar

#### Scenario: Cargando, el botón está pero deshabilitado

- **WHEN** un usuario abre `/cards` y el catálogo de bancos y redes todavía no resolvió
- **THEN** el botón de agregar tarjeta se renderiza en el header en estado `disabled`
- **AND** no aparece de la nada cuando la data llega

### Requirement: La tab bar se ve en toda la app, salvo en las pantallas de carga

Bajo `md`, la tab bar SHALL renderizarse en **todas las rutas de la app autenticada**, incluidas las secciones que se abren desde el menú (`/accounts`, `/cards`, `/savings`, `/settings`) y todas sus rutas internas, y las pantallas internas de los tabs (por ejemplo `/shared/settings` y `/shared/cuenta-corriente`).

La única excepción son las **pantallas de carga**: rutas a pantalla completa cuyo propósito es completar un formulario y confirmarlo. Hoy son las rutas de alta y edición (`…/new`, `…/edit`), el pago de un resumen (`/cards/[id]/periods/[periodId]/pay`), el cambio de contraseña (`/settings/password`) y saldar una deuda del hogar (`/shared/settle`). En esas rutas la tab bar NO SHALL renderizarse. Una pantalla de carga nueva SHALL sumarse a esa excepción; cualquier otra ruta nueva muestra la barra sin hacer nada.

En una sección que se abre desde el menú, la pestaña marcada SHALL ser **Menú**. La raíz de cada una de esas secciones SHALL seguir declarando su `backLink` a `/dashboard` (href fijo, no `history.back()`).

El contenido de toda ruta que muestra la barra SHALL dejar espacio al final para que la barra —y el «+» que sobresale— no tape la última fila.

#### Scenario: Las secciones del menú muestran la barra con Menú marcado

- **WHEN** un usuario navega a `/accounts`, `/cards`, `/savings` o `/settings` en un viewport de 375px
- **THEN** la tab bar se renderiza con Menú marcado como activo
- **AND** el `PageHeader` de la ruta raíz sigue mostrando un back-link al dashboard

#### Scenario: El detalle de una cuenta muestra la barra

- **WHEN** un usuario abre el detalle de una cuenta en un viewport de 375px
- **THEN** la tab bar se renderiza con Menú marcado
- **AND** al scrollear hasta el final, la última fila de movimientos no queda tapada por la barra

#### Scenario: Una pantalla de carga esconde la barra

- **WHEN** un usuario abre la edición de una tarjeta, el pago de un resumen, el cambio de contraseña o saldar una deuda del hogar en un viewport de 375px
- **THEN** la tab bar NO se renderiza
- **AND** el `PageHeader` muestra su back-link al parent inmediato

#### Scenario: Las pantallas internas del Hogar muestran la barra

- **WHEN** un usuario entra a la configuración del hogar o a la cuenta corriente desde `/shared`
- **THEN** la tab bar se renderiza con Hogar marcado

## REMOVED Requirements

### Requirement: La acción de crear de una ruta vive en su header, no en un FAB

**Reason**: El botón flotante de movimientos, que era la excepción de esta regla, desaparece.
**Migration**: Ver «La acción de crear de una ruta vive en su header, y no hay botones flotantes».

### Requirement: La tab bar se muestra sólo en los tabs reales, y toda sección del menú declara su propia salida

**Reason**: La barra deja de esconderse en las secciones del menú y en las pantallas internas de los tabs: el «+» tiene que estar disponible en toda la app.
**Migration**: Ver «La tab bar se ve en toda la app, salvo en las pantallas de carga». Los `backLink` de las raíces de sección se mantienen.
