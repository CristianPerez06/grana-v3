## ADDED Requirements

### Requirement: El listado de Actividad muestra una card por día

En Actividad, web y app nativa, el listado SHALL presentar **cada día como su propia card**: el rótulo del día («Hoy», «Ayer», «Viernes, 13 de noviembre») va **arriba y afuera** de la card, y adentro van las filas de ese día. Las cards de días consecutivos SHALL separarse por un espacio vertical. La card SHALL componer el primitivo `Card` de cada plataforma, con su borde, fondo y radio actuales; el rótulo del día SHALL conservar el estilo actual. Las filas NO SHALL cambiar.

Con el scroll infinito, las filas de una página nueva que pertenecen a un día ya mostrado SHALL sumarse a la card de ese día, no abrir una card nueva para el mismo día. El esqueleto de la página siguiente SHALL mostrarse después de la última card, con la misma forma que un día del esqueleto inicial: la barra en el lugar del rótulo y, debajo, una card con filas grises.

Esta presentación es **de Actividad**. El detalle de una cuenta y el resumen de una tarjeta, que ya muestran su lista dentro de una tarjeta propia, SHALL seguir con una sola superficie y los días separados por su rótulo, sin cards anidadas.

Los estados vacíos (sin movimientos, sin resultados) NO cambian. El esqueleto de la carga inicial SHALL tener la misma forma que el listado cargado: por cada día, el lugar del rótulo arriba y afuera, y debajo una card con las filas. Así, al terminar la carga, no aparece de golpe una fecha que el esqueleto no tenía.

#### Scenario: Tres días, tres cards

- **WHEN** el usuario abre Actividad y tiene movimientos de hoy, de ayer y del lunes 9
- **THEN** ve tres cards, cada una con el rótulo de su día arriba: «Hoy», «Ayer» y «Lunes, 9 de diciembre»
- **AND** cada card contiene solo las filas de su día

#### Scenario: Una página nueva continúa el día que quedó abierto

- **WHEN** la última card visible es la del 2 de diciembre y la página siguiente trae más movimientos del 2 de diciembre
- **THEN** esas filas se agregan a la card del 2 de diciembre
- **AND** no aparece una segunda card con el mismo rótulo

#### Scenario: El esqueleto ya muestra el lugar de la fecha

- **WHEN** el usuario abre Actividad y el listado todavía está cargando, en web o en la app nativa
- **THEN** cada bloque del esqueleto muestra arriba una barra en el lugar del rótulo del día y, debajo, una card con filas grises
- **AND** al terminar la carga, la fecha ocupa el lugar de esa barra y las filas el de las grises

#### Scenario: El esqueleto de la página siguiente también muestra el lugar de la fecha

- **WHEN** el usuario baja hasta el final de lo cargado y la página siguiente todavía está cargando, en web o en la app nativa
- **THEN** después de la última card aparece una barra en el lugar del rótulo del día y, debajo, una card con filas grises

#### Scenario: El detalle de cuenta no anida cards

- **WHEN** el usuario abre el detalle de una cuenta con movimientos de varios días
- **THEN** la lista sigue en una sola superficie, con los días separados por su rótulo

## MODIFIED Requirements

### Requirement: El encabezado de Actividad es minimalista y pelado

El sistema SHALL renderizar el encabezado de `/activity` como un `PageHeader` clásico con un título corto "Actividad" (h1, 24px font-semibold) y, en su slot de acciones, **solo** dos botones, en este orden de izquierda a derecha:

1. El **botón de vencimientos por revisar**, únicamente cuando corresponde según «Los vencimientos por revisar viven en una pantalla propia, anunciada por un aviso» (spec `recurring-occurrences`). Mientras esa lectura no terminó, o cuando no hay nada por revisar, NO SHALL mostrarse ni reservar lugar.
2. **«Registrar movimiento»**, solo en web a ancho de escritorio (`md` y hacia arriba). A ancho de teléfono, y en la app nativa, el alta pasa por el FAB definido más abajo en esta spec.

