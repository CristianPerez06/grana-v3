# activity Specification

## Purpose
Define Actividad (`/activity`), la lista global de movimientos en web y nativo: qué muestra cada fila, cómo se pagina, el encabezado y la barra de acciones, los filtros y la búsqueda sobre todo el historial, los estados vacíos y de carga, y las rutas canónicas de la sección.

## Requirements

### Requirement: El usuario puede ver un módulo global de movimientos

El sistema SHALL renderizar una pantalla global `/activity` accesible desde la navegación principal bajo el nombre "Actividad". Esta pantalla SHALL mostrar todos los movimientos financieros del usuario en un único listado cronológico, independientemente de la cuenta, tarjeta o flujo que los haya originado.

Un "movimiento" no es solamente una fila técnica de `transactions`: es la representación funcional de un hecho financiero visible para el usuario. El sistema SHALL mapear las filas técnicas necesarias a una variante funcional de movimiento antes de renderizarlas.

#### Scenario: El usuario accede al módulo desde la navegación

- **WHEN** el usuario autenticado abre la navegación principal
- **THEN** ve una opción "Actividad"
- **AND** al seleccionarla navega a `/activity`

#### Scenario: Volver desde un detalle respeta el origen global

- **WHEN** el usuario abre un movimiento desde `/activity`
- **THEN** el detalle conserva ese origen de navegación
- **AND** la acción de volver lo devuelve a `/activity`, no al detalle de la cuenta ni al resumen de tarjeta

#### Scenario: El listado global abre detalles globales

- **WHEN** el usuario toca un ingreso, gasto, transferencia, ajuste, pago de resumen o compra en cuotas desde `/activity`
- **THEN** el sistema navega a `/activity/<transaction_id>`
- **AND** el detalle muestra el hecho financiero con lenguaje funcional según el tipo de movimiento
- **AND** no redirige automáticamente al detalle técnico de una cuenta o resumen

#### Scenario: La pantalla muestra movimientos de todas las cuentas

- **WHEN** el usuario abre `/activity`
- **THEN** el sistema muestra movimientos de cuentas cash, bank y credit según las reglas funcionales vigentes
- **AND** no limita el listado a una cuenta específica

#### Scenario: El listado está ordenado para lectura del usuario

- **WHEN** el sistema renderiza el listado global de movimientos
- **THEN** muestra primero el movimiento con fecha más reciente
- **AND** si dos movimientos tienen la misma fecha, muestra primero el creado más tarde

---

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

### Requirement: El listado global usa un contrato funcional de Movimiento

El sistema SHALL definir un contrato funcional `Movimiento` para la UI global de movimientos. Este contrato SHALL ser una unión discriminada de variantes funcionales, no una exposición directa de la tabla `transactions`.

El contrato inicial SHALL cubrir al menos estas variantes: ingreso, gasto, transferencia, ajuste, cuota de tarjeta y pago de resumen. Cada variante SHALL declarar explícitamente los campos que la UI necesita para mostrar fecha, monto, moneda, descripción, cuenta relacionada, categoría cuando aplique, y datos específicos del tipo.

#### Scenario: Una fila técnica se transforma antes de llegar a la UI

- **WHEN** la query global obtiene filas desde `transactions`
- **THEN** el sistema las transforma a `Movimiento[]` mediante un mapper puro
- **AND** la UI renderiza sobre `Movimiento`, no sobre filas crudas de base de datos

#### Scenario: Una transferencia se muestra como hecho financiero único

- **WHEN** existe una transacción `type='transfer'`
- **THEN** el listado global muestra un solo movimiento de tipo transferencia
- **AND** muestra cuenta origen, cuenta destino, monto y moneda

#### Scenario: Un pago de resumen no se muestra como gasto común

- **WHEN** existe una transacción `type='expense'` asociada a `period_payments.transaction_id`
- **THEN** el listado global la muestra como movimiento funcional "Pago de resumen"
- **AND** no la titula como "Gasto"
- **AND** no la marca como "Sin categoría" aunque `category_id` sea `NULL`

#### Scenario: Un ajuste conserva su signo funcional

- **WHEN** existe una transacción `type='adjustment'` con monto positivo o negativo
- **THEN** el movimiento de tipo ajuste muestra si suma o resta saldo
- **AND** no se normaliza visualmente como monto siempre positivo

#### Scenario: Una compra en cuotas no duplica información en el listado global

- **WHEN** existe una compra en cuotas con transacción madre e hijas
- **THEN** el listado global SHALL mostrar una única representación funcional de la compra en la fecha de la transacción madre
- **AND** las cuotas hijas SHALL NOT aparecer como movimientos independientes en el listado global por defecto
- **AND** las cuotas hijas MAY aparecer solamente en vistas específicas de período/resumen o cuando el usuario filtre explícitamente por cuotas

#### Scenario: Una compra en cuotas del listado global abre su detalle

- **WHEN** el usuario toca una compra en cuotas desde `/activity`
- **THEN** el sistema navega al detalle global `/activity/<parent_id>`
- **AND** el detalle muestra la compra madre y sus cuotas hijas
- **AND** la acción de volver regresa a `/activity`

---

### Requirement: El módulo global de movimientos destaca movimientos que requieren revisión

El sistema SHALL poder marcar movimientos con estados de revisión funcionales cuando detecta que podrían requerir atención del usuario. Estos estados no cambian el impacto contable del movimiento: solamente ayudan a priorizar revisión, corrección o categorización.

Un movimiento MAY requerir revisión por motivos como: falta de categoría, monto inusualmente alto, posible duplicado, datos incompletos, ajuste frecuente o inconsistencia funcional detectada. La **cotización faltante NO es un motivo de revisión**: un consumo USD en tarjeta sin cotización es el estado normal (la conversión ocurre al pagar el resumen, con la cotización del día de pago — ver capability `card-payment`).

#### Scenario: Movimiento sin categoría requiere revisión

- **WHEN** existe un movimiento de tipo gasto o ingreso que debería tener categoría pero no la tiene
- **THEN** el listado global puede mostrarlo como "Sin categoría"
- **AND** puede incluirlo en un filtro de revisión

#### Scenario: Posible duplicado requiere revisión

- **WHEN** existen dos movimientos del mismo usuario con fecha, monto, moneda, cuenta y descripción muy similares
- **THEN** el sistema puede marcarlos como posibles duplicados
- **AND** no los elimina ni los fusiona automáticamente

#### Scenario: Consumo USD en tarjeta sin cotización NO requiere revisión

- **WHEN** existe un consumo USD en tarjeta sin `fx_rate_to_ars`
- **THEN** el sistema no lo marca como movimiento a revisar
- **AND** la conversión se resuelve al pagar el resumen con la cotización del día

#### Scenario: Revisión no altera saldos

- **WHEN** un movimiento es marcado como requiere revisión
- **THEN** el saldo de las cuentas no cambia
- **AND** la marca funciona únicamente como ayuda operativa para el usuario

---

### Requirement: El usuario puede editar y eliminar un movimiento desde el módulo global

El detalle global de un movimiento (`/activity/<id>`) SHALL ofrecer las acciones de Editar y Eliminar, sin obligar al usuario a navegar primero al detalle en contexto de cuenta. La edición SHALL abrir el **formulario único** en modo edición: en la web, en el panel lateral sobre el detalle (sin dirección propia, spec `web-app-shell`); en la app nativa, en la pantalla de edición `/activity/<id>/edit`. Estas acciones SHALL respetar exactamente las mismas reglas de edición y eliminación ya definidas (campos mutables por tipo, propagación en compras en cuotas, bloqueos por estado `paid`, y el guard de movimiento semilla de una regla recurrente), ahora gobernadas por la función pura `getEditableFields`. Ningún movimiento accesible desde el listado global SHALL quedar sin camino para editarse o eliminarse. Los reintegros y las saldadas de deuda no se editan con el formulario —un reintegro se edita desde su gasto—, así que su detalle no ofrece «Editar» (spec `movement-detail`).

#### Scenario: Editar desde el detalle global

- **WHEN** el usuario abre un ingreso, gasto, transferencia, ajuste o cambio desde `/activity` y elige "Editar"
- **THEN** se abre el formulario único con los campos editables según el tipo del movimiento (resueltos por `getEditableFields`): en la web, en el panel sobre el detalle; en la app, en la pantalla de edición
- **AND** al guardar, recalcula los saldos afectados y la persona vuelve al detalle del movimiento, con los datos nuevos

#### Scenario: Eliminar desde el detalle global

- **WHEN** el usuario elige "Eliminar" en el detalle global de un movimiento
- **THEN** el sistema pide confirmación antes de borrar
- **AND** al confirmar, elimina el movimiento, recalcula los saldos afectados y vuelve a `/activity`

#### Scenario: Una compra en cuotas es accionable desde el detalle global

- **WHEN** el usuario abre una compra en cuotas (la madre, `is_parent=true`, `account_id=NULL`) desde `/activity`
- **THEN** el detalle global ofrece Editar y Eliminar sin quedar en un callejón sin salida
- **AND** la eliminación solo procede si todas las hijas están `pending`, según las reglas existentes de compras en cuotas

#### Scenario: El monto es editable salvo en compras/consumos de tarjeta ya pagados

- **WHEN** el usuario edita un movimiento
- **THEN** el monto es editable para movimientos normales (efectivo/banco) y para consumos o compras de tarjeta **no pagados**
- **AND** al editar el monto de una compra en cuotas no pagada, el sistema re-divide el total entre las N cuotas (el residuo en la primera)
- **AND** si es un consumo simple de tarjeta `paid` o una compra en cuotas con alguna cuota `paid`, el monto y la fecha quedan bloqueados y solo se permite editar categoría/descripción

#### Scenario: Las acciones globales respetan los bloqueos existentes

- **WHEN** el usuario intenta editar un campo bloqueado o eliminar un movimiento no eliminable (p. ej. un consumo de tarjeta `paid` o una cuota individual)
- **THEN** el sistema rechaza la operación con el mismo criterio de siempre
- **AND** no se produce ningún cambio de estado ni de saldo

#### Scenario: Borrar un movimiento semilla desde el listado global pide resolver la regla

- **WHEN** el usuario elimina desde `/activity/<id>` un movimiento que sembró una regla recurrente
- **THEN** el sistema aplica el mismo guard que en el detalle en contexto de cuenta, ofreciendo eliminar la regla o desvincularla
- **AND** no borra nada hasta que el usuario elija

### Requirement: El listado de movimientos usa una fila única resuelta por perspectiva

El sistema SHALL renderizar todas las filas de movimiento —tanto en el módulo global `/activity` como en la lista del detalle de una cuenta— con un **único componente de fila**. La presentación de cada movimiento (signo, monto relevante, moneda mostrada y contraparte) SHALL resolverse mediante una función pura `resolveMovementView(movimiento, perspectiva)` que vive en `@grana/money-logic`, parametrizada por una **perspectiva**:

- Perspectiva `global`: punto de vista neutral; un movimiento con dos cuentas (transferencia, cambio de moneda) muestra ambas puntas y la cuenta participante en el subtítulo.
- Perspectiva de cuenta: punto de vista egocéntrico desde una cuenta; el movimiento se reinterpreta por cómo afecta a esa cuenta (signo entrante/saliente, qué pata del cambio de moneda, contraparte) y se omite la propia cuenta del subtítulo por redundante.

