## ADDED Requirements

### Requirement: La sección de movimientos se llama Actividad y vive en `/activity`
La sección global de movimientos SHALL llamarse **Actividad** en todo texto visible —pestaña, título de la pantalla, menú, accesos desde otras pantallas— en web y en la app nativa, leído del catálogo `@grana/i18n-messages` («Actividad» / «Activity»). La palabra «movimiento» SHALL seguir nombrando a cada registro individual («Nuevo movimiento», «Detalle del movimiento»): lo que cambia es el nombre de la sección, no el de la cosa.

La dirección de la sección SHALL ser `/activity`, y toda su sub-árbol SHALL colgar de ahí: el detalle (`/activity/<id>`), la edición (`/activity/<id>/edit`), las recurrencias (`/activity/recurring/**`) y «Vencimientos por revisar» (`/activity/recurring/review`). En la app nativa las rutas SHALL llevar el mismo segmento `activity`.

En web, toda dirección bajo `/transactions` SHALL **redirigir** a su equivalente bajo `/activity`, conservando el resto de la dirección y sus parámetros, para que un enlace guardado siga llevando al mismo lugar. Ningún enlace interno del producto SHALL apuntar a `/transactions`.

#### Scenario: La pestaña dice Actividad

- **WHEN** el usuario mira la barra de pestañas o el menú lateral, en web o en la app nativa
- **THEN** la sección se llama «Actividad»
- **AND** al entrar, el título de la pantalla es «Actividad»

#### Scenario: Un enlace viejo sigue funcionando

- **WHEN** el usuario abre un enlace guardado a `/transactions/<id>?from=account:abc`
- **THEN** llega a `/activity/<id>?from=account:abc`
- **AND** ve el mismo movimiento con la misma salida hacia atrás

#### Scenario: Ningún enlace interno usa la dirección vieja

- **WHEN** se busca `'/transactions` como destino de navegación en `apps/web` y `apps/mobile`
- **THEN** no aparece ninguno, salvo la regla de redirección

### Requirement: Actividad abre con los filtros que trae la dirección
Actividad SHALL poder abrirse con filtros ya aplicados, en **ambas plataformas**: en web vía parámetros de la dirección (`/activity?…`), en la app nativa vía los parámetros con que se navega a la pestaña. Los filtros que PUEDEN llegar así son: **mes** (que se convierte en las fechas **Desde** y **Hasta** del primer al último día de ese mes), **moneda**, **tipo**, **categoría**, **subcategoría**, **cuenta**, **compartido** y **pagó**. La traducción entre parámetros y filtros SHALL ser **una sola**, compartida por las dos plataformas, para que el mismo enlace abra la misma vista en las dos.

Los parámetros SHALL leerse **una única vez, al entrar**. A partir de ahí los filtros viven en el estado de la pantalla, como cualquier filtro que la persona ponga a mano: aparecen como chips removibles, cuentan en el contador de «Filtros» y se quitan igual. Cambiar un filtro después de entrar NO SHALL modificar la dirección, NO SHALL agregar una entrada al historial del navegador y NO SHALL recargar la pantalla.

Un parámetro con un valor que no se entiende (un mes mal escrito, una categoría que no existe o no es visible para la persona, una subcategoría sin su categoría, un «pagó» sin «compartido») SHALL ignorarse en silencio: la pantalla abre con los demás filtros válidos, nunca con un error.

Entrar a Actividad **sin** parámetros —desde la pestaña— SHALL abrir siempre en el estado por defecto (Desde y Hasta en el mes actual, sin otros filtros), aunque la visita anterior haya llegado con filtros.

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

#### Scenario: Entrar desde la pestaña limpia lo que trajo la visita anterior

- **WHEN** el usuario llegó a Actividad desde Hogar con «Compartido», fue a otra pestaña y vuelve a tocar «Actividad»
- **THEN** la pantalla abre con Desde y Hasta en el mes actual y sin otros filtros