Las acciones SHALL alinearse a la derecha, de modo que la aparición o ausencia del botón de vencimientos no desplace el título, la barra de filtros ni el listado.

El encabezado **NO SHALL** llevar:
- Subtítulo informativo, conteos o monedas.
- Display tipográfico grande del mes activo ni botones `‹ ›` para el mes.
- Link contextual a Recurrencias, ni en el subtítulo ni en el slot de acciones: el acceso vive en la barra de filtros.
- Ningún otro botón además de los dos de arriba.

Razón: las acciones del listado (buscar, ver recurrencias, filtrar) viven en una **micro-toolbar pegada al listado** especificada en el próximo requirement, donde tienen contexto inmediato con la lista sobre la que operan. El encabezado se reserva para lo que es de toda la pantalla: registrar y lo que espera una acción de la persona. La pantalla no tiene selector de mes: el período se elige con las fechas Desde/Hasta del panel de filtros (ver «El módulo global de movimientos permite búsqueda y filtros sobre todo el historial»).

#### Scenario: En desktop-web el encabezado pelado no ofrece acceso para registrar (gap conocido)

El gap quedó cerrado: el encabezado de escritorio ofrece «Registrar movimiento».

- **WHEN** el usuario abre `/activity` en escritorio sin vencimientos por revisar
- **THEN** el encabezado muestra "Actividad" como h1 (~24px font-semibold) y, a la derecha, el botón «Registrar movimiento»
- **AND** no aparece ningún subtítulo ni link a Recurrencias

#### Scenario: Con vencimientos, el botón aparece a la izquierda de «Registrar movimiento»

- **WHEN** el usuario abre `/activity` en escritorio y tiene vencimientos por revisar
- **THEN** el botón de vencimientos aparece a la izquierda de «Registrar movimiento»
- **AND** «Registrar movimiento» queda en el mismo lugar que cuando no hay vencimientos

#### Scenario: El encabezado muestra solo el título

- **WHEN** el usuario abre Actividad en la app nativa o en la web a ancho de teléfono, sin vencimientos por revisar
- **THEN** el header muestra solo el título "Actividad"
- **AND** con vencimientos por revisar, suma únicamente el botón de vencimientos
- **AND** el alta se ofrece desde el FAB, no desde el header

#### Scenario: El encabezado no lleva navegación por mes

- **WHEN** el sistema renderiza el encabezado de `/activity`
- **THEN** no aparece ningún display grande del mes ni botones `‹ ›` para navegar mes
- **AND** el período se elige con las fechas Desde/Hasta del panel de filtros

### Requirement: Las acciones del listado viven en una micro-toolbar de íconos circulares

El sistema SHALL renderizar las acciones de operación del listado (buscar, ver recurrencias, mostrar u ocultar compartidos, abrir filtros) como una **micro-toolbar** ubicada arriba del listado y debajo de los avisos. En **Actividad**, la búsqueda SHALL ser un **campo siempre visible** que ocupa el ancho que dejan libre los tres botones de ícono, alineados a la derecha; en el **detalle de una cuenta**, donde el lado izquierdo de la fila lo ocupa el título, la búsqueda SHALL seguir siendo un botón de ícono que se despliega. La barra SHALL ser la misma en web y en la app nativa. Inspirada en el patrón v2 (`MovimientosTopBar`), pero desacoplada del bloque del header. En el **detalle de una cuenta** la misma toolbar SHALL ocupar la fila del título «Movimientos» y NO SHALL incluir el ícono de Recurrencias —lleva al listado general de recurrencias, que no tiene que ver con la cuenta en pantalla— ni el de compartidos, así que ahí muestra dos íconos: Search y Filtros. La app nativa SHALL usar el mismo botón de ícono (`ToolbarIconButton`) en la tab Actividad y en el detalle de cuenta.

