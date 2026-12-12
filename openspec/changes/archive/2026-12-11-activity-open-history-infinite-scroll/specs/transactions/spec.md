## ADDED Requirements

### Requirement: El listado global de Actividad distingue el motivo de un resultado vacío

Cuando el listado global de Actividad no tiene resultados, el sistema SHALL mostrar un estado vacío acorde al **motivo**, no un único mensaje genérico. SHALL distinguir tres variantes:

- **Sin movimientos** (no hay búsqueda ni filtros activos): la persona nunca registró un movimiento. SHALL mostrar el mensaje de bienvenida ("Acá va a aparecer cada peso que se mueva") y una acción para registrar el primer movimiento. Como la lista sin filtros muestra todo el historial, esta variante solo puede darse en la primera vez.
- **Sin resultados de búsqueda** (hay un término de búsqueda activo y ningún filtro): un mensaje que indica que no se encontraron coincidencias y una acción para **limpiar la búsqueda**.
- **Sin resultados de filtro** (hay filtros activos: fechas, tipo, categoría, subcategoría, cuenta, moneda, rango de monto, compartido o pagó): un mensaje que indica que ningún movimiento cumple los filtros y una acción para **limpiar los filtros**.

Las **fechas** SHALL contar como un filtro más para esta clasificación, también cuando cubren exactamente un mes o cuando llegaron por un link. Actividad NO SHALL tener una variante de "mes vacío". Cuando coexisten búsqueda y filtros, prevalece la variante de **filtro**. Las acciones de limpiar SHALL operar sobre el **estado interno de filtros** (React state, no URL), coherente con la barra de filtros.

#### Scenario: Primera vez del usuario muestra bienvenida

- **WHEN** el usuario abre `/activity` por primera vez (sin ningún movimiento registrado) sin búsqueda ni filtros activos
- **THEN** el sistema muestra un estado de bienvenida con copy "Acá va a aparecer cada peso que se mueva"
- **AND** la acción abre el drawer de alta de movimiento (o `/activity/new` como fallback)

#### Scenario: Un mes en curso sin movimientos no es un estado vacío

- **WHEN** el usuario tiene movimientos en noviembre, ninguno en diciembre, abre Actividad el 11 de diciembre sin filtros
- **THEN** la lista muestra directamente los movimientos de noviembre, del más nuevo al más viejo
- **AND** no aparece ningún mensaje de mes vacío

#### Scenario: Búsqueda sin resultados ofrece limpiar la búsqueda

- **WHEN** el usuario tiene un término de búsqueda activo y ninguno de sus movimientos coincide
- **THEN** el sistema indica que no se encontraron resultados para ese término
- **AND** ofrece una acción para limpiar la búsqueda
- **AND** la acción de limpiar opera sobre el estado interno

#### Scenario: Filtros sin resultados ofrecen limpiar los filtros

- **WHEN** el usuario tiene filtros activos (por ejemplo tipo, categoría, cuenta, moneda o rango de monto) y ningún movimiento los cumple
- **THEN** el sistema indica que ningún movimiento cumple los filtros
- **AND** ofrece una acción para limpiar los filtros
- **AND** la acción de limpiar opera sobre el estado interno

#### Scenario: Unas fechas sin movimientos son un filtro sin resultados

- **WHEN** el usuario llega a Actividad con el mes `2026-10` desde un link, no tiene movimientos en octubre y no tiene otros filtros
- **THEN** el sistema muestra la variante de filtros sin resultados
- **AND** limpiar los filtros deja la lista sin fechas, con todo el historial

### Requirement: El módulo global de movimientos permite búsqueda y filtros sobre todo el historial
El sistema SHALL permitir filtrar el listado de Actividad por texto, **fechas (Desde y Hasta)**, tipo de movimiento, categoría, cuenta, **moneda**, **rango de monto** y **compartido** (con su sub-filtro **pagó**). Los filtros SHALL vivir en el state interno del cliente (React state via context en web), no en la URL; la dirección solo los siembra al entrar (ver «Actividad abre con los filtros que trae la dirección»).

