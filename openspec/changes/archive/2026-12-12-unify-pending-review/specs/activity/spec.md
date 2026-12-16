## MODIFIED Requirements

### Requirement: El encabezado de Actividad es minimalista y pelado

El sistema SHALL renderizar el encabezado de `/activity` como un `PageHeader` clásico con un título corto "Actividad" (h1, 24px font-semibold) y, en su slot de acciones, **solo** dos botones, en este orden de izquierda a derecha:

1. El **botón «Por revisar»**, únicamente cuando corresponde según «Lo que espera una respuesta vive en la pantalla «Por revisar», anunciada por un botón» (spec `recurring-occurrences`). Mientras esa lectura no terminó, o cuando no hay nada pendiente ni sugerido, NO SHALL mostrarse ni reservar lugar.
2. **«Registrar movimiento»**, solo en web a ancho de escritorio (`md` y hacia arriba). A ancho de teléfono, y en la app nativa, el alta pasa por el FAB definido más abajo en esta spec.

Las acciones SHALL alinearse a la derecha, de modo que la aparición o ausencia del botón «Por revisar» no desplace el título, la barra de filtros ni el listado.

El encabezado **NO SHALL** llevar:
- Subtítulo informativo, conteos o monedas.
- Display tipográfico grande del mes activo ni botones `‹ ›` para el mes.
- Link contextual a Recurrencias, ni en el subtítulo ni en el slot de acciones: el acceso vive en la barra de filtros.
- Ningún otro botón además de los dos de arriba.

Entre el encabezado y la barra de filtros NO SHALL renderizarse ningún bloque, banner ni aviso: lo que espera una respuesta de la persona vive en la pantalla «Por revisar».

Razón: las acciones del listado (buscar, ver recurrencias, filtrar) viven en una **micro-toolbar pegada al listado** especificada en el próximo requirement, donde tienen contexto inmediato con la lista sobre la que operan. El encabezado se reserva para lo que es de toda la pantalla: registrar y lo que espera una acción de la persona. La pantalla no tiene selector de mes: el período se elige con las fechas Desde/Hasta del panel de filtros (ver «El módulo global de movimientos permite búsqueda y filtros sobre todo el historial»).

#### Scenario: En desktop-web el encabezado pelado no ofrece acceso para registrar (gap conocido)

El gap quedó cerrado: el encabezado de escritorio ofrece «Registrar movimiento».

- **WHEN** el usuario abre `/activity` en escritorio sin nada por revisar
- **THEN** el encabezado muestra "Actividad" como h1 (~24px font-semibold) y, a la derecha, el botón «Registrar movimiento»
- **AND** no aparece ningún subtítulo ni link a Recurrencias

#### Scenario: Con vencimientos, el botón aparece a la izquierda de «Registrar movimiento»

- **WHEN** el usuario abre `/activity` en escritorio y tiene vencimientos o reintegros por revisar
- **THEN** el botón «Por revisar» aparece a la izquierda de «Registrar movimiento»
- **AND** «Registrar movimiento» queda en el mismo lugar que cuando no hay nada por revisar

#### Scenario: El encabezado muestra solo el título

- **WHEN** el usuario abre Actividad en la app nativa o en la web a ancho de teléfono, sin nada por revisar
- **THEN** el header muestra solo el título "Actividad"
- **AND** con algo por revisar, suma únicamente el botón «Por revisar»
- **AND** el alta se ofrece desde el FAB, no desde el header

#### Scenario: Entre el encabezado y la barra no hay bloques

- **WHEN** el usuario tiene reintegros pendientes y una sugerencia de recurrencia, y abre `/activity`
- **THEN** la barra de filtros aparece inmediatamente debajo del encabezado
- **AND** no hay bloque de reintegros ni banner de sugerencia

#### Scenario: El encabezado no lleva navegación por mes

- **WHEN** el sistema renderiza el encabezado de `/activity`
- **THEN** no aparece ningún display grande del mes ni botones `‹ ›` para navegar mes
- **AND** el período se elige con las fechas Desde/Hasta del panel de filtros

### Requirement: Cada sección de /activity fetchea independientemente y entrega su propio loading/error

`apps/web` SHALL renderizar las secciones de `/activity` (el botón «Por revisar» del encabezado, `MovementFilters`, `MovementList`) como componentes client que fetchean independientemente vía TanStack Query. Cada sección SHALL exhibir su propio estado de loading y su propio estado de error, sin bloquear el render de las demás. El botón «Por revisar» no muestra skeleton: mientras lee no aparece, y su estado de falla es el que define la spec `recurring-occurrences`.