#### Scenario: El mismo enlace abre lo mismo en las dos plataformas (mobile)

- **WHEN** desde la app nativa se navega a Actividad con «compartido» y el mes `2026-11`
- **THEN** la pantalla nativa abre con los mismos filtros y chips que la web para esos parámetros

### Requirement: El filtro «Compartido» acota la lista a los movimientos del hogar
El panel de filtros de Actividad SHALL ofrecer, en ambas plataformas, un filtro **«Compartido»** que deja en la lista solo los movimientos compartidos del hogar (`is_shared = true`): los que cargó la persona **y** los que cargó el otro miembro. El filtro SHALL ofrecerse solo cuando la persona pertenece a un hogar. Es un filtro de contenido: se muestra como chip removible, cuenta en el contador y se resuelve en la consulta paginada, nunca descartando filas ya recibidas.

Mientras «Compartido» está activo, el panel SHALL ofrecer un segundo filtro **«Pagó»**, de tres valores: **Todos** (por defecto), **Yo** y **{nombre del otro miembro}**. «Yo» deja los movimientos que cargó la persona; el nombre del otro miembro, los que cargó él o ella. Elegir un valor distinto de «Todos» SHALL agregar el chip «Pagó: {valor}». Quitar el chip «Compartido» SHALL quitar también el de «Pagó».

Combinar «Compartido» con una categoría SHALL tratarse como un filtro superpuesto: la lista usa la lectura general (la misma que con cuenta, tipo, monto o búsqueda), no la lista devengada del desglose.

#### Scenario: Compartido muestra los gastos de las dos personas

- **WHEN** en el mes el usuario pagó un súper compartido y el otro miembro pagó la luz compartida, y el usuario activa «Compartido»
- **THEN** la lista muestra los dos
- **AND** no muestra los gastos no compartidos del usuario

#### Scenario: Pagó por la otra persona

- **WHEN** con «Compartido» activo el usuario elige «Pagó: Ana»
- **THEN** la lista muestra solo los movimientos compartidos que cargó Ana
- **AND** aparece el chip «Pagó: Ana» junto al chip «Compartido»

#### Scenario: Sin Compartido no hay Pagó

- **WHEN** el usuario quita el chip «Compartido»
- **THEN** desaparece también el chip «Pagó»
- **AND** el panel deja de ofrecer el filtro «Pagó»

#### Scenario: Sin hogar no hay filtro Compartido

- **WHEN** el usuario no pertenece a ningún hogar
- **THEN** el panel de filtros no ofrece «Compartido» ni «Pagó»

### Requirement: El estado de filtros de Actividad vive en la pantalla y la dirección solo lo siembra al entrar
`apps/web` SHALL mantener el estado interactivo de Actividad (`/activity`) —filtros (fechas incluidas), currency, búsqueda, paginación— en React state interno de la ruta, no en query strings de la URL.

La dirección de Actividad SHALL interpretar parámetros de filtro **solo al entrar**, como semilla del estado inicial (ver el requirement «Actividad abre con los filtros que trae la dirección»). Después de esa lectura, ningún cambio de estado SHALL escribirse en la dirección. La paginación (`limit`) NO SHALL aceptarse como parámetro.

Recargar la página (F5) SHALL volver a sembrar el estado con los parámetros que tenga la dirección en ese momento: sin parámetros, el estado por defecto (Desde y Hasta en el mes actual según `getTodayAR()`, sin filtros adicionales, sin búsqueda); con parámetros, los filtros con que se llegó. Lo que la persona cambió a mano después de entrar se pierde al recargar. Este es el comportamiento intencional.

Los componentes hijos de la ruta (chips de filtro removibles, panel de filtros, búsqueda) SHALL leer y mutar este estado mediante un context y hook compartidos provistos por el shell de la ruta. Cualquier acción de "limpiar filtros" o "limpiar búsqueda" SHALL operar sobre este estado, no sobre la URL.