La UI de filtros SHALL ser una **barra compacta** con los mismos botones y en el mismo orden en web y en nativo: **Buscar · Recurrencias · Mostrar/ocultar compartidos · Filtros** (este último con un contador de filtros activos); los filtros detallados (fechas, tipo, categoría, cuenta, moneda, rango de monto, compartido, pagó) SHALL vivir en un **panel desplegable** —el panel lateral en web de escritorio, la hoja inferior en web a ancho de teléfono y en nativo—, y los filtros activos SHALL mostrarse como **chips removibles** bajo la barra, junto con una acción "Limpiar todo". La búsqueda SHALL ser **instantánea** (sin botón de aplicar, con un breve debounce) y SHALL buscar en **todo el historial** del usuario, no solo en los movimientos ya paginados. El set de campos que la búsqueda matchea SHALL ser el canónico definido en el requirement "Los campos buscables de la búsqueda de movimientos son un set único"; en esta superficie el match lo resuelve la RPC `get_movements_page`.

Actividad NO SHALL tener selector de mes ni un período por defecto. Sin filtros, la lista SHALL mostrar **todos** los movimientos de la persona, del más nuevo al más viejo, con scroll infinito (ver «El listado global está paginado»). Los movimientos con fecha posterior a hoy SHALL quedar arriba de todo, porque son los de fecha más reciente. Al entrar sin parámetros, Desde y Hasta SHALL estar **vacíos**, y vacíos significan **sin límite de fechas**.

Las fechas **Desde** y **Hasta** del panel, en web igual que en nativo, SHALL ser un filtro más: puestas, son un chip removible que cuenta en el contador. Cuando cubren exactamente un mes calendario, el chip SHALL nombrar ese mes («Diciembre 2026»); si no, SHALL mostrar las fechas. Quitar el chip, o «Limpiar todo», SHALL volver a la lista sin límite de fechas. Se puede fijar solo una de las dos fechas. El filtro por cuenta SHALL mostrarse únicamente cuando el usuario tiene **dos o más cuentas**; con una sola cuenta no se ofrece.

El calendario de Desde y Hasta SHALL deshabilitar, en web de escritorio, en web a ancho de teléfono y en la app nativa:
- los días **posteriores a hoy** (fecha de hoy en la zona horaria financiera, `getTodayAR()`), en los dos campos;
- en **Hasta**, los días **anteriores a Desde**, si Desde está puesto;
- en **Desde**, los días **posteriores a Hasta**, si Hasta está puesto.

Un día deshabilitado SHALL verse y NO SHALL poder elegirse: el calendario no SHALL aceptarlo para corregirlo después a otra fecha. Como consecuencia aceptada, un rango de fechas nunca incluye movimientos con fecha futura; esos se ven sin filtro de fechas.

#### Scenario: Buscar por descripción de forma instantánea

- **WHEN** el usuario tipea en la búsqueda
- **THEN** el sistema filtra (con un breve debounce) los movimientos cuyo título, descripción efectiva, nombre de cuenta o nombre de institución coincida, sin requerir un botón de aplicar
- **AND** la coincidencia se busca en todo el historial, no solo en la página actual
- **AND** el término de búsqueda vive en React state (el componente lo lee del context de filtros)

#### Scenario: Sin filtros se ve todo, empezando por lo más reciente

- **WHEN** el usuario abre `/activity` sin parámetros el 11 de diciembre de 2026
- **THEN** la lista empieza por sus movimientos de diciembre de 2026, con los de fecha posterior a hoy arriba de todo
- **AND** al bajar continúa con los de noviembre y los anteriores
- **AND** en el panel de filtros Desde y Hasta están vacíos
- **AND** bajo la barra no aparece ningún chip de fechas y el botón «Filtros» no muestra contador

#### Scenario: La misma barra en las dos plataformas (mobile)

- **WHEN** el usuario abre Actividad en la app nativa
- **THEN** la barra muestra Buscar, Recurrencias, Mostrar/ocultar compartidos y Filtros, en ese orden, como en web
- **AND** Recurrencias no se repite en el encabezado de la pantalla

