## Why

Registrar un movimiento es lo que más se hace en Grana, y hoy depende de un botón verde flotante que aparece en algunas pantallas sí y en otras no, y que tapa el contenido de abajo. Además la barra inferior desaparece en Cuentas, Tarjetas, Ahorro y Ajustes, así que ahí la persona pierde la navegación y cada pantalla tiene que resolver su propia salida y su propio botón de alta. Llevar el alta al centro de la barra, y dejar la barra visible en toda la app, da un único lugar —siempre el mismo— para cargar, y prepara el terreno para cargar por voz y por foto.

## What Changes

- **El botón verde flotante desaparece** en el celular (web a ancho de teléfono y app nativa). **BREAKING** para las specs que lo nombran como acceso primario.
- **La barra inferior pasa a cinco posiciones**: Inicio · Actividad · **+** · Hogar · ☰ Menú. El «+» va al centro, **elevado** (más grande, sobresale la mitad por encima de la barra, con un borde del color de la barra) y con la etiqueta «Nuevo». El menú deja de ser un círculo verde: pasa a ser una pestaña común con ícono de hamburguesa y texto «Menú». El «+» es lo único verde.
- **Tocar el «+» abre un abanico**: se oscurece toda la pantalla, el «+» gira y queda como «×», y salen tres botones en semicírculo:
  - **Escribir** (lápiz): abre el formulario de movimiento de siempre.
  - **Dictar** (micrófono): se ve apagado y no hace nada. Sin texto «Pronto».
  - **Foto** (cámara): abre el formulario en Gasto con el escaneo de ticket que ya existe ya lanzado.
  - Tocar afuera, la «×» o Escape lo cierra.
- **La barra queda visible en toda la app**, también en Cuentas, Tarjetas, Ahorro y Ajustes y en sus pantallas internas. En esas secciones se marca «Menú» como activa. Solo se esconde en las pantallas donde se está cargando algo (formularios de alta y edición, pagar un resumen, cambiar la contraseña, las monedas de una cuenta, saldar una deuda) y mientras el teclado está abierto.
- **El «+» hace siempre lo mismo**: en cualquier pantalla, incluidos el detalle de una cuenta o de una tarjeta, Escribir y Foto abren el formulario sin ninguna cuenta elegida. Los botones propios de esas pantallas en escritorio («+ Agregar transacción», «Registrar consumo») siguen trayendo la cuenta o tarjeta.
- **Escritorio no cambia**: barra lateral, «Nuevo movimiento» en el encabezado del dashboard y los botones de alta de cada pantalla.
- Web a ancho de teléfono y app nativa salen iguales y en el mismo cambio. Referencia visual: `docs/design/tab-bar-quick-add/`.

**Lo que este cambio no hace:**
- No construye el dictado: el botón queda apagado hasta que exista.
- No saca los «← Inicio» del encabezado de las secciones del menú, aunque con la barra visible sobran. Queda para otro cambio.
- No cambia el formulario de movimiento ni la lectura de tickets: solo cómo se llega a ellos.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `web-app-shell`: la barra inferior de web-mobile pasa a cinco posiciones con el «+» elevado y su abanico; se muestra en toda la app salvo en las pantallas de carga; desaparece la excepción del botón flotante.
- `mobile-app-shell`: el mismo cambio de barra en la app nativa; el menú deja de ser un botón circular; la barra deja de esconderse en las secciones del menú.
- `movement-form`: el acceso rápido al alta deja de ser un botón flotante y pasa a ser el «+» de la barra con su abanico (Escribir, Dictar, Foto), que abre el alta sin cuenta elegida en cualquier pantalla.
- `activity`: el alta en el celular se ofrece desde el «+» de la barra, no desde un botón flotante.
- `accounts`: el detalle de cuenta en el celular ya no tiene botón flotante; el alta pasa por el «+» de la barra, sin cuenta elegida.
- `cards`: el detalle de tarjeta en el celular ya no tiene botón flotante; registrar un consumo pasa por el «+» de la barra, sin tarjeta elegida.
- `dashboard`: en el celular el acceso para registrar es el «+» de la barra, no un botón flotante.
- `shared`: la pantalla del Hogar activo ofrece el alta desde el «+» de la barra, no desde un botón flotante.

## Impact

- **Web**: `apps/web/app/(app)/_components/app-shell.tsx` (barra), `apps/web/lib/nav.ts` (qué rutas esconden la barra y qué pestaña se marca), `apps/web/components/ui/fab.tsx` y `apps/web/lib/transactions/components/quick-add-fab.tsx` (se eliminan), las pantallas que montaban el botón flotante (dashboard, Hogar, detalle de cuenta y de tarjeta) y el drawer de movimiento (abrir en Gasto con una foto ya elegida).
- **Nativo**: `apps/mobile/components/layout/TabBar.tsx`, `apps/mobile/app/(app)/(tabs)/_layout.tsx`, `apps/mobile/components/transactions/QuickAddFab.tsx` (se elimina), las pantallas que lo montaban, y la pantalla de alta `/activity/new` (lanzar el escaneo al abrir).
- **Compartido**: textos nuevos en `@grana/i18n-messages` (Nuevo, Escribir, Dictar, Foto, Menú, Cerrar) y, si hace falta, un tipo de props compartido en `@grana/ui-contracts`.
- Sin cambios de base de datos ni de dependencias.
