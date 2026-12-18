## ADDED Requirements

### Requirement: En la web, crear y editar se hace en un panel, nunca en una página

En `apps/web`, todo formulario de crear o editar —los de la tabla del requirement «Todo formulario de crear o editar cumple la regla» del spec `unsaved-changes`— SHALL abrirse en un panel sobre la pantalla en la que la persona está (primitivo `Drawer`, spec `overlay-primitives`), nunca en una página propia. NO SHALL existir rutas de crear o editar: ninguna carpeta de ruta llamada `new` o `edit` bajo `apps/web/app/`. Ningún botón, enlace ni redirección del producto SHALL llevar a una dirección terminada en `/new` o `/edit`. Así, crear o editar se ve igual desde cualquier lugar, y al cerrar el panel la persona sigue donde estaba.

Una acción que necesita datos para abrir su panel SHALL mostrarse deshabilitada mientras esos datos cargan, en vez de llevar a otra pantalla. Una acción que no tiene un panel que abrir NO SHALL mostrarse.

Una dirección vieja de crear o editar —por ejemplo `/cards/new` o `/accounts/<id>/edit`— SHALL responder «no encontrado», sin redirigir a ninguna parte.

Un chequeo automático SHALL fallar si aparece una ruta de crear o editar bajo `apps/web/app/`, o código de `apps/web` que navega a una dirección terminada en `/new` o `/edit`.

La regla no alcanza a las pantallas de carga que no son de crear ni editar (pagar un resumen, cambiar la contraseña, saldar una deuda del hogar), que siguen siendo páginas. Tampoco alcanza a la app nativa: ahí crear y editar son pantallas del grupo de formularios, que suben desde abajo sobre toda la app (spec `mobile-app-shell`).

#### Scenario: Crear o editar abre un panel desde cualquier pantalla

- **WHEN** la persona toca «Crear cuenta», «Agregar tarjeta», «Cargar límite», el lápiz de una cuenta o «Editar» en el detalle de un movimiento
- **THEN** se abre el panel correspondiente sobre esa misma pantalla
- **AND** la dirección del navegador no cambia
- **AND** al cerrar el panel, la persona sigue en la pantalla donde estaba

#### Scenario: Una dirección vieja de crear o editar responde «no encontrado»

- **WHEN** la persona abre un enlace guardado a `/cards/new`, `/accounts/<id>/edit` o `/activity/<id>/edit`
- **THEN** ve la pantalla de «no encontrado»
- **AND** no se la redirige a ninguna otra dirección

#### Scenario: Mientras el panel no está listo, su acción se ve deshabilitada

- **WHEN** la persona abre el detalle de una cuenta y los datos del panel de edición todavía cargan
- **THEN** el lápiz de editar se ve deshabilitado y no lleva a ninguna parte
- **AND** cuando los datos terminan de cargar, el lápiz se habilita y abre el panel

#### Scenario: El chequeo automático frena una página de crear o editar nueva

- **WHEN** alguien agrega una ruta `apps/web/app/(app)/<sección>/new/page.tsx`, o un enlace a `/<sección>/<id>/edit`
- **THEN** el chequeo automático falla y nombra el archivo

## MODIFIED Requirements

### Requirement: La tab bar se ve en toda la app, salvo en las pantallas de carga

Bajo `md`, la tab bar SHALL renderizarse en **todas las rutas de la app autenticada**, incluidas las secciones que se abren desde el menú (`/accounts`, `/cards`, `/savings`, `/settings`) y todas sus rutas internas, y las pantallas internas de los tabs (por ejemplo `/shared/settings` y `/shared/current-account`).

La única excepción son las **pantallas de carga**: rutas a pantalla completa cuyo propósito es completar un formulario y confirmarlo. Hoy son el pago de un resumen (`/cards/[id]/periods/[periodId]/pay`), el cambio de contraseña (`/settings/password`) y saldar una deuda del hogar (`/shared/settle`); crear y editar no son pantallas sino paneles (ver «En la web, crear y editar se hace en un panel, nunca en una página»). En esas rutas la tab bar NO SHALL renderizarse. Una pantalla de carga nueva SHALL sumarse a esa excepción; cualquier otra ruta nueva muestra la barra sin hacer nada.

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

- **WHEN** un usuario abre el pago de un resumen, el cambio de contraseña o saldar una deuda del hogar en un viewport de 375px
- **THEN** la tab bar NO se renderiza
- **AND** el `PageHeader` muestra su back-link al parent inmediato

#### Scenario: Las pantallas internas del Hogar muestran la barra

- **WHEN** un usuario entra a la configuración del hogar o a la cuenta corriente desde `/shared`
- **THEN** la tab bar se renderiza con Hogar marcado