#### Scenario: No hay selector de mes

- **WHEN** el usuario abre Actividad en web o en nativo
- **THEN** no hay flechas ni selector de mes en la pantalla
- **AND** las fechas se cambian desde el panel de filtros
- **AND** no hay un gráfico por categoría en la pantalla

#### Scenario: Rango personalizado

- **WHEN** el usuario fija Desde = 15/11/2026 y Hasta = 10/12/2026 en el panel
- **THEN** la lista muestra los movimientos de ese tramo
- **AND** el chip muestra «15/11/26 – 10/12/26»
- **AND** la URL no cambia

#### Scenario: Quitar las fechas muestra todo el historial

- **WHEN** el usuario quita el chip de fechas
- **THEN** la lista muestra todos sus movimientos, del más nuevo al más viejo, con scroll infinito
- **AND** Desde y Hasta quedan vacíos

#### Scenario: El calendario no deja elegir días futuros

- **WHEN** el 11 de diciembre de 2026 el usuario abre el calendario de Desde o de Hasta
- **THEN** los días desde el 12 de diciembre de 2026 en adelante aparecen deshabilitados y no se pueden elegir

#### Scenario: Hasta no puede quedar antes que Desde

- **WHEN** el usuario tiene Desde = 10/11/2026 y abre el calendario de Hasta
- **THEN** los días anteriores al 10/11/2026 aparecen deshabilitados y no se pueden elegir

#### Scenario: Desde no puede quedar después de Hasta

- **WHEN** el usuario tiene Hasta = 20/11/2026 y abre el calendario de Desde
- **THEN** los días posteriores al 20/11/2026 aparecen deshabilitados y no se pueden elegir

#### Scenario: El calendario acotado se comporta igual en nativo (mobile)

- **WHEN** en la app nativa el usuario tiene Desde = 10/11/2026 y abre el calendario de Hasta
- **THEN** los días anteriores al 10/11/2026 y los posteriores a hoy aparecen deshabilitados en el selector del sistema
- **AND** la pantalla no corrige en silencio una fecha elegida a otra distinta

#### Scenario: Filtrar por moneda

- **WHEN** el usuario filtra por ARS o por USD
- **THEN** el sistema muestra solo los movimientos de esa moneda
- **AND** nunca combina ni convierte montos de monedas distintas

#### Scenario: Filtrar por cuenta cuando hay dos o más cuentas

- **WHEN** un usuario con dos o más cuentas filtra por una cuenta específica
- **THEN** el sistema muestra movimientos donde esa cuenta participa como origen, destino, cuenta de pago o tarjeta relacionada según el tipo funcional del movimiento
- **AND** un usuario con una sola cuenta no ve el filtro por cuenta

#### Scenario: Filtros activos como chips removibles

- **WHEN** hay uno o más filtros aplicados
- **THEN** el sistema los muestra como chips removibles bajo la barra y un contador en el botón "Filtros"
- **AND** quitar un chip elimina ese filtro del estado interno y reconsulta la sección de movimientos
- **AND** la URL no se modifica

### Requirement: La tab Actividad de mobile muestra el feed global de movimientos

La pestaña primaria **Actividad** de la app mobile SHALL renderizar el feed global de movimientos del usuario —todo el historial cuando no hay filtros; acotado por las fechas Desde/Hasta y **por filtros** cuando los hay—, como thin consumer del read compartido `getGlobalMovementsPage` de `@grana/transactions`.

La pantalla SHALL mostrar, desde el primer frame, el chrome siempre visible: el `PageHeader` nativo (navy) con el título de la sección, sin acciones. NO SHALL haber selector de mes ni período por defecto: al entrar sin parámetros, las fechas **Desde/Hasta** de la hoja de filtros están vacías y el feed muestra todo el historial, del más nuevo al más viejo; si la dirección trae un mes, ese mes completa Desde/Hasta. Cambiar las fechas SHALL recargar el feed y volverlo a su primera página.