#### Scenario: Cambiar las fechas no toca la URL

- **WHEN** el usuario está en `/activity` y cambia «Desde» en el panel de filtros
- **THEN** el contenido se actualiza para mostrar las nuevas fechas
- **AND** la URL en la barra del browser no cambia
- **AND** la historia del browser NO recibe una nueva entrada

#### Scenario: F5 sin parámetros limpia todos los filtros

- **WHEN** el usuario entró a `/activity` sin parámetros, aplicó filtros (ej. categoría X, búsqueda "café", currency USD)
- **AND** recarga la página (F5)
- **THEN** la pantalla vuelve al estado por defecto: Desde y Hasta en el mes actual, sin otros filtros ni búsqueda

#### Scenario: F5 con parámetros vuelve a los filtros con que se llegó

- **WHEN** el usuario llegó a `/activity` con «Compartido» y el mes `2026-11`, después quitó «Compartido»
- **AND** recarga la página (F5)
- **THEN** la pantalla vuelve a mostrar noviembre de 2026 con «Compartido» activo

#### Scenario: La paginación no se acepta como parámetro

- **WHEN** el usuario entra a `/activity` con un parámetro de límite de filas
- **THEN** la lista abre con el tamaño de página por defecto

#### Scenario: Acción "Limpiar filtros" opera sobre state, no URL

- **WHEN** el usuario tiene filtros activos y clickea "Limpiar filtros" (en un chip o en un botón global)
- **THEN** los filtros vuelven a su default
- **AND** el contenido se reconsulta con los filtros limpios
- **AND** la URL no cambia

### Requirement: Las rutas de movimiento son canónicas bajo `/activity`
Cada movimiento SHALL tener URLs canónicas bajo `/activity` para su **detalle** y su **edición**: el detalle en `/activity/<id>` y la edición en `/activity/<id>/edit`. Las direcciones equivalentes bajo `/transactions` SHALL existir solo como redirección (ver «La sección de movimientos se llama Actividad y vive en `/activity`»). **El alta NO tiene URL canónica** — vive exclusivamente en el drawer (ver requirement "El usuario puede registrar un movimiento desde el módulo global"). El árbol scoped por cuenta `/accounts/<id>/transactions/*` (alta, detalle, edición) NO SHALL existir.

El contexto de cuenta SHALL transmitirse, para el detalle y la edición, por query param: `?from=<origen>` determina la navegación de retorno y la perspectiva de la pantalla; sin `from`, el retorno es `/activity`. Los accesos desde el listado de cuenta y de tarjeta al detalle (filas) SHALL apuntar a la ruta canónica con ese param. Los CTAs de alta desde detalle de cuenta o tarjeta SHALL invocar el drawer con la cuenta pre-seleccionada (`openCreate(<accountId>)`); NO SHALL navegar a una URL.

#### Scenario: Una sola URL por movimiento

- **WHEN** el usuario abre un movimiento desde la lista de Actividad o desde la lista de una cuenta
- **THEN** llega a `/activity/<id>`, la misma URL en ambos casos
- **AND** el `?from=` ajusta sólo el back-nav del detalle (a Actividad, a la cuenta o a la tarjeta de origen)

#### Scenario: Alta pre-seleccionando una cuenta desde el detalle de una cuenta o tarjeta

- **WHEN** el usuario toca "registrar" desde el detalle de una cuenta o "registrar consumo" desde una tarjeta
- **THEN** el call-site llama `useMovementDrawer().openCreate(<accountId>)`
- **AND** el drawer se abre sobre la pantalla actual con esa cuenta ya elegida en el selector
- **AND** si la cuenta es una tarjeta de crédito, el formulario arranca en el tipo Gasto
- **AND** al guardar se cierra el drawer y la pantalla actual (cuenta o tarjeta) refresca con el nuevo movimiento

