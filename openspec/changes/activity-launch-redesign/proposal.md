## Why

Actividad es la pantalla donde la persona busca un movimiento puntual. Hoy, para encontrarlo, tiene que abrir el panel de filtros para casi todo, el ícono de Recurrencias ocupa lugar en la barra sin ser un filtro, y las filas usan emojis y colores que no siguen el lenguaje del resto de la app. Antes de lanzar en Play Store queremos que buscar sea rápido: los filtros más usados a un toque, el resto en un panel que entra en una pantalla de teléfono sin scroll, y filas que se lean de un vistazo. El diseño quedó cerrado en los mockups finales (documento «Actividad: mockups finales»).

## What Changes

- **Fila de movimiento** (Actividad y detalle de cuenta, web y nativo):
  - El ícono es el de la categoría, dibujado con línea y en el color de la categoría, sobre un fondo de ese color al 38%. Las categorías de sistema dejan el emoji. Las categorías propias de la persona conservan su emoji sobre el mismo fondo.
  - Una compra con tarjeta lleva una insignia de tarjeta en la esquina del ícono.
  - El monto de un gasto va en tinta (el color del texto), el de un ingreso en verde y el de un movimiento neutro en gris.
  - El subtítulo pasa a ser «subcategoría · cuenta o tarjeta».
  - Un movimiento recurrente muestra una flechita violeta (↻) al lado del título, en lugar del chip «Recurrente». Uno compartido muestra el ícono de dos personas en azul pizarra.
  - En la app nativa aparece por primera vez la marca de recurrente.
- **Barra de Actividad:**
  - El campo de búsqueda ocupa todo el ancho libre. Debajo en el teléfono, o en la misma línea en web, van **chips sin palabras** que se prenden y apagan con un toque: salió (↗), entró (↙), tarjeta, recurrentes (↻), US$ y compartidos (dos personas). Cada chip es un atajo de un campo del panel y los dos siempre muestran lo mismo.
  - En web, cada chip muestra su nombre al pasar el mouse.
  - A la derecha queda el botón de filtros, con el contador de filtros activos.
  - **Se quitan** de la barra el ícono de Recurrencias y el botón «mostrar/ocultar compartidos».
- **Panel de filtros**, en este orden:
  1. **Fecha:** dos campos «Desde» y «Hasta» con forma de input y formato «1 dic 2026».
  2. **Tipo.**
  3. **Categoría:** se elige como en el alta de movimiento. Tocar el nombre elige toda la categoría; la flecha entra a sus subcategorías. Desaparece el selector separado de subcategoría.
  4. **Pagado con:** una lista de cuentas y tarjetas donde se pueden marcar varias, o un grupo entero con «Marcar todas».
  5. **Moneda.**
  6. **Monto:** mínimo y máximo.
  7. **Recurrencia** (nuevo): Todos o Solo recurrentes.
  8. **Actividad** (nuevo): Toda, Solo mía o Compartida. Con Compartida aparece «Pagó».

  Todo entra en un teléfono sin scroll. El botón «Aplicar» pasa a decir **«Ver N movimientos»**, con la cantidad que va a quedar.
- **«Actividad» y el chip de compartidos solo aparecen si la persona tiene hogar** con otra persona.
- **BREAKING (comportamiento):** el botón «mostrar/ocultar compartidos» desaparece, y con él la preferencia guardada de ocultarlos. «Solo mía» en el panel cumple esa función, como cualquier otro filtro: no se recuerda al cerrar la app.
- **Recurrencias** se mueve a la navegación:
  - En web de escritorio queda como un ítem debajo de Actividad en el menú lateral.
  - En el teléfono, web y nativo, queda en el menú.
- **Letra:** Actividad usa una escala de tamaños por plataforma, de modo que en cada pantalla el título sea lo más grande y los rótulos queden claramente por debajo de su contenido.
- **Reutilización:** se usan los componentes que ya existen (`Segmented`, `Popover`, `Drawer`, `SelectSheet`, el panel y la fila actuales). Solo se crean dos nuevos, porque ninguno existente sirve: la selección múltiple de «Pagado con» y el chip de atajo. Los dos son genéricos y reutilizables, con contrato compartido web ↔ nativo. La elección de categoría del alta de movimiento se extrae para usarla también en el panel, en lugar de copiarla.

**Lo que NO se hace:**
- No hay chip de fecha en la barra: la fecha se filtra solo desde el panel.
- El calendario sigue sin dejar elegir días posteriores a hoy (las fechas futuras quedan para otro cambio).
- No se agregan totales a Actividad.
- No cambia nada del detalle de cuenta salvo la fila y el panel compartido.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `activity`:
  - La fila (ícono, colores, subtítulo y marcas de recurrente y compartido).
  - La barra con chips.
  - El panel de filtros, con su orden y sus campos nuevos (Pagado con múltiple, Recurrencia, Actividad), y el botón «Ver N movimientos».
  - La categoría con entrada a subcategorías.
  - Recurrencias fuera de la barra.
  - Se retira el botón de mostrar u ocultar compartidos.
  - La escala de letra.
- `web-app-shell`: Recurrencias como ítem bajo Actividad en el menú lateral, y en el menú del teléfono.
- `mobile-app-shell`: Recurrencias en el `AppMenu`. Además, la lista de ítems del menú se pone al día con la que ya existe.

## Impact

- **Base de datos:** una migración nueva (`0005`, número tomado contra `main`).
  - La lectura paginada de movimientos acepta varias cuentas a la vez y el filtro «solo recurrentes».
  - Se agrega una lectura que cuenta los resultados de un conjunto de filtros, para «Ver N movimientos».
  - Las dos lecturas usan una sola definición de los filtros.
  - Hay que aplicarla en Neon (development y luego production), refrescar el esquema del Data API y actualizar a mano `packages/backend/src/types.ts`.
- **Paquetes:**
  - `@grana/transactions`: estado de filtros, opciones y traducción a la consulta.
  - `@grana/ui-contracts`: contrato de la selección múltiple y la variante de color de `Segmented`.
  - El mapa de ícono por categoría de sistema queda en un paquete compartido.
- **Web:** fila, barra, panel, menú lateral y menú del teléfono.
- **Nativo:** fila, barra, panel y `AppMenu`.
- **Textos:** claves nuevas en `@grana/i18n-messages`.
