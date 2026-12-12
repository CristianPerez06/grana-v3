## Why

En Actividad, el aviso de «vencimientos por revisar» ocupa una línea arriba de la lista. Mientras carga se ve un bloque gris; si al final no hay nada que revisar, desaparece y todo lo de abajo salta hacia arriba. Es un movimiento raro justo cuando la persona empieza a leer.

Antes de tocar el design system, el PO decidió ordenar qué se muestra en cada lugar de esta pantalla. Se mantienen la paleta y los componentes actuales.

Referencia visual: `docs/design/activity/`.

## What Changes

- **El aviso de vencimientos pasa a ser un botón en el encabezado de Actividad.**
  - En escritorio va a la izquierda de «Registrar movimiento», con ícono y texto («2 por revisar»).
  - En el celular (web y app nativa) va en el header azul, como ícono con la cantidad.
  - Solo aparece si hay algo por revisar. Mientras carga, o si no hay nada, no se muestra ni reserva lugar, así que la lista no se mueve.
  - Las reglas de cuándo aparece y de qué color siguen igual: cuenta también los vencimientos futuros; va destacado si alguno ya llegó y neutro si todos son futuros. Si la lectura falla, el botón no aparece, igual que sin vencimientos; el inicio y la pantalla de vencimientos siguen informando la falla.
- **La búsqueda queda siempre a la vista en la barra de Actividad.** Antes era un ícono que se desplegaba. Al lado siguen Recurrencias, Mostrar/ocultar compartidos y Filtros. El detalle de una cuenta no cambia: ahí la búsqueda sigue desplegándose desde su ícono.
- **Cada día del listado de Actividad es su propia card.** El nombre del día va arriba de su card y las filas no cambian. Las listas del detalle de cuenta y de tarjeta tampoco cambian.
- **El fondo detrás de paneles, bottom-sheets y diálogos se oscurece bastante más:** el azul de la marca pasa de ~30% a ~60%. Aplica en toda la app, no solo en Actividad, y pasa a ser un único valor compartido por web y la app nativa. En la app nativa, el alta de movimiento se abre como pantalla del sistema y su oscurecido lo controla el sistema operativo.
- **El enlace «Ver recurrencias ›» del encabezado web desaparece.** La spec ya lo prohibía (el acceso vive en la barra de filtros), pero el código lo seguía mostrando.

**No se hace:**
- Ningún cambio de paleta, tipografía ni forma de los componentes. La exploración «cuaderno cálido» quedó estacionada en `docs/design/explorations/`.
- Ningún cambio en Inicio ni en el hub de recurrencias: siguen con el aviso de una línea.
- Ningún cambio en el aviso de reintegros a confirmar ni en la sugerencia de recurrencia, aunque pueden producir el mismo salto.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `activity`:
  - el encabezado lleva el botón de vencimientos y «Registrar movimiento»;
  - la barra de filtros muestra la búsqueda siempre;
  - el listado de Actividad muestra una card por día.
- `recurring-occurrences`: en Actividad, el aviso de vencimientos por revisar es un botón del encabezado (web y nativa); en Inicio y en el hub sigue siendo una línea.
- `overlay-primitives`: todos los overlays con scrim comparten una sola intensidad, más oscura que la actual.

## Impact

- **Web:**
  - encabezado de Actividad (`transactions-header.tsx`);
  - `ReviewPendingAlert` (nueva forma de botón);
  - `MovementFilters` (búsqueda siempre visible, opcional por pantalla);
  - `MovementList` y `MovementListContainer` (card por día, opcional por pantalla);
  - `drawer.tsx` y `dialog.tsx` (scrim).
- **App nativa:**
  - pantalla de la pestaña Actividad (header con acción, barra, lista);
  - `ReviewPendingAlert`, `MovementList`;
  - `BottomSheet`, `Drawer`, `MonthSheet`, `MovementFiltersSheet` (scrim).
- **`@grana/ui-tokens`:** un token nuevo para el color del scrim.
- Sin cambios de datos, consultas, base ni textos nuevos fuera del rótulo del botón.
