## MODIFIED Requirements

### Requirement: El usuario puede registrar un movimiento desde el módulo global

El módulo global de Actividad (`/activity`) SHALL ofrecer el **punto de entrada único** para registrar un nuevo movimiento, de modo que el usuario no esté obligado a entrar primero a una cuenta para cargar un ingreso, gasto, transferencia, ajuste o cambio. El alta SHALL ocurrir **dentro del drawer de creación**, abierto vía `useMovementDrawer().openCreate({ accountId?, scanFile? })` desde cualquier entry point. **No existe una URL navegable para el alta** (no hay `/activity/new` ni equivalente). La cuenta puede venir **pre-seleccionada** vía `accountId` cuando el alta se lanza desde un botón propio del detalle de una cuenta o de una tarjeta; el «+» de la barra inferior nunca la pasa.

#### Scenario: Punto de entrada visible en el módulo global

- **WHEN** el usuario autenticado abre `/activity`
- **THEN** ve una acción para registrar un nuevo movimiento (botón "Registrar movimiento" del header en desktop-web, el «+» de la barra inferior en mobile-web)
- **AND** al activarla se abre el drawer de creación sobre `/activity` sin navegación

#### Scenario: La cuenta se elige dentro del formulario, después del tipo

- **WHEN** el usuario abre el drawer de creación desde el módulo global sin cuenta pre-seleccionada
- **THEN** el formulario muestra primero el selector de tipo (ingreso/gasto/transferencia/ajuste/cambio) y, debajo, la cuenta como un campo que se elige mientras se carga el movimiento (sin un paso previo de selección de cuenta)
- **AND** para gasto, el selector de cuenta incluye tarjetas de crédito; al elegir una, aparecen las cuotas (ARS) o la cotización (USD) inline
- **AND** para ingreso/transferencia/ajuste el selector ofrece solo cuentas de efectivo/banco

#### Scenario: Alta con cuenta pre-seleccionada

- **WHEN** el usuario activa un botón propio del detalle de una cuenta o de una tarjeta («+ Agregar transacción», «Registrar consumo»)
- **THEN** el call-site invoca `openCreate({ accountId })` y el drawer se abre con el selector arrancando en esa cuenta
- **AND** si es una tarjeta de crédito, el formulario arranca en el tipo Gasto

#### Scenario: Al guardar se cierra el drawer y se refresca la ruta

- **WHEN** el usuario guarda un movimiento desde el drawer
- **THEN** el drawer se cierra
- **AND** el sistema dispara `router.refresh()` sobre la ruta actual (donde el usuario estaba antes de abrir el drawer)
- **AND** el nuevo movimiento aparece en el listado embedded de esa ruta (sea `/activity`, `/accounts/[id]`, `/cards/[id]` o `/dashboard`)
- **AND** NO se navega a una ruta de destino derivada de `?from=` (el plumbing del lado de creación fue eliminado)

#### Scenario: El registro respeta las reglas de creación existentes

- **WHEN** el usuario registra un movimiento desde el drawer
- **THEN** se aplican las mismas validaciones de creación vigentes (moneda activa en la cuenta, monto válido, categoría obligatoria para ingreso/gasto, fecha contable)
- **AND** el movimiento creado aparece en el listado global

### Requirement: El alta y edición de movimientos se presenta como drawer lateral en desktop

El sistema SHALL presentar el formulario de **alta y edición** de movimientos en un drawer lateral derecho que se desliza sobre el contenido actual, sin perder el contexto. El drawer SHALL abrirse en modo **creación** desde todos los entry points del producto (el «+» de la barra inferior en mobile-web, `RegisterMovementButton` del header de `/activity`, botón "Nuevo movimiento" del header del dashboard en desktop-web, CTA "+ Agregar transacción" del detalle de cuenta, CTA equivalente del detalle de tarjeta y del header de tarjeta, empty state del listado global). El modo edición NO SHALL abrirse desde la fila del listado: el click en una fila navega a la página de **detalle** del movimiento (donde viven reintegros/cuotas), y es el botón "Editar" de ese detalle el que abre el drawer en modo edición. La ruta `/activity/[txId]/edit` SHALL seguir resolviendo y renderizando el mismo formulario para deep-link y clientes sin JS. **No existe equivalente para el alta** — el alta solo vive en el drawer.