No SHALL existir lógica de presentación de fila duplicada entre las dos vistas: ambas consumen el mismo resolver y el mismo componente.

#### Scenario: La misma fila sirve a la vista global y a la de cuenta

- **WHEN** el sistema renderiza un gasto en `/activity` y luego el mismo gasto en el detalle de su cuenta
- **THEN** ambas filas se renderizan con el mismo componente y el mismo resolver
- **AND** los marcadores de estado del movimiento (recurrencia, revisión) aparecen en las dos vistas por igual

#### Scenario: La perspectiva global muestra ambas puntas de una transferencia

- **WHEN** el sistema renderiza una transferencia A → B en `/activity`
- **THEN** la fila muestra origen y destino ("A → B") sin signo de entrada ni de salida atado a una cuenta

#### Scenario: La perspectiva de cuenta reinterpreta la transferencia

- **WHEN** el sistema renderiza la transferencia A → B en el detalle de la cuenta A y luego en el de la cuenta B
- **THEN** en A la fila muestra signo `−` y contraparte "→ B"
- **AND** en B la fila muestra signo `+` y contraparte "← A"

#### Scenario: La perspectiva de cuenta elige la pata del cambio de moneda

- **WHEN** existe un cambio de moneda con pata origen en la cuenta A (ARS) y pata destino en la cuenta B (USD), y el sistema lo renderiza en el detalle de A
- **THEN** la fila muestra el monto y la moneda de la pata que afecta a A (salida en ARS)
- **AND** al renderizarlo en el detalle de B muestra el monto y la moneda de la pata destino (entrada en USD)

---

### Requirement: La fila de movimiento muestra ícono de categoría, jerarquía y color semántico

El sistema SHALL renderizar cada fila de movimiento, en Actividad y en el detalle de cuenta, en web y en nativo, con la siguiente anatomía visual:

- **Ícono**: un cuadrado redondeado con fondo del color de la categoría al 38% de opacidad.
  - Los movimientos categorizables (ingreso, gasto, compra en cuotas) de una **categoría de sistema** SHALL dibujar el ícono de línea que le corresponde a esa categoría, en el color de la categoría. El ícono sale de un único mapa compartido por web y nativo, indexado por el nombre canónico de la categoría. Una categoría de sistema sin entrada en el mapa SHALL caer a un ícono genérico de etiqueta.
  - Una **categoría propia** de la persona o del hogar SHALL mostrar su emoji sobre el mismo fondo.
  - Los movimientos de estructura (transferencia, cambio de moneda, ajuste, pago de resumen) SHALL mostrar el ícono neutro de su tipo sobre fondo gris.
  - Un movimiento hecho con **tarjeta de crédito** SHALL llevar una insignia pequeña de tarjeta, tinta con dibujo blanco, en la esquina inferior derecha del ícono.
  - Un movimiento con fecha posterior a hoy SHALL dibujar el borde del ícono punteado.
- **Jerarquía**: el título SHALL ser la descripción que escribió la persona. El subtítulo SHALL ser la **subcategoría** (o la categoría, si no tiene subcategoría) y, cuando la persona tiene dos o más cuentas, la cuenta o tarjeta (`subcategoría · cuenta`). Sin descripción, el título SHALL caer a la subcategoría, a la categoría o al nombre del tipo, en ese orden. Un título largo SHALL cortarse con «…» y nunca empujar ni tapar las marcas que lo siguen ni el monto.
- **Color del monto**, con tokens y nunca colores crudos:
  - **Gasto** (gasto en efectivo o banco, consumo o cuota de tarjeta, pago de resumen, ajuste negativo) → el color del texto principal (tinta).
  - **Ingreso** (ingreso, reintegro recibido, ajuste positivo) → `text-income` (verde).
  - **Neutro** (transferencia, cambio de moneda) → gris, y también un movimiento con fecha posterior a hoy.
  - **Pendiente** (reintegro esperado) → `text-pending`, con la etiqueta «esperado» debajo.
- **Moneda**: ARS sin etiqueta; USD etiquetado.

#### Scenario: Un gasto de categoría de sistema

- **WHEN** el sistema renderiza el gasto «Coto», categoría Comida, subcategoría Supermercado, pagado con la cuenta Galicia, para una persona con varias cuentas
- **THEN** la fila muestra el ícono de carrito de Comida en su color sobre su fondo al 38%, sin emoji
- **AND** el título es «Coto» y el subtítulo «Supermercado · Galicia»
- **AND** el monto se ve en tinta

#### Scenario: Una compra con tarjeta lleva la insignia

- **WHEN** el sistema renderiza «Café Martínez» pagado con Visa Galicia
- **THEN** el ícono de la categoría lleva en su esquina la insignia de tarjeta
- **AND** el subtítulo dice «Cafetería · Visa Galicia»

#### Scenario: Un ingreso se ve en verde

- **WHEN** el sistema renderiza «Sueldo diciembre» de categoría Salario
- **THEN** el monto se ve en verde con signo «+»

#### Scenario: Una transferencia es neutra

- **WHEN** el sistema renderiza una transferencia Galicia → Billetera
- **THEN** la fila muestra el ícono de transferencia sobre fondo gris y el monto en gris, sin signo

#### Scenario: Una categoría propia conserva su emoji

- **WHEN** la persona creó la categoría «Mascotas» con el emoji 🐶 y renderiza un gasto de esa categoría
- **THEN** el ícono muestra 🐶 sobre el fondo del color de «Mascotas» al 38%

#### Scenario: Un nombre largo termina en puntos suspensivos

- **WHEN** el título del movimiento no entra en el ancho disponible
- **THEN** se corta con «…» y la marca de recurrente y el monto siguen a la vista

#### Scenario: La etiqueta de moneda respeta bimoneda

- **WHEN** el sistema renderiza un movimiento en ARS y otro en USD
- **THEN** el de ARS no muestra etiqueta de moneda y el de USD se muestra etiquetado como USD

#### Scenario: Un gasto muestra el color de expense terracota

- **WHEN** el sistema renderiza un gasto categorizado como «Comida»
- **THEN** el monto se muestra en tinta, el color del texto principal, ya no en terracota
- **AND** ningún monto usa colores Tailwind crudos

#### Scenario: Un reintegro pendiente se distingue del income real

- **WHEN** el sistema renderiza un reintegro con `received_at IS NULL`
- **THEN** el monto se muestra con `text-pending`
- **AND** la fila incluye la etiqueta «esperado» debajo del monto

#### Scenario: Una transferencia muestra ícono neutro y monto en color neutro

- **WHEN** el sistema renderiza una transferencia
- **THEN** la fila muestra un ícono de estructura neutro, no el de una categoría
- **AND** el monto se ve en gris, ni verde ni tinta

#### Scenario: La descripción es el título primario

- **WHEN** la persona registró un gasto «Coto» de Comida › Supermercado
- **THEN** la fila muestra «Coto» como título y «Supermercado» como primer dato del subtítulo

#### Scenario: Sin descripción el título cae a la categoría

- **WHEN** el sistema renderiza un gasto sin descripción de Transporte › Combustible
- **THEN** la fila muestra «Combustible» como título
- **AND** sin subcategoría, muestra «Transporte»

#### Scenario: La cuenta en el subtítulo depende de la cantidad de cuentas

- **WHEN** una persona con dos o más cuentas ve un gasto
- **THEN** el subtítulo incluye la cuenta o tarjeta (`subcategoría · cuenta`)
- **AND** con una sola cuenta el subtítulo muestra solo la subcategoría o la categoría

### Requirement: La fila de movimiento muestra marcadores de estado

El sistema SHALL mostrar en la fila, en web y en nativo, los marcadores de estado aplicables al movimiento, sin alterar su impacto contable:

- **Recurrente**: una flecha ↻ en violeta (`--indigo`), sin texto, inmediatamente después del título. Aplica a los movimientos que confirmaron una ocurrencia de una regla recurrente. Lleva la etiqueta accesible «Recurrente». Si el movimiento es recurrente SHALL llegar con la fila, en la misma lectura que la trae, en Actividad (lista general y drill de categoría) y en el detalle de cuenta; la app NO SHALL averiguarlo con un pedido aparte que lleve los ids de las filas cargadas.
- **Compartido**: el ícono de dos personas en azul pizarra (`--slate`), después de la marca de recurrente si la hay. Lleva la etiqueta accesible «Compartido».
- **Revisión**: chip corto «Revisar» con ícono de alerta, en color warning.
- **Cuota**: para una cuota de tarjeta, debajo del monto, una barra de segmentos con la cuota en curso marcada y la posición («1/6»).
- **Pendiente**: para un consumo de tarjeta cuyo período no se pagó, la etiqueta «pendiente».

Las marcas SHALL aparecer igual en Actividad y en el detalle de cuenta. Los grupos de fecha SHALL usar etiquetas relativas («Hoy», «Ayer», «Mañana · programado») y la fecha para los demás días.

#### Scenario: La marca de recurrente es la flechita violeta

- **WHEN** el sistema renderiza el pago de Netflix que confirmó una ocurrencia de su regla recurrente
- **THEN** a continuación del título «Netflix» aparece la flecha ↻ violeta, sin la palabra «Recurrente»

#### Scenario: La app nativa también marca lo recurrente

- **WHEN** la persona abre Actividad en la app nativa y tiene un movimiento recurrente
- **THEN** la fila muestra la misma flecha ↻ violeta que en web

#### Scenario: Recurrente y compartido juntos

- **WHEN** el sistema renderiza la luz, compartida con el hogar y generada por una regla recurrente
- **THEN** después del título aparecen primero la flecha ↻ y luego el ícono de dos personas

#### Scenario: Una cuota muestra su posición

- **WHEN** el sistema renderiza la primera cuota de una compra en 6
- **THEN** debajo del monto aparece la barra de seis segmentos con el primero marcado y el texto «1/6»

#### Scenario: Un consumo de tarjeta no pagado se marca pendiente

- **WHEN** el sistema renderiza un consumo de tarjeta cuyo período no fue pagado
- **THEN** la fila muestra el marcador «pendiente»

#### Scenario: Los grupos de fecha usan etiquetas relativas

- **WHEN** el listado agrupa movimientos de hoy, de ayer y de días anteriores
- **THEN** los encabezados muestran «Hoy», «Ayer» y la fecha respectivamente

#### Scenario: El marcador de recurrencia es un chip con label

- **WHEN** el sistema renderiza un movimiento generado por una regla recurrente
- **THEN** la marca es la flecha ↻ violeta junto al título, sin chip ni la palabra «Recurrente»
- **AND** su etiqueta accesible dice «Recurrente»

#### Scenario: Movimiento recurrente y a revisar conservan sus marcadores en ambas vistas

- **WHEN** un gasto recurrente y sin categoría se muestra en `/activity` y en el detalle de su cuenta
- **THEN** en ambas vistas la fila muestra la flecha ↻ y el chip «Revisar»

#### Scenario: La marca llega con la fila