La lista SHALL reusar los primitivos nativos `MovementList` / `MovementRow` (`apps/mobile/components/movements/`), renderizando las filas del feed agrupadas por fecha. Las fechas del feed SHALL ser **independientes** del mes del dashboard (cambiar uno no mueve el otro).

**Barra de filtros.** La pantalla SHALL ofrecer, debajo de los avisos (sugerencia de recurrencia, vencimientos por revisar, reintegros a confirmar), la misma barra que la web: **búsqueda de texto libre** (input inline que se despliega desde un botón de ícono), **Recurrencias**, **Mostrar/ocultar compartidos** y la **hoja de filtros** (`MovementFiltersSheet`) con fechas Desde/Hasta, tipo, cuenta, categoría, subcategoría, moneda y rango de monto; debajo, los **chips de filtro activos removibles**. Los accesos SHALL ser botones de ícono de 36px alineados a la derecha (`ToolbarIconButton`), los mismos que la web dibuja sobre su listado. El botón que abre la hoja SHALL mostrar el conteo de filtros activos; ese conteo **incluye las fechas** y **excluye la búsqueda**, que tiene su propio control. El **filtro de cuenta** SHALL ofrecerse sólo cuando hay dos o más cuentas que desambiguar.

**Los filtros SHALL resolverse en la base, no en memoria.** El estado de filtros SHALL proyectarse al contrato `MovementFilters` y viajar a la RPC `get_movements_page`; la pantalla NO SHALL filtrar las filas ya recibidas. La razón es de corrección, no de performance: el feed pagina, de modo que un filtro aplicado sobre las páginas cargadas devolvería las coincidencias **de esas páginas** en vez de las de todo el conjunto, y `hasMore` dejaría de describir el conjunto que el usuario está viendo. Esta es la diferencia de diseño con el toolbar del detalle de cuenta, que sí filtra en memoria porque tiene el historial completo de la cuenta cargado (ver la spec de `accounts`); las dos superficies comparten la hoja de filtros, no la forma de aplicarlos.

**El eje de tipo SHALL ser el `kind` derivado** (`MovementTypeFilter` = `FinancialMovement['kind']`), no la columna `transaction_type`. Es lo que el contrato `MovementFilters` ya declara y lo que la RPC ya compara, e incluye las distinciones que el usuario ve dibujadas en los badges de la fila (compra en cuotas, pago de resumen, reintegro).

**Las opciones de la hoja SHALL derivarse del catálogo** (cuentas activas, categorías activas y subcategorías de la categoría seleccionada), vía el read compartido `getMovementFilterOptions` de `@grana/transactions`. NO SHALL derivarse de las filas cargadas: sobre una lista paginada, eso produce un menú de filtros que crece al pedir más filas. Como consecuencia aceptada, el menú PUEDE ofrecer una opción que devuelva cero resultados; el empty-state de sin-resultados es lo que lo explica.

**La búsqueda del feed SHALL matchear el set canónico** definido en el requirement "Los campos buscables de la búsqueda de movimientos son un set único", resuelto por la RPC `get_movements_page`. El resultado SHALL coincidir con el del detalle de cuenta para la misma query: las dos superficies difieren en **dónde** corre el filtro (base vs. memoria), no en **qué** campos matchea.

La paginación SHALL ser por **scroll infinito** (ver «El listado global está paginado»): al acercarse al final de la lista, la pantalla SHALL pedir la página siguiente del mismo conjunto filtrado y agregarla debajo, mientras el read indique que quedan filas, sin tope y sin acción «cargar más». **Cualquier** cambio que mueva lo que se pide —fechas, búsqueda, tipo, cuenta, categoría, subcategoría, moneda, rango de monto, compartido, pagó, mostrar/ocultar compartidos, o limpiar— SHALL volver la lista a su primera página. Ese regreso y el cambio de filtro SHALL ocurrir juntos, para que no se pida ninguna página con el filtro nuevo mezclada con páginas del filtro viejo.

Cuando la lista queda vacía, la pantalla SHALL mostrar un empty-state con **dos** variantes, las mismas que la web (ver «El listado global de Actividad distingue el motivo de un resultado vacío»):

