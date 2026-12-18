## MODIFIED Requirements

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