- **WHEN** la persona abre Actividad y la lista muestra el pago de Netflix que confirmó una ocurrencia de su regla
- **THEN** la fila aparece desde el primer momento con la flecha ↻, sin un instante en que la fila está y la marca no

#### Scenario: Un historial largo no pierde la marca

- **WHEN** la persona tiene cientos de movimientos cargados en Actividad o en el detalle de una cuenta
- **THEN** cada movimiento recurrente muestra su ↻
- **AND** la app no hace ningún pedido que incluya los ids de las filas cargadas para saber cuáles son recurrentes

### Requirement: El listado de movimientos no muestra totales agregados

El listado de movimientos NO SHALL mostrar totales por día en los encabezados de fecha. El resumen del período (lo que entró y salió por moneda, y lo comprometido en tarjetas) es responsabilidad del **dashboard**, no del listado, para no duplicar el panorama mensual. La lógica pura de ese resumen (`summarizePeriod`, por moneda, regla del dashboard, comprometido = cuotas devengadas) vive en `@grana/money-logic` lista para que el dashboard la consuma.

#### Scenario: Los encabezados de fecha no muestran totales

- **WHEN** el sistema agrupa los movimientos por fecha
- **THEN** cada encabezado muestra solo la fecha (relativa), sin un total del día

---

### Requirement: El encabezado de Actividad es minimalista y pelado

El sistema SHALL renderizar el encabezado de `/activity` como un `PageHeader` clásico con el título corto «Actividad» y, en su slot de acciones, **solo** dos botones, en este orden de izquierda a derecha:

1. El **botón «Por revisar»**, únicamente cuando corresponde según «Lo que espera una respuesta vive en la pantalla «Por revisar», anunciada por un botón» (spec `recurring-occurrences`). Mientras esa lectura no terminó, o cuando no hay nada pendiente ni sugerido, NO SHALL mostrarse ni reservar lugar.
2. **«Registrar movimiento»**, solo en web a ancho de escritorio (`md` y hacia arriba). A ancho de teléfono, y en la app nativa, el alta pasa por el «+» de la barra inferior (ver spec `movement-form`).

Las acciones SHALL alinearse a la derecha, de modo que la aparición o ausencia del botón «Por revisar» no desplace el título, la barra ni el listado.

El encabezado **NO SHALL** llevar:
- Subtítulo informativo, conteos o monedas.
- Display tipográfico grande del mes activo ni botones `‹ ›` para el mes.
- Link a Recurrencias: Recurrencias se abre desde la navegación de la app (specs `web-app-shell` y `mobile-app-shell`).
- Ningún otro botón además de los dos de arriba.

Entre el encabezado y la barra NO SHALL renderizarse ningún bloque, banner ni aviso: lo que espera una respuesta de la persona vive en la pantalla «Por revisar».

#### Scenario: En escritorio el encabezado ofrece registrar

- **WHEN** el usuario abre `/activity` en escritorio sin nada por revisar
- **THEN** el encabezado muestra «Actividad» y, a la derecha, el botón «Registrar movimiento»
- **AND** no aparece ningún subtítulo ni link a Recurrencias

#### Scenario: Con vencimientos, el botón aparece a la izquierda de «Registrar movimiento»

- **WHEN** el usuario abre `/activity` en escritorio y tiene vencimientos o reintegros por revisar
- **THEN** el botón «Por revisar» aparece a la izquierda de «Registrar movimiento»
- **AND** «Registrar movimiento» queda en el mismo lugar que cuando no hay nada por revisar

#### Scenario: El encabezado muestra solo el título

- **WHEN** el usuario abre Actividad en la app nativa o en la web a ancho de teléfono, sin nada por revisar
- **THEN** el header muestra solo el título «Actividad»
- **AND** con algo por revisar, suma únicamente el botón «Por revisar»

#### Scenario: Entre el encabezado y la barra no hay bloques

- **WHEN** el usuario tiene reintegros pendientes y una sugerencia de recurrencia, y abre `/activity`
- **THEN** la barra aparece inmediatamente debajo del encabezado
- **AND** no hay bloque de reintegros ni banner de sugerencia

#### Scenario: El encabezado no lleva navegación por mes

- **WHEN** el sistema renderiza el encabezado de `/activity`
- **THEN** no aparece ningún display grande del mes ni botones `‹ ›` para navegar mes
- **AND** el período se elige con las fechas Desde/Hasta del panel de filtros

#### Scenario: En desktop-web el encabezado pelado no ofrece acceso para registrar (gap conocido)

- **WHEN** el usuario abre `/activity` en escritorio
- **THEN** el encabezado ofrece «Registrar movimiento»: el gap quedó cerrado

### Requirement: Las acciones del listado viven en una micro-toolbar de íconos circulares

El sistema SHALL renderizar las acciones de operación del listado arriba de la lista, igual en web y en nativo.

**En Actividad** la barra SHALL tener:
1. El **campo de búsqueda** con el ícono de lupa y el placeholder del catálogo, siempre a la vista, con un control para limpiar el texto cuando hay algo escrito. SHALL ocupar todo el ancho que dejan libre los otros elementos de su línea, sin espacio vacío entre ellos.
2. Los **chips de atajo** (ver «Los chips de Actividad son atajos de los campos del panel»): debajo de la búsqueda en el teléfono; en la misma línea, a la derecha de la búsqueda, en web de escritorio.
3. El **botón de filtros** (ícono `SlidersHorizontal`), último a la derecha de la línea de la búsqueda, con un badge tinta con el conteo de filtros activos.

Actividad NO SHALL tener en la barra un acceso a Recurrencias ni un botón de mostrar u ocultar compartidos.

**En el detalle de una cuenta** la barra ocupa la fila del título «Movimientos» y muestra dos íconos: búsqueda, que al tocarla se transforma en un input que ocupa todo el ancho con un botón «Cancelar» al lado, y filtros. No lleva chips.

Los botones de ícono SHALL ser cuadrados redondeados de 36×36px con borde sutil (`border-border`, `bg-card`), sin label visible, con `aria-label`. La búsqueda SHALL aplicarse con un debounce de 300ms.

El panel de filtros SHALL abrirse como **hoja desde la derecha** en web de escritorio (~440px) y como **hoja inferior** en web a ancho de teléfono y en nativo. En el teléfono el título «Filtros» y el pie con los dos botones SHALL quedar siempre a la vista, y los campos SHALL desplazarse entre ellos cuando no entran, también con Actividad = Compartida y «Pagó» a la vista. SHALL trabajar sobre un **borrador**, igual en web y en nativo, en Actividad y en el detalle de cuenta:
- lo que la persona elige dentro del panel NO SHALL cambiar la lista mientras el panel está abierto;
- **«Ver N movimientos»** (ver «El panel de filtros dice cuántos movimientos va a dejar») SHALL llevar el borrador a la lista y cerrar el panel;
- cerrar sin aplicar (tocar afuera, el gesto de cerrar, Escape, la cruz) SHALL descartar el borrador;
- al volver a abrirlo, el panel SHALL mostrar los filtros vigentes;
- **«Limpiar todo»** SHALL vaciar el borrador y dejar el panel abierto; la lista NO SHALL cambiar hasta tocar «Ver N movimientos», y cerrar sin aplicar deja los filtros vigentes como estaban.

El panel SHALL titularse «Filtros», sin subtítulo, con la cruz de cerrar a la derecha y el pie con «Limpiar todo» (con borde) y «Ver N movimientos» (verde, el único verde del panel).

#### Scenario: La barra de Actividad en el teléfono

- **WHEN** la persona abre Actividad en la app nativa o en web a ancho de teléfono
- **THEN** ve la búsqueda con el botón de filtros a su derecha y, debajo, los chips de atajo
- **AND** no hay ícono de Recurrencias ni botón de compartidos

#### Scenario: La barra de Actividad en web de escritorio

- **WHEN** la persona abre Actividad en web de escritorio
- **THEN** la búsqueda, los chips y el botón de filtros están en una sola línea
- **AND** la búsqueda se estira hasta los chips, sin espacio vacío entre los chips y el botón de filtros

#### Scenario: Escribir en el campo filtra con debounce

- **WHEN** la persona escribe «coto» en la búsqueda de Actividad
- **THEN** la búsqueda se aplica 300ms después de la última tecla
- **AND** aparece un control para limpiar el texto

#### Scenario: En el detalle de cuenta la barra no lleva chips

- **WHEN** la persona abre el detalle de una cuenta
- **THEN** la fila del título muestra los íconos de búsqueda y filtros, sin chips ni Recurrencias

#### Scenario: El ícono de búsqueda del detalle de cuenta se expande

- **WHEN** la persona toca la lupa en el detalle de una cuenta
- **THEN** el input ocupa el ancho completo con «Cancelar» al lado y recibe el foco
- **AND** «Cancelar» borra la búsqueda y vuelve a los íconos

#### Scenario: Elegir en el panel no cambia la lista hasta aplicar

- **WHEN** la persona abre el panel, elige la categoría «Comida» y la moneda USD
- **THEN** la lista detrás del panel no cambia
- **AND** al tocar «Ver N movimientos», el panel se cierra y la lista muestra solo Comida en USD

#### Scenario: Cerrar sin aplicar descarta lo elegido

- **WHEN** la persona elige un filtro en el panel y lo cierra sin aplicar
- **THEN** la lista y los chips quedan como estaban
- **AND** al volver a abrir el panel, muestra los filtros vigentes

#### Scenario: «Limpiar todo» vacía el panel sin cerrarlo

- **WHEN** con Moneda = USD aplicada la persona abre el panel y toca «Limpiar todo»
- **THEN** el panel sigue abierto, con todos los campos vacíos, y la lista no cambia
- **AND** al tocar «Ver N movimientos» la lista queda sin filtros; si en cambio cierra el panel, sigue filtrada por USD

#### Scenario: En el teléfono el pie del panel queda siempre a la vista

- **WHEN** en un teléfono de 390px de ancho la persona abre el panel y elige Actividad = Compartida
- **THEN** los campos se desplazan dentro del panel hasta «Pagó»
- **AND** el título «Filtros» y el pie con los dos botones no se mueven

#### Scenario: La toolbar muestra cuatro íconos circulares cuando no hay búsqueda activa

- **WHEN** el usuario abre Actividad
- **THEN** la barra muestra la búsqueda, los chips de atajo y el botón de filtros
- **AND** ya no hay íconos de Recurrencias ni de compartidos

#### Scenario: El ícono Search expande a un input full-width

- **WHEN** el usuario toca la lupa en el detalle de una cuenta
- **THEN** el input toma el ancho completo con «Cancelar» al lado y recibe el foco

#### Scenario: Cancelar la búsqueda vuelve al estado de cuatro íconos

- **WHEN** el usuario presiona «Cancelar» en el detalle de una cuenta
- **THEN** la fila vuelve a mostrar los íconos de búsqueda y filtros
- **AND** el término de búsqueda se borra

#### Scenario: El ícono Recurrencias linkea a la página de gestión

- **WHEN** la persona quiere abrir Recurrencias desde Actividad
- **THEN** lo hace desde la navegación de la app (sidebar o menú)
- **AND** la barra de Actividad no tiene ícono de Recurrencias