1. **Sin resultados** — hay filtros (las fechas incluidas) o búsqueda activos. SHALL ofrecer una acción para limpiarlos.
2. **Bienvenida** — no hay filtros ni búsqueda activos: como sin filtros la lista muestra todo el historial, una lista vacía significa que la persona no tiene ningún movimiento.

NO SHALL existir una variante de "mes vacío". Los copies SHALL leerse del catálogo compartido `@grana/i18n-messages`, sin agregar keys nuevas.

Las **filas del feed SHALL ser navegables**: tocar una fila SHALL abrir el detalle del movimiento (`/activity/[txId]`, ver el requirement del detalle nativo), pasando el contexto de origen (`?from=…`) para resolver el back. El `QuickAddFab` está **habilitado** (alta de movimiento, ver su requirement). El **breakdown por categoría** del feed web sigue explícitamente fuera de alcance: es otra superficie, normada por la spec `spending-by-category`. Los **bloques de pendientes** (recurrencias y reintegros) SÍ se renderizan sobre la lista, cada uno especificado en su propio requirement.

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

## MODIFIED Requirements

### Requirement: El listado global está paginado

El sistema SHALL paginar el listado global de Actividad con **scroll infinito**, en web de escritorio, en web a ancho de teléfono y en la app nativa. La lista SHALL mostrar primero una página inicial, los movimientos más recientes, y SHALL pedir la página siguiente cuando la persona llega al final de la lista, sin ningún botón ni acción extra. Así SHALL seguir hasta que no quede ningún movimiento que cumpla los filtros. Actividad NO SHALL tener un tope de filas: con la lista sin filtros, el scroll SHALL llegar hasta el primer movimiento de la persona. Actividad NO SHALL ofrecer la acción «Cargar más».

Cada página nueva SHALL agregarse debajo de las ya mostradas, respetando el mismo orden funcional del listado global, sin reemplazarlas ni volver la lista al principio. Mientras se pide una página, el final de la lista SHALL mostrar un indicador de carga. Si esa página falla, el final de la lista SHALL ofrecer reintentar, sin perder las filas ya mostradas. El estado de paginación vive en el estado de la pantalla, no en la URL.

El detalle de una cuenta NO cambia: conserva su acción «Cargar más» (ver «El usuario puede ver la lista de transacciones de una cuenta»).

#### Scenario: El usuario carga más movimientos

- **WHEN** el usuario abre `/activity` y existen más movimientos que el tamaño inicial de página
- **THEN** el sistema muestra los movimientos más recientes primero
- **AND** al llegar al final de la lista se cargan los siguientes y aparecen debajo, sin tocar ningún botón
- **AND** los movimientos adicionales respetan el mismo orden funcional del listado global y los filtros activos

#### Scenario: El scroll llega hasta el primer movimiento

- **WHEN** el usuario tiene 1.200 movimientos, no tiene filtros y baja por Actividad
- **THEN** la lista sigue cargando páginas hasta mostrar el más viejo
- **AND** ahí deja de pedir páginas y no muestra indicador de carga

#### Scenario: Una página que falla se puede reintentar

- **WHEN** el pedido de la página siguiente falla
- **THEN** las filas ya cargadas siguen a la vista
- **AND** el final de la lista ofrece reintentar ese pedido

#### Scenario: Las tres superficies se comportan igual

- **WHEN** el usuario baja hasta el final de Actividad en web de escritorio, en web a ancho de teléfono o en la app nativa
- **THEN** en las tres se cargan más movimientos de la misma forma, sin botón «Cargar más»

### Requirement: Actividad abre con los filtros que trae la dirección
Actividad SHALL poder abrirse con filtros ya aplicados, en **ambas plataformas**: en web vía parámetros de la dirección (`/activity?…`), en la app nativa vía los parámetros con que se navega a la pestaña. Los filtros que PUEDEN llegar así son: **mes** (que se convierte en las fechas **Desde** y **Hasta** del primer al último día de ese mes, sea el mes en curso u otro, y se ve como el chip de ese mes), **moneda**, **tipo**, **categoría**, **subcategoría**, **cuenta**, **compartido** y **pagó**. La traducción entre parámetros y filtros SHALL ser **una sola**, compartida por las dos plataformas, para que el mismo enlace abra la misma vista en las dos.