Cada botón SHALL ser un cuadrado redondeado de 36×36px con border sutil (`border-border`, `bg-card`), texto/ícono `text-text-muted` con hover `text-text`. Sin label visible — solo el ícono Lucide y un `aria-label` para accesibilidad. El campo de búsqueda de Actividad SHALL usar el mismo borde, fondo y radio que los botones. Los accesos, en orden de izquierda a derecha:

1. **Búsqueda.** En Actividad: un campo con el ícono `Search` y el placeholder del catálogo, siempre a la vista, con un control para limpiar el texto cuando hay algo escrito. En el detalle de cuenta: el ícono `Search`, que al tocarlo se transforma en un **input expansible** que ocupa todo el ancho, con un botón "Cancelar" al lado; pulsar Cancelar (o limpiar el texto) vuelve a los íconos. En los dos casos el input dispara la búsqueda con debounce de 300ms, idéntico al patrón v2.
2. **Recurrencias** (ícono `Repeat`): link directo a `/activity/recurring`.
3. **Mostrar/ocultar compartidos** (ícono `Users`): alterna la preferencia normada en «El listado global permite mostrar u ocultar los movimientos compartidos»; se ve activo cuando los compartidos están ocultos.
4. **Filtros** (ícono `SlidersHorizontal`): abre el panel de filtros como **sheet desde la derecha** (overlay + panel ~440px). Cuando hay filtros de contenido activos, SHALL mostrar un badge navy circular con el conteo, posicionado absoluto en la esquina superior derecha del ícono.

El panel de filtros SHALL trabajar sobre un **borrador**, igual en web y en nativo, en Actividad y en el detalle de cuenta:
- lo que la persona elige dentro del panel NO SHALL cambiar la lista mientras el panel está abierto;
- **«Aplicar»** SHALL llevar el borrador a la lista y cerrar el panel;
- cerrar el panel sin aplicar (tocar afuera, el gesto de cerrar, la tecla Escape) SHALL descartar el borrador;
- al volver a abrirlo, el panel SHALL mostrar los filtros vigentes;
- **«Limpiar todo»** SHALL limpiar los filtros de la lista y cerrar el panel.

#### Scenario: La toolbar muestra cuatro íconos circulares cuando no hay búsqueda activa

En Actividad, el primero de los cuatro accesos es el campo de búsqueda, no un ícono.

- **WHEN** el usuario abre Actividad, en web o en la app nativa
- **THEN** la barra muestra un campo de búsqueda y, a su derecha, tres íconos: Repeat (Recurrencias), Users (Mostrar/ocultar compartidos) y SlidersHorizontal (Filtros)
- **AND** cada ícono es un cuadrado redondeado de 36px con border sutil y solo ícono
- **AND** no hay que tocar nada para empezar a escribir una búsqueda

#### Scenario: Escribir en el campo filtra con debounce

- **WHEN** el usuario escribe «coto» en el campo de búsqueda de Actividad
- **THEN** la búsqueda se aplica 300ms después de la última tecla
- **AND** aparece un control para limpiar el texto, que al tocarlo vacía el campo y quita la búsqueda

#### Scenario: El ícono Search expande a un input full-width

- **WHEN** el usuario toca el ícono Search en el detalle de una cuenta
- **THEN** la fila se transforma: el input de búsqueda toma el ancho completo y un botón "Cancelar" aparece al lado
- **AND** el input recibe el foco automáticamente

#### Scenario: Cancelar la búsqueda vuelve al estado de cuatro íconos

- **WHEN** el usuario presiona "Cancelar" en el modo búsqueda del detalle de una cuenta
- **THEN** la fila vuelve a mostrar sus íconos (Search y Filtros)
- **AND** el término de búsqueda se borra

#### Scenario: El ícono Recurrencias linkea a la página de gestión

- **WHEN** el usuario hace click en el ícono Repeat
- **THEN** navega a `/activity/recurring`

#### Scenario: El ícono Filtros abre el sheet desde la derecha