#### Scenario: El ícono Filtros abre el sheet desde la derecha

- **WHEN** en web de escritorio el usuario toca el botón de filtros
- **THEN** se abre una hoja pegada al borde derecho con el panel de filtros
- **AND** su pie tiene «Limpiar todo» y «Ver N movimientos»

#### Scenario: El badge en el ícono Filtros refleja el conteo de filtros activos

- **WHEN** hay filtros activos, puestos desde el panel o con chips
- **THEN** el botón de filtros muestra un badge tinta con la cantidad
- **AND** el badge desaparece cuando no hay filtros activos

#### Scenario: En el detalle de cuenta la toolbar no ofrece Recurrencias

- **WHEN** el usuario abre el detalle de una cuenta
- **THEN** la barra muestra búsqueda y filtros, sin Recurrencias, sin compartidos y sin chips

#### Scenario: Elegir en el panel no cambia la lista hasta Aplicar

- **WHEN** la persona elige filtros en el panel
- **THEN** la lista no cambia hasta tocar «Ver N movimientos», que reemplaza a «Aplicar»

### Requirement: El listado global muestra un esqueleto de filas durante la carga inicial

Mientras los movimientos del mes activo se cargan desde el servidor, el sistema SHALL mostrar un **skeleton del listado** que respete la grilla del componente final (íconos cuadrados a la izquierda, dos líneas de texto en el centro, monto a la derecha), no un `Spinner` centrado en la pantalla. El skeleton SHALL:

- Mostrar al menos dos grupos de día simulados (por ejemplo, "Hoy" con tres filas y "Ayer" con cuatro filas).
- Usar un color de fondo muted (`bg-muted`) con animación `animate-pulse` para los rectángulos placeholder.
- Mantener el encabezado, los banners activos y la barra de filtros renderizados con sus datos reales (es decir, el skeleton aplica solo al listado, no a toda la pantalla).

#### Scenario: La carga inicial del listado muestra skeleton, no Spinner

- **WHEN** el usuario abre `/activity` y el listado aún no terminó de hidratarse
- **THEN** la zona del listado muestra dos day groups skeleton con filas placeholder animadas
- **AND** el encabezado y la barra de filtros se renderizan con sus datos reales

#### Scenario: El skeleton respeta la anatomía de la fila

- **WHEN** el skeleton se renderiza
- **THEN** cada fila placeholder tiene la misma estructura visual que una fila real (cuadrado de ícono 40x40 + dos líneas de texto + monto a la derecha)

---

### Requirement: El usuario puede filtrar movimientos por subcategoría dentro de una categoría

El sistema SHALL aceptar un filtro opcional de subcategoría (`subcategoryId`) en `/activity`, que se activa exclusivamente cuando hay una `categoryId` seleccionada. El filtro SHALL serializarse al URL como `?subcategory=<uuid>` o, para tx sin subcategoría asignada, como `?subcategory=__none__`.

`parseMovementFilters` SHALL descartar silenciosamente cualquier `subcategory` que llegue sin `category` (el filtro no tiene sentido sin la categoría madre como prerrequisito). `hasContentFilters` SHALL retornar `true` cuando `subcategoryId` está seteado, para que el running balance per-row se oculte. `buildMovementLimitHref` SHALL preservar `subcategory` al cambiar el limit de paginación.

#### Scenario: Filtrar por subcategoría dentro de una categoría

- **WHEN** el usuario está en `/activity?month=2026-05&category=cat-comida` y elige la subcategoría "Almuerzo"
- **THEN** el URL pasa a `/activity?month=2026-05&category=cat-comida&subcategory=subcat-almuerzo`
- **AND** la lista muestra solo movimientos con `category_id = cat-comida` y `subcategory_id = subcat-almuerzo`
- **AND** aparece un chip activo "Subcategoría: Almuerzo" con un botón de clear

#### Scenario: Filtrar por "Sin subcategoría"

- **WHEN** el usuario filtra por categoría "Comida" y luego selecciona "Sin subcategoría" del filtro
- **THEN** el URL agrega `&subcategory=__none__`
- **AND** la lista muestra solo movimientos de Comida con `subcategory_id IS NULL`

#### Scenario: Cambio de categoría limpia la subcategoría

- **WHEN** el usuario tiene filtros `category=cat-comida&subcategory=subcat-almuerzo` y cambia la categoría a `cat-transporte`
- **THEN** el sistema actualiza el URL a `category=cat-transporte` sin `subcategory`
- **AND** el filtro de subcategoría queda vacío y muestra las subcategorías de Transporte

#### Scenario: URL con `subcategory` sin `category` se ignora

- **WHEN** el usuario llega a `/activity?subcategory=subcat-x` (sin `category`)
- **THEN** `parseMovementFilters` descarta el param y la URL se trata como si no tuviera filtro de subcategoría
- **AND** no se aplica ningún filtro `.eq('subcategory_id', ...)` en la query

### Requirement: El filtro de subcategoría se renderea solo cuando hay categoría seleccionada

El panel de filtros, en web y en nativo, en Actividad y en el detalle de cuenta, NO SHALL tener un selector de subcategoría aparte. La subcategoría SHALL elegirse dentro del campo **Categoría**, igual que en el alta de movimiento (spec `movement-form`):
- la lista muestra «Todas las categorías» y las categorías, cada una con su ícono y una flecha;
- tocar el nombre de una categoría la elige entera;
- tocar la flecha entra a esa categoría y muestra «Toda la categoría», sus subcategorías y, al final, «Sin subcategoría», que deja solo los movimientos de esa categoría sin subcategoría.

El campo cerrado SHALL mostrar el ícono de la categoría y su nombre, o «Categoría › Subcategoría» cuando hay una subcategoría elegida. Sin categoría, SHALL mostrar «Todas».

#### Scenario: Elegir una categoría entera

- **WHEN** la persona abre Categoría y toca el nombre «Comida»
- **THEN** el campo muestra «Comida» y la lista se acota a toda Comida

#### Scenario: Elegir una subcategoría

- **WHEN** la persona toca la flecha de «Comida» y elige «Supermercado»
- **THEN** el campo muestra «Comida › Supermercado»
- **AND** no aparece ningún selector de subcategoría aparte

#### Scenario: «Sin subcategoría»

- **WHEN** la persona entra a «Comida» y elige «Sin subcategoría»
- **THEN** la lista muestra solo los movimientos de Comida sin subcategoría

#### Scenario: Sin categoría seleccionada, el filtro de subcategoría no aparece

- **WHEN** la persona abre el panel de filtros
- **THEN** no hay un selector de subcategoría aparte
- **AND** las subcategorías se alcanzan con la flecha de cada categoría dentro de Categoría

#### Scenario: Con categoría seleccionada, el filtro lista solo subcategorías de esa categoría

- **WHEN** la persona entra con la flecha a «Comida»
- **THEN** la lista muestra «Toda la categoría», solo las subcategorías de Comida y «Sin subcategoría»

#### Scenario: «Sin subcategoría» en la app nativa

- **WHEN** en la app nativa la persona entra a «Comida» y elige «Sin subcategoría», en Actividad o en el detalle de una cuenta
- **THEN** la lista muestra solo los movimientos de Comida sin subcategoría
- **AND** aparece un chip «Sin subcategoría» que se puede quitar

### Requirement: El header de /activity permanece visible durante carga y error del contenido

`apps/web` SHALL renderizar el header de `/activity` (título + acceso primario para registrar un movimiento) desde el primer paint, sin estar tapado por un fallback de pantalla completa del layout group. Mientras las queries de la ruta están resolviendo o fallan, el chrome (header + estructura general) SHALL permanecer visible y operable.

La acción primaria del header (`RegisterMovementButton`) SHALL estar deshabilitada (botón disabled, no clickeable, sin envolver `<Link>` ni equivalente navegable) hasta que el `MovementDrawerProvider` esté disponible — i.e. hasta que las queries `accounts`, `categories` y `household` cargadas por `MovementDrawerLoader` resuelvan. Cuando el provider está listo, el botón SHALL habilitarse y al click SHALL invocar `useMovementDrawer().openCreate()`.

Si alguna de esas tres queries falla (no resuelve), el botón MAY habilitarse igual con un modo degradado: el click SHALL mostrar feedback al usuario indicando que el formulario no se pudo cargar y SHALL ofrecer una acción de reintentar. NO SHALL quedar el botón disabled indefinidamente impidiendo al usuario reintentar.

#### Scenario: Header visible mientras el contenido carga

- **WHEN** el usuario navega a `/activity` y las queries de las secciones aún están pendientes
- **THEN** el header con el título "Actividad" y el botón "Registrar movimiento" ya está visible
- **AND** el botón "Registrar movimiento" está visualmente disabled (no clickeable)
- **AND** cada sección debajo del header muestra su propio estado de carga in-place (no un fallback de pantalla completa)

#### Scenario: El botón se habilita cuando el drawer está listo

- **WHEN** las queries de `accounts`, `categories` y `household` resolvieron correctamente
- **THEN** el botón "Registrar movimiento" se habilita
- **AND** clickearlo abre el drawer de creación de movimiento

#### Scenario: El botón no cae a un link mientras está disabled

- **WHEN** el botón "Registrar movimiento" está en su estado disabled (provider no disponible)
- **THEN** el botón se renderiza sin envolver un `<Link>` ni redirigir a ninguna URL al click
- **AND** un click sobre el botón disabled no produce navegación

### Requirement: Cada sección de /activity fetchea independientemente y entrega su propio loading/error

`apps/web` SHALL renderizar las secciones de `/activity` (el botón «Por revisar» del encabezado, `MovementFilters`, `MovementList`) como componentes client que fetchean independientemente vía TanStack Query. Cada sección SHALL exhibir su propio estado de loading y su propio estado de error, sin bloquear el render de las demás. El botón «Por revisar» no muestra skeleton: mientras lee no aparece, y si su lectura falla tampoco aparece, como define la spec `recurring-occurrences`.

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

### Requirement: Las opciones de filtro de movimientos viven en `@grana/transactions`

El read que resuelve las opciones de la hoja de filtros —cuentas activas con su avatar resuelto, categorías activas, y subcategorías de la categoría seleccionada— SHALL vivir en `@grana/transactions` como isomórfico (`GranaDbClient` como primer parámetro), consumido por **web y mobile**. Es una sola implementación: web SHALL importarlo del package y re-exportarlo desde `apps/web/lib/transactions/queries.ts` para no tocar sus call-sites, con comportamiento idéntico.

El package SHALL resolver por sí mismo el `select` de subcategorías en vez de depender de un helper de `apps/web`. La función homónima de `apps/web/lib/categories/queries.ts` SHALL permanecer donde está, porque tiene consumidores propios ajenos a los filtros.

`@grana/transactions` SHALL declarar `@grana/ui-contracts` como dependencia directa, que es de donde sale la resolución del avatar de cuenta. No introduce ciclo: `@grana/ui-contracts` no depende de ningún package del repo.

#### Scenario: Web y mobile comparten las opciones de filtro

