## Why

En el detalle de un resumen, cada movimiento cargaba debajo del monto una línea más con su estado («Pagado» o «Pendiente»). Esa línea alarga cada fila y repite lo que la cabecera ya dice: los consumos de un resumen tienen todos el mismo estado. La idea es scrollear menos.

## What Changes

- Un consumo pagado muestra un **tilde verde dentro de un círculo** pegado al monto, en vez de la línea «Pagado». Al pasar el mouse (web) dice «Pagado», y los lectores de pantalla lo leen como «Pagado».
- Un consumo pendiente **no lleva marca**: es el estado de todo resumen impago y la cabecera ya lo informa.
- Los reintegros no llevan tilde: su estado no es «pagado».
- La app nativa, que hasta ahora no mostraba ningún estado por fila, muestra el mismo tilde.

## Capabilities

### New Capabilities

(ninguna)

### Modified Capabilities

- `cards`: el detalle de período indica el estado pagado de cada consumo con un tilde junto al monto, en web y en nativo.

## Impact

- Web: `apps/web/app/(app)/cards/[id]/periods/[periodId]/(overview)/page.tsx`.
- Nativo: `MovementRow` y `MovementList` (`apps/mobile/components/movements/`) suman una marca opcional de pagado; la pantalla del resumen se la pasa.
- Sin cambios de datos ni de base.
