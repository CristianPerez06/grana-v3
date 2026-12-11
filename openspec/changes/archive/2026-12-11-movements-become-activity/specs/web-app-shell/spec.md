## MODIFIED Requirements

### Requirement: La app web es mobile-first bajo el breakpoint `md`

`apps/web` SHALL ser usable en viewports menores a 768px. Bajo ese ancho, la navegación SHALL espejar la de la app nativa: el chrome de web-mobile y el de `apps/mobile` presentan la misma estructura, aunque cada plataforma la implemente con sus primitivos.

Bajo 768px:

- El sidebar de desktop SHALL ocultarse.
- NO SHALL renderizarse una topbar con logo y botón hamburger. El componente `TopBarMobile` SHALL ser eliminado del repositorio.
- NO SHALL renderizarse un drawer lateral de navegación. El `Drawer` de navegación del shell SHALL ser eliminado del repositorio.
- Una **tab bar fija** SHALL renderizarse anclada al borde inferior del viewport, con exactamente cuatro slots en este orden: `Inicio` (`/dashboard`), `Actividad` (`/activity`), `Hogar` (`/shared`) y un botón de menú. Los tres primeros son tabs de navegación; el cuarto es un botón circular visualmente diferenciado que abre el menú.
- La tab bar SHALL tener fondo `bg-card`, borde superior `border-border-soft`, esquinas superiores redondeadas, y un padding inferior igual a `max(14px, env(safe-area-inset-bottom))`.
- El slot activo SHALL marcarse con una barra indicadora de 3px sobre el ícono, más color `--positive` en ícono y label. Cuando el menú está abierto, ningún slot de tab SHALL marcarse activo.
- El botón de menú SHALL abrir un **bottom sheet** que contiene, en orden: la identidad del usuario (nombre y email), los destinos `Cuentas`, `Tarjetas` y `Configuración`, un divisor, y `Logout` en color `--error`. El sheet SHALL cerrarse al tocar el scrim o su botón de cierre.
- El item de logout del sheet SHALL seguir siendo un `<form>` con el server action `logoutAction`, no un handler de click.
- El estado activo de las tabs SHALL seguir la misma regla de prefix-match con prioridad al match más largo que el sidebar de desktop.

En anchos ≥ 768px (`md` y mayores), la tab bar y el menú sheet NO SHALL renderizarse; el sidebar de desktop ocupa su lugar.

#### Scenario: Bajo 768px aparece la tab bar fija

- **WHEN** un usuario carga la app en un viewport de 375px de ancho
- **THEN** el sidebar de desktop NO está visible
- **AND** NO se renderiza ninguna topbar con botón hamburger
- **AND** una tab bar fija aparece anclada al borde inferior con cuatro slots: Inicio, Actividad, Hogar y el botón de menú

#### Scenario: El botón de menú abre un bottom sheet

- **WHEN** el usuario presiona el botón de menú de la tab bar
- **THEN** un bottom sheet sube desde el borde inferior por encima de la tab bar
- **AND** el sheet contiene la identidad del usuario, Cuentas, Tarjetas, Configuración, un divisor y Logout
- **AND** ninguna tab de la barra se muestra activa mientras el sheet está abierto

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
