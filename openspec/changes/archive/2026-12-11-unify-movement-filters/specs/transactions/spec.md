## ADDED Requirements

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

La lista SHALL volver a la primera página **solo cuando cambia lo que se pide**, es decir, cuando cambia la proyección de los filtros. Un cambio que no la mueve NO SHALL achicar una lista que la persona había expandido con «Cargar más».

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

- **WHEN** la persona expandió la lista con «Cargar más» y hace un cambio que deja igual lo que se pide
- **THEN** la lista conserva las filas que ya mostraba

## MODIFIED Requirements

### Requirement: Las acciones del listado viven en una micro-toolbar de íconos circulares

El sistema SHALL renderizar las acciones de operación del listado (buscar, ver recurrencias, mostrar u ocultar compartidos, abrir filtros) como una **micro-toolbar de íconos circulares** alineada a la derecha, ubicada arriba del listado y debajo de los avisos. La barra SHALL ser la misma en web y en la app nativa. Inspirada en el patrón v2 (`MovimientosTopBar`), pero desacoplada del bloque del header. En el **detalle de una cuenta** la misma toolbar SHALL ocupar la fila del título «Movimientos» y NO SHALL incluir el ícono de Recurrencias —lleva al listado general de recurrencias, que no tiene que ver con la cuenta en pantalla— ni el de compartidos, así que ahí muestra dos íconos: Search y Filtros. La app nativa SHALL usar el mismo botón de ícono (`ToolbarIconButton`) en la tab Actividad y en el detalle de cuenta.

Cada botón SHALL ser un cuadrado redondeado de 36×36px con border sutil (`border-border`, `bg-card`), texto/ícono `text-text-muted` con hover `text-text`. Sin label visible — solo el ícono Lucide y un `aria-label` para accesibilidad. Los cuatro botones, en orden de izquierda a derecha:

1. **Search** (ícono `Search`): click activa el modo de búsqueda — el botón se transforma en un **input expansible** que ocupa todo el ancho, con un botón "Cancelar" al lado. El input dispara la búsqueda con debounce de 300ms, idéntico al patrón v2. Pulsar Cancelar (o limpiar el texto) vuelve al estado de cuatro íconos.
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

- **WHEN** el usuario abre `/activity` sin término de búsqueda en la URL
- **THEN** la toolbar muestra cuatro íconos: Search, Repeat (Recurrencias), Users (Mostrar/ocultar compartidos), SlidersHorizontal (Filtros)
- **AND** cada uno es un cuadrado redondeado de 36px con border sutil y solo ícono

#### Scenario: El ícono Search expande a un input full-width

- **WHEN** el usuario hace click en el ícono Search
- **THEN** la toolbar se transforma: el input de búsqueda toma el ancho completo y un botón "Cancelar" aparece al lado
- **AND** el input recibe el foco automáticamente
- **AND** la búsqueda se aplica con debounce de 300ms a la URL

#### Scenario: Cancelar la búsqueda vuelve al estado de cuatro íconos

- **WHEN** el usuario presiona "Cancelar" en el modo búsqueda
- **THEN** la toolbar vuelve a mostrar los cuatro íconos
- **AND** el término de búsqueda se borra de la URL si había alguno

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

### Requirement: El filtro de subcategoría se renderea solo cuando hay categoría seleccionada

El panel de filtros SHALL mostrar, en web y en nativo, un selector de subcategoría debajo del de categoría, solo cuando hay una categoría elegida. Las opciones SHALL ser solo las subcategorías de esa categoría, más una opción explícita **«Sin subcategoría»**, que mapea al marcador `__none__` y deja solo los movimientos de esa categoría sin subcategoría. Vale en Actividad y en el detalle de cuenta.

#### Scenario: Sin categoría seleccionada, el filtro de subcategoría no aparece

- **WHEN** el usuario abre el sheet de filtros sin tener categoría seleccionada
- **THEN** el select de subcategoría no se muestra

#### Scenario: Con categoría seleccionada, el filtro lista solo subcategorías de esa categoría

- **WHEN** el usuario seleccionó la categoría "Comida"
- **THEN** el select de subcategoría aparece y lista las subcategorías de Comida (p. ej. "Desayuno", "Almuerzo", "Cena") + una opción "Sin subcategoría"

#### Scenario: «Sin subcategoría» en la app nativa

- **WHEN** en la app nativa la persona elige la categoría «Comida» y la opción «Sin subcategoría», en Actividad o en el detalle de una cuenta
- **THEN** la lista muestra solo los movimientos de Comida que no tienen subcategoría
- **AND** aparece un chip «Sin subcategoría» que se puede quitar