El drawer SHALL tener header fijo, body scrolleable y footer fijo. Al abrir en modo creación, el campo de monto SHALL recibir el foco automáticamente una vez completada la animación de entrada.

La lógica del formulario (estado, validaciones, mutators) SHALL ser la misma para creación y edición — el drawer es una capa de presentación, no una reimplementación. **Solo** la ruta `/activity/[txId]/edit` (edición) resuelve y renderiza el formulario fuera del drawer; el alta no tiene equivalente.

#### Scenario: Abrir el drawer de alta desde el listado

- **WHEN** el usuario, en `/activity`, elige Escribir en el «+» de la barra inferior o activa el botón "Registrar movimiento"
- **THEN** el drawer entra desde la derecha sobre el listado
- **AND** el listado permanece visible detrás del scrim
- **AND** el campo de monto toma el foco al terminar la animación

#### Scenario: Abrir el drawer de alta desde otras pantallas

- **WHEN** el usuario activa el botón "Nuevo movimiento" del header del dashboard, el CTA "+ Agregar transacción" del detalle de cuenta, o el CTA equivalente del detalle/header de tarjeta
- **THEN** el drawer entra desde la derecha sobre la pantalla actual, sin navegación
- **AND** la pantalla actual permanece visible detrás del scrim
- **AND** cuando el call-site lo invoca con una cuenta pre-seleccionada, el drawer arranca con esa cuenta elegida

#### Scenario: Abrir el drawer de edición desde el detalle

- **WHEN** el usuario hace click en una fila del listado de movimientos
- **THEN** navega a la página de detalle de ese movimiento (no al drawer de edición)
- **WHEN** en el detalle activa el botón "Editar"
- **THEN** el drawer abre en modo edición precargado con los datos reales de ese movimiento

#### Scenario: La ruta de edición sigue funcionando

- **WHEN** el usuario navega directamente a `/activity/[txId]/edit`
- **THEN** el formulario se renderiza (en página) con la misma lógica que el drawer

### Requirement: La app nativa expone la pantalla de alta de movimiento `/activity/new`

La app nativa SHALL exponer una pantalla full-screen `/activity/new` para **registrar** un movimiento, como thin consumer del hook `useMovementForm` de `@grana/movement-form`. La pantalla SHALL montar el hook pasándole: las cuentas del usuario proyectadas a `MovementFormAccount`, el árbol de categorías (`getAllCategories`), el hogar (`getHousehold`, cuando exista), `today: getTodayAR()`, una `translate` wire al i18n mobile, y un objeto `Mutators` nativo. La JSX SHALL ser RN idiomática sobre los primitivos existentes (`PageHeader`, `Segmented`, `MoneyAmountInput`, `DateField`, `SelectField`/`SelectSheet`, `Switch`, `FormError`), con la chrome (`PageHeader` + CTA) visible desde el primer paint.

La selección de **cuenta** y **categoría** SHALL renderizarse con el picker `SelectField` + `SelectSheet` (un trigger-row compacto que muestra la selección actual —avatar + nombre, o placeholder— y abre un `formSheet` modal con la lista), NO como listas de filas inline. El picker NO SHALL incluir buscador (paridad con web). La selección de categoría SHALL drillear **un nivel** dentro del mismo sheet, espejo del web: nivel de categorías (las que tienen subcategorías abren el drill; las que no, se seleccionan directo) → nivel drilleado con "volver", "Toda la categoría" y las subcategorías. El trigger de categoría SHALL mostrar `Categoría › Subcategoría` cuando hay subcategoría elegida.