Los parámetros SHALL leerse **una única vez, al entrar**. A partir de ahí los filtros viven en el estado de la pantalla, como cualquier filtro que la persona ponga a mano: aparecen como chips removibles, cuentan en el contador de «Filtros» y se quitan igual. Cambiar un filtro después de entrar NO SHALL modificar la dirección, NO SHALL agregar una entrada al historial del navegador y NO SHALL recargar la pantalla.

Un parámetro con un valor que no se entiende (un mes mal escrito, una categoría que no existe o no es visible para la persona, una subcategoría sin su categoría, un «pagó» sin «compartido») SHALL ignorarse en silencio: la pantalla abre con los demás filtros válidos, nunca con un error.

Entrar a Actividad **sin** parámetros —desde la pestaña— SHALL abrir siempre en el estado por defecto (sin fechas ni otros filtros: todo el historial), aunque la visita anterior haya llegado con filtros. Un link sin mes NO SHALL agregar fechas: abre con todo el historial acotado por los demás filtros que trae.

Cada **entrada** a Actividad desde otra pantalla SHALL abrir con los filtros que trae, **aunque sean los mismos de la visita anterior** y aunque la persona los haya cambiado durante esa visita. En la app nativa la pestaña sigue viva en segundo plano, así que cada entrada SHALL distinguirse de la anterior; volver desde el detalle de un movimiento NO es una entrada y conserva la lista como estaba.

#### Scenario: Llegar con mes y categoría

- **WHEN** el usuario abre `/activity` con el mes `2026-11`, la categoría «Comida» y la moneda ARS
- **THEN** la lista muestra del 1 al 30 de noviembre de 2026, filtrada por «Comida» en pesos
- **AND** aparecen los chips «Noviembre 2026», «Comida» y «ARS» y el contador de «Filtros» los cuenta

#### Scenario: Cambiar un filtro después de llegar no toca la dirección

- **WHEN** el usuario llegó con filtros y quita el chip «Comida»
- **THEN** la lista se reconsulta sin esa categoría
- **AND** la dirección no cambia, el historial no gana una entrada y la pantalla no se recarga

#### Scenario: Un valor que no se entiende se ignora

- **WHEN** el usuario abre Actividad con una categoría que no existe y el mes `2026-11`
- **THEN** la pantalla abre en noviembre de 2026 sin filtro de categoría
- **AND** no muestra ningún error

#### Scenario: Volver desde el detalle conserva los filtros con que se llegó

- **WHEN** el usuario llegó a Actividad desde Hogar con «Compartido» y el mes `2026-11`, abrió un movimiento y toca volver
- **THEN** regresa a Actividad con «Compartido» y noviembre de 2026 todavía aplicados

#### Scenario: Volver a entrar con los mismos filtros los vuelve a poner

- **WHEN** el usuario llegó a Actividad desde Hogar con «Compartido» y el mes `2026-11`, quitó el chip «Compartido», volvió a Hogar y tocó de nuevo «Ver todo»
- **THEN** Actividad abre otra vez con «Compartido» y noviembre de 2026 aplicados

#### Scenario: Entrar desde la pestaña limpia lo que trajo la visita anterior

- **WHEN** el usuario llegó a Actividad desde Hogar con «Compartido», fue a otra pestaña y vuelve a tocar «Actividad»
- **THEN** la pantalla abre sin fechas ni otros filtros, con todo el historial

#### Scenario: Un link con el mes en curso lo muestra como filtro

- **WHEN** el 11 de diciembre de 2026 el usuario llega a Actividad desde un atajo con el mes `2026-12`
- **THEN** Desde = 01/12/2026 y Hasta = 31/12/2026, con el chip «Diciembre 2026» y el contador de «Filtros» contándolo
- **AND** quitar ese chip muestra todo el historial

#### Scenario: Un link sin mes no agrega fechas