- **WHEN** el usuario hace click en el ícono SlidersHorizontal
- **THEN** se abre un overlay con un panel sheet pegado al borde derecho de la pantalla
- **AND** el panel contiene las fechas Desde/Hasta y selectores para tipo, categoría, cuenta (si aplica), moneda y rango de monto
- **AND** un footer con botones "Limpiar todo" y "Aplicar"

#### Scenario: El badge en el ícono Filtros refleja el conteo de filtros activos

- **WHEN** el usuario tiene filtros de contenido activos (tipo, categoría, cuenta, moneda, monto)
- **THEN** sobre el ícono SlidersHorizontal aparece un badge circular navy con el número de filtros activos
- **AND** el badge desaparece cuando no hay filtros activos

#### Scenario: En el detalle de cuenta la toolbar no ofrece Recurrencias

- **WHEN** el usuario abre el detalle de una cuenta, en web o en la app
- **THEN** la fila del título muestra los íconos Search y Filtros, sin el de Recurrencias ni el de compartidos

#### Scenario: Elegir en el panel no cambia la lista hasta Aplicar

- **WHEN** la persona abre el panel, elige la categoría «Comida» y la moneda USD
- **THEN** la lista detrás del panel no cambia
- **AND** al tocar «Aplicar», el panel se cierra y la lista muestra solo los movimientos de Comida en USD

#### Scenario: Cerrar sin aplicar descarta lo elegido

- **WHEN** la persona elige un filtro en el panel y lo cierra sin tocar «Aplicar»
- **THEN** la lista y los chips quedan como estaban
- **AND** al volver a abrir el panel, muestra los filtros vigentes, no lo que había elegido


### Requirement: La tab Actividad de mobile muestra el feed global de movimientos

La pestaña primaria **Actividad** de la app mobile SHALL renderizar el feed global de movimientos del usuario —todo el historial cuando no hay filtros; acotado por las fechas Desde/Hasta y **por filtros** cuando los hay—, como thin consumer del read compartido `getGlobalMovementsPage` de `@grana/transactions`.

La pantalla SHALL mostrar, desde el primer frame, el chrome siempre visible: el `PageHeader` nativo (navy) con el título de la sección y, como única acción, el botón de vencimientos por revisar cuando corresponde (ver «Los vencimientos por revisar viven en una pantalla propia, anunciada por un aviso» en la spec `recurring-occurrences`). NO SHALL haber selector de mes ni período por defecto: al entrar sin parámetros, las fechas **Desde/Hasta** de la hoja de filtros están vacías y el feed muestra todo el historial, del más nuevo al más viejo; si la dirección trae un mes, ese mes completa Desde/Hasta. Cambiar las fechas SHALL recargar el feed y volverlo a su primera página.

La lista SHALL reusar los primitivos nativos `MovementList` / `MovementRow` (`apps/mobile/components/movements/`), renderizando las filas del feed agrupadas por fecha, con una card por día (ver «El listado de Actividad muestra una card por día»). Las fechas del feed SHALL ser **independientes** del mes del dashboard (cambiar uno no mueve el otro).

**Barra de filtros.** La pantalla SHALL ofrecer, debajo de los avisos (sugerencia de recurrencia, reintegros a confirmar), la misma barra que la web: **búsqueda de texto libre** (campo siempre visible, que ocupa el ancho que dejan los botones), **Recurrencias**, **Mostrar/ocultar compartidos** y la **hoja de filtros** (`MovementFiltersSheet`) con fechas Desde/Hasta, tipo, cuenta, categoría, subcategoría, moneda y rango de monto; debajo, los **chips de filtro activos removibles**. Los otros tres accesos SHALL ser botones de ícono de 36px alineados a la derecha (`ToolbarIconButton`), los mismos que la web dibuja sobre su listado. El botón que abre la hoja SHALL mostrar el conteo de filtros activos; ese conteo **incluye las fechas** y **excluye la búsqueda**, que tiene su propio control. El **filtro de cuenta** SHALL ofrecerse sólo cuando hay dos o más cuentas que desambiguar.