NO SHALL haber un fetch monolítico server-side que awaitee múltiples queries antes del primer render. Cada `useQuery` se ejecuta tan pronto el componente se monta y muestra resultado en cuanto resuelve.

#### Scenario: Una sección lenta no bloquea las rápidas

- **WHEN** la página de movimientos (sección de la lista) tarda 2s mientras la lectura de lo pendiente resuelve en 100ms
- **THEN** el botón «Por revisar» aparece en el encabezado a los 100ms
- **AND** la lista muestra su skeleton hasta los 2s
- **AND** ambos son visibles simultáneamente en la pantalla

#### Scenario: Una sección que falla no derrumba el resto

- **WHEN** la lista de movimientos falla con error
- **THEN** la lista muestra su mensaje de error con un botón "Reintentar"
- **AND** el encabezado, con su botón «Por revisar», sigue visible y operativo

#### Scenario: El "Reintentar" de una sección refetcha solo esa query

- **WHEN** el usuario clickea "Reintentar" en una sección que falló
- **THEN** TanStack refetcha solo la query asociada a esa sección
- **AND** las otras secciones no se reconsultan

### Requirement: La tab Actividad de mobile muestra el feed global de movimientos

La pestaña primaria **Actividad** de la app mobile SHALL renderizar el feed global de movimientos del usuario —todo el historial cuando no hay filtros; acotado por las fechas Desde/Hasta y **por filtros** cuando los hay—, como thin consumer del read compartido `getGlobalMovementsPage` de `@grana/transactions`.

La pantalla SHALL mostrar, desde el primer frame, el chrome siempre visible: el `PageHeader` nativo (navy) con el título de la sección y, como única acción, el botón «Por revisar» cuando corresponde (ver «Lo que espera una respuesta vive en la pantalla «Por revisar», anunciada por un botón» en la spec `recurring-occurrences`). NO SHALL haber selector de mes ni período por defecto: al entrar sin parámetros, las fechas **Desde/Hasta** de la hoja de filtros están vacías y el feed muestra todo el historial, del más nuevo al más viejo; si la dirección trae un mes, ese mes completa Desde/Hasta. Cambiar las fechas SHALL recargar el feed y volverlo a su primera página.

La lista SHALL reusar los primitivos nativos `MovementList` / `MovementRow` (`apps/mobile/components/movements/`), renderizando las filas del feed agrupadas por fecha, con una card por día (ver «El listado de Actividad muestra una card por día»). Las fechas del feed SHALL ser **independientes** del mes del dashboard (cambiar uno no mueve el otro).

**Barra de filtros.** La pantalla SHALL ofrecer, inmediatamente debajo del header, la misma barra que la web: **búsqueda de texto libre** (campo siempre visible, que ocupa el ancho que dejan los botones), **Recurrencias**, **Mostrar/ocultar compartidos** y la **hoja de filtros** (`MovementFiltersSheet`) con fechas Desde/Hasta, tipo, cuenta, categoría, subcategoría, moneda y rango de monto; debajo, los **chips de filtro activos removibles**. Los otros tres accesos SHALL ser botones de ícono de 36px alineados a la derecha (`ToolbarIconButton`), los mismos que la web dibuja sobre su listado. El botón que abre la hoja SHALL mostrar el conteo de filtros activos; ese conteo **incluye las fechas** y **excluye la búsqueda**, que tiene su propio control. El **filtro de cuenta** SHALL ofrecerse sólo cuando hay dos o más cuentas que desambiguar.

**Los filtros SHALL resolverse en la base, no en memoria.** El estado de filtros SHALL proyectarse al contrato `MovementFilters` y viajar a la RPC `get_movements_page`; la pantalla NO SHALL filtrar las filas ya recibidas. La razón es de corrección, no de performance: el feed pagina, de modo que un filtro aplicado sobre las páginas cargadas devolvería las coincidencias **de esas páginas** en vez de las de todo el conjunto, y `hasMore` dejaría de describir el conjunto que el usuario está viendo. Esta es la diferencia de diseño con el toolbar del detalle de cuenta, que sí filtra en memoria porque tiene el historial completo de la cuenta cargado (ver la spec de `accounts`); las dos superficies comparten la hoja de filtros, no la forma de aplicarlos.

**El eje de tipo SHALL ser el `kind` derivado** (`MovementTypeFilter` = `FinancialMovement['kind']`), no la columna `transaction_type`. Es lo que el contrato `MovementFilters` ya declara y lo que la RPC ya compara, e incluye las distinciones que el usuario ve dibujadas en los badges de la fila (compra en cuotas, pago de resumen, reintegro).