- **WHEN** el usuario llega a Actividad con la categoría «Comida» y sin mes
- **THEN** la lista muestra todos sus movimientos de «Comida», del más nuevo al más viejo
- **AND** Desde y Hasta están vacíos

#### Scenario: El mismo enlace abre lo mismo en las dos plataformas (mobile)

- **WHEN** desde la app nativa se navega a Actividad con «compartido» y el mes `2026-11`
- **THEN** la pantalla nativa abre con los mismos filtros y chips que la web para esos parámetros

### Requirement: El estado de filtros de Actividad vive en la pantalla y la dirección solo lo siembra al entrar
`apps/web` SHALL mantener el estado interactivo de Actividad (`/activity`) —filtros (fechas incluidas), currency, búsqueda, paginación— en React state interno de la ruta, no en query strings de la URL.

La dirección de Actividad SHALL interpretar parámetros de filtro **solo al entrar**, como semilla del estado inicial (ver el requirement «Actividad abre con los filtros que trae la dirección»). Después de esa lectura, ningún cambio de estado SHALL escribirse en la dirección. La paginación (`limit`) NO SHALL aceptarse como parámetro.

Recargar la página (F5) SHALL volver a sembrar el estado con los parámetros que tenga la dirección en ese momento: sin parámetros, el estado por defecto (sin fechas ni otros filtros, sin búsqueda: todo el historial); con parámetros, los filtros con que se llegó. Lo que la persona cambió a mano después de entrar se pierde al recargar. Este es el comportamiento intencional.

Los componentes hijos de la ruta (chips de filtro removibles, panel de filtros, búsqueda) SHALL leer y mutar este estado mediante un context y hook compartidos provistos por el shell de la ruta. Cualquier acción de "limpiar filtros" o "limpiar búsqueda" SHALL operar sobre este estado, no sobre la URL.

#### Scenario: Cambiar las fechas no toca la URL

- **WHEN** el usuario está en `/activity` y cambia «Desde» en el panel de filtros
- **THEN** el contenido se actualiza para mostrar las nuevas fechas
- **AND** la URL en la barra del browser no cambia
- **AND** la historia del browser NO recibe una nueva entrada

#### Scenario: F5 sin parámetros limpia todos los filtros

- **WHEN** el usuario entró a `/activity` sin parámetros, aplicó filtros (ej. categoría X, búsqueda "café", currency USD)
- **AND** recarga la página (F5)
- **THEN** la pantalla vuelve al estado por defecto: sin fechas ni otros filtros ni búsqueda, con todo el historial

#### Scenario: F5 con parámetros vuelve a los filtros con que se llegó

- **WHEN** el usuario llegó a `/activity` con «Compartido» y el mes `2026-11`, después quitó «Compartido»
- **AND** recarga la página (F5)
- **THEN** la pantalla vuelve a mostrar noviembre de 2026 con «Compartido» activo

#### Scenario: La paginación no se acepta como parámetro

- **WHEN** el usuario entra a `/activity` con un parámetro de límite de filas
- **THEN** la lista abre con el tamaño de página por defecto

#### Scenario: Acción "Limpiar filtros" opera sobre state, no URL

- **WHEN** el usuario tiene filtros activos y clickea "Limpiar filtros" (en un chip o en un botón global)
- **THEN** los filtros vuelven a su default, sin fechas
- **AND** el contenido se reconsulta con los filtros limpios y muestra todo el historial
- **AND** la URL no cambia

### Requirement: Web y nativo comparten una sola implementación de los filtros de movimientos

Las reglas de los filtros de movimientos SHALL vivir **una sola vez**, en `@grana/transactions`, como lógica pura que web y nativo consumen, para Actividad y para el detalle de cuenta. Ninguna app SHALL reescribir estas reglas:

- la forma del estado y su valor al entrar, incluida la siembra desde la dirección;
- las transiciones, entre ellas:
  - cambiar de categoría borra la subcategoría;
  - una subcategoría sin categoría no se aplica;
  - apagar «Compartido» se lleva «Pagó»;