- **WHEN** el feed global (web o mobile) o un detalle de cuenta (web o mobile) puebla su hoja de filtros
- **THEN** las opciones salen de la misma función de `@grana/transactions`, sobre el mismo cliente autenticado y el mismo path de RLS
- **AND** no existe una segunda implementación del read en `apps/web` ni en `apps/mobile`

#### Scenario: La promoción no cambia el comportamiento de web

- **WHEN** las superficies web que ya usaban este read se ejecutan después de la promoción
- **THEN** reciben la misma forma de datos y las mismas opciones que antes
- **AND** sus imports y sus `queryKey` de TanStack quedan sin cambios

### Requirement: Los campos buscables de la búsqueda de movimientos son un set único

Grana ofrece búsqueda de texto libre sobre movimientos en tres superficies: el feed global de `/activity` (web), el detalle de cuenta `/accounts/[id]` (web) y sus dos equivalentes nativos —la tab Actividad y el detalle de cuenta de mobile—. Las tres SHALL matchear **el mismo set de campos**, de modo que la misma query devuelva el mismo conjunto de movimientos en cualquiera de ellas.

El set canónico SHALL ser, y SHALL estar limitado a:

1. El **título derivado** del movimiento (el nombre de la categoría en ingresos y gastos; la etiqueta fija en transferencia, cambio, pago de resumen y ajuste).
2. La **descripción efectiva** — la del propio movimiento, salvo en el reintegro, que hereda la del gasto vinculado.
3. El **nombre de la cuenta origen**.
4. El **nombre de la institución de la cuenta origen**.
5. El **nombre de la cuenta destino**, en los movimientos que tienen dos extremos: `transfer` **y** `exchange`.
6. El **nombre de la institución de la cuenta destino**, en esas mismas dos kinds.

La institución entra al set porque es el texto **principal** de la cuenta en la fila: el listado renderiza `institución || nombre de cuenta`, así que el usuario lee "Galicia" y no el nombre que le puso a la cuenta. Un campo visible y prominente que no es alcanzable por ningún filtro dedicado tiene que ser alcanzable por la búsqueda.

Quedan **fuera** del set, deliberadamente:

- **Nombre de categoría y de subcategoría como eje explícito.** Ambos tienen filtro dedicado y preciso (`categoryId` / `subcategoryId`), que es el camino correcto para ese eje. Además la categoría ya entra por el título en ingresos y gastos —donde el título derivado **es** el nombre de la categoría—, que es el caso que motivaba pedirla: un gasto sin descripción se encuentra por su categoría, porque la categoría es su título. Sumarla como eje separado sólo cambiaría el resultado en transferencia, cambio, pago de resumen y ajuste, donde el título es una etiqueta fija.
- **Monto y fecha.** Tienen filtros dedicados (`amountMin` / `amountMax`, mes o rango). Matchearlos como texto obligaría a normalizar formatos de número y no agregaría nada sobre el filtro existente.
- **`canonical_name` de las categorías del sistema.** Es un slug interno de traducción, no texto que el usuario vea.

La búsqueda SHALL tratar el término como **texto literal**: los caracteres `%` y `_` tipeados por el usuario SHALL matchear como sí mismos y NO como comodines del patrón SQL. La comparación SHALL ser insensible a mayúsculas.

**Dónde vive el set.** El match SHALL tener exactamente dos implementaciones, y ninguna más: la cláusula de texto de la RPC `get_movements_page` (que sirve a las dos superficies de feed, porque paginan y el filtro tiene que resolverse en la base) y la función pura `movementMatchesText` de `@grana/transactions` (que sirve a los dos detalles de cuenta, que tienen el historial completo cargado en memoria). `movementMatchesText` SHALL ser la declaración canónica del set en código, y la RPC SHALL referenciarla por comentario. NO SHALL existir una tercera implementación por plataforma: un matcher nativo separado sería el patrón "mirror … keep in sync" que las convenciones del repo prohíben.

**Límite conocido: el match corre sobre el texto subyacente, no sobre su etiqueta traducida.** El contenido que carga el usuario (descripción, nombres de cuenta, institución, categorías propias) se guarda tal como lo tipeó, así que matchea en cualquier idioma. El texto que genera Grana, no: las categorías del sistema se guardan en español y se renderizan traducidas, y el label de tipo de la fila se traduce al renderizar en vez de leerse del título derivado. Con la UI en inglés, entonces, ninguno de esos dos matchea por su etiqueta visible. Es un comportamiento preexistente que este requirement enuncia sin cerrar; cerrarlo implicaría sacar la derivación del título del SQL o llevar el catálogo i18n a la query.

#### Scenario: Un movimiento sin descripción se encuentra por su institución

- **WHEN** el usuario tiene un gasto sin descripción en una cuenta de la institución "Galicia" y busca "Galicia"
- **THEN** el movimiento aparece en el listado
- **AND** aparece igual en el feed global y en el detalle de esa cuenta, en web y en mobile

#### Scenario: Un movimiento sin descripción se encuentra por su categoría, vía el título

- **WHEN** el usuario tiene un gasto sin descripción categorizado como "Supermercado" y busca "Supermercado"
- **THEN** el movimiento aparece, porque el título derivado de un gasto es el nombre de su categoría
- **AND** el mismo término no devuelve una transferencia categorizada como "Supermercado", cuyo título es la etiqueta fija "Transferencia"

#### Scenario: La cuenta destino de un cambio de moneda es buscable

- **WHEN** el usuario busca el nombre (o la institución) de la cuenta que recibe el dinero en un movimiento de tipo `exchange`
- **THEN** ese movimiento aparece en el listado
- **AND** lo mismo vale para una `transfer`

#### Scenario: La subcategoría no es buscable como texto

- **WHEN** el usuario busca el nombre de una subcategoría y ningún movimiento lo lleva en su descripción, su título ni sus cuentas
- **THEN** el listado no devuelve esos movimientos, en ninguna de las cuatro superficies
- **AND** el filtro de subcategoría sí los devuelve

#### Scenario: Las tres superficies devuelven lo mismo para la misma query

- **WHEN** el usuario aplica el mismo término de búsqueda en `/activity` y en el detalle de una cuenta, sobre el mismo mes
- **THEN** los movimientos de esa cuenta presentes en un resultado están presentes en el otro
- **AND** la diferencia entre las superficies es sólo dónde corre el filtro (la base en el feed, memoria en el detalle), no qué campos matchea

#### Scenario: Los comodines SQL se buscan como texto literal

- **WHEN** el usuario busca `%` o `_`
- **THEN** el sistema devuelve los movimientos cuyo texto contiene ese carácter
- **AND** no interpreta el término como un patrón que matchea todo

### Requirement: Los primitivos visuales de ledger (MovementFilters, MovementList, MovementRow) comparten un lenguaje visual único en todas las rutas y anchos de pantalla

Los componentes compartidos `MovementFilters`, `MovementList`, `MovementRow` y `PendingReimbursementsBlock` (`apps/web/lib/transactions/components/`) SHALL renderizarse con el mismo lenguaje visual en las tres rutas que los consumen: `/accounts/[id]`, `/activity`, `/cards/[id]`. El lenguaje SHALL ser el definido en `docs/design/accounts-detail/components/`:

- **`MovementRow`**: grid de 3 columnas en desktop `minmax(0, 1fr) 126px 126px` (icono + título/categoría / monto / running balance) y 2 columnas debajo de 760px `1fr 112px`. Debajo de 760px el running balance NO se oculta: SHALL mostrarse en la columna del monto, debajo de él, en tipografía chica y atenuada, separado del monto. Border-bottom suave entre filas, última sin border. Tipografía: la escala de «Actividad usa una escala tipográfica por plataforma», en todas las rutas; monto tabular-nums con los colores de «La fila de movimiento muestra ícono de categoría, jerarquía y color semántico». Un monto en dólares lleva su símbolo `US$` delante del número y NO SHALL repetir una etiqueta "USD" debajo; vale para todas las filas de movimiento, en web y en la app nativa.
- **`MovementList`**: agrupación por día con headers (`Hoy`, `Ayer`, fecha formateada). La running balance per-row SHALL respetar `hasContentFilters` (se oculta cuando hay filtros de contenido activos), comportamiento existente preservado.
- **`MovementFilters`**: la barra de «Las acciones del listado viven en una micro-toolbar de íconos circulares» —en Actividad, búsqueda, chips de atajo y filtros; en el detalle de cuenta, íconos de búsqueda y filtros—, con los chips de filtros activos. Un host PUEDE ocupar el lado izquierdo de la barra con su propio contenido (el detalle de cuenta pone ahí su título y su selector ARS | USD) y agregar una acción después de los íconos. Los encabezados de día de `MovementList` SHALL leerse «Hoy», «Ayer» o «Viernes, 13 de noviembre» —mayúscula solo al principio—. Border y radius alineados al lenguaje de cards par.
- **`PendingReimbursementsBlock`**: header con título y badge de conteo (`X pendiente`), lista con items expandidos mostrando los campos `Monto real` / `Fecha real` + botones `Confirmar` / `Cancelar` en línea. Superficie de tarjeta blanca cuando se renderiza dentro de `/accounts/[id]`.

Los wrappers que envuelven estos primitivos (la `Tarjeta de movimientos` en `/accounts/[id]`, el `PageHeader` + `MovementListContainer` en `/activity`, el `PeriodMovementsPane` en `/cards/[id]`) son responsables de su propio chrome (encabezado de sección, CTA primaria, navegación). Los primitivos NO SHALL imponer un wrapper visual; el lenguaje vive en row + lista + filtros, no en el contenedor.

Los comportamientos de los primitivos (filtering, running balance, empty states `none` / `filter` / `search`, drawer wiring, paginación, recurrence indicators) SHALL mantenerse inalterados respecto al estado previo. Esta requirement es exclusivamente sobre el contrato visual.

#### Scenario: `/activity` y `/cards/[id]` heredan el nuevo lenguaje visual sin cambios de comportamiento

- **WHEN** el usuario navega a `/activity` o a `/cards/[id]` después del rediseño
- **THEN** las filas de movimiento, la lista, y la barra de filtros se renderizan con el mismo lenguaje visual que en `/accounts/[id]`
- **AND** el filtrado, la paginación y el running balance siguen comportándose como antes

#### Scenario: Debajo de 760px el running balance va debajo del monto

- **WHEN** la viewport es menor a 760px y el listado muestra running balance
- **THEN** cada `MovementRow` renderiza el grid de 2 columnas (1fr + 112px)
- **AND** el running balance se muestra debajo del monto, en la misma columna, con la misma cantidad de saldos que en desktop

#### Scenario: Los wrappers de cada ruta proveen su propio chrome de sección

- **WHEN** `MovementList` se renderiza dentro de la `Tarjeta de movimientos` en `/accounts/[id]`
- **THEN** el encabezado de sección (`Movimientos`) y la CTA (`+ Agregar transacción`) viven en el wrapper de la tarjeta, no dentro del primitivo
- **AND** el primitivo solo renderiza la lista de filas agrupadas por día

#### Scenario: Un monto en dólares no repite la etiqueta USD

- **WHEN** una fila de movimiento muestra un monto en dólares, en cualquier ruta o en la app nativa
- **THEN** el monto se lee `US$ 2.482,60` y no hay una línea "USD" debajo