El alcance de esta pantalla es **create-completo**: SHALL ofrecer las cinco tabs **Gasto**, **Ingreso**, **Transferencia**, **Ajuste** y **Cambio**. El picker de cuentas SHALL incluir **todas** las cuentas del usuario (cash, bank y credit), proyectando las credit como off-ledger (`balances: { ARS: 0, USD: 0 }`, avatar resuelto vía `resolveAccountAvatar`); el gate `eligibleFor` del hook restringe credit a la tab Gasto, y la fila credit SHALL mostrar el hint de consumo de tarjeta (`transactions.drawer.credit_hint`). La pantalla NO SHALL ofrecer (todavía) la **edición** de movimientos (change C).

Con una cuenta credit seleccionada en Gasto, la pantalla SHALL ofrecer **cuotas** cuando la moneda es ARS: chips preset `1·3·6·12` más un stepper custom acotado a 2–60, con preview del monto por cuota y CTA dinámico (`actions.register_installments`); con moneda USD SHALL mostrar el hint de cuotas-sólo-ARS en lugar de los chips, sin bloquear el consumo simple en USD. El submit SHALL rutear vía el hook a `registerCardPurchase` (consumo simple) o `registerInstallments` (cuotas), sin lógica de ruteo propia en la pantalla.

En la tab Gasto la pantalla SHALL ofrecer la **declaración de reintegro** con paridad web y **superficie mínima**, como el **bloque compacto de dos filas** del diseño cerrado (`docs/design/movement-form/reintegro/`): fila 1 con el **monto del reintegro** y la regla **`% + tope` visible inline** (`applyReimbursementPercent`, bidireccional, con el tope resaltado cuando aplica); fila 2 con el **destino** *Resumen | Cuenta* (sólo con credit; cash/bank implica 'account', sin control de resumen) y el estado **"Acreditado"** (checkbox compacto, con su comportamiento pendiente/recibido, no un input crudo). El destino default es Resumen; tocar "Cuenta" elige la cuenta de la **misma entidad del medio de pago** sin abrir el picker, y tocar el **nombre** abre el picker de cuenta de acreditación (misma entidad primero; oculto cuando hay una sola cuenta cash/bank elegible). El bloque SHALL estar disponible también sobre una compra **en cuotas**: el hook vincula el reintegro a la madre de la compra (el subtipo *a resumen* cae en el período de la primera cuota), igual que web. La superficie mínima y la paridad de estos controles con la web-mobile la fija el requirement «El despliegue de las secciones avanzadas es de superficie mínima y paritario entre las superficies mobile».

La pantalla SHALL soportar el **gasto compartido**: cuando el hogar tiene exactamente dos miembros, SHALL exponer el toggle "Compartir gasto" y el control de split como **atajos de un gesto** (Mitad / 70/30 / 75/25 / Todo suyo) más un escape a **porcentaje libre** ("Otro"), con una **barra de reparto Vos / [otro integrante]**, permitiendo **cualquier reparto** incluido el **100%-al-otro-miembro** (atajo "Todo suyo", que fija 0/100). Si no hay hogar de dos miembros (o el read falla), el toggle NO SHALL renderizarse y el alta simple SHALL seguir funcionando.

En la tab **Ajuste** la pantalla SHALL ofrecer un toggle de **dirección** Suma/Resta (`Segmented` de dos opciones cortas, sobre `adjustmentDirection`), un **banner** informativo (`drawer.adjust_banner_title`/`_body`) y un **preview de saldo** "Saldo quedará" que muestre `saldo actual → saldo resultante` computado con `Money.add`/`Money.subtract` sobre el balance de la moneda seleccionada según la dirección. La descripción SHALL re-etiquetarse a "Motivo del ajuste" (`drawer.adjust_reason`) y la categoría NO SHALL renderizarse. El submit SHALL rutear vía el hook a `createAdjustment` con el monto firmado por la dirección.

