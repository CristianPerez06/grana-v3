# Actividad — qué se muestra y dónde

## Contexto

Antes de tocar el design system, el PO prefiere ordenar qué se muestra en cada lugar. Este handoff cubre la ruta Actividad (`/activity`, web y nativa) con la **paleta y los componentes actuales**, sin cambios de estilo. La exploración visual previa quedó estacionada en [`docs/design/explorations/cuaderno-calido/`](../explorations/cuaderno-calido/README.md).

## Decisiones (PO, 2026-12-12)

1. **Se mantienen la paleta y los componentes actuales.**
2. **Barra de filtros:** búsqueda siempre visible + Recurrencias + Mostrar/ocultar compartidos + Filtros, en ese orden, con los estilos actuales. En mobile la búsqueda deja de ser un ícono que se despliega.
3. **Una card por día** en el listado. El rótulo del día va arriba de su card, con el estilo actual. Las filas no cambian.
4. **Fondo más oscuro detrás de los paneles y bottom-sheets**: azul de la marca a ~60% (hoy 30%), con el mismo desenfoque. Aplica a todos los paneles y hojas propios de la app, no solo a los de Actividad. En la app nativa, el alta de movimiento se presenta como modal del sistema, así que su oscurecido lo controla el sistema operativo; el cambio aplica a `Drawer` y `BottomSheet`.
5. **El aviso de vencimientos por revisar pasa a ser un botón, solo en Actividad.** Inicio y el hub de recurrencias siguen con el aviso de una línea.
   - Escritorio: a la izquierda de «Registrar movimiento», con ícono y texto («2 por revisar»).
   - Celular (web y nativa): en el header azul, como ícono con la cantidad.
   - Mientras carga o si no hay nada, no se muestra y no reserva lugar. Como los botones del header están alineados a la derecha, nada se mueve.
   - Cuándo aparece y de qué color siguen la spec `transactions`: cuenta también los vencimientos futuros, va destacado (dorado) si alguno ya llegó y neutro si todos son futuros.
   - Si la lectura falla, el botón no aparece, igual que sin nada. El inicio y «Vencimientos por revisar» siguen informando la falla. El estado «error» de `components/review-button.html` quedó descartado.

## Archivos

- `mobile/activity.html` — con vencimientos, sin vencimientos (para comparar que nada se mueve), y el alta con el fondo oscurecido.
- `web/activity.html` — escritorio: con vencimientos, sin vencimientos y el panel de alta.
- `components/review-button.html` — todos los estados del botón y la comparación del fondo, hoy contra la propuesta.
- `shared.css` — estilos de los mocks, copiados de los tokens actuales. No son autoritativos.

Change: `openspec/changes/tidy-activity-screen/`. El enlace «Ver recurrencias ›» del encabezado web se quita: la spec ya lo prohibía y el acceso vive en la barra de filtros.

## Specs que toca

- `activity` — el encabezado, la barra de filtros y la card por día.
- `recurring-occurrences` — el aviso de vencimientos en Actividad pasa a ser un botón (web y nativa).
- `overlay-primitives` — un solo scrim, más oscuro, para todos los overlays.

## Fuera de alcance, anotado para después

- El aviso de reintegros a confirmar y la sugerencia de recurrencia también aparecen arriba de la lista y pueden producir el mismo salto al cargar.
