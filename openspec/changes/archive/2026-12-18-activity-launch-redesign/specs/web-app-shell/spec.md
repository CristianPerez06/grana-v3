## ADDED Requirements

### Requirement: Recurrencias cuelga de Actividad en el sidebar

En el sidebar de escritorio, Recurrencias SHALL ser un ítem secundario ubicado inmediatamente debajo de Actividad, con sangría, ícono y letra más chicos que los ítems primarios, que navega a `/activity/recurring`. SHALL estar siempre visible (no depende de que Actividad esté activa). Estando en `/activity/recurring`, Recurrencias SHALL marcarse activo; Actividad conserva su marca de sección.

#### Scenario: Recurrencias aparece debajo de Actividad

- **WHEN** un usuario abre la app en un viewport de 1280px
- **THEN** el sidebar muestra Recurrencias justo debajo de Actividad, con sangría y en tamaño menor
- **AND** al tocarlo la app navega a `/activity/recurring`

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
- `Menú` SHALL abrir un **bottom sheet** que contiene, en orden: la identidad del usuario (nombre y email), los destinos `Cuentas`, `Ahorro e inversión`, `Tarjetas`, `Recurrencias` (`/activity/recurring`) y `Configuración`, un divisor, y `Logout` en color `--error`. El sheet SHALL cerrarse al tocar el scrim o su botón de cierre.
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
- **AND** el sheet contiene la identidad del usuario, Cuentas, Ahorro e inversión, Tarjetas, Recurrencias, Configuración, un divisor y Logout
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

#### Scenario: Recurrencias se abre desde el menú

- **WHEN** en un viewport de 375px el usuario abre Menú y toca Recurrencias
- **THEN** la app navega a `/activity/recurring`
- **AND** la pestaña Actividad se muestra activa