En la tab **Cambio** la pantalla SHALL ofrecer un picker de **cuenta destino** (cash/bank, reusando el `AccountSelectField`) y una card de **monto recibido** (`labels.exchange_received`) con un segundo `MoneyAmountInput`, el chip de la moneda destino derivada (`exchangeDestCurrency`, la opuesta a la de origen) y un hint de tasa implícita read-only. Cuando la cuenta destino NO habilita la otra moneda (`exchangeDestCurrency` es null) la pantalla SHALL mostrar el hint `exchange.no_other_currency_hint` en lugar de la card, y el submit SHALL bloquearse in-context (el hook valida `destination_account_no_other_currency`). El submit SHALL rutear vía el hook a `createExchange`.

En las tabs **Gasto** (sin cuotas), **Ingreso** y **Transferencia** la pantalla SHALL ofrecer un toggle **Repetir** (recurrencia): `Switch` (`isRecurrent`) más, al activarse, chips de **frecuencia** (semanal/quincenal/mensual/anual/personalizado sobre `frequency`), y —para `custom`— un `intervalCount` numérico junto a un selector de **unidad** por **chips** (día/semana/mes/año, `intervalUnit`), y un `DateField` de "repetir hasta" opcional (`recurrenceEndDate`; el orquestador valida `end_date ≥ fecha del movimiento` server-side). El toggle NO SHALL renderizarse en Ajuste, Cambio ni sobre una compra **en cuotas**. Al guardar con recurrencia activa, tras crear el movimiento el submit SHALL invocar `createRecurrenceFromMovement` vía el hook; si esa llamada falla, el error SHALL mostrarse in-context.

Al guardar con éxito, `onSuccess` SHALL navegar de vuelta al feed y `onMutationSuccess` SHALL invalidar las queries de TanStack del feed / dashboard / accounts, de modo que el movimiento recién creado aparezca sin recarga manual. Los errores de validación/guardado SHALL mostrarse in-context (`FormError` con `form.formError`) sin perder el input.

#### Scenario: Registrar un gasto simple desde mobile

- **WHEN** el usuario toca el «+» de la barra inferior y elige Escribir, elige la tab "Gasto", una cuenta cash/bank, un monto, una categoría y guarda
- **THEN** la pantalla invoca `form.onSubmit`, que dispara el mutator `createExpense` nativo (validate + auth + la thin mutation compartida)
- **AND** al éxito navega de vuelta al feed y el gasto aparece en el mes correspondiente sin recarga manual

#### Scenario: Elegir cuenta y categoría vía el picker de sheet

- **WHEN** el usuario tapea el trigger de "Cuenta" (o "Categoría")
- **THEN** se abre un `formSheet` modal con la lista (sin buscador) y al elegir una opción el sheet se cierra y el trigger muestra la selección (avatar + nombre; para categoría, `Categoría › Subcategoría`)
- **AND** en categoría, elegir una categoría con subcategorías drillea un nivel dentro del sheet (con "volver" y "Toda la categoría") en vez de seleccionar directo

#### Scenario: Registrar un ingreso o una transferencia desde mobile

- **WHEN** el usuario elige la tab "Ingreso" (o "Transferencia") y completa los campos requeridos
- **THEN** el submit dispara `createIncome` (o `createTransfer`) vía el mutator nativo
- **AND** las cascadas del hook (cuentas elegibles, moneda, destino) se comportan igual que en web

#### Scenario: Registrar un consumo simple en tarjeta desde mobile

- **WHEN** el usuario elige la tab "Gasto", selecciona una cuenta credit, completa monto/categoría y guarda con cuotas en 1
- **THEN** el submit rutea a `registerCardPurchase` vía el hook (el consumo queda off-ledger, asignado a su período)
- **AND** la fila credit del picker muestra el hint de consumo de tarjeta
- **AND** las tabs Ingreso y Transferencia no ofrecen la cuenta credit

#### Scenario: Registrar un consumo en cuotas desde mobile