### Requirement: La sección de movimientos se llama Actividad y vive en `/activity`
La sección global de movimientos SHALL llamarse **Actividad** en todo texto visible —pestaña, título de la pantalla, menú, accesos desde otras pantallas— en web y en la app nativa, leído del catálogo `@grana/i18n-messages` («Actividad» / «Activity»). La palabra «movimiento» SHALL seguir nombrando a cada registro individual («Nuevo movimiento», «Detalle del movimiento»): lo que cambia es el nombre de la sección, no el de la cosa.

La dirección de la sección SHALL ser `/activity`, y toda su sub-árbol SHALL colgar de ahí: el detalle (`/activity/<id>`), la edición en la app nativa (`/activity/<id>/edit`; en la web la edición es un panel sobre el detalle, sin dirección propia), las recurrencias (`/activity/recurring/**`) y «Vencimientos por revisar» (`/activity/recurring/review`). En la app nativa las rutas SHALL llevar el mismo segmento `activity`.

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

### Requirement: El filtro «Compartido» acota la lista a los movimientos del hogar

El panel de filtros de Actividad SHALL ofrecer, en ambas plataformas y solo cuando la persona pertenece a un hogar, el campo **«Actividad»**: un selector de tres opciones, **Toda** (por defecto), **Solo mía** y **Compartida**.
- **Toda** no filtra.
- **Solo mía** deja los movimientos que no son compartidos (`is_shared` falso).
- **Compartida** deja los movimientos compartidos del hogar (`is_shared` verdadero): los que cargó la persona **y** los que cargó el otro miembro.

Sin hogar, el campo NO SHALL mostrarse (ni el chip de compartidos de la barra).

Mientras Actividad = Compartida, debajo SHALL aparecer **«Pagó»**, con el mismo tipo de selector y del mismo alto que los de arriba, con la etiqueta «Pagó» al costado en vez de encima: **Todos** (por defecto), **Yo** y **{nombre del otro miembro}**. «Yo» deja los compartidos que cargó la persona; el nombre del otro miembro, los que cargó él o ella. Cambiar Actividad a otro valor SHALL quitar «Pagó».

Los dos son filtros de contenido: cuentan en el contador, se resuelven en la consulta paginada y nunca descartan filas ya recibidas. Combinar Compartida con una categoría SHALL usar la lectura general (la misma que con cuenta, tipo, monto o búsqueda), no la lista devengada del desglose.

Estilo de los selectores (también Moneda y Recurrencia): un riel gris con las opciones. La opción que no filtra («Toda», «Todos») elegida se ve blanca y resaltada. Cualquier otra opción elegida se ve en azul pizarra (`--slate`) con texto blanco. Las opciones van sin íconos.

#### Scenario: Compartida muestra los gastos de las dos personas

- **WHEN** en el mes la persona pagó un súper compartido y el otro miembro pagó la luz compartida, y la persona elige Actividad = Compartida
- **THEN** la lista muestra los dos
- **AND** no muestra los gastos no compartidos de la persona

#### Scenario: Solo mía deja afuera lo compartido

- **WHEN** la persona elige Actividad = Solo mía
- **THEN** la lista muestra solo sus movimientos no compartidos
- **AND** «Solo mía» se ve en azul pizarra

#### Scenario: Pagó por la otra persona

- **WHEN** con Actividad = Compartida la persona elige «Pagó: Ana»
- **THEN** la lista muestra solo los compartidos que cargó Ana
- **AND** aparece el chip «Pagó: Ana»

#### Scenario: Salir de Compartida se lleva Pagó

- **WHEN** con «Pagó: Ana» elegido la persona cambia Actividad a Toda
- **THEN** «Pagó» desaparece del panel y su chip también

#### Scenario: Sin hogar no hay campo Actividad

- **WHEN** la persona no pertenece a ningún hogar
- **THEN** el panel no muestra «Actividad» ni «Pagó»

#### Scenario: Compartido muestra los gastos de las dos personas

- **WHEN** la persona prende el chip de compartidos
- **THEN** la lista muestra los compartidos que cargó ella y los que cargó el otro miembro
- **AND** en el panel, Actividad muestra «Compartida» elegida

#### Scenario: Sin Compartido no hay Pagó

- **WHEN** Actividad no está en Compartida
- **THEN** el panel no ofrece «Pagó» ni hay chip de «Pagó»

#### Scenario: Sin hogar no hay filtro Compartido

- **WHEN** la persona no pertenece a ningún hogar
- **THEN** no hay campo «Actividad», ni «Pagó», ni chip de compartidos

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

### Requirement: Las rutas de movimiento son canónicas bajo `/activity`
Cada movimiento SHALL tener una URL canónica bajo `/activity` para su **detalle**: `/activity/<id>`. La **edición** tiene dirección propia solo en la app nativa (`/activity/<id>/edit`); en la web es el panel de edición sobre el detalle y NO SHALL tener URL (spec `web-app-shell`). Las direcciones equivalentes bajo `/transactions` SHALL existir solo como redirección (ver «La sección de movimientos se llama Actividad y vive en `/activity`»). **El alta NO tiene URL canónica** — vive exclusivamente en el drawer (ver requirement "El usuario puede registrar un movimiento desde el módulo global"). El árbol scoped por cuenta `/accounts/<id>/transactions/*` (alta, detalle, edición) NO SHALL existir.

El contexto de cuenta SHALL transmitirse, para el detalle (y, en la app nativa, para la edición), por query param: `?from=<origen>` determina la navegación de retorno y la perspectiva de la pantalla; sin `from`, el retorno es `/activity`. Los accesos desde el listado de cuenta y de tarjeta al detalle (filas) SHALL apuntar a la ruta canónica con ese param. Los CTAs de alta desde detalle de cuenta o tarjeta SHALL invocar el drawer con la cuenta pre-seleccionada (`openCreate(<accountId>)`); NO SHALL navegar a una URL.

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

#### Scenario: La URL de edición no existe en la web (web)

- **WHEN** se intenta acceder a `/activity/<id>/edit` en la web
- **THEN** la ruta no existe (404)
- **AND** «Editar» en el detalle del movimiento abre el panel de edición sin cambiar de dirección

### Requirement: Web y nativo comparten una sola implementación de los filtros de movimientos

Las reglas de los filtros de movimientos SHALL vivir **una sola vez**, en `@grana/transactions`, como lógica pura que web y nativo consumen, para Actividad y para el detalle de cuenta. Ninguna app SHALL reescribir estas reglas:

- la forma del estado y su valor al entrar, incluida la siembra desde la dirección;
- las transiciones, entre ellas:
  - cambiar de categoría borra la subcategoría;
  - una subcategoría sin categoría no se aplica;
  - dejar Actividad = Compartida se lleva «Pagó»;
  - Salió y Entró se excluyen entre sí;
  - qué valor del panel prende cada chip de atajo, y qué valor pone cada chip al prenderse;
- qué borran «Limpiar todo» y la limpieza del estado vacío;
- el conteo del botón «Filtros» y los chips activos, con lo que quita cada uno;
- la proyección al contrato `MovementFilters`, que es también la que usa el conteo de «Ver N movimientos»;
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

### Requirement: El listado global de Actividad distingue el motivo de un resultado vacío

Cuando el listado global de Actividad no tiene resultados, el sistema SHALL mostrar un estado vacío acorde al **motivo**, no un único mensaje genérico. SHALL distinguir tres variantes:

- **Sin movimientos** (no hay búsqueda ni filtros activos): la persona nunca registró un movimiento. SHALL mostrar el mensaje de bienvenida ("Acá va a aparecer cada peso que se mueva") y una acción para registrar el primer movimiento. Como la lista sin filtros muestra todo el historial, la bienvenida solo puede darse en la primera vez.
- **Sin resultados de búsqueda** (hay un término de búsqueda activo y ningún filtro): un mensaje que indica que no se encontraron coincidencias y una acción para **limpiar la búsqueda**.
- **Sin resultados de filtro** (hay filtros activos: fechas, tipo, categoría, subcategoría, cuentas o tarjetas, moneda, rango de monto, recurrencia, actividad o pagó, puestos desde el panel o desde un chip): un mensaje que indica que ningún movimiento cumple los filtros y una acción para **limpiar los filtros**.

Las **fechas** SHALL contar como un filtro más para esta clasificación, también cuando cubren exactamente un mes o cuando llegaron por un link. Actividad NO SHALL tener una variante de "mes vacío". Cuando coexisten búsqueda y filtros, prevalece la variante de **filtro**. Las acciones de limpiar SHALL operar sobre el **estado interno de filtros** (React state, no URL), coherente con la barra de filtros.

#### Scenario: Primera vez del usuario muestra bienvenida

- **WHEN** el usuario abre `/activity` por primera vez (sin ningún movimiento registrado) sin búsqueda ni filtros activos
- **THEN** el sistema muestra un estado de bienvenida con copy "Acá va a aparecer cada peso que se mueva"
- **AND** la acción abre el drawer de alta de movimiento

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

#### Scenario: Ocultar compartidos sobre un historial solo compartido no muestra la bienvenida

- **WHEN** la persona solo tiene movimientos compartidos y elige «Solo mía»
- **THEN** web y nativo muestran la variante de filtros sin resultados, no la bienvenida

### Requirement: El módulo global de movimientos permite búsqueda y filtros sobre todo el historial
El sistema SHALL permitir filtrar el listado de Actividad por texto, **fechas (Desde y Hasta)**, tipo, categoría (con subcategoría), **cuentas y tarjetas (varias a la vez)**, **moneda**, **rango de monto**, **recurrencia** y **actividad** (Toda, Solo mía o Compartida, con su sub-filtro **pagó**). Los filtros SHALL vivir en el state interno del cliente, no en la URL; la dirección solo los siembra al entrar (ver «Actividad abre con los filtros que trae la dirección»).

El panel SHALL tener, en este orden, en web y en nativo:
1. **Fecha**: dos campos con forma de input, con el ícono de calendario a la izquierda, sin rótulo propio, con placeholder «Desde» y «Hasta», en una sola fila. Una fecha elegida se muestra como «1 dic 2026».
2. **Tipo**: desplegable.
3. **Categoría**: con entrada a subcategorías (ver «El filtro de subcategoría se renderea solo cuando hay categoría seleccionada»). Los reintegros se filtran por Tipo.
4. **Pagado con**: un solo desplegable de selección múltiple, con dos secciones, «Cuentas» y «Tarjetas». Cada sección tiene un texto verde «Marcar todas», que pasa a «Quitar todas» cuando la sección está completa. Cada fila lleva el avatar con iniciales de la cuenta y, a la derecha, un círculo que se llena de verde con un tilde al marcarla. Cerrado, el campo dice:
   - «Todas», sin nada marcado o con todas las cuentas y todas las tarjetas marcadas: las dos cosas equivalen a no filtrar, y aplicar el panel con todo marcado deja «Pagado con» sin filtro (sin chip y sin sumar al contador);
   - «Todas las tarjetas» o «Todas las cuentas», con una sección completa y la otra vacía;
   - con una sección completa y algo marcado en la otra, la sección completa nombrada una vez, primero, y después los nombres marcados de la otra («Todas las cuentas, Visa Galicia y Amex»), con el badge;
   - si no, los nombres marcados («Billetera, Visa Galicia y Amex»), cortados con «…» si no entran, y un badge tinta con la cantidad.

   Se ofrece solo cuando la persona tiene dos o más cuentas y tarjetas en total. Un movimiento coincide si alguna de las cuentas marcadas participa como origen, destino, cuenta de pago o tarjeta relacionada según su tipo.