**Los filtros SHALL resolverse en la base, no en memoria.** El estado de filtros SHALL proyectarse al contrato `MovementFilters` y viajar a la RPC `get_movements_page`; la pantalla NO SHALL filtrar las filas ya recibidas. La razón es de corrección, no de performance: el feed pagina, de modo que un filtro aplicado sobre las páginas cargadas devolvería las coincidencias **de esas páginas** en vez de las de todo el conjunto, y `hasMore` dejaría de describir el conjunto que el usuario está viendo. Esta es la diferencia de diseño con el toolbar del detalle de cuenta, que sí filtra en memoria porque tiene el historial completo de la cuenta cargado (ver la spec de `accounts`); las dos superficies comparten la hoja de filtros, no la forma de aplicarlos.

**El eje de tipo SHALL ser el `kind` derivado** (`MovementTypeFilter` = `FinancialMovement['kind']`), no la columna `transaction_type`. Es lo que el contrato `MovementFilters` ya declara y lo que la RPC ya compara, e incluye las distinciones que el usuario ve dibujadas en los badges de la fila (compra en cuotas, pago de resumen, reintegro).

**Las opciones de la hoja SHALL derivarse del catálogo** (cuentas activas, categorías activas y subcategorías de la categoría seleccionada), vía el read compartido `getMovementFilterOptions` de `@grana/transactions`. NO SHALL derivarse de las filas cargadas: sobre una lista paginada, eso produce un menú de filtros que crece al pedir más filas. Como consecuencia aceptada, el menú PUEDE ofrecer una opción que devuelva cero resultados; el empty-state de sin-resultados es lo que lo explica.

**La búsqueda del feed SHALL matchear el set canónico** definido en el requirement "Los campos buscables de la búsqueda de movimientos son un set único", resuelto por la RPC `get_movements_page`. El resultado SHALL coincidir con el del detalle de cuenta para la misma query: las dos superficies difieren en **dónde** corre el filtro (base vs. memoria), no en **qué** campos matchea.

La paginación SHALL ser por **scroll infinito** (ver «El listado global está paginado»): al acercarse al final de la lista, la pantalla SHALL pedir la página siguiente del mismo conjunto filtrado y agregarla debajo, mientras el read indique que quedan filas, sin tope y sin acción «cargar más». **Cualquier** cambio que mueva lo que se pide —fechas, búsqueda, tipo, cuenta, categoría, subcategoría, moneda, rango de monto, compartido, pagó, mostrar/ocultar compartidos, o limpiar— SHALL volver la lista a su primera página. Ese regreso y el cambio de filtro SHALL ocurrir juntos, para que no se pida ninguna página con el filtro nuevo mezclada con páginas del filtro viejo.

Cuando la lista queda vacía, la pantalla SHALL mostrar un empty-state con **dos** variantes, las mismas que la web (ver «El listado global de Actividad distingue el motivo de un resultado vacío»):

1. **Sin resultados** — hay filtros (las fechas incluidas) o búsqueda activos. SHALL ofrecer una acción para limpiarlos.
2. **Bienvenida** — no hay filtros ni búsqueda activos: como sin filtros la lista muestra todo el historial, una lista vacía significa que la persona no tiene ningún movimiento.

NO SHALL existir una variante de "mes vacío". Los copies SHALL leerse del catálogo compartido `@grana/i18n-messages`, sin agregar keys nuevas.

Las **filas del feed SHALL ser navegables**: tocar una fila SHALL abrir el detalle del movimiento (`/activity/[txId]`, ver el requirement del detalle nativo), pasando el contexto de origen (`?from=…`) para resolver el back. El `QuickAddFab` está **habilitado** (alta de movimiento, ver su requirement). El **breakdown por categoría** del feed web sigue explícitamente fuera de alcance: es otra superficie, normada por la spec `spending-by-category`. El **bloque de reintegros a confirmar** SÍ se renderiza sobre la lista; los **vencimientos por revisar** se anuncian con el botón del header, no sobre la lista. Cada uno está especificado en su propio requirement.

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