- **WHEN** el usuario, con una credit en ARS, elige 3 cuotas (o un valor custom vía stepper, p. ej. 24) y guarda
- **THEN** el preview muestra el monto por cuota antes del submit y el CTA refleja la cantidad de cuotas
- **AND** el submit rutea a `registerInstallments`, creando la madre y sus cuotas
- **AND** con moneda USD los chips de cuotas no se ofrecen (hint cuotas-sólo-ARS) pero el consumo simple USD sigue permitido

#### Scenario: Declarar un reintegro desde mobile

- **WHEN** el usuario registra un gasto (cash/bank, o credit con o sin cuotas), activa el toggle Reintegro y completa el monto (directo o por %/tope, ambos visibles inline)
- **THEN** el submit envía la declaración al mutator (`createExpense`, `registerCardPurchase` o `registerInstallments`), que la inserta atómicamente con rollback
- **AND** con credit el usuario puede elegir destino *Resumen* (reduce el período) o *Cuenta* (misma entidad del medio de pago por defecto); con cash/bank el destino es *a cuenta* sin control de resumen
- **AND** sobre una compra en cuotas el reintegro se vincula a la madre (el subtipo *a resumen* cae en el período de la primera cuota)

#### Scenario: Gasto compartido 100%-al-otro desde mobile

- **WHEN** el hogar tiene dos miembros y el usuario activa "Compartir gasto" y toca el atajo "Todo suyo"
- **THEN** el submit envía el spec de split al mutator, que aplica `applySharedSplits` con el reparto 0/100
- **AND** el gasto queda marcado como compartido con la porción íntegra correspondiente al otro miembro

#### Scenario: Gasto compartido con reparto arbitrario desde mobile

- **WHEN** el hogar tiene dos miembros y el usuario activa "Compartir gasto", toca "Otro" e ingresa `70`
- **THEN** el reparto queda 70/30 y el submit envía ese spec de split al mutator
- **AND** el reparto arbitrario está disponible en mobile igual que en web

#### Scenario: Registrar un ajuste de saldo desde mobile

- **WHEN** el usuario elige la tab "Ajuste", selecciona una cuenta, un monto, la dirección Suma o Resta, escribe un motivo y guarda
- **THEN** el preview "Saldo quedará" muestra `saldo actual → saldo resultante` según la dirección antes del submit
- **AND** el submit rutea a `createAdjustment` con el monto firmado (negativo en Resta) y sin categoría

#### Scenario: Registrar un cambio de moneda desde mobile

- **WHEN** el usuario elige la tab "Cambio", una cuenta de origen, una cuenta destino que habilita la otra moneda, el monto entregado y el monto recibido, y guarda
- **THEN** la card de monto recibido muestra la moneda destino derivada y la tasa implícita, y el submit rutea a `createExchange`
- **AND** si la cuenta destino no habilita la otra moneda, la pantalla muestra el hint "sin otra moneda" y el submit queda bloqueado in-context

#### Scenario: Registrar un movimiento recurrente desde mobile

- **WHEN** el usuario registra un gasto simple / ingreso / transferencia, activa el toggle "Repetir", elige una frecuencia (y para "personalizado" un intervalo count+unidad por chips y opcionalmente una fecha de fin) y guarda
- **THEN** el submit crea primero el movimiento y luego invoca `createRecurrenceFromMovement` con la frecuencia declarada
- **AND** el toggle "Repetir" no se ofrece en las tabs Ajuste ni Cambio, ni sobre una compra en cuotas

#### Scenario: La chrome de la pantalla de alta está visible desde el primer paint

- **WHEN** la pantalla `/activity/new` hace cold-load y aún resuelve `accounts`/`categories`/`household`
- **THEN** el `PageHeader` (back + título) y el CTA de guardar ya están presentes (el CTA deshabilitado hasta que el form está listo)
- **AND** la carga no se cubre con un skeleton que tape la chrome

## ADDED Requirements

### Requirement: El alta rápida vive en el «+» central de la barra inferior y abre un abanico

En el celular —web bajo `md` y app nativa, con la misma forma en las dos— el acceso rápido para registrar un movimiento SHALL ser el **«+» central de la barra inferior** (su lugar y su aspecto en la barra los fijan las specs `web-app-shell` y `mobile-app-shell`). NO SHALL existir ningún botón flotante para registrar un movimiento en ninguna pantalla.

