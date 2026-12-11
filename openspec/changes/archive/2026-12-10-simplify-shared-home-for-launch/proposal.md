# Simplificar la home de Compartido para el lanzamiento

## Why

La app sale a producción, y dos de las cinco secciones de la home no llegan a
tiempo de contestar algo que valga ese lugar.

**La card de proyección ("Lo que se viene").** Proyecta el saldo del hogar a tres
meses con un sparkline y un saldo proyectado. El cálculo es correcto —no es el
caso de la card de Comprometido, que inflaba el número—, pero **no está
terminado como respuesta**: sale de los compromisos ya registrados, así que dice
más sobre lo que el hogar ya cargó que sobre lo que le viene, y hacerla útil es
trabajo de diseño de producto, no un ajuste. Queda pendiente.

**La lista "Últimos movimientos".** Esta no sale por falta de tiempo sino porque
**su acceso ya está previsto en otro lugar**: el botón "Ver todos" al pie de "En
qué gastaron", que hoy existe deshabilitado y rotulado como pendiente porque el
listado de Movimientos todavía no sabe filtrar los movimientos de un hogar.
Cuando esa página se rehaga, ese botón es el camino. Mientras tanto los
movimientos de una categoría siguen a un toque de distancia en el **drill
inline** del desglose, que es donde el usuario los busca con una pregunta en la
mano, en vez de una lista cronológica que hay que recorrer.

Las dos juntas ocupaban más de media pantalla debajo del hero. La home queda con
lo que sí contesta: cuánto gastó el hogar y cómo se reparte, y qué se deben hoy.

## What Changes

- La home de Compartido deja de mostrar **la card de proyección** y **la lista de
  movimientos del mes**, en **web, web responsive y app nativa**. La card de
  deuda, que compartía una fila de dos columnas con la proyección, pasa a ancho
  completo, y los skeletons de ruta y de hogar siguen la forma nueva.
- La pantalla de **cuenta corriente no cambia**: conserva su tramo "Lo que se
  viene" y la proyección por mes, donde sí tiene el contexto de un extracto que
  explica cómo se llegó al saldo.
- Las derivaciones **se conservan** con sus tests: `householdOutlook` (la usa
  cuenta corriente) y `getSharedExpenses` (la querrá el listado de Movimientos
  cuando se rehaga).
- **La regla de presentación de la fila sobrevive a la sección que la estrenó.**
  "El total es protagonista, la parte propia es el detalle, nunca rótulos de
  perspectiva de deuda" fue una decisión de producto y queda escrita como lo que
  deberá cumplir el listado de Movimientos cuando muestre los movimientos del
  hogar — no se borra junto con la lista que la mostraba primero.
- Se borran 12 claves de traducción que quedaron sin pantalla.

## Impact

- Specs: `shared` — 3 requisitos modificados (dashboard del hogar, navegación del
  home sin recargar, tab nativo). El requisito de cuenta corriente no se toca.
- Código: se borran 5 componentes (web: `outlook-section`, `recent-section`,
  `recent-section-container`, `recent-skeleton`; nativo: `OutlookSection`,
  `RecentSharedList`) y sus puntos de montaje; los wrappers nativos
  `getHouseholdOutlook` y `getSharedExpenses` quedan sin consumidor y se borran
  con ellos.
- Sin migración. Nada de lo que se saca estaba persistido.