5. **Moneda**: selector de dos opciones, ARS y USD. Sin ninguna elegida no filtra; tocar la elegida la desmarca.
6. **Monto**: un rótulo y dos campos, «Mínimo» y «Máximo».
7. **Recurrencia**: selector con «Todos» y «Solo recurrentes». «Solo recurrentes» deja los movimientos que confirmaron una ocurrencia de una regla recurrente.
8. **Actividad** y **Pagó**: ver «El filtro «Compartido» acota la lista a los movimientos del hogar».

Los filtros activos SHALL reflejarse en los chips de la barra y en el contador del botón de filtros. La búsqueda SHALL ser **instantánea**, con debounce, y SHALL buscar en **todo el historial**, con el set de campos canónico de «Los campos buscables de la búsqueda de movimientos son un set único», resuelto por la RPC `get_movements_page`.

Actividad NO SHALL tener selector de mes ni un período por defecto. Sin filtros, la lista SHALL mostrar **todos** los movimientos de la persona, del más nuevo al más viejo, con scroll infinito (ver «El listado global está paginado»), con los de fecha posterior a hoy arriba de todo. Al entrar sin parámetros, Desde y Hasta SHALL estar **vacíos**, y vacíos significan **sin límite de fechas**.

Las fechas son un filtro más: puestas, son un chip removible que cuenta en el contador. Cuando cubren exactamente un mes calendario, el chip SHALL nombrar ese mes («Diciembre 2026»); si no, SHALL mostrar las dos fechas. Se puede fijar solo una de las dos.

El calendario de Desde y Hasta SHALL deshabilitar, en web y en nativo:
- los días **posteriores a hoy** (`getTodayAR()`), en los dos campos;
- en **Hasta**, los días anteriores a Desde, si Desde está puesto;
- en **Desde**, los días posteriores a Hasta, si Hasta está puesto.

Un día deshabilitado SHALL verse y NO SHALL poder elegirse. Como consecuencia aceptada, un rango de fechas nunca incluye movimientos con fecha futura; esos se ven sin filtro de fechas.

#### Scenario: Buscar por descripción de forma instantánea

- **WHEN** el usuario tipea en la búsqueda
- **THEN** el sistema filtra, con debounce, los movimientos cuyo título, descripción efectiva, nombre de cuenta o de institución coincida, sin botón de aplicar
- **AND** la coincidencia se busca en todo el historial

#### Scenario: Sin filtros se ve todo, empezando por lo más reciente

- **WHEN** el usuario abre `/activity` sin parámetros el 11 de diciembre de 2026
- **THEN** la lista empieza por diciembre de 2026, con los de fecha posterior a hoy arriba de todo, y sigue con los meses anteriores
- **AND** Desde y Hasta están vacíos y el botón de filtros no muestra contador

#### Scenario: El panel tiene el mismo orden en las dos plataformas

- **WHEN** la persona abre el panel en web y en la app nativa
- **THEN** en las dos ve Fecha, Tipo, Categoría, Pagado con, Moneda, Monto, Recurrencia y Actividad, en ese orden

#### Scenario: Rango personalizado

- **WHEN** el usuario fija Desde = 15 nov 2026 y Hasta = 10 dic 2026
- **THEN** los campos muestran «15 nov 2026» y «10 dic 2026»
- **AND** la lista muestra los movimientos de ese tramo y la URL no cambia

#### Scenario: El calendario no deja elegir días futuros

- **WHEN** el 11 de diciembre de 2026 el usuario abre el calendario de Desde o de Hasta
- **THEN** los días desde el 12 de diciembre de 2026 aparecen deshabilitados y no se pueden elegir

#### Scenario: Hasta no puede quedar antes que Desde

- **WHEN** el usuario tiene Desde = 10 nov 2026 y abre el calendario de Hasta
- **THEN** los días anteriores al 10 nov 2026 aparecen deshabilitados

#### Scenario: Varias cuentas y tarjetas a la vez

- **WHEN** la persona marca Billetera, Visa Galicia y Amex en «Pagado con»
- **THEN** la lista muestra los movimientos de cualquiera de las tres
- **AND** el campo cerrado dice «Billetera, Visa Galicia y Amex» con el badge «3»

#### Scenario: Marcar una sección entera

- **WHEN** la persona toca «Marcar todas» en la sección Tarjetas
- **THEN** quedan marcadas todas sus tarjetas, el texto pasa a «Quitar todas» y el campo dice «Todas las tarjetas»

#### Scenario: Marcar todo es no filtrar

- **WHEN** la persona toca «Marcar todas» en Cuentas y en Tarjetas y aplica el panel
- **THEN** el campo dice «Todas», sin listar nombres
- **AND** la lista no queda filtrada por cuenta: no aparece el chip de «Pagado con» y el contador del botón de filtros no lo cuenta

#### Scenario: Una sección completa y parte de la otra

- **WHEN** la persona toca «Marcar todas» en Cuentas y marca Visa Galicia y Amex
- **THEN** el campo dice «Todas las cuentas, Visa Galicia y Amex»

#### Scenario: Filtrar por moneda

- **WHEN** el usuario elige USD
- **THEN** la lista muestra solo los movimientos en USD, sin combinar ni convertir monedas
- **AND** USD se ve en azul pizarra

#### Scenario: Solo recurrentes

- **WHEN** la persona elige Recurrencia = Solo recurrentes
- **THEN** la lista muestra solo los movimientos marcados con ↻, de todo el historial

#### Scenario: Con una sola cuenta no hay «Pagado con»

- **WHEN** la persona tiene solo la Billetera y ninguna tarjeta
- **THEN** el panel no muestra «Pagado con»

#### Scenario: La misma barra en las dos plataformas (mobile)

- **WHEN** el usuario abre Actividad en la app nativa
- **THEN** la barra muestra la búsqueda, el botón de filtros y los chips de atajo, como la web a ancho de teléfono

#### Scenario: No hay selector de mes

- **WHEN** el usuario abre Actividad en web o en nativo
- **THEN** no hay flechas ni selector de mes, ni chip de fecha en la barra
- **AND** las fechas se eligen desde el panel

#### Scenario: Quitar las fechas muestra todo el historial

- **WHEN** el usuario quita el chip de fechas
- **THEN** la lista muestra todo el historial con scroll infinito
- **AND** Desde y Hasta quedan vacíos

#### Scenario: Desde no puede quedar después de Hasta

- **WHEN** el usuario tiene Hasta = 20 nov 2026 y abre el calendario de Desde
- **THEN** los días posteriores al 20 nov 2026 aparecen deshabilitados

#### Scenario: El calendario acotado se comporta igual en nativo (mobile)

- **WHEN** en la app nativa el usuario tiene Desde = 10 nov 2026 y abre el calendario de Hasta
- **THEN** los días anteriores al 10 nov 2026 y los posteriores a hoy aparecen deshabilitados
- **AND** la pantalla no corrige en silencio una fecha elegida

#### Scenario: Filtrar por cuenta cuando hay dos o más cuentas

- **WHEN** una persona con dos o más cuentas y tarjetas marca una sola cuenta en «Pagado con»
- **THEN** la lista muestra los movimientos donde esa cuenta participa como origen, destino, cuenta de pago o tarjeta relacionada
- **AND** con una sola cuenta y ninguna tarjeta no se ofrece «Pagado con»

#### Scenario: Filtros activos como chips removibles

- **WHEN** hay filtros del panel sin chip de atajo (fechas, categoría, cuentas puntuales, monto, pagó)
- **THEN** se muestran como chips con texto y una cruz después de los chips de atajo
- **AND** quitar uno elimina ese filtro y reconsulta la lista, sin tocar la URL

### Requirement: La tab Actividad de mobile muestra el feed global de movimientos

La pestaña primaria **Actividad** de la app mobile SHALL renderizar el feed global de movimientos del usuario —todo el historial cuando no hay filtros; acotado por las fechas Desde/Hasta y **por filtros** cuando los hay—, como thin consumer del read compartido `getGlobalMovementsPage` de `@grana/transactions`.

La pantalla SHALL mostrar, desde el primer frame, el chrome siempre visible: el `PageHeader` nativo (navy) con el título de la sección y, como única acción, el botón «Por revisar» cuando corresponde (ver «Lo que espera una respuesta vive en la pantalla «Por revisar», anunciada por un botón» en la spec `recurring-occurrences`). NO SHALL haber selector de mes ni período por defecto: al entrar sin parámetros, las fechas **Desde/Hasta** de la hoja de filtros están vacías y el feed muestra todo el historial, del más nuevo al más viejo; si la dirección trae un mes, ese mes completa Desde/Hasta. Cambiar las fechas SHALL recargar el feed y volverlo a su primera página.

La lista SHALL reusar los primitivos nativos `MovementList` / `MovementRow` (`apps/mobile/components/movements/`), renderizando las filas del feed agrupadas por fecha, con una card por día (ver «El listado de Actividad muestra una card por día»). Las fechas del feed SHALL ser **independientes** del mes del dashboard (cambiar uno no mueve el otro).

**Barra de filtros.** La pantalla SHALL ofrecer, inmediatamente debajo del header, la misma barra que la web a ancho de teléfono (ver «Las acciones del listado viven en una micro-toolbar de íconos circulares»): la **búsqueda de texto libre**, siempre visible, que ocupa el ancho que deja el botón de filtros; el **botón de filtros** (`ToolbarIconButton`, 36px) a su derecha, con el conteo de filtros activos, que **incluye las fechas y los chips prendidos** y **excluye la búsqueda**; y debajo la fila de **chips de atajo** seguida de los chips removibles de los filtros del panel que no tienen chip. La hoja de filtros (`MovementFiltersSheet`) SHALL tener los campos y el orden de «El módulo global de movimientos permite búsqueda y filtros sobre todo el historial». «Pagado con» SHALL ofrecerse sólo cuando hay dos o más cuentas y tarjetas que desambiguar.

**Los filtros SHALL resolverse en la base, no en memoria.** El estado de filtros SHALL proyectarse al contrato `MovementFilters` y viajar a la RPC `get_movements_page`; la pantalla NO SHALL filtrar las filas ya recibidas. La razón es de corrección, no de performance: el feed pagina, de modo que un filtro aplicado sobre las páginas cargadas devolvería las coincidencias **de esas páginas** en vez de las de todo el conjunto, y `hasMore` dejaría de describir el conjunto que el usuario está viendo. Esta es la diferencia de diseño con el toolbar del detalle de cuenta, que sí filtra en memoria porque tiene el historial completo de la cuenta cargado (ver la spec de `accounts`); las dos superficies comparten la hoja de filtros, no la forma de aplicarlos.