#### Scenario: Las rutas scoped ya no existen

- **WHEN** se intenta acceder a `/accounts/<id>/transactions/...`
- **THEN** la ruta no existe (404); el árbol fue eliminado y los enlaces internos apuntan a las rutas canónicas

#### Scenario: La URL de alta no existe

- **WHEN** se intenta acceder a `/activity/new` (con o sin query params)
- **THEN** la ruta no existe (404)
- **AND** ningún enlace interno del producto la genera

## MODIFIED Requirements

### Requirement: El módulo global de movimientos permite búsqueda y filtros
El sistema SHALL permitir filtrar el listado de Actividad por texto, **fechas (Desde y Hasta)**, tipo de movimiento, categoría, cuenta, **moneda**, **rango de monto** y **compartido** (con su sub-filtro **pagó**). Los filtros SHALL vivir en el state interno del cliente (React state via context en web), no en la URL; la dirección solo los siembra al entrar (ver «Actividad abre con los filtros que trae la dirección»).

La UI de filtros SHALL ser una **barra compacta** con los mismos botones y en el mismo orden en web y en nativo: **Buscar · Recurrencias · Mostrar/ocultar compartidos · Filtros** (este último con un contador de filtros activos); los filtros detallados (fechas, tipo, categoría, cuenta, moneda, rango de monto, compartido, pagó) SHALL vivir en un **panel desplegable** —el panel lateral en web de escritorio, la hoja inferior en web a ancho de teléfono y en nativo—, y los filtros activos SHALL mostrarse como **chips removibles** bajo la barra, junto con una acción "Limpiar todo". La búsqueda SHALL ser **instantánea** (sin botón de aplicar, con un breve debounce) y SHALL buscar en **todo el historial** del usuario, no solo en los movimientos ya paginados. El set de campos que la búsqueda matchea SHALL ser el canónico definido en el requirement "Los campos buscables de la búsqueda de movimientos son un set único"; en esta superficie el match lo resuelve la RPC `get_movements_page`.

Actividad NO SHALL tener selector de mes. El período SHALL elegirse con las fechas **Desde** y **Hasta** del panel, en web igual que en nativo. Por defecto SHALL valer **Desde = el 1 y Hasta = el último día del mes actual** (computado en la zona horaria financiera con `getTodayAR()`). Las fechas son un filtro más: un chip removible que cuenta en el contador; cuando cubren exactamente un mes calendario el chip SHALL nombrar ese mes («Diciembre 2026»), y si no, las fechas. Quitar el chip, o «Limpiar todo», SHALL dejar la lista **sin límite de fechas** (todo el historial). Se puede fijar solo una de las dos fechas. El filtro por cuenta SHALL mostrarse únicamente cuando el usuario tiene **dos o más cuentas**; con una sola cuenta no se ofrece.

#### Scenario: Buscar por descripción de forma instantánea

- **WHEN** el usuario tipea en la búsqueda
- **THEN** el sistema filtra (con un breve debounce) los movimientos cuyo título, descripción efectiva, nombre de cuenta o nombre de institución coincida, sin requerir un botón de aplicar
- **AND** la coincidencia se busca en todo el historial, no solo en la página actual
- **AND** el término de búsqueda vive en React state (el componente lo lee del context de filtros)

#### Scenario: Navegación por mes como período por defecto

- **WHEN** el usuario abre `/activity` sin parámetros el 11 de diciembre de 2026
- **THEN** el sistema muestra los movimientos del 1 al 31 de diciembre de 2026
- **AND** el panel de filtros tiene Desde = 01/12/2026 y Hasta = 31/12/2026
- **AND** bajo la barra aparece el chip «Diciembre 2026»
- **AND** interpreta las fechas como fecha contable, no como timestamp UTC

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
- **THEN** la lista muestra todos sus movimientos, del más nuevo al más viejo, paginados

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

