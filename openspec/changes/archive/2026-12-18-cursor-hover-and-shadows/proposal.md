## Why

En la web, más de la mitad de lo que se puede tocar no muestra la manito al pasar el mouse. Hay 26 lugares que, deshabilitados, muestran el cursor de «prohibido». Además, el gris que aparece al pasar el mouse sobre filas, ítems y botones es casi el mismo gris del fondo de las pantallas. Por eso el elemento parece un hueco en vez de reaccionar. Pasa en toda la app, y por eso se arregla de una vez y desde la base.

## What Changes

- **Cursor (web).** Todo lo que se puede tocar muestra la manito y todo lo deshabilitado muestra la flecha normal. El cursor de «prohibido» desaparece de la app. Los fondos oscuros que cierran un panel o una ventana siguen con la flecha: no son un botón, son la forma de salir. La app del celular no tiene cursor.
- **Hover y toque.** Las filas, los ítems de menú, los botones sin relleno y los chips se cubren con un velo oscuro translúcido al pasar el mouse en la web o al tocarlos en el celular. Ese velo se nota igual sobre una tarjeta blanca y sobre el fondo gris. Los hovers de color, como el verde o el rojo, no cambian.
- **Fondo y tarjetas.** El fondo de las pantallas pasa a un gris un poco más marcado, en la web y en el celular. Todas las tarjetas llevan la misma sombra suave, y en el celular esa sombra sale de los mismos valores que en la web. Hoy en el celular sale de un valor por defecto de la librería de estilos. La barra lateral sigue blanca.
- **Botones.** El principal, que es verde, lleva una sombra mínima con un brillo arriba, y la sombra crece al pasar el mouse. El secundario pasa de gris a blanco, con borde y sombra suave. El botón sin relleno y el destructivo quedan sin sombra. Un botón deshabilitado pierde la sombra y muestra la flecha.
- **Esqueletos de carga.** Los rectángulos grises que se ven mientras algo carga pasan a un gris translúcido, para que se sigan viendo sobre el fondo nuevo.
- **Botones y tarjetas armados a mano.** Hay 25 acciones en la web y 14 en el celular que hoy imitan un botón: pasan al botón común. Hay 48 tarjetas dibujadas a mano en la web y 5 en el celular: pasan a la tarjeta común. Así toman el estilo nuevo, la sombra y el cursor. Una tarjeta más redondeada que las demás conserva su esquina. Esto se ve en cuatro cosas:
  - las confirmaciones de borrar que hoy son de rojo lleno quedan en rojo suave, como las demás de la app;
  - los botones azul oscuro pasan al verde del botón principal;
  - «Pagar resumen» de un resumen vencido pasa del rojo de hoy, que no es de la paleta de Grana, al rojo suave;
  - en el celular, mientras un botón guarda, muestra la ruedita al lado del texto, como en la web. Antes la ruedita reemplazaba el texto.

## Qué no se hace

- Las confirmaciones con la ventana del navegador, que aparecen en 6 lugares de la web, siguen igual. Van en el ticket #292.
- No se agrega hover a lo que hoy no lo tiene, salvo lo que pasa al botón o a la tarjeta común.
- Las sombras de lo que flota sobre la pantalla no cambian: menús, ventanas, paneles y calendarios.
- Las acciones sobre fondos oscuros o con un color propio siguen como están, porque el botón común no tiene una versión para ellas. Son el «Reintentar» del héroe de Compartido, la barra de Ahorro, el abanico del «+» y el «Destinar» ámbar de Ahorro. En el celular siguen igual los dos botones azul oscuro: «Confirmar recepción» de un reintegro y «Crear regla» de una sugerencia de recurrencia.
- Los filtros rápidos de Actividad, los chips redondos de arriba de la lista, quedan planos, sin sombra.
- La app no tiene modo oscuro. Solo lo usa Storybook, el catálogo de componentes. Los valores oscuros de los tokens nuevos se completan para que el catálogo no se rompa, sin diseñarlos.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `ui-foundations`: suma requisitos nuevos:
  - la manito y la flecha según el estado;
  - el velo de hover y de toque;
  - el fondo de página y las sombras, iguales en las dos plataformas;
  - el aspecto de cada variante de botón;
  - los esqueletos y rellenos neutros translúcidos.

  Además modifica las dos reglas de componer `Card` y `Button`: una prueba detecta las tarjetas y los botones armados a mano, una tarjeta más redondeada usa `Card` con su propia esquina, y el `Button` del celular admite un ícono y ajustes de tamaño.
- `web-app-shell`: el hover de los ítems inactivos de la barra lateral deja el gris del fondo y pasa al velo.

## Impact

- `packages/ui-tokens`:
  - tokens nuevos para el velo, el relleno translúcido, el blanco al pasar el mouse y las sombras de botón;
  - `--page` y `--shadow-sm` cambian de valor;
  - el codegen también entrega las sombras al celular.
- Web:
  - una regla global de cursor;
  - los primitivos `Button`, `Card`, `Switch`, `Segmented`, `ToggleChip`, `DropdownMenu`, `Input`, `Label` y `DatePicker`;
  - unos 70 archivos con hover gris;
  - 25 acciones y 48 tarjetas armadas a mano.
- Celular:
  - `Button`, `Card` y `SkeletonBlock`;
  - 9 estados de toque grises;
  - 14 botones y 5 tarjetas armados a mano.
- Pruebas: dos en la web y dos en el celular. Leen el código y fallan si vuelve el «prohibido», un gris de la paleta como hover o como toque, o una tarjeta o un botón con relleno armados a mano.
- `docs/design/interaction-states/`: el mockup aprobado.
- Sin cambios en la base de datos.