Tocar el «+» SHALL abrir un **abanico** y no el formulario directamente:

- Un velo oscuro SHALL cubrir toda la pantalla, barra inferior incluida; solo el «+» y el abanico quedan por encima.
- El «+» SHALL girar y quedar como «×», y su etiqueta SHALL ocultarse mientras el abanico está abierto.
- Tres botones redondos SHALL aparecer en arco por encima del «+», cada uno con su nombre debajo, en este orden de izquierda a derecha: **Dictar** (ícono de micrófono), **Escribir** (ícono de lápiz, arriba al centro) y **Foto** (ícono de cámara).
- Tocar el velo, la «×» o —en web— la tecla Escape SHALL cerrar el abanico sin hacer nada más.
- Con `prefers-reduced-motion` (web) o la reducción de movimiento del sistema (nativo) el abanico SHALL aparecer y desaparecer sin animación.

Lo que hace cada botón:

- **Escribir** SHALL cerrar el abanico y abrir el alta de movimiento de siempre: en web el drawer de creación (`openCreate`), en nativo la pantalla `/activity/new`.
- **Dictar** SHALL verse **apagado** (atenuado, sin sombra) y NO SHALL hacer nada al tocarlo. NO SHALL llevar ningún texto que anuncie que llega después. SHALL exponerse como deshabilitado a los lectores de pantalla.
- **Foto** SHALL abrir el alta en la pestaña **Gasto** con el escaneo de ticket ya lanzado (spec `receipt-scan`): en nativo, el alta se abre y ofrece de inmediato elegir entre cámara y galería; en web, el selector de imágenes del navegador se abre con el mismo toque y, al elegir una imagen, el alta se abre en Gasto leyendo esa imagen. Si la persona cierra el selector sin elegir, NO SHALL abrirse nada. Cuando el servicio de lectura no está configurado, **Foto** SHALL verse apagado como **Dictar**.

En web, mientras el drawer de alta todavía no puede abrirse (los catálogos de cuentas, categorías y hogar no cargaron), el «+» SHALL renderizarse **deshabilitado**, no ausente, y pasar a habilitado cuando cargan. En nativo el «+» SHALL estar siempre habilitado: la pantalla de alta muestra su chrome mientras carga. Las etiquetas accesibles del «+» («Registrar movimiento» cerrado, «Cerrar» abierto) y los nombres de los tres botones SHALL leerse del catálogo i18n.

#### Scenario: Tocar el «+» abre el abanico, no el formulario

- **WHEN** la persona toca el «+» de la barra en el dashboard, en el celular (web o app)
- **THEN** la pantalla se oscurece, barra incluida, y el «+» queda como «×»
- **AND** aparecen Dictar, Escribir y Foto en arco sobre el «+», cada uno con su nombre
- **AND** el formulario todavía no se abrió

#### Scenario: Escribir abre el alta de siempre

- **WHEN** la persona abre el abanico y toca Escribir
- **THEN** el abanico se cierra y se abre el alta de movimiento, igual que antes con el botón flotante

#### Scenario: Dictar está apagado y no hace nada

- **WHEN** la persona abre el abanico y toca Dictar
- **THEN** no pasa nada: el abanico sigue abierto y no se abre ningún formulario
- **AND** Dictar se ve atenuado y no muestra ningún texto como «Pronto»

#### Scenario: Foto abre el alta en Gasto con el escaneo lanzado (mobile)

- **WHEN** la persona, en la app nativa, abre el abanico y toca Foto
- **THEN** se abre el alta en la pestaña Gasto y enseguida se ofrece elegir entre cámara y galería
- **AND** al elegir una foto, el alta lee el ticket como si se hubiera tocado «Escanear ticket»

#### Scenario: Foto abre el selector de imágenes con el mismo toque (web)