**El eje de tipo SHALL ser el `kind` derivado** (`MovementTypeFilter` = `FinancialMovement['kind']`), no la columna `transaction_type`. Es lo que el contrato `MovementFilters` ya declara y lo que la RPC ya compara, e incluye las distinciones que el usuario ve dibujadas en los badges de la fila (compra en cuotas, pago de resumen, reintegro).

**Las opciones de la hoja SHALL derivarse del catálogo** (cuentas activas, categorías activas y subcategorías de la categoría seleccionada), vía el read compartido `getMovementFilterOptions` de `@grana/transactions`. NO SHALL derivarse de las filas cargadas: sobre una lista paginada, eso produce un menú de filtros que crece al pedir más filas. Como consecuencia aceptada, el menú PUEDE ofrecer una opción que devuelva cero resultados; el empty-state de sin-resultados es lo que lo explica.

**La búsqueda del feed SHALL matchear el set canónico** definido en el requirement "Los campos buscables de la búsqueda de movimientos son un set único", resuelto por la RPC `get_movements_page`. El resultado SHALL coincidir con el del detalle de cuenta para la misma query: las dos superficies difieren en **dónde** corre el filtro (base vs. memoria), no en **qué** campos matchea.

La paginación SHALL ser por **scroll infinito** (ver «El listado global está paginado»): al acercarse al final de la lista, la pantalla SHALL pedir la página siguiente del mismo conjunto filtrado y agregarla debajo, mientras el read indique que quedan filas, sin tope y sin acción «cargar más». **Cualquier** cambio que mueva lo que se pide —fechas, búsqueda, tipo, cuentas o tarjetas, categoría, subcategoría, moneda, rango de monto, recurrencia, actividad, pagó, un chip, o limpiar— SHALL volver la lista a su primera página. Ese regreso y el cambio de filtro SHALL ocurrir juntos, para que no se pida ninguna página con el filtro nuevo mezclada con páginas del filtro viejo.

Cuando la lista queda vacía, la pantalla SHALL mostrar un empty-state con **dos** variantes, las mismas que la web (ver «El listado global de Actividad distingue el motivo de un resultado vacío»):

1. **Sin resultados** — hay filtros (las fechas incluidas) o búsqueda activos. SHALL ofrecer una acción para limpiarlos.
2. **Bienvenida** — no hay filtros ni búsqueda activos: como sin filtros la lista muestra todo el historial, una lista vacía significa que la persona no tiene ningún movimiento.

NO SHALL existir una variante de "mes vacío". Los copies SHALL leerse del catálogo compartido `@grana/i18n-messages`, sin agregar keys nuevas.

Las **filas del feed SHALL ser navegables**: tocar una fila SHALL abrir el detalle del movimiento (`/activity/[txId]`, ver el requirement del detalle nativo), pasando el contexto de origen (`?from=…`) para resolver el back. El alta de movimiento se ofrece desde el «+» de la barra inferior (ver spec `movement-form`); la pantalla NO SHALL renderizar un botón flotante. El **breakdown por categoría** del feed web sigue explícitamente fuera de alcance: es otra superficie, normada por la spec `spending-by-category`. Sobre la lista NO SHALL renderizarse ningún bloque ni banner: los vencimientos por revisar, los reintegros a confirmar y la sugerencia de recurrencia viven en la pantalla «Por revisar», que se anuncia con el botón del header.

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

### Requirement: Los chips de Actividad son atajos de los campos del panel

Debajo de la búsqueda en el teléfono (web a ancho de teléfono y app nativa), o en la misma línea que la búsqueda en web de escritorio, Actividad SHALL ofrecer una fila de **chips sin palabras** que se prenden y apagan con un toque. Cada chip SHALL ser un atajo de un valor de un campo del panel de filtros, y los dos SHALL mostrar siempre lo mismo: prender el chip pone ese valor en el panel, y elegir ese valor en el panel prende el chip.

Los chips, en este orden:

| Chip | Dibujo | Equivale en el panel |
|---|---|---|
| Salió | flecha ↗ en tinta | Tipo = Gastos |
| Entró | flecha ↙ en verde | Tipo = Ingresos |
| Tarjeta | ícono de tarjeta | Pagado con = todas las tarjetas y ninguna cuenta |
| Recurrentes | flecha ↻ en violeta, la misma de la fila | Recurrencia = Solo recurrentes |
| US$ | el texto «US$» | Moneda = USD |
| Compartidos | dos personas en azul pizarra | Actividad = Compartida |

Reglas:
- Salió y Entró SHALL excluirse entre sí, porque Tipo admite un solo valor: prender uno apaga el otro.
- Un chip prendido SHALL verse con fondo tinta y dibujo blanco; apagado, con borde sutil sobre blanco. El dibujo de tarjeta SHALL ser de línea, para que apagado no parezca prendido.
- El chip de tarjeta SHALL ofrecerse solo si la persona tiene al menos una tarjeta de crédito activa.
- El chip de compartidos SHALL ofrecerse solo si la persona pertenece a un hogar.
- Los chips aplican **al instante**, sin pasar por el borrador del panel, y vuelven la lista a su primera página.
- Un chip prendido SHALL contar en el contador del botón de filtros como el campo al que equivale.
- En web, cada chip SHALL mostrar su nombre al pasar el mouse («Salió», «Entró», «Con tarjeta», «Recurrentes», «En dólares», «Compartidos»), y todos SHALL llevar ese nombre como etiqueta accesible en las dos plataformas.
- No hay chip de fecha: la fecha se filtra solo desde el panel.

Los filtros del panel que no tienen chip (fechas, categoría, cuentas o tarjetas puntuales, monto, «Pagó») SHALL mostrarse, cuando están activos, como chips removibles con texto a continuación de los chips de atajo, en la misma fila, que en el teléfono se desplaza de costado.

#### Scenario: Prender un chip filtra al instante y se refleja en el panel

- **WHEN** la persona toca el chip US$
- **THEN** la lista muestra solo los movimientos en USD, sin abrir ningún panel
- **AND** el chip se ve con fondo tinta
- **AND** al abrir el panel, Moneda muestra USD elegido

#### Scenario: Elegir en el panel prende el chip

- **WHEN** la persona elige en el panel Recurrencia = Solo recurrentes y toca «Ver N movimientos»
- **THEN** el chip de recurrentes se ve prendido

#### Scenario: Salió y Entró no se prenden a la vez

- **WHEN** el chip Salió está prendido y la persona toca Entró
- **THEN** Salió se apaga, Entró se prende y la lista muestra solo los ingresos

#### Scenario: El chip de tarjeta elige todas las tarjetas

- **WHEN** la persona tiene las tarjetas Visa Galicia y Amex y toca el chip de tarjeta
- **THEN** la lista muestra los movimientos de las dos tarjetas
- **AND** «Pagado con» en el panel muestra «Todas las tarjetas»

#### Scenario: Sin hogar no hay chip de compartidos

- **WHEN** la persona no pertenece a ningún hogar y abre Actividad
- **THEN** la fila muestra salió, entró, tarjeta, recurrentes y US$, sin el chip de dos personas

#### Scenario: En web el chip dice su nombre al pasar el mouse

- **WHEN** en web de escritorio la persona pasa el mouse sobre el chip de tarjeta
- **THEN** aparece un cartel con el texto «Con tarjeta»

#### Scenario: Un filtro sin chip se muestra como chip con texto

- **WHEN** la persona eligió en el panel la categoría Comida › Supermercado
- **THEN** después de los chips de atajo aparece el chip «Supermercado» con una cruz para quitarlo

### Requirement: El panel de filtros dice cuántos movimientos va a dejar

El botón principal del panel de filtros SHALL decir **«Ver N movimientos»**, donde N es la cantidad de movimientos que deja el **borrador** del panel, contada en la base con las mismas reglas de filtro que la lista (incluida la búsqueda activa), nunca sobre las filas ya cargadas. El número SHALL actualizarse mientras la persona cambia el borrador. Mientras el conteo está en camino, el botón SHALL decir «Ver movimientos» y seguir habilitado. Con N = 1 SHALL decir «Ver 1 movimiento». Con N = 0 SHALL decir «Sin movimientos» y quedar deshabilitado, para que la persona no aplique un filtro que deja la lista vacía. Tocarlo SHALL aplicar el borrador y cerrar el panel, como hacía «Aplicar». Vale en web y en nativo, en Actividad. El detalle de cuenta, que filtra en memoria, SHALL contar sobre su propio historial cargado.

#### Scenario: El número sigue al borrador

- **WHEN** la persona abre el panel sin filtros, con 412 movimientos en total, y elige Tipo = Gastos
- **THEN** el botón pasa de «Ver 412 movimientos» a la cantidad de gastos, por ejemplo «Ver 298 movimientos»
- **AND** la lista detrás del panel no cambia hasta que lo toca

#### Scenario: Un borrador sin resultados no se puede aplicar

- **WHEN** el borrador combina filtros que no deja ningún movimiento
- **THEN** el botón dice «Sin movimientos» y está deshabilitado

### Requirement: Actividad usa una escala tipográfica por plataforma

Actividad (lista, barra y panel de filtros) SHALL usar solo los tamaños de letra de la escala de la app (`--text-xs` 12, `--text-sm` 14, `--text-base` 16, `--text-xl` 20, `--text-2xl` 24), con una escala por plataforma:

| Papel | Teléfono (web angosta y nativo) | Web de escritorio |
|---|---|---|
| Título de la pantalla («Actividad») y del panel («Filtros») | 20 | 24 |
| Nombre y monto de la fila; lo elegido en el panel (desplegables, montos, opciones de los selectores) y sus botones | 16 | 14 |
| Subtítulo de la fila, títulos de día, rótulos de campo del panel, búsqueda, «Pagó» y sus opciones | 14 | 12 |
| Lo mínimo: cuotas («1/6»), «de $54.200», cartel del mouse, barra inferior | 12 | 12 |

En cada pantalla el título SHALL ser lo más grande, y un rótulo de campo SHALL ser más chico y en negrita respecto de su contenido. Lo elegido SHALL usar un solo grosor (semi-negrita) en desplegables y selectores; la negrita queda para títulos, nombres de fila y montos. Un campo del panel sin nada elegido («Desde», «Todos», «Todas», «Mínimo») SHALL leerse en el mismo tamaño que lo elegido, en grosor regular y color atenuado, igual en todos los campos.

#### Scenario: El rótulo queda por debajo de su contenido

- **WHEN** la persona abre el panel de filtros en el teléfono con Tipo = Gastos
- **THEN** «Tipo» se ve en 14 negrita y «Gastos» en 16 semi-negrita

#### Scenario: Los campos vacíos se ven iguales

- **WHEN** la persona abre el panel de filtros en el teléfono sin filtros
- **THEN** «Desde», «Hasta», el «Todos» de Tipo, el «Todas» de Categoría y de «Pagado con» y «Mínimo» / «Máximo» se ven en 16 regular, sin negrita

#### Scenario: En web la lista es más compacta y el título más grande

- **WHEN** la persona abre Actividad en web de escritorio
- **THEN** «Actividad» se ve en 24, el nombre y el monto de cada fila en 14 y el subtítulo en 12