- qué borran «Limpiar todo» y la limpieza del estado vacío;
- el conteo del botón «Filtros» y los chips activos, con lo que quita cada uno;
- la proyección al contrato `MovementFilters`, con la preferencia de mostrar/ocultar compartidos;
- cuándo las fechas cubren exactamente un mes y cuándo la lista es un drill puro de categoría;
- la variante del estado vacío;
- cuándo un cambio vuelve la lista a la primera página.

Cada app SHALL conservar solo lo que su plataforma impone:
- dónde guarda el estado (en web, un reducer con contexto; en nativo, estado de la pantalla);
- cómo dibuja el panel y los chips;
- dónde aplica los filtros: Actividad en la base, el detalle de cuenta en memoria. Para el detalle de cuenta, la regla de qué movimiento coincide con los filtros es también una sola, compartida.

La búsqueda SHALL recortarse (sin espacios al principio ni al final) antes de aplicarse, en las dos plataformas; una búsqueda hecha solo de espacios equivale a no buscar.

La lista SHALL volver a la primera página **solo cuando cambia lo que se pide**, es decir, cuando cambia la proyección de los filtros. Un cambio que no la mueve NO SHALL achicar una lista que la persona había expandido, con «Cargar más» en el detalle de cuenta o con el scroll en Actividad.

El valor al entrar de Actividad SHALL ser el mismo en las dos apps: sin parámetros, sin fechas; con un mes, ese mes como Desde/Hasta.

#### Scenario: Un filtro nuevo se escribe una vez

- **WHEN** se agrega un filtro de movimientos
- **THEN** su estado, sus transiciones, su chip, su conteo y su proyección se escriben en `@grana/transactions`
- **AND** web y nativo solo agregan el control que lo dibuja en su panel

#### Scenario: El mismo estado produce lo mismo en las dos apps

- **WHEN** web y nativo tienen los mismos filtros elegidos
- **THEN** el botón «Filtros» muestra el mismo número
- **AND** se ven los mismos chips
- **AND** la consulta pedida es la misma
- **AND** el estado vacío, si la lista queda vacía, es la misma variante

#### Scenario: La búsqueda ignora los espacios de más

- **WHEN** la persona busca «  coto  » en web o en nativo
- **THEN** la lista muestra lo mismo que buscando «coto»
- **AND** buscar solo espacios muestra la lista sin búsqueda

#### Scenario: Un cambio que no mueve la consulta conserva la lista expandida

- **WHEN** la persona expandió la lista (con «Cargar más» en el detalle de cuenta o bajando en Actividad) y hace un cambio que deja igual lo que se pide
- **THEN** la lista conserva las filas que ya mostraba

#### Scenario: Las dos apps entran a Actividad igual

- **WHEN** web y nativo abren Actividad sin parámetros
- **THEN** en las dos Desde y Hasta están vacíos y el botón «Filtros» no muestra contador

## REMOVED Requirements

### Requirement: El listado global distingue el motivo de un resultado vacío
**Reason**: Tenía una variante de "mes vacío" que dejó de existir: Actividad sin filtros muestra todo el historial, así que un mes sin movimientos ya no es un estado de la pantalla.
**Migration**: Reemplazado por «El listado global de Actividad distingue el motivo de un resultado vacío», donde las fechas cuentan como filtro y la lista vacía sin filtros solo puede ser la primera vez.

### Requirement: El módulo global de movimientos permite búsqueda y filtros
**Reason**: Fijaba el mes en curso como período por defecto de Actividad, puesto como filtro en Desde/Hasta.
**Migration**: Reemplazado por «El módulo global de movimientos permite búsqueda y filtros sobre todo el historial»: sin filtros se ve todo, las fechas vacías no cuentan como filtro y el calendario queda acotado.

### Requirement: La tab Actividad de mobile muestra el feed global acotado por fechas
**Reason**: Describía el feed nativo arrancando en el mes en curso, con «cargar más» hasta un tope y una variante de "mes vacío".
**Migration**: Reemplazado por «La tab Actividad de mobile muestra el feed global de movimientos», con todo el historial por defecto, scroll infinito y dos variantes de estado vacío.