### Requirement: El listado global permite mostrar u ocultar los movimientos compartidos
El módulo global de movimientos SHALL ofrecer, en **ambas plataformas**, un control en la toolbar (un botón, junto a búsqueda/filtros) que muestra u oculta los movimientos compartidos (`is_shared = true`). Por defecto el control SHALL estar **encendido** (compartidos visibles). Cuando el usuario lo apaga, el listado SHALL consultar únicamente movimientos no compartidos.

A diferencia del resto de los filtros —que viven en React state y se resetean al recargar—, esta preferencia SHALL **persistir por usuario** entre sesiones y recargas (en web en el navegador; en nativo en el dispositivo, y sobrevive a cerrar la app): si el usuario la apaga, SHALL permanecer apagada hasta que el usuario la vuelva a encender. El control NO SHALL mostrarse como chip removible ni contar en el contador de "Filtros".

**El filtro «Compartido» prevalece sobre esta preferencia.** Mientras «Compartido» está activo —puesto a mano o recibido al entrar—, la lista SHALL mostrar los compartidos aunque la preferencia esté apagada, y la preferencia guardada NO SHALL modificarse: al quitar el filtro, la lista vuelve a respetarla. Pedir «solo compartidos» y «sin compartidos» a la vez nunca SHALL producir una lista vacía.

El filtrado SHALL aplicarse en la consulta paginada (RPC), no descartando filas en cliente, para preservar paginación y conteos.

#### Scenario: Por defecto los compartidos se muestran

- **WHEN** un usuario abre `/activity` por primera vez (sin preferencia guardada)
- **THEN** el control de visibilidad de compartidos está encendido
- **AND** el listado incluye tanto movimientos propios como compartidos

#### Scenario: Ocultar compartidos

- **WHEN** el usuario apaga el control
- **THEN** el listado deja de mostrar los movimientos con `is_shared = true`
- **AND** la sección de movimientos se reconsulta excluyéndolos en la consulta paginada

#### Scenario: La preferencia persiste por usuario

- **WHEN** el usuario apagó el control y luego recarga la página o vuelve más tarde
- **THEN** el control sigue apagado y los compartidos siguen ocultos
- **AND** permanece así hasta que el usuario lo vuelva a encender

#### Scenario: La preferencia sobrevive a cerrar la app (mobile)

- **WHEN** el usuario apagó el control en la app nativa, cerró la app y la vuelve a abrir
- **THEN** el control sigue apagado y los compartidos siguen ocultos en Actividad

#### Scenario: Volver a mostrar compartidos

- **WHEN** el usuario enciende nuevamente el control
- **THEN** el listado vuelve a incluir los movimientos compartidos
- **AND** la preferencia queda guardada como encendida

#### Scenario: El control no es un chip de filtro

- **WHEN** el control de compartidos está apagado
- **THEN** no aparece como chip removible bajo la barra ni incrementa el contador del botón "Filtros"
- **AND** su estado se refleja en el propio botón de la toolbar

#### Scenario: Llegar desde Hogar con los compartidos ocultos

- **WHEN** el usuario tiene los compartidos ocultos y llega a Actividad desde «Ver todos» de Hogar
- **THEN** la lista muestra los movimientos compartidos del mes
- **AND** al quitar el chip «Compartido» la lista vuelve a ocultarlos, porque la preferencia sigue apagada

## REMOVED Requirements

### Requirement: El estado de filtros y navegación de /transactions vive en React state, no en URL

**Reason**: La dirección deja de ignorarse: siembra los filtros al entrar.
**Migration**: Ver «El estado de filtros de Actividad vive en la pantalla y la dirección solo lo siembra al entrar».

### Requirement: Las rutas de movimiento son canónicas bajo `/transactions`

**Reason**: La sección se muda a `/activity`; `/transactions` queda solo como redirección.
**Migration**: Ver «Las rutas de movimiento son canónicas bajo `/activity`».