- **WHEN** la persona, en la web a ancho de teléfono, abre el abanico y toca Foto
- **THEN** se abre el selector de imágenes del navegador
- **AND** al elegir una imagen, se abre el alta en Gasto leyendo esa imagen
- **AND** si cierra el selector sin elegir, no se abre nada

#### Scenario: Sin servicio de lectura, Foto está apagado

- **WHEN** el servicio de lectura de tickets no está configurado y la persona abre el abanico
- **THEN** Foto se ve apagado como Dictar y no hace nada al tocarlo

#### Scenario: Tocar afuera cierra el abanico

- **WHEN** el abanico está abierto y la persona toca el velo oscuro o la «×»
- **THEN** el abanico se cierra, el «×» vuelve a ser «+» y no se abre nada

#### Scenario: El «+» espera a que el alta pueda abrirse (web)

- **WHEN** la persona abre la web a ancho de teléfono y los catálogos de cuentas y categorías todavía no cargaron
- **THEN** el «+» se ve en la barra, deshabilitado
- **AND** cuando los catálogos cargan, pasa a habilitado sin aparecer de la nada

#### Scenario: En escritorio no hay «+» ni abanico

- **WHEN** la persona usa la web a ancho de escritorio (`md` o más)
- **THEN** no hay barra inferior, ni «+», ni abanico
- **AND** el alta se ofrece desde los botones de cada pantalla («Nuevo movimiento» del dashboard, «Registrar movimiento» de Actividad, «+ Agregar» del detalle de cuenta, «Registrar consumo» de la tarjeta)

### Requirement: El «+» abre el alta sin ninguna cuenta elegida, en cualquier pantalla

Escribir y Foto SHALL abrir el alta **sin ninguna cuenta ni tarjeta elegida**, en todas las pantallas, incluidos el detalle de una cuenta, el de una tarjeta y sus pantallas internas. El «+» está en toda la app y SHALL hacer siempre lo mismo, sin depender de la pantalla en la que se tocó: así nadie carga un movimiento en una cuenta que no eligió.

Los botones propios de una pantalla —«+ Agregar transacción» del detalle de cuenta y «Registrar consumo» o «Registrar primer consumo» de la tarjeta— SÍ SHALL seguir abriendo el alta con esa cuenta o tarjeta elegida: son acciones de esa pantalla, no del «+» común.

#### Scenario: Desde el detalle de una cuenta, el «+» no trae la cuenta

- **WHEN** la persona está en el detalle de la cuenta Santander, toca el «+» y elige Escribir
- **THEN** se abre el alta sin ninguna cuenta elegida

#### Scenario: Desde el detalle de una tarjeta, Foto no trae la tarjeta

- **WHEN** la persona está en el detalle de la tarjeta activa "Visa Comafi", toca el «+» y elige Foto
- **THEN** el alta se abre en Gasto con el escaneo lanzado y sin ninguna cuenta elegida

#### Scenario: El botón propio de la pantalla sí trae la cuenta (web)

- **WHEN** la persona, en la web a ancho de escritorio, toca «+ Agregar transacción» en el detalle de la cuenta Santander
- **THEN** se abre el alta con Santander ya elegida

## REMOVED Requirements

### Requirement: El usuario tiene un acceso rápido flotante para registrar un movimiento

**Reason**: El botón flotante desaparece: el acceso rápido pasa al «+» central de la barra inferior, visible en toda la app.
**Migration**: Ver «El alta rápida vive en el «+» central de la barra inferior y abre un abanico» y «El «+» abre el alta sin ninguna cuenta elegida, en cualquier pantalla». Se eliminan `QuickAddFab` y `Fab` de la web.

### Requirement: La app nativa expone un FAB para registrar un movimiento

**Reason**: El botón flotante nativo desaparece por la misma razón que el de la web; las dos superficies del celular comparten el «+» de la barra.
**Migration**: Ver «El alta rápida vive en el «+» central de la barra inferior y abre un abanico». Se elimina `QuickAddFab` de la app nativa.