**Las opciones de la hoja SHALL derivarse del catálogo** (cuentas activas, categorías activas y subcategorías de la categoría seleccionada), vía el read compartido `getMovementFilterOptions` de `@grana/transactions`. NO SHALL derivarse de las filas cargadas: sobre una lista paginada, eso produce un menú de filtros que crece al pedir más filas. Como consecuencia aceptada, el menú PUEDE ofrecer una opción que devuelva cero resultados; el empty-state de sin-resultados es lo que lo explica.

**La búsqueda del feed SHALL matchear el set canónico** definido en el requirement "Los campos buscables de la búsqueda de movimientos son un set único", resuelto por la RPC `get_movements_page`. El resultado SHALL coincidir con el del detalle de cuenta para la misma query: las dos superficies difieren en **dónde** corre el filtro (base vs. memoria), no en **qué** campos matchea.

La paginación SHALL ser por **scroll infinito** (ver «El listado global está paginado»): al acercarse al final de la lista, la pantalla SHALL pedir la página siguiente del mismo conjunto filtrado y agregarla debajo, mientras el read indique que quedan filas, sin tope y sin acción «cargar más». **Cualquier** cambio que mueva lo que se pide —fechas, búsqueda, tipo, cuenta, categoría, subcategoría, moneda, rango de monto, compartido, pagó, mostrar/ocultar compartidos, o limpiar— SHALL volver la lista a su primera página. Ese regreso y el cambio de filtro SHALL ocurrir juntos, para que no se pida ninguna página con el filtro nuevo mezclada con páginas del filtro viejo.

Cuando la lista queda vacía, la pantalla SHALL mostrar un empty-state con **dos** variantes, las mismas que la web (ver «El listado global de Actividad distingue el motivo de un resultado vacío»):

1. **Sin resultados** — hay filtros (las fechas incluidas) o búsqueda activos. SHALL ofrecer una acción para limpiarlos.
2. **Bienvenida** — no hay filtros ni búsqueda activos: como sin filtros la lista muestra todo el historial, una lista vacía significa que la persona no tiene ningún movimiento.

NO SHALL existir una variante de "mes vacío". Los copies SHALL leerse del catálogo compartido `@grana/i18n-messages`, sin agregar keys nuevas.

Las **filas del feed SHALL ser navegables**: tocar una fila SHALL abrir el detalle del movimiento (`/activity/[txId]`, ver el requirement del detalle nativo), pasando el contexto de origen (`?from=…`) para resolver el back. El `QuickAddFab` está **habilitado** (alta de movimiento, ver su requirement). El **breakdown por categoría** del feed web sigue explícitamente fuera de alcance: es otra superficie, normada por la spec `spending-by-category`. Sobre la lista NO SHALL renderizarse ningún bloque ni banner: los vencimientos por revisar, los reintegros a confirmar y la sugerencia de recurrencia viven en la pantalla «Por revisar», que se anuncia con el botón del header.

El read SHALL usar el mismo RPC `get_movements_page` y el mismo anon-key/RLS path que web (sin cambios de datos, API ni RLS).

#### Scenario: La tab Actividad renderiza todo el historial

- **WHEN** el usuario abre la pestaña Actividad
- **THEN** ve el `PageHeader` y la barra desde el primer frame, sin selector de mes
- **AND** las fechas Desde/Hasta están vacías, sin chip de fechas y sin contador en el botón de la hoja
- **AND** ve sus movimientos más recientes agrupados por fecha usando `MovementList`/`MovementRow` nativos, y al bajar se cargan los anteriores
- **AND** el read se resuelve vía `getGlobalMovementsPage` de `@grana/transactions`, sin límite de fechas

#### Scenario: Cambiar las fechas recarga el feed

- **WHEN** el usuario cambia las fechas Desde/Hasta en la hoja de filtros
- **THEN** el feed se recarga con los movimientos de esas fechas
- **AND** la lista vuelve a su primera página
- **AND** el mes del dashboard no se ve afectado

#### Scenario: Los filtros del feed viajan a la base

- **WHEN** el usuario aplica un filtro de contenido (tipo, cuenta, categoría, subcategoría, moneda o rango de monto) o escribe en la búsqueda
- **THEN** el estado se proyecta a `MovementFilters` y se pasa a `getGlobalMovementsPage`, que lo traduce a la RPC `get_movements_page`
- **AND** la pantalla NO filtra en memoria las filas ya recibidas
- **AND** el `queryKey` de la lista incluye los filtros proyectados, de modo que cada combinación tiene su propia entrada de cache

