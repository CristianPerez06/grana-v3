## Why

En la web, crear y editar se hace en un panel que se abre sobre la pantalla. Pero algunos botones todavía llevan a una página completa: «Cargar límite» en una tarjeta, «Crear cuenta» cuando la lista de cuentas está vacía y «+ Agregar moneda» en una cuenta. La experiencia queda partida en dos. Además, esas páginas son un segundo camino que se mantiene peor: la de editar una cuenta, por ejemplo, no permite agregar monedas aunque el botón lo prometa.

Por otro lado, nadie puede ver «+ Agregar moneda» ni la pantalla de monedas de la app. Toda cuenta nace con pesos y dólares, y la única forma de quitarle una moneda estaba detrás de ese mismo botón.

## What Changes

**Web: crear y editar se hacen siempre en el panel.**

- «Cargar límite» (en el detalle de una tarjeta con consumos y sin límite) abre el panel de edición de la tarjeta.
- «Crear cuenta» en la lista de cuentas vacía abre el panel de alta, como ya pasa en Tarjetas.
- El lápiz de una cuenta se ve deshabilitado mientras carga, en vez de llevar a una página.
- «Editar» en el detalle de un movimiento abre siempre el panel. En un reintegro o en una saldada de deuda del hogar ya no aparece, porque esos movimientos no se editan con el formulario (un reintegro se edita desde su gasto). Hoy, en esos casos, el botón lleva a «no encontrado».
- **Se borran** las páginas de crear y editar: `/accounts/new`, `/accounts/<id>/edit`, `/cards/new`, `/cards/<id>/edit`, `/settings/categories/new`, `/settings/categories/<id>/edit`, `/settings/categories/<id>/subcategories/new` y `/activity/<id>/edit`. Un enlace viejo a cualquiera de ellas muestra «no encontrado».
- Un chequeo automático falla si alguien vuelve a crear una página de crear o editar en la web, o un enlace a una.

**Web y app: se quita la gestión de monedas.**

- **Se quitan** «+ Agregar moneda» del detalle de una cuenta y la pantalla de monedas de la app (agregar y desactivar una moneda). Toda cuenta tiene siempre pesos y dólares.

**App nativa: las mismas dos correcciones que en la web.**

- «Cargar límite» pasa a ser un botón que abre la edición de la tarjeta. Hoy es solo un texto.
- «Editar» deja de aparecer en reintegros y en saldadas de deuda. Hoy lleva a «no encontrado».

**Una corrección del arreglo anterior (#303):** la regla de categorías todavía decía que cerrar el panel con cambios no pregunta nada. Ahora dice lo mismo que la regla de cambios sin guardar.

**Qué no se hace:**

- La app nativa conserva sus pantallas de crear y editar. Ahí son la forma normal de cargar: suben desde abajo, como un panel.
- Pagar un resumen, cambiar la contraseña y saldar una deuda siguen siendo páginas: no son formularios de crear o editar.
- No se agregan redirecciones desde las direcciones viejas.
- La base de datos no cambia. Si alguna cuenta vieja tuviera una moneda desactivada, queda como está.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `web-app-shell`: regla nueva, «En la web, crear y editar se hace en un panel, nunca en una página». La barra inferior deja de nombrar rutas de alta y edición.
- `unsaved-changes`: se quita el apartado de las páginas completas de respaldo.
- `accounts`: sin «+ Agregar moneda» ni gestión de monedas, en la web y en la app. «Crear cuenta» del estado vacío abre el panel.
- `account-detail`: el lápiz queda deshabilitado mientras carga, sin página de respaldo.
- `activity`: la edición de un movimiento no tiene dirección propia en la web.
- `movement-detail`: «Editar» abre siempre el panel en la web, y no aparece en reintegros ni en saldadas.
- `movement-form`: en la web, el formulario de movimientos vive solo en el panel.
- `cards`: la edición de una tarjeta no tiene página de respaldo.
- `card-detail`: «Cargar límite» abre la edición de la tarjeta, en la web y en la app.
- `card-wallet`: «Agregar tarjeta» abre el panel de alta.
- `categories`: sin páginas de alta ni de edición. Cerrar con cambios pregunta antes.
- `guidance`: el ejemplo de la tarjeta de sugerencia abre el panel de alta de cuenta.
- `i18n`: un escenario deja de nombrar una página de alta que no existe.
- `route-loading-and-errors`: las rutas borradas y la pantalla de monedas salen de sus listas.
- `web-data-access`: los ejemplos de errores de cuentas dejan de usar los de monedas.
- `mobile-app-shell`: la pantalla de monedas sale de la lista de pantallas sin barra inferior.

## Impact

- **Web:** se borran 8 carpetas de rutas. Los formularios que vivían dentro de ellas se mudan junto a su panel y pierden su versión de página. Cambian «Cargar límite», «Crear cuenta» del estado vacío, el lápiz y el menú de fila de una cuenta, «Editar» de un movimiento y la lista de pantallas sin barra inferior. Se borran las acciones de servidor de monedas.
- **App nativa:** se borra la pantalla de monedas. Cambian el detalle de una cuenta, el panel de límite de una tarjeta, el detalle de un movimiento y la lista de pantallas sin barra inferior.
- **Paquetes:** `@grana/accounts` y `@grana/validation` pierden las operaciones y el esquema de monedas, y `@grana/i18n-messages` sus textos. `@grana/movement-form` suma una regla pura: qué movimientos se editan con el formulario.
- **Tests:** se suma el chequeo nuevo y se ajustan los de navegación y de formularios.
- **Docs:** `AGENTS.md` (una línea) y `docs/mobile-web-parity.md`.