#### Scenario: Cambiar un filtro resetea la paginación

- **WHEN** el usuario bajó hasta cargar varias páginas y cambia cualquier filtro
- **THEN** la lista vuelve a su primera página con el filtro nuevo
- **AND** no se pide ninguna página que mezcle el filtro nuevo con páginas del anterior

#### Scenario: El scroll infinito respeta los filtros activos

- **WHEN** hay filtros activos, quedan más filas que las cargadas y el usuario llega al final de la lista
- **THEN** se carga la página siguiente y sus filas cumplen los mismos filtros
- **AND** el aviso de que quedan filas describe el conjunto filtrado, no todo el historial

#### Scenario: El conteo de "Filtros" incluye las fechas y excluye la búsqueda

- **WHEN** el usuario puso las fechas del mes actual y un texto de búsqueda, sin filtros de contenido
- **THEN** el botón que abre la hoja muestra 1
- **AND** sin fechas ni filtros, con la misma búsqueda, el botón no muestra contador
- **AND** al aplicar además un filtro de tipo y uno de moneda, el conteo muestra 3

#### Scenario: El filtro de cuenta aparece sólo con dos o más cuentas

- **WHEN** el usuario tiene una sola cuenta
- **THEN** la hoja de filtros no ofrece el filtro de cuenta
- **AND** con dos o más cuentas activas, sí lo ofrece

#### Scenario: Las opciones de la hoja salen del catálogo

- **WHEN** la pantalla abre la hoja de filtros
- **THEN** las cuentas, categorías y subcategorías ofrecidas provienen de `getMovementFilterOptions` de `@grana/transactions`
- **AND** la lista de opciones no cambia al cargar más filas con el scroll

#### Scenario: Empty-state cuando los filtros vacían la lista

- **WHEN** hay filtros (las fechas incluidas) o búsqueda activos y ningún movimiento coincide
- **THEN** la pantalla muestra el copy de sin-resultados con una acción para limpiar los filtros

#### Scenario: Unas fechas que vienen de un link y no tienen movimientos

- **WHEN** el usuario llega a la pestaña con el mes `2026-10`, no tiene movimientos en octubre y no tiene otros filtros
- **THEN** la pantalla muestra el copy de sin-resultados, no un copy de mes vacío
- **AND** limpiar los filtros muestra todo el historial

#### Scenario: Empty-state de bienvenida

- **WHEN** no hay filtros ni búsqueda activos y la lista está vacía
- **THEN** la pantalla muestra el copy de bienvenida
- **AND** los copies se leen del catálogo compartido `@grana/i18n-messages`

#### Scenario: La búsqueda del feed no matchea nombres de categoría

- **WHEN** el usuario busca el nombre de una categoría en el feed y ningún movimiento la lleva en su descripción ni como su título derivado
- **THEN** la lista no devuelve esos movimientos, porque la categoría no es un eje explícito del set: entra sólo cuando es el título, que es el caso de ingresos y gastos
- **AND** una transferencia clasificada con esa categoría, cuyo título es la etiqueta fija, no aparece
- **AND** el filtro de categoría de la hoja sí la devuelve

#### Scenario: La búsqueda del feed matchea el mismo set que el detalle de cuenta

- **WHEN** el usuario busca el nombre de una institución en el feed
- **THEN** la lista devuelve los movimientos de las cuentas de esa institución, y devuelve exactamente los mismos que devolvería la misma query en el detalle de esas cuentas
- **AND** buscar el nombre de una subcategoría NO devuelve los movimientos que sólo la llevan como subcategoría, en ninguna de las dos superficies
- **AND** el filtro de subcategoría de la hoja sí los devuelve

#### Scenario: Tocar una fila del feed abre el detalle

- **WHEN** el usuario toca una fila del feed de Actividad
- **THEN** navega al detalle `/activity/[txId]` de ese movimiento, pasando el contexto de origen (`?from=…`) para resolver el back
- **AND** el feed no renderiza breakdown por categoría

#### Scenario: Sobre el feed no hay bloques

- **WHEN** el usuario tiene vencimientos sin resolver, reintegros pendientes y una sugerencia, y abre la pestaña Actividad
- **THEN** la barra de filtros aparece inmediatamente debajo del header y el listado debajo de ella
- **AND** no hay bloque de reintegros ni banner de sugerencia
- **AND** el header muestra el botón «Por revisar»
