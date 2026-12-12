# movement-form Specification

## Purpose
Define el alta y la edición de un movimiento en web y nativo: el formulario único, su presentación como drawer o pantalla, el monto como protagonista, los selectores de tipo, cuenta y categoría, las secciones avanzadas, los aceleradores, el aviso de saldo negativo y los accesos rápidos para registrar.

## Requirements

### Requirement: El usuario tiene un acceso rápido flotante para registrar un movimiento

En **web**, el sistema SHALL ofrecer un **acceso rápido flotante** (FAB) para registrar un movimiento, **visible solo en viewport `<md` (mobile-web, el mismo corte en el que el shell web pasa a la barra de pestañas y el dashboard esconde su botón "Nuevo movimiento")** en el listado global de Actividad, en el dashboard, en el **detalle de una cuenta** y en el **detalle de una tarjeta de crédito activa con historial**, de modo que el usuario pueda iniciar un alta sin scrollear de vuelta al header. El FAB SHALL **abrir el drawer de creación de movimiento** (mismo provider que el resto de entry points), sin navegación. En mobile-web el FAB **reemplaza** al botón "Nuevo movimiento" del header del dashboard (el botón no se renderiza en ese viewport, ver spec de `dashboard`); el FAB es el único acceso primario para registrar desde esas pantallas. En el detalle de una cuenta el FAB SHALL abrir el drawer con **esa cuenta preseleccionada**, y reemplaza en mobile-web al CTA «+ Agregar» de la fila del título, que en ese viewport no se renderiza; la app nativa SHALL ofrecer el mismo FAB en su detalle de cuenta, que abre el formulario con la cuenta preseleccionada (`presetAccount`). En el detalle de una tarjeta el FAB SHALL abrir el alta con **esa tarjeta preseleccionada** y reemplaza en mobile-web al botón «Registrar consumo» del header, que en ese viewport no se renderiza; la app nativa SHALL ofrecer el mismo FAB en su detalle de tarjeta (`presetAccount` con la tarjeta). En el detalle de una tarjeta sin historial o archivada el FAB NO SHALL renderizarse (ver spec `cards`). En desktop-web (viewport `≥md`) el FAB NO SHALL renderizarse: el acceso primario lo cumple el botón "Nuevo movimiento" del header del dashboard y los accesos propios de la pantalla `/activity`.

El FAB web SHALL ser un cuadrado de 64×64 px con esquinas ligeramente redondeadas (`rounded-2xl`, ≈16 px), fondo verde semántico (`bg-success` / `text-success-foreground`, mapeado al token `--success` = emerald), anclado en `bottom-10 right-10` (40 px de cada borde) con `z-index` por encima del contenido scrolleable. El label accesible SHALL leerse del catálogo i18n (`transactions.actions.register_movement`), nunca hardcodeado.

Las pantallas que renderizan el FAB en mobile-web SHALL reservar padding inferior suficiente para que el FAB no tape la última fila de contenido al scrollear hasta el final (`pb-24 md:pb-0` o equivalente).

Mientras el `MovementDrawerProvider` no esté disponible (las queries `accounts/categories/household` aún cargando o falladas), el FAB SHALL renderizarse en estado **disabled** (sin handler de click) usando el estado disabled estándar del componente `@/components/ui/button`, no SHALL navegar a ninguna ruta de fallback, y SHALL pasar a habilitado cuando el provider resuelve. El visual del estado disabled lo define el design system del `Button` (no se especifica una opacity literal a nivel spec).

#### Scenario: FAB visible en Actividad y dashboard (mobile-web)

- **WHEN** el usuario autenticado abre `/activity` o `/dashboard` en viewport `<md`
- **THEN** ve un FAB cuadrado verde anclado en la esquina inferior derecha, visible aunque haya scrolleado la pantalla
- **AND** al activarlo se abre el drawer de creación de movimiento sobre la pantalla actual, sin navegación

#### Scenario: FAB no visible en desktop-web

- **WHEN** el usuario abre `/activity` o `/dashboard` en viewport `≥md`
- **THEN** el FAB NO se renderiza
- **AND** el acceso primario para registrar lo cumple el botón "Nuevo movimiento" del header del dashboard (en `/dashboard`) y los accesos propios de la pantalla en `/activity`

#### Scenario: El FAB no aparece en otras pantallas web

- **WHEN** el usuario está en una pantalla web que no es Actividad, el dashboard, el detalle de una cuenta ni el detalle de una tarjeta activa con historial (cualquier viewport)
- **THEN** el FAB no se muestra (los accesos de esa pantalla son los suyos propios)

#### Scenario: El contenido scrolleable reserva padding inferior para el FAB en mobile-web

- **WHEN** el usuario en viewport `<md` scrollea hasta el final del contenido de `/dashboard` o `/activity`
- **THEN** la última fila de contenido NO queda tapada por el FAB
- **AND** el padding inferior solo se aplica en mobile-web (en desktop el FAB no existe y el padding NO SHALL inflar la página innecesariamente)

#### Scenario: El FAB está disabled mientras el provider del drawer no está listo

- **WHEN** el usuario abre `/activity` o `/dashboard` en viewport `<md` durante el primer paint y `useMovementDrawer()` aún devuelve `null` porque las queries `accounts/categories/household` no resolvieron
- **THEN** el FAB se renderiza con el estado disabled estándar del componente `Button` (sin handler activo, visual atenuado por el design system)
- **AND** un tap sobre el FAB NO produce navegación ni abre el drawer
- **AND** cuando las queries resuelven y `useMovementDrawer()` retorna el opener, el FAB pasa a su rendering normal

#### Scenario: El FAB del detalle de cuenta preselecciona la cuenta

- **WHEN** el usuario, en el celular (web o app), toca el «+» flotante en el detalle de la cuenta Santander
- **THEN** se abre el formulario de alta con Santander ya elegida como cuenta
- **AND** en desktop-web el mismo alta se ofrece con el botón «+ Agregar» al final de la fila del título, y el FAB no se renderiza

#### Scenario: El FAB del detalle de tarjeta preselecciona la tarjeta

- **WHEN** el usuario, en el celular (web o app), toca el «+» flotante en el detalle de la tarjeta "Visa Comafi"
- **THEN** se abre el formulario de alta con "Visa Comafi" ya elegida
- **AND** en desktop-web el mismo alta se ofrece con el botón «Registrar consumo» del header, y el FAB no se renderiza

### Requirement: El usuario puede registrar un movimiento desde el módulo global

El módulo global de Actividad (`/activity`) SHALL ofrecer el **punto de entrada único** para registrar un nuevo movimiento, de modo que el usuario no esté obligado a entrar primero a una cuenta para cargar un ingreso, gasto, transferencia, ajuste o cambio. El alta SHALL ocurrir **dentro del drawer de creación**, abierto vía `useMovementDrawer().openCreate(preselectedAccountId?)` desde cualquier entry point. **No existe una URL navegable para el alta** (no hay `/activity/new` ni equivalente). La cuenta puede venir **pre-seleccionada** vía el argumento `preselectedAccountId` cuando el alta se lanza desde el detalle de una cuenta o de una tarjeta.

#### Scenario: Punto de entrada visible en el módulo global

- **WHEN** el usuario autenticado abre `/activity`
- **THEN** ve una acción para registrar un nuevo movimiento (botón "Registrar movimiento" del header en desktop-web, FAB en mobile-web)
- **AND** al activarla se abre el drawer de creación sobre `/activity` sin navegación

#### Scenario: La cuenta se elige dentro del formulario, después del tipo

- **WHEN** el usuario abre el drawer de creación desde el módulo global sin cuenta pre-seleccionada
- **THEN** el formulario muestra primero el selector de tipo (ingreso/gasto/transferencia/ajuste/cambio) y, debajo, la cuenta como un campo que se elige mientras se carga el movimiento (sin un paso previo de selección de cuenta)
- **AND** para gasto, el selector de cuenta incluye tarjetas de crédito; al elegir una, aparecen las cuotas (ARS) o la cotización (USD) inline
- **AND** para ingreso/transferencia/ajuste el selector ofrece solo cuentas de efectivo/banco

#### Scenario: Alta con cuenta pre-seleccionada

- **WHEN** el usuario activa un entry point desde el detalle de una cuenta o de una tarjeta
- **THEN** el call-site invoca `openCreate(<accountId>)` y el drawer se abre con el selector arrancando en esa cuenta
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

### Requirement: El sistema usa un formulario único para crear y editar movimientos

El sistema SHALL usar **un único formulario** para crear y editar todo tipo de movimiento (ingreso, gasto, transferencia, ajuste, cambio de moneda, consumo de tarjeta y compra en cuotas). En **modo creación** el usuario elige el tipo y la cuenta dentro del formulario; en **modo edición** el tipo, la moneda y la(s) cuenta(s) se muestran como contexto inmutable y sólo se ofrecen los campos editables.

Un campo bloqueado NO SHALL desaparecer de la pantalla: cuando `getEditableFields` bloquea el **monto** o la **fecha** —un consumo de tarjeta ya pagado, una compra en cuotas madre con alguna cuota paga—, el formulario SHALL mostrar ese valor como contexto read-only. Bloquear un campo significa impedir su edición, nunca ocultar el dato: sin el monto y la fecha a la vista, el usuario estaría editando un movimiento cuyos dos hechos identificatorios no aparecen en ninguna parte.

**El contexto inmutable enuncia sólo lo que no está a la vista en otro lado.** En edición, el formulario SHALL mostrar como filas read-only —etiqueta, valor y caption de "no editable"— únicamente: la **cuenta** (o las dos puntas de una transferencia o cambio), la **cantidad de cuotas** de una compra en cuotas madre, y la **fecha** cuando `getEditableFields` la bloquea. NO SHALL enunciar el **tipo** ni la **moneda**: el tipo se lee del signo y el color del monto, y la moneda es el indicador del propio bloque del monto. Restar esas dos filas importa: son datos sobre los que el usuario no puede actuar y empujaban hacia abajo los campos que vino a editar.

**El monto conserva siempre su bloque de héroe.** Es el número que identifica al movimiento, así que NO SHALL degradarse a una fila ni omitirse. Cuando `getEditableFields` lo bloquea, el héroe SHALL renderizarse **read-only** —mismo bloque y mismo cuerpo tipográfico, sin campo de entrada, sin calculadora, con la moneda como indicador estático y el caption de "no editable"—.

Ambas reglas valen para las tres superficies (web escritorio, web en viewport angosto y app nativa).

Qué campos son editables y cuáles visibles según el tipo y el estado del movimiento SHALL derivarse de una **función pura** (`getEditableFields`) en `@grana/money-logic`, única fuente de verdad de esas reglas, reutilizable por web y mobile. Esta función NO cambia las reglas de editabilidad ya especificadas (ingreso/gasto, transferencia, ajuste, consumo `pending`/`paid`, madre de cuotas con o sin cuota pagada, pago de resumen sin categoría); las centraliza.

En **modo creación**, el selector de cuenta SHALL mostrar el **saldo disponible actual de cada cuenta por moneda** (bimoneda). Las tarjetas de crédito NO muestran saldo (son off-ledger).

**Cambios sin guardar.** El formulario SHALL exponer si algún campo que el usuario puede cambiar difiere de lo que el formulario abrió (estado *dirty*), derivado en el hook compartido y no en cada plataforma. Sobre eso:

- En **modo edición**, el CTA de guardar SHALL estar deshabilitado mientras no haya ningún cambio. Guardar sin cambios dispararía igual la mutation, invalidaría el cache y cerraría como si hubiera pasado algo.
- Cuando el formulario vive en un **overlay** (el drawer de alta y el de edición en web), cerrarlo con cambios sin guardar SHALL pedir confirmación antes de descartarlos, y SHALL hacerlo por **todos** los caminos de cierre —la ✕ del propio formulario, `Esc` y el click en el scrim—, no sólo por el botón. La confirmación ofrece descartar o seguir editando; descartar cierra y pierde los cambios, seguir editando deja el formulario intacto.
- Un submit exitoso NO SHALL pedir confirmación: ya no hay nada que perder.

#### Scenario: El mismo formulario crea y edita

- **WHEN** el usuario crea un movimiento nuevo y, en otro momento, edita uno existente
- **THEN** ambas pantallas usan el mismo formulario
- **AND** en edición el tipo, la moneda y la cuenta se muestran como contexto no editable

#### Scenario: La editabilidad la decide una función pura

- **WHEN** el formulario renderiza un movimiento en modo edición
- **THEN** los campos editables y visibles se determinan por `getEditableFields` según el tipo y estado del movimiento
- **AND** un consumo de tarjeta `paid` o una compra en cuotas con alguna cuota `paid` sólo permite editar categoría/descripción (monto y fecha bloqueados)

#### Scenario: Un monto bloqueado se muestra igual, como contexto

- **WHEN** el usuario abre en edición un consumo de tarjeta ya pagado, o la madre de una compra en cuotas con alguna cuota paga
- **THEN** el formulario NO ofrece el campo de monto ni el de fecha para editarlos
- **AND** muestra el monto en el héroe read-only, con su signo y su símbolo de moneda, de modo que se lee igual que en el detalle
- **AND** muestra la fecha como fila read-only, con caption de "no editable"

#### Scenario: El contexto inmutable no repite lo que ya está a la vista

- **WHEN** el usuario abre en edición un gasto con todos sus campos editables
- **THEN** el contexto read-only muestra la cuenta y nada más
- **AND** NO muestra una fila de tipo ni una de moneda: el tipo se lee del signo y el color del monto, y la moneda es el indicador del bloque del monto
- **AND** el monto conserva su bloque de héroe, read-only si está bloqueado

#### Scenario: Guardar está deshabilitado mientras no haya cambios

- **WHEN** el usuario abre un movimiento en modo edición y no toca ningún campo
- **THEN** el CTA de guardar está deshabilitado
- **AND** en cuanto cambia un campo, se habilita
- **AND** si deshace el cambio y vuelve al valor original, se deshabilita de nuevo

#### Scenario: Cerrar el overlay con cambios pide confirmación

- **WHEN** el usuario editó algún campo en el drawer y lo cierra —con la ✕, con `Esc` o clickeando el scrim—
- **THEN** el sistema pide confirmación antes de descartar
- **AND** "seguir editando" deja el formulario como estaba, con los cambios intactos
- **AND** "descartar" cierra el drawer y pierde los cambios

#### Scenario: Cerrar sin cambios no molesta

- **WHEN** el usuario abre el drawer, no cambia nada y lo cierra
- **THEN** el drawer se cierra directamente, sin confirmación

#### Scenario: El selector de cuenta muestra el saldo por moneda

- **WHEN** el usuario abre el formulario de alta y despliega el selector de cuenta
- **THEN** cada cuenta de efectivo/banco muestra su saldo disponible actual por moneda
- **AND** las tarjetas de crédito no muestran saldo

### Requirement: El sistema avisa sin bloquear cuando una operación dejaría el disponible de la cuenta en negativo

Cuando una operación reduciría el `disponible` de la cuenta origen por debajo de 0, el sistema SHALL mostrar un aviso no bloqueante antes de confirmar. El aviso informa al usuario; NO impide registrar la operación (el saldo negativo está permitido). La comparación SHALL hacerse contra el `disponible` actual de **esa cuenta puntual** (la cuenta origen del movimiento) y **por moneda** (ARS y USD se evalúan por separado, nunca combinados), NO contra un total agregado entre cuentas. Las operaciones cubiertas son: gasto, transferencia saliente, ajuste negativo, confirmación de instancia recurrente y pago de resumen de tarjeta. Las transacciones de tarjeta de crédito son off-ledger y NO disparan el aviso.

#### Scenario: Gasto que supera el disponible de la cuenta muestra aviso

- **WHEN** la cuenta "Galicia" tiene `disponible` ARS = `$8.000` y el usuario está por registrar un gasto de `$10.000 ARS`
- **THEN** el sistema muestra un aviso de que la operación deja el saldo de esa cuenta en negativo antes de confirmar

#### Scenario: El aviso no impide registrar

- **WHEN** el usuario confirma la operación a pesar del aviso
- **THEN** el sistema registra el movimiento normalmente
- **AND** el `disponible` de la cuenta queda en negativo (`-$2.000 ARS`), mostrado tal cual

#### Scenario: La comparación es por cuenta y por moneda, no por total

- **WHEN** el usuario tiene `disponible` ARS = `$8.000` en "Galicia" y `$50.000` en "Efectivo", y registra un gasto de `$10.000 ARS` en "Galicia"
- **THEN** el aviso se dispara porque la cuenta origen "Galicia" queda en negativo
- **AND** el saldo de otras cuentas o el total entre cuentas no se usa para decidir si avisar
- **AND** el `disponible` en USD de la misma cuenta no interviene en la evaluación

#### Scenario: Operación que no deja la cuenta en negativo no muestra aviso

- **WHEN** la cuenta tiene `disponible` ARS = `$50.000` y el usuario registra un gasto de `$10.000 ARS`
- **THEN** el sistema no muestra el aviso de saldo negativo

#### Scenario: El aviso cubre transferencia saliente, ajuste negativo, confirmar recurrencia y pago de resumen

- **WHEN** una transferencia saliente, un ajuste negativo, la confirmación de una instancia recurrente o un pago de resumen dejarían el `disponible` de la cuenta origen por debajo de 0
- **THEN** el sistema muestra el aviso no bloqueante antes de confirmar
- **AND** permite completar la operación si el usuario insiste

#### Scenario: Los consumos de tarjeta de crédito no disparan el aviso

- **WHEN** el usuario registra un consumo (simple o en cuotas) en una cuenta `type='credit'`
- **THEN** el sistema no muestra el aviso de saldo negativo
- **AND** el consumo no afecta el `disponible` de ninguna cuenta cash/bank (off-ledger)

### Requirement: El sistema sugiere una categoría según el historial del usuario

Al registrar un ingreso o un gasto, cuando el usuario ingresa una descripción que coincide (exacta, normalizada a minúsculas y sin espacios extremos) con la de una transacción anterior suya, el sistema SHALL ofrecer la categoría (y subcategoría, si la había) usada en esa transacción anterior como una **sugerencia no bloqueante** (un chip que el usuario puede tocar para aplicar). El sistema NO SHALL autocompletar la categoría: la sugerencia se aplica solo si el usuario la acepta. La sugerencia se muestra únicamente cuando existe una coincidencia **y** el usuario todavía no eligió categoría. La categoría sugerida SHALL ser compatible con el tipo del movimiento (un gasto no sugiere una categoría de ingreso). Aplica solo a ingreso y gasto.

#### Scenario: Sugiere la categoría usada la última vez para esa descripción

- **WHEN** el usuario escribe la descripción "Coto" en un gasto, y su última transacción con descripción "coto" estaba categorizada como "Supermercado"
- **THEN** el sistema muestra un chip que sugiere "Supermercado" (con el porqué: la última vez se usó esa categoría)
- **AND** al tocar el chip, la categoría del formulario queda en "Supermercado"

#### Scenario: La sugerencia incluye la subcategoría si la había

- **WHEN** la transacción anterior coincidente tenía categoría y subcategoría
- **THEN** tocar el chip aplica tanto la categoría como la subcategoría

#### Scenario: Sin historial coincidente no hay sugerencia

- **WHEN** el usuario escribe una descripción que nunca usó antes (o no usó con una categoría)
- **THEN** el sistema no muestra ninguna sugerencia (la Capa de keywords es otra capacidad futura)

#### Scenario: El tipo de la categoría debe coincidir con el del movimiento

- **WHEN** una descripción coincide con una transacción anterior, pero su categoría es de tipo ingreso y el movimiento actual es un gasto
- **THEN** el sistema no sugiere esa categoría

#### Scenario: La sugerencia no se impone

- **WHEN** hay una sugerencia disponible y el usuario la ignora
- **THEN** el formulario queda sin categoría (la sugerencia nunca se aplica sola)

#### Scenario: No aplica a transferencias, ajustes ni cambios

- **WHEN** el usuario registra una transferencia, un ajuste o un cambio de moneda
- **THEN** el sistema no ofrece sugerencia de categoría (esos movimientos no tienen categoría)

### Requirement: El sistema anticipa que recordará la categoría para la próxima vez

Al registrar un ingreso o un gasto, cuando el usuario ingresa una descripción que **no coincide** con ninguna transacción anterior suya (es decir, la sugerencia por historial no encontró nada) y luego elige una categoría, el sistema SHALL mostrar un **aviso informativo y no bloqueante** indicando que la próxima vez que cargue esa misma descripción se le va a sugerir esa categoría. El aviso es puramente informativo: NO es accionable, NO cambia el guardado, NO autocompleta ni persiste nada. Aplica solo a ingreso y gasto.

Este aviso SHALL ser mutuamente excluyente con la sugerencia por historial: el chip de sugerencia aparece cuando hay coincidencia; el aviso aparece cuando NO la hay. Nunca se muestran simultáneamente.

#### Scenario: Avisa al categorizar una descripción nueva

- **WHEN** el usuario escribe la descripción "Verdulería del barrio" (que nunca usó antes) en un gasto y elige la categoría "Comida"
- **THEN** el sistema muestra un aviso informativo de que la próxima vez que cargue "Verdulería del barrio" se le va a sugerir "Comida"
- **AND** el aviso no bloquea ni modifica el guardado del gasto

#### Scenario: No avisa si la descripción ya tenía historial

- **WHEN** la descripción que el usuario escribe SÍ coincide con una transacción anterior (por lo que ya apareció el chip de sugerencia)
- **THEN** el sistema NO muestra el aviso (mostrar la promesa sería redundante con el chip que ya cumplió)

#### Scenario: No avisa sin categoría elegida

- **WHEN** el usuario escribe una descripción nueva pero todavía no eligió ninguna categoría
- **THEN** el sistema NO muestra el aviso (no hay categoría futura que prometer)

#### Scenario: No avisa sin descripción

- **WHEN** el usuario elige una categoría pero no escribió descripción (o es demasiado corta para normalizar)
- **THEN** el sistema NO muestra el aviso (no hay descripción que recordar)

#### Scenario: No aplica a transferencias, ajustes ni cambios

- **WHEN** el usuario registra una transferencia, un ajuste o un cambio de moneda
- **THEN** el sistema no muestra el aviso (esos movimientos no tienen categoría)

---

### Requirement: La app nativa expone un FAB para registrar un movimiento

En la app nativa, las pantallas `dashboard` y `transactions` SHALL renderizar un FAB equivalente al de mobile-web para iniciar el alta de un movimiento. El FAB nativo SHALL ser un cuadrado de 80×80 px con esquinas ligeramente redondeadas (`rounded-2xl`), fondo `bg-emerald` (token emerald del mirror de tokens, no hex hardcodeado), ícono `Plus` blanco, anclado en `bottom-10 right-10` por encima del tab bar (no debajo). El label accesible SHALL leerse del catálogo i18n (`transactions.actions.register_movement`).

Con la pantalla `/activity/new` mobile ya existente, el FAB nativo SHALL estar **habilitado**: SHALL renderizarse sin `opacity-50` y sin `accessibilityState.disabled`, y un tap SHALL ejecutar `router.push('/activity/new')` navegando a la pantalla de alta. El destino `/activity/new` SHALL seguir declarado en el componente.

La pantalla `dashboard` SHALL reservar padding inferior en su `ScrollView` (`pb-28` o equivalente) para que el FAB nativo no tape la última sección al scrollear. La pantalla `transactions` SHALL aplicar la misma reserva en su contenido scrolleable.

#### Scenario: FAB visible en dashboard y transactions (mobile native)

- **WHEN** el usuario autenticado abre la pestaña `Dashboard` o `Actividad` en la app nativa
- **THEN** ve un FAB cuadrado verde de 80 px anclado en la esquina inferior derecha, por encima del tab bar
- **AND** el FAB respeta el safe-area del dispositivo (el tab bar es quien maneja el inset bottom)

#### Scenario: El FAB nativo navega a `/activity/new`

- **WHEN** el usuario tapea el FAB en la app nativa
- **THEN** el FAB se renderiza habilitado (sin `opacity-50` ni `accessibilityState.disabled`)
- **AND** el tap ejecuta `router.push('/activity/new')` y abre la pantalla de alta

#### Scenario: El label del FAB nativo es traducible

- **WHEN** un desarrollador inspecciona el FAB en la app nativa
- **THEN** el `accessibilityLabel` se obtiene del catálogo i18n (`transactions.actions.register_movement`), sin string hardcodeado

### Requirement: El alta y edición de movimientos se presenta como drawer lateral en desktop

El sistema SHALL presentar el formulario de **alta y edición** de movimientos en un drawer lateral derecho que se desliza sobre el contenido actual, sin perder el contexto. El drawer SHALL abrirse en modo **creación** desde todos los entry points del producto (FAB mobile-web, `RegisterMovementButton` del header de `/activity`, botón "Nuevo movimiento" del header del dashboard en desktop-web, CTA "+ Agregar transacción" del detalle de cuenta, CTA equivalente del detalle de tarjeta y del header de tarjeta, empty state del listado global). El modo edición NO SHALL abrirse desde la fila del listado: el click en una fila navega a la página de **detalle** del movimiento (donde viven reintegros/cuotas), y es el botón "Editar" de ese detalle el que abre el drawer en modo edición. La ruta `/activity/[txId]/edit` SHALL seguir resolviendo y renderizando el mismo formulario para deep-link y clientes sin JS. **No existe equivalente para el alta** — el alta solo vive en el drawer.

El drawer SHALL tener header fijo, body scrolleable y footer fijo. Al abrir en modo creación, el campo de monto SHALL recibir el foco automáticamente una vez completada la animación de entrada.

La lógica del formulario (estado, validaciones, mutators) SHALL ser la misma para creación y edición — el drawer es una capa de presentación, no una reimplementación. **Solo** la ruta `/activity/[txId]/edit` (edición) resuelve y renderiza el formulario fuera del drawer; el alta no tiene equivalente.

#### Scenario: Abrir el drawer de alta desde el listado

- **WHEN** el usuario, en `/activity`, activa el FAB de alta o el botón "Registrar movimiento"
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

### Requirement: El monto es el elemento hero del drawer con formato AR en vivo y color por tipo

El sistema SHALL mostrar el monto como campo principal del formulario, usando `MoneyAmountInput` (`parseMoneyInput` para parseo/validación). El monto SHALL formatearse en vivo con separador de miles `.` y decimales tras `,` (máx 2), formato es-AR. El color del monto SHALL depender del tipo: gasto y transferencia en navy, ingreso en verde, ajuste en navy con signo `+`/`−`. Una pill de moneda SHALL alternar entre ARS y USD.

#### Scenario: Formato en vivo del monto

- **WHEN** el usuario tipea `8450` en el monto
- **THEN** el campo muestra `8.450`
- **WHEN** el usuario tipea `8450,5`
- **THEN** el campo muestra `8.450,5`

#### Scenario: Color del monto según tipo ingreso

- **WHEN** el tipo activo es Ingreso
- **THEN** el monto se muestra en color verde

### Requirement: El tipo "Cambio de moneda" está disponible en el formulario unificado

El sistema SHALL ofrecer cinco tipos de movimiento en el selector del formulario: Gasto, Ingreso, Transferencia, Ajuste y Cambio de moneda. El tipo Cambio de moneda SHALL reusar el flujo `createExchange`/`updateExchange`, con cuenta y moneda de origen y cuenta y moneda de destino, exigiendo que la moneda de origen y la de destino difieran.

#### Scenario: Registrar un cambio de moneda desde el drawer

- **WHEN** el usuario elige el tipo "Cambio de moneda", define monto/moneda de origen y monto/moneda de destino con monedas distintas, y confirma
- **THEN** el sistema crea el movimiento usando el flujo de exchange existente

#### Scenario: Origen y destino con la misma moneda es inválido

- **WHEN** el usuario elige Cambio de moneda con moneda de origen y destino iguales
- **THEN** el formulario no permite confirmar (validación de exchange)

### Requirement: El selector de categoría del drawer permite drill a subcategorías

El sistema SHALL presentar la selección de categoría en un popover con dos niveles: nivel 0 lista las categorías (las que tienen subcategorías muestran indicador de drill `›`), y al entrar a una categoría drillable, nivel 1 muestra "Toda la categoría" más sus subcategorías. Seleccionar una categoría no drillable o "Toda la categoría" SHALL fijar la categoría sin subcategoría; seleccionar una subcategoría SHALL fijar categoría + subcategoría. Cuando la categoría fue autosugerida (`suggestCategoryFromHistory`), SHALL mostrarse un chip "Sugerida" que SHALL desaparecer al elegir manualmente.

**Ambos niveles ofrecen solo ítems activos.** El nivel 0 SHALL listar únicamente categorías con `is_active = true` y el nivel 1 únicamente subcategorías con `is_active = true`. El indicador de drill `›` SHALL derivarse de las subcategorías **ofrecibles**: una categoría cuyas subcategorías están todas archivadas NO SHALL mostrarse como drillable, para que el usuario no entre a un nivel 1 que solo contiene "Toda la categoría". La misma regla aplica al selector del formulario de recurrencias, que usa el mismo catálogo.

**Excepción de edición: el ítem ya asignado no se pierde.** Al editar un movimiento o una recurrencia cuya categoría o subcategoría fue archivada después de haberse asignado, el selector SHALL mostrar ese ítem —y, si es una subcategoría, la categoría padre que lo contiene— aunque esté inactivo, identificado como archivado, y el campo SHALL conservar la clasificación existente. Guardar sin tocar el selector NO SHALL borrar ni sustituir la categoría asignada. El ítem archivado así expuesto lo está solo por ser el valor actual de ese formulario: NO SHALL ofrecerse en el alta de un movimiento nuevo, ni quedar disponible para reasignarlo una vez que el usuario eligió otra cosa.

#### Scenario: Drill y selección de subcategoría

- **WHEN** el usuario abre el selector de categoría y entra a "Comida" (drillable) y elige "Almuerzo"
- **THEN** el formulario fija categoría "Comida" y subcategoría "Almuerzo" y cierra el popover

#### Scenario: Selección manual quita el chip Sugerida

- **WHEN** la categoría está autosugerida (chip "Sugerida" visible) y el usuario elige una categoría manualmente
- **THEN** el chip "Sugerida" desaparece

#### Scenario: El alta no ofrece categorías ni subcategorías archivadas

- **WHEN** el usuario abre el selector en el alta de un movimiento y el catálogo del usuario incluye una categoría archivada y una subcategoría archivada bajo una categoría activa
- **THEN** el nivel 0 no lista la categoría archivada
- **AND** el nivel 1 de la categoría activa no lista la subcategoría archivada

#### Scenario: Una categoría con todas sus subcategorías archivadas no se muestra drillable

- **WHEN** una categoría activa tiene subcategorías pero todas están archivadas
- **THEN** el nivel 0 la muestra sin indicador de drill `›`
- **AND** tocarla fija la categoría directamente, sin abrir un nivel 1

#### Scenario: Editar un movimiento con subcategoría archivada conserva su clasificación

- **WHEN** el usuario abre en edición un movimiento clasificado con la subcategoría "Delivery", archivada después de haberse asignado
- **THEN** el selector muestra "Comida › Delivery" como valor actual, identificado como archivado
- **AND** guardar sin tocar el selector deja el movimiento con la misma categoría y subcategoría

#### Scenario: Cambiar de categoría en edición no permite volver a la archivada

- **WHEN** el usuario edita ese movimiento y elige otra categoría
- **THEN** la subcategoría archivada deja de ofrecerse en el selector

### Requirement: Atajos de teclado en el drawer

El sistema SHALL soportar, con el drawer abierto, `Esc` para cerrar el popover activo si lo hay o, en su defecto, el drawer; y `⌘/Ctrl+Enter` para enviar el formulario.

#### Scenario: Esc cierra popover antes que drawer

- **WHEN** hay un popover abierto dentro del drawer y el usuario presiona Esc
- **THEN** se cierra el popover y el drawer permanece abierto
- **WHEN** no hay popover abierto y el usuario presiona Esc
- **THEN** se cierra el drawer

#### Scenario: Envío con atajo

- **WHEN** el usuario presiona ⌘/Ctrl+Enter con el formulario válido
- **THEN** el movimiento se envía

### Requirement: El drawer en modo edición ajusta chrome y CTA

El sistema SHALL precargar el movimiento real al abrir el drawer en modo edición y NO SHALL renderizar el selector de tipo: el tipo es inmutable y se enuncia como fila de contexto read-only. El conjunto de campos editables SHALL derivarse de `getEditableFields` (regla ya especificada para el formulario único). En modo edición el encabezado SHALL mostrar **solo el título** "Editar movimiento", sin eyebrow: un "EDITAR" en versalitas sobre un título que ya empieza con esa palabra la dice dos veces. El CTA SHALL decir "Guardar cambios". El borrado SHALL respetar las reglas existentes (no borrar hijas de cuotas aisladas, no borrar consumos pagados).

#### Scenario: El tipo no se ofrece como control en edición

- **WHEN** el usuario abre un movimiento existente en el drawer de edición
- **THEN** el drawer no muestra selector de tipo, en ningún viewport
- **AND** el tipo aparece como fila de contexto read-only con caption de "no editable"

#### Scenario: CTA en edición

- **WHEN** el drawer está en modo edición
- **THEN** el CTA dice "Guardar cambios"

#### Scenario: Borrado respeta reglas de cuotas

- **WHEN** el usuario intenta eliminar una cuota hija desde la edición
- **THEN** el sistema aplica las reglas de borrado existentes y no permite borrarla aislada

#### Scenario: El encabezado de edición no repite la palabra

- **WHEN** el usuario abre un movimiento en modo edición, en cualquier superficie
- **THEN** el encabezado muestra únicamente "Editar movimiento"
- **AND** NO muestra un eyebrow "EDITAR" encima

### Requirement: La lógica del formulario vive en `@grana/movement-form` y los orquestadores en `@grana/transactions-mutations`

El sistema SHALL alojar el estado, las cascadas (tab → cuentas elegibles / moneda / toggles válidos), los validadores y el submit dispatcher del formulario de movimientos en un hook React compartido `useMovementForm` en el package `@grana/movement-form`. El hook SHALL recibir un objeto `Mutators` (tipo top-level exportado por el package) que cada plataforma binde a sus actions de movimiento — web a las server actions de Next, mobile a wrappers que componen las thin mutations compartidas + los orquestadores compartidos. La JSX SHALL quedar en cada app (web/mobile) y consumir el hook.

Las mutaciones que orquestan varias filas o tablas con rollback (`registerInstallments`, `registerCardPurchase`, `createRecurrenceFromMovement`) SHALL vivir en `@grana/transactions-mutations` como funciones puras que reciben un cliente de datos ya autenticado y un input ya validado, devolviendo `{ ok, formError?, fieldErrors?, id?/parentId? }`.

Las **thin mutations** (creates/updates simples: `createIncome`, `createExpense`, `createTransfer`, `createAdjustment`, `createExchange`, `updateTransaction`, `updateTransfer`, `updateAdjustment`, `updateExchange`, `updateInstallmentParent`) SHALL vivir también en `@grana/transactions-mutations` como funciones isomórficas con la **misma frontera** que los orquestadores: reciben un cliente de datos **ya autenticado** (más el `userId` resuelto) y un input **ya validado**, devuelven `{ ok, id?, formError?, fieldErrors? }`, y NO SHALL redeclararse inline en cada plataforma. El pre-check de moneda activa (`verifyActiveCurrency`) SHALL acompañarlas en el package (lógica de dominio reusable). Auth (`getAuthenticatedUserId` / `getUserId()` del cliente de datos) y cache invalidation (`revalidatePath` en web / TanStack en mobile) SHALL quedar en el shell de cada plataforma — ni el orquestador ni la thin mutation conocen ninguno de los dos. Web SHALL consumir las thin mutations vía wrappers thin (validate + auth + delegate + `revalidateAfterMovementMutation`), preservando la firma pública de las server actions y los query keys previos; el comportamiento de `/activity` y de los call-sites de alta/edición SHALL ser idéntico.

#### Scenario: Web binde el hook a sus server actions

- **WHEN** el componente web del formulario monta el drawer
- **THEN** instancia `useMovementForm` pasando un objeto `Mutators` que mapea cada slot a la server action correspondiente (`createIncome`, `createExpense`, …, `registerInstallments`, `registerCardPurchase`, `createRecurrenceFromMovement`, `suggestCategoryFromHistory`)
- **AND** wirea `onMutationSuccess` para invalidar TanStack queries + `router.refresh()`, y `onSuccess` para cerrar el drawer o navegar

#### Scenario: Mobile binde el hook a wrappers sobre las mutations compartidas

- **WHEN** la pantalla nativa de alta monta `useMovementForm`
- **THEN** pasa un objeto `Mutators` cuyos slots componen `validate(schema) → getUserId() del cliente de datos → la thin mutation / el orquestador de @grana/transactions-mutations → { ok, ... }`
- **AND** wirea `onMutationSuccess` a la invalidación de TanStack Query nativa y `onSuccess` a la navegación de vuelta al feed
- **AND** no redeclara el cuerpo `.insert({...})` de ninguna mutation — lo importa del package

#### Scenario: Los orquestadores son la única fuente de verdad de la danza de rollback

- **WHEN** un nuevo consumer (mobile, una server action distinta, un script) necesita registrar cuotas o un consumo simple en tarjeta
- **THEN** importa la función desde `@grana/transactions-mutations` y le pasa su propio cliente de datos
- **AND** el orquestador ejecuta la misma secuencia atómica con rollback de parent/children/shared splits y devuelve `{ ok, parentId | id, formError?, fieldErrors? }`

#### Scenario: Las thin mutations no se duplican entre plataformas

- **WHEN** web y mobile registran o editan un movimiento simple (ingreso, gasto, transferencia, ajuste, cambio de moneda)
- **THEN** ambas plataformas invocan la misma función de `@grana/transactions-mutations` pasando su propio cliente autenticado y el input ya validado
- **AND** la server action web es un wrapper thin (validate + auth + delegate + revalidate) sin lógica de insert propia
- **AND** el comportamiento de `/activity` y de los call-sites de alta/edición web no cambia

#### Scenario: El contrato `Mutators` es un drift detector

- **WHEN** una nueva action entra al submit dispatcher del hook
- **THEN** la propiedad correspondiente se agrega al tipo `Mutators` exportado
- **AND** cualquier consumer (web, mobile) cuyo objeto `Mutators` no tenga esa propiedad falla en tiempo de compilación, no en runtime

### Requirement: El loader del drawer de movimiento se monta a nivel app-shell

El sistema SHALL montar `<MovementDrawerLoader>` adentro del `<AppShell>` envolviendo el slot `{children}` de las rutas autenticadas `(app)`. El loader SHALL cargar `accounts`, `categories` y `household` vía TanStack Query, deduplicadas con los demás consumers vía `QUERY_KEYS`, y SHALL montar `<MovementDrawerProvider>` cuando las tres queries resuelven; mientras tanto SHALL renderizar `children` sin el provider (los consumers de `useMovementDrawer()` reciben `null` y los CTAs aplican su convención de cold-load).

Mountar el loader a este nivel SHALL hacer al drawer accesible desde cualquier ruta `(app)` (dashboard, accounts, cards, transactions, settings, shared, etc.), no solo desde `/activity/*`. Sidebar, top-bar mobile y el menú-drawer mobile SHALL permanecer como peers del slot `{children}` dentro de `AppShell`, **fuera** del wrap del `MovementDrawerLoader`: la chrome no SHALL consumir el provider y NO SHALL ofrecer CTAs de alta de movimiento.

El loader NO SHALL re-mountar al cambiar de ruta dentro de `(app)`: como vive en `AppShell` (un componente client persistente del layout group), las queries cargadas se mantienen en cache de TanStack entre navegaciones.

#### Scenario: El drawer está disponible desde el dashboard

- **WHEN** el usuario autenticado abre `/dashboard` y clickea "Nuevo movimiento" en el header desktop una vez habilitado
- **THEN** el drawer de creación se abre sobre el dashboard sin navegación
- **AND** las queries `accounts/categories/household` ya están en cache de TanStack (cargadas por el loader al primer paint)

#### Scenario: El drawer está disponible desde account detail

- **WHEN** el usuario abre `/accounts/<id>` y activa el CTA "+ Agregar transacción"
- **THEN** el call-site invoca `openCreate(<id>)` y el drawer se abre sobre el detalle de la cuenta con esa cuenta pre-seleccionada
- **AND** no se navega a otra ruta

#### Scenario: El drawer está disponible desde card detail

- **WHEN** el usuario abre `/cards/<cardId>` y activa el CTA de alta del header de la tarjeta o del detalle
- **THEN** el call-site invoca `openCreate(<cardId>)` y el drawer se abre sobre el detalle de la tarjeta con esa tarjeta pre-seleccionada y el tipo Gasto activo
- **AND** no se navega a otra ruta

#### Scenario: La chrome no tiene acceso al drawer

- **WHEN** el sistema renderiza `AppShell` en cualquier ruta `(app)`
- **THEN** Sidebar, TopBarMobile y el menú-drawer mobile NO SHALL renderizar CTAs de alta de movimiento ni invocar `useMovementDrawer()`
- **AND** consumir `useMovementDrawer()` desde un componente de chrome retornaría `null` (la chrome está fuera del wrap del provider)

#### Scenario: Las queries del loader se disparan en cualquier ruta autenticada

- **WHEN** el usuario hace un cold-load de cualquier ruta `(app)` (ej. `/settings`)
- **THEN** las queries `accounts`, `categories` y `household` se disparan al primer paint del layout
- **AND** se deduplican con cualquier otro consumer de los mismos `QUERY_KEYS` (ej. `TransactionsHeader` en `/activity`)

#### Scenario: El loader no re-monta al cambiar de ruta

- **WHEN** el usuario navega entre `/dashboard`, `/accounts`, `/activity` y otras rutas `(app)` dentro de la misma sesión
- **THEN** `MovementDrawerLoader` no se re-monta (vive en `AppShell`, persistente en el layout group)
- **AND** las queries `accounts/categories/household` no se re-disparan (cache de TanStack las sirve)

#### Scenario: Modo degradado cuando las queries del loader fallan

- **WHEN** alguna de las queries `accounts`, `categories` o `household` falla y no resuelve
- **THEN** `MovementDrawerProvider` no se monta y `useMovementDrawer()` retorna `null`
- **AND** los CTAs de alta a lo largo del producto SHALL mostrar feedback de error con acción de reintentar (no quedar disabled indefinidamente)

### Requirement: El drawer de alta de movimiento se abre automáticamente desde un query param

Para permitir que flujos externos al layout `(app)` (como el cierre del onboarding) lleven al usuario directo al alta de un movimiento, el sistema SHALL abrir el drawer de creación de movimiento cuando una ruta dentro de `(app)` se visita con el query param `nuevo=1`. La apertura SHALL ocurrir una sola vez por navegación (no debe reabrirse si el usuario cierra el drawer y permanece en la misma URL), y el query param SHALL limpiarse de la URL al abrir para no re-disparar en refresh o navegación hacia atrás.

El drawer SHALL abrirse en modo creación (equivalente a `openCreate()` sin cuenta preseleccionada), de modo que, si el usuario no tiene movimientos, el tour guiado del primer movimiento arranque con normalidad.

Esta apertura depende de que el `MovementDrawerProvider` esté montado (datos de cuentas/categorías/household listos). Si el provider aún no está disponible al leerse el param, el sistema SHALL reintentar la apertura cuando el provider quede disponible, sin perder la intención.

#### Scenario: Visitar el dashboard con ?nuevo=1 abre el drawer de creación

- **WHEN** un usuario autenticado navega a `/dashboard?nuevo=1`
- **THEN** el drawer de alta de movimiento se abre en modo creación
- **AND** el query param `nuevo` se elimina de la URL (queda `/dashboard`)
- **AND** si el usuario no tiene movimientos, el tour guiado del drawer arranca

#### Scenario: Cerrar el drawer abierto por query param no lo reabre

- **WHEN** el drawer se abrió por `?nuevo=1` y el usuario lo cierra
- **THEN** el drawer permanece cerrado
- **AND** el drawer NO se reabre por la presencia del param (ya fue limpiado de la URL)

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

- **WHEN** el usuario tapea el FAB, elige la tab "Gasto", una cuenta cash/bank, un monto, una categoría y guarda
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

### Requirement: La app nativa expone la edición y el borrado de un movimiento

La app nativa SHALL permitir **editar** y **borrar** un movimiento desde el detalle, reusando la capa compartida: la edición SHALL usar `useMovementForm` en modo edición (`edit: MovementEditContext`) con el mismo `submitEdit()` y los mismos `update*` mutators ya bindeados en mobile; el borrado SHALL usar un thin `deleteTransaction(supabase, userId, id)` compartido en `@grana/transactions-mutations`, consumido por **web y mobile** (una sola implementación de los guards). **Cero i18n nuevo**: las acciones y los warnings de borrado ya viven en `@grana/i18n-messages`.

**Edición.** La app SHALL exponer una pantalla `/activity/[txId]/edit` que arma el `MovementEditContext` vía un mirror mobile de `buildMovementEditContext` (mismos reads del detalle + `getEditableFields` puro/compartido) y renderiza el `MovementForm` en modo edición. En modo edición el form SHALL: ocultar el selector de tipo (el tipo es inmutable); mostrar **filas de contexto read-only** (tipo · moneda · cuenta(s)) con caption de "no editable"; y **gatear cada campo** por `editableFields` — monto/fecha editables sólo cuando lo permite el estado (un consumo `paid` bloquea monto y fecha; una compra en cuotas madre bloquea el monto si alguna cuota está pagada; una cuota hija es totalmente inmutable), categoría/descripción según el tipo, la cuenta de débito editable **sólo** en un pago de resumen (`editable.account`), y el reintegro editable sólo si está **pendiente** (uno recibido/cancelado se muestra read-only). El submit SHALL rutear al `updateX` correspondiente (o `updateInstallmentParent` para la madre) y, si aplica, a `saveExpenseReimbursement`.

**Permisos.** El edit-context SHALL devolver `null` cuando el movimiento no es editable por este form — ajeno (`transaction.user_id !== user.id`), reintegro/liquidación, o padre sin cuenta resoluble — y la pantalla de edición SHALL responder con su estado de "no encontrado". El detalle SHALL ocultar la acción Editar en esos casos (ver `canEdit` en el requirement del detalle).

**Borrado.** La acción Borrar del detalle SHALL confirmar de forma **destructiva** con un `Alert.alert` nativo (el patrón de confirmación destructiva ya usado en la app), mostrando el warning **por tipo** (`delete_warning_default` / `delete_warning_parent` / `delete_warning_card_payment`) y el CTA `delete_confirm`. Al confirmar SHALL invocar el thin `deleteTransaction`; los **guards** (cuota hija → borrar desde la madre; consumo `paid`; leg de `settlement`; guard temporal `GRN01` de gasto ya liquidado) SHALL vivir en el mutator compartido y devolverse como `errorCode` para que la plataforma localice el mensaje. Al éxito SHALL invalidar el cache de movimientos y volver al feed.

El borrado y la edición SHALL usar el mismo anon-key/RLS path que web (las mutations filtran por `user_id`); sin cambios de datos, API ni RLS más allá de mover los guards del borrado a la capa compartida.

#### Scenario: Editar un gasto simple

- **WHEN** el dueño abre el detalle de un gasto propio cash/bank no pagado y toca Editar
- **THEN** llega a `/activity/[txId]/edit` con el form en modo edición, el tipo/moneda/cuenta como contexto read-only y los campos monto/categoría/fecha/descripción editables
- **AND** al guardar, el `updateTransaction` persiste los cambios, se invalida el cache y vuelve al detalle

#### Scenario: Los campos bloqueados no se editan

- **WHEN** el usuario edita un consumo de tarjeta ya pagado, o una cuota hija de una compra en cuotas
- **THEN** el consumo pagado muestra monto y fecha como contexto read-only (sólo categoría/descripción editables)
- **AND** la cuota hija no ofrece edición (la afordancia vive en la madre)

#### Scenario: Editar el reintegro de un gasto

- **WHEN** el dueño edita un gasto con un reintegro **pendiente**
- **THEN** la sección de reintegro es editable (puede cambiar el monto, agregarlo o quitarlo) y el submit llama a `saveExpenseReimbursement`
- **AND** si el reintegro ya está recibido/cancelado, se muestra read-only y no se toca

#### Scenario: Un movimiento ajeno no se edita ni se borra

- **WHEN** un miembro del hogar abre el detalle de un gasto compartido que pagó el **otro** miembro
- **THEN** ve el detalle completo pero sin las acciones Editar/Borrar
- **AND** si fuerza `/activity/[txId]/edit`, la pantalla responde con "no encontrado" (el edit-context es `null`)

#### Scenario: Borrar un movimiento confirma y respeta los guards

- **WHEN** el dueño toca Borrar en un gasto propio no pagado
- **THEN** un `Alert.alert` destructivo muestra el warning por tipo y pide confirmación
- **AND** al confirmar, el thin `deleteTransaction` borra el movimiento, se invalida el cache y vuelve al feed
- **AND** si el movimiento es una cuota hija, un consumo pagado o un leg de liquidación, el mutator devuelve el `errorCode` y la pantalla muestra el mensaje correspondiente sin borrar

#### Scenario: Web y mobile comparten los guards del borrado

- **WHEN** se borra un movimiento desde web o desde mobile
- **THEN** ambos pasan por el thin `deleteTransaction` de `@grana/transactions-mutations` (mismos guards)
- **AND** la action web conserva su `revalidateAfterMovementMutation()` y no cambia de comportamiento (tests web verdes)

### Requirement: El selector de categoría no obliga a elegir subcategoría

En modo create, elegir una categoría SHALL ser suficiente para guardar un movimiento de `gasto` o `ingreso`: la subcategoría es un refinamiento opcional. El selector completo SHALL asignar la categoría con un solo gesto sobre su nombre, aun cuando la categoría tenga subcategorías, dejando el segundo nivel accesible como refinamiento explícito (no como un paso obligatorio).

#### Scenario: Elegir una categoría con subcategorías sin entrar al segundo nivel

- **WHEN** el usuario abre el selector de categoría y toca una categoría que tiene subcategorías
- **THEN** esa categoría queda asignada a secas
- **AND** el movimiento puede guardarse sin elegir subcategoría

#### Scenario: El segundo nivel sigue disponible como refinamiento

- **WHEN** el usuario quiere clasificar con una subcategoría
- **THEN** puede abrir el segundo nivel de esa categoría explícitamente y elegir una subcategoría

---

### Requirement: El monto queda enfocado al abrir el alta

Al abrir el formulario de alta, el campo de monto SHALL quedar enfocado y listo para tipear sin un gesto adicional.

#### Scenario: El monto no requiere un tap para enfocarse

- **WHEN** el usuario abre el formulario de alta
- **THEN** el campo de monto queda enfocado y listo para tipear sin un gesto adicional

---

### Requirement: La descripción es opcional

La descripción de un movimiento SHALL seguir siendo opcional: nunca bloquea el guardado ni es requisito para clasificar.

#### Scenario: Guardar sin descripción

- **WHEN** el usuario registra un gasto con monto y categoría pero sin descripción
- **THEN** el movimiento se guarda correctamente

---

### Requirement: El selector de tipo ofrece dos primarias y "Otros"

Este requirement gobierna el **alta**. En **edición** no hay selector de tipo en ninguna superficie (ver el requirement del formulario único y el del drawer en modo edición): el tipo es inmutable, así que se enuncia como fila de contexto read-only y no como control.

El formulario de alta SHALL presentar `gasto` e `ingreso` como las únicas opciones primarias fijas. Los demás tipos —`transferencia`, `ajuste` y `cambio de moneda`— SHALL quedar tras una affordance explícita ("Otros") que los ofrece gateados por su elegibilidad (`transferencia` requiere dos o más cuentas propias; `cambio de moneda` requiere capacidad bimoneda; `ajuste` está siempre disponible). La affordance "Otros" SHALL mostrarse siempre que exista al menos un tipo secundario elegible. La partición es fija y no altera ninguna regla contable ni la disponibilidad de los tipos.

#### Scenario: Solo gasto e ingreso son primarios

- **WHEN** el usuario abre el formulario de alta en modo create
- **THEN** el selector de tipo muestra `gasto` e `ingreso` como opciones primarias
- **AND** ni `transferencia`, ni `ajuste`, ni `cambio de moneda` ocupan un lugar primario

#### Scenario: Los tipos secundarios están en "Otros"

- **WHEN** el usuario activa la affordance "Otros"
- **THEN** puede elegir `transferencia` (si tiene dos o más cuentas), `ajuste` o `cambio de moneda` (si tiene capacidad bimoneda)
- **AND** el flujo de ese tipo funciona igual que antes de este cambio

#### Scenario: En edición no hay selector de tipo

- **WHEN** el formulario se abre en modo edición de un movimiento existente, en cualquier superficie (web escritorio, web en viewport angosto o app nativa)
- **THEN** el formulario NO dibuja el selector de tipo — ni la partición primario/"Otros", ni el selector completo en estado deshabilitado
- **AND** el tipo del movimiento se enuncia como fila de contexto read-only, junto a la moneda y la(s) cuenta(s), con el mismo caption de "no editable"

---

### Requirement: El formulario oculta la dimensión cuenta cuando hay una sola cuenta elegible para el tipo activo

El formulario de alta SHALL omitir el selector de cuenta cuando el usuario tiene exactamente una cuenta elegible para el tipo de movimiento activo, usando esa cuenta de forma implícita. Con dos o más cuentas elegibles, el selector SHALL mostrarse. La elegibilidad depende del tipo (solo `gasto` puede apuntar a una cuenta de crédito), de modo que el resultado puede variar por tipo y se recalcula por render.

> **Follow-up (fuera de esta pasada de superficie):** el refinamiento por *moneda* —ocultar también cuando hay una sola cuenta elegible para la moneda activa, p. ej. una `Billetera` en ARS y una cuenta solo en USD, dejando que el toggle de moneda desambigüe— queda diferido: hoy el toggle de moneda es por cuenta (`currencyOptions` = monedas de la cuenta seleccionada), así que hacerlo bien requiere que el toggle maneje la selección de cuenta, un cambio en la cascada de moneda. Está anotado en `use-movement-form.ts`.

#### Scenario: Una sola cuenta elegible oculta el selector

- **WHEN** el usuario tiene una sola cuenta elegible para el tipo activo
- **THEN** el formulario no muestra el selector de cuenta
- **AND** el movimiento se registra en esa cuenta implícita

#### Scenario: Dos o más cuentas elegibles muestran el selector

- **WHEN** el usuario tiene dos o más cuentas elegibles para el tipo activo
- **THEN** el formulario muestra el selector de cuenta
- **AND** el usuario elige entre ellas

---

### Requirement: El gasto simple no atraviesa ninguna sección avanzada

Las secciones avanzadas del alta —reintegro, gasto compartido, repetir (recurrencia) y cuotas— SHALL arrancar sin activar y SHALL NOT ser obligatorias para registrar un gasto simple. El camino mínimo de un gasto simple es: monto, categoría, cuenta (si el selector aplica), fecha y guardar.

#### Scenario: Registrar un gasto simple sin abrir secciones avanzadas

- **WHEN** el usuario completa monto, categoría y fecha en una cuenta cash/bank y confirma, sin tocar reintegro, compartido, repetir ni cuotas
- **THEN** el gasto se registra correctamente
- **AND** no se creó ningún reintegro, split de gasto compartido ni regla recurrente

#### Scenario: Las funcionalidades avanzadas están sin activar al abrir

- **WHEN** el usuario abre el formulario de alta en el tipo `gasto`
- **THEN** reintegro, compartido y repetir se ofrecen como chips de activación sin activar (sin sus parámetros)
- **AND** las cuotas no aparecen salvo que la cuenta sea de crédito

---

### Requirement: El despliegue de las secciones avanzadas es de superficie mínima y paritario entre las superficies mobile

Al activarse, cada sección avanzada del alta —Reintegro, Compartido (split) y Repetir (recurrencia)— SHALL revelar sus parámetros con **superficie mínima** y con la **misma estructura y controles equivalentes** en la superficie **mobile-web** (gateada por breakpoint) y en la **app nativa**, de modo que ambas se lean como el mismo producto. Esta paridad es de **presentación**: no altera ningún campo, tipo de movimiento, regla contable ni el contrato del hook compartido (`splitFirstPct`, `reimbursementReceivedNow`, `reimbursementPercent`/`Cap`, `intervalUnit` ya existen). La paridad se evalúa por **rol y estructura** de los controles, no por igualdad de píxeles ni por el widget exacto de cada plataforma. La superficie **desktop** de web NO SHALL verse afectada.

**Reintegro.** El bloque revelado SHALL presentarse como **dos filas compactas** (diseño cerrado con el PO, ref. visual en `docs/design/movement-form/reintegro/`), logrando la superficie mínima por **densidad** —sin labels sobre los campos— en vez de esconder controles:

- **Fila 1 — monto y regla de cálculo.** El **monto del reintegro** (editable a mano) junto a la **regla `% + tope` visible inline** (no detrás de un disparador). El porcentaje deriva el monto vía `applyReimbursementPercent` de forma **bidireccional** (cargar un % calcula el monto; escribir un monto a mano descarta el %); el **tope** acota el monto calculado y su texto se resalta cuando efectivamente aplicó.
- **Fila 2 — destino y estado.** El **destino**, *solo con tarjeta de crédito*, SHALL presentarse como un control **`Resumen | Cuenta`**. El valor por defecto lo fija el hook **sin cambio de comportamiento** (hoy `'account'` → "Cuenta"); este rediseño es de presentación y NO SHALL alterar ese default. Tocar **Cuenta** SHALL seleccionar la cuenta de la **misma entidad bancaria del medio de pago** sin abrir ningún selector (prerellenada por institución; comportamiento ya existente que este rediseño preserva); tocar el **nombre** de la cuenta SHALL abrir el selector, con la cuenta de la misma entidad primero (rotulada "mismo banco") y el resto después. Con cash/bank el destino es *a cuenta* sin control de resumen, y el selector de cuenta NO SHALL renderizarse cuando hay una sola cuenta cash/bank elegible. El **estado** SHALL ofrecerse como un control **"Acreditado"** (checkbox compacto, no un input crudo): apagado deja el reintegro **pendiente de confirmación** —sin chip ni texto "Pendiente"—, encendido lo registra como recibido.

Los controles crudos de web-mobile (`<input type=checkbox>`, `<input type=radio>`, `<select>`) SHALL reemplazarse por los equivalentes diseñados, con la **misma estructura** que la app nativa. La paridad se evalúa por rol/estructura, no por el widget exacto.

**Compartido (split).** El control de split SHALL ofrecer **atajos de un gesto** —**Mitad** (`splitFirstPct = 50`), **70/30** (`70`), **75/25** (`75`) (los porcentajes son *tu parte*) y **Todo suyo** (`0`, el gasto es íntegramente del otro)— más un disparador **"Otro"** que revela un editor de **porcentaje libre** (tu parte editable con el teclado del sistema; la del otro se calcula sola, no editable). El atajo **"Todo suyo" SHALL fijar el reparto 0/100** (`{pagador: 0, otro: 100}`), absorbiendo el caso "lo pagué yo pero es 100% del otro": NO SHALL existir un toggle dedicado aparte, ni un atajo "todo mío" (un gasto 100% propio no se marca compartido). El reparto SHALL visualizarse con una **barra proporcional Vos / [otro integrante]** (el nombre lo trae el Hogar), que puede mostrar porcentajes o montos. El editor libre, cuando está revelado, SHALL permitir cualquier reparto válido (0–100 que suman 100). Ambas superficies mobile SHALL usar la **misma familia de claves i18n** para este control.

**Repetir (recurrencia).** En el intervalo personalizado, la **unidad** (día/semana/mes/año) SHALL elegirse con **chips** en ambas superficies mobile (no con un `select` en una y chips en la otra). El resto de la sección (chips de frecuencia, cantidad del intervalo, fecha de fin opcional, hint) ya es paritario y SHALL permanecer así.

Ninguna de estas reglas cambia el comportamiento del gasto simple: las secciones SHALL seguir arrancando desactivadas y sin parámetros (según el requirement «El gasto simple no atraviesa ninguna sección avanzada»).

#### Scenario: El reintegro se despliega como dos filas compactas con el %/tope visible

- **WHEN** el usuario activa "reintegro" en un gasto, en la web-mobile o en la app nativa
- **THEN** el bloque muestra dos filas compactas: la primera con el monto y la regla `% + tope` visible inline, la segunda con el destino y el control "Acreditado"
- **AND** el cálculo por porcentaje/tope está a la vista, no detrás de un disparador

#### Scenario: El porcentaje deriva el monto de forma bidireccional y el tope lo acota

- **WHEN** el usuario, con el reintegro activo, ingresa un porcentaje (y opcionalmente un tope)
- **THEN** el monto del reintegro se deriva de ese porcentaje sobre el gasto, acotado por el tope, y el texto del tope se resalta cuando efectivamente aplicó
- **AND** si el usuario luego escribe un monto a mano, el porcentaje se descarta

#### Scenario: El destino ofrece Resumen y Cuenta, y tocar Cuenta usa la misma entidad del medio de pago

- **WHEN** el usuario activa un reintegro sobre un gasto pagado con tarjeta de crédito
- **THEN** el destino se ofrece como el control "Resumen | Cuenta" (el default lo fija el hook, sin cambio de comportamiento)
- **AND** tocar "Cuenta" selecciona la cuenta de la misma entidad bancaria del medio de pago sin abrir ningún selector, y tocar el nombre de esa cuenta abre el selector con la cuenta de la misma entidad primero

#### Scenario: La cuenta de acreditación se oculta cuando hay una sola cuenta elegible

- **WHEN** el usuario activa un reintegro "a cuenta" (cash/bank, o crédito con destino Cuenta) y tiene una sola cuenta cash/bank elegible
- **THEN** el selector de cuenta de acreditación no se renderiza y el sistema usa esa cuenta (prerellenada por institución)
- **AND** cuando hay más de una cuenta cash/bank elegible, tocar el nombre de la cuenta abre el selector

#### Scenario: El split se resuelve de un tap en el caso común

- **WHEN** el usuario activa "compartir" en un gasto, en la web-mobile o en la app nativa
- **THEN** se ofrecen los atajos Mitad / 70/30 / 75/25 / Todo suyo como opciones de un gesto, y una barra de reparto Vos / [otro integrante]
- **AND** tocar "Mitad" fija el reparto 50/50 sin abrir el editor de porcentaje libre

#### Scenario: "Todo suyo" es el caso 0/100 sin toggle aparte

- **WHEN** el usuario toca el atajo "Todo suyo"
- **THEN** el reparto queda en `{pagador: 0, otro: 100}` (el gasto corresponde íntegramente al otro miembro) y la barra queda entera del lado del otro
- **AND** no se ofrece un toggle dedicado adicional para el caso "es 100% del otro"

#### Scenario: "Otro" revela el reparto arbitrario en ambas superficies

- **WHEN** el usuario toca "Otro" e ingresa `70`
- **THEN** el reparto queda 70/30 entre el pagador y el otro miembro
- **AND** este reparto arbitrario está disponible tanto en la web-mobile como en la app nativa

#### Scenario: La unidad del intervalo personalizado se elige con chips en ambas superficies

- **WHEN** el usuario activa "repetir", elige frecuencia "personalizado" y va a elegir la unidad del intervalo
- **THEN** la unidad (día/semana/mes/año) se elige con chips tanto en la web-mobile como en la app nativa

### Requirement: El formulario ofrece las funcionalidades avanzadas según el contexto y las activa en el lugar

Las funcionalidades avanzadas del alta —reintegro, gasto compartido y repetir (recurrencia)— SHALL ofrecerse como opciones de activación directa gateadas por el contexto: un solo gesto SHALL activar la funcionalidad y revelar sus parámetros en el lugar, y otro gesto SHALL desactivarla. El conjunto ofrecido depende del contexto y de los datos (gasto compartido solo con un hogar de dos miembros; repetir no disponible en compras en cuotas; ninguna en `ajuste` ni `cambio de moneda`), de modo que puede ir de una a tres opciones o ninguna. Las cuotas SHALL ofrecerse junto a la cuenta cuando esta es una tarjeta de crédito, por ser parte de la forma de pago, y no dentro de las funcionalidades avanzadas. Ninguna de estas funcionalidades SHALL estar activa por defecto ni ser obligatoria para un gasto simple.

Al revelar sus parámetros, cada funcionalidad SHALL mostrar la **superficie mínima**, sea por **densidad** (bloque compacto sin labels redundantes, como el reintegro) o por **disclosure** (los controles de conveniencia poco frecuentes a un gesto de distancia detrás de un disparador, como el editor de porcentaje libre de un split tras "Otro"), en lugar de volcar todos los controles de una. El detalle de qué queda visible y cómo se alcanza lo secundario en cada sección, y la paridad de estos parámetros entre las superficies mobile, lo fija el requirement «El despliegue de las secciones avanzadas es de superficie mínima y paritario entre las superficies mobile».

#### Scenario: Activar una funcionalidad revela sus parámetros en el lugar

- **WHEN** el usuario activa "compartir" en un gasto
- **THEN** aparecen los parámetros del split (con un default 50/50) sin abrir otra pantalla
- **AND** desactivarla los oculta de nuevo

#### Scenario: Al activar una funcionalidad se revela su superficie mínima

- **WHEN** el usuario activa "reintegro" en un gasto
- **THEN** el bloque muestra el monto y la regla `% + tope` en una fila compacta, y el destino más el control "Acreditado" en otra
- **AND** no se vuelcan labels ni controles redundantes; la densidad hace las veces de la superficie mínima

#### Scenario: El conjunto de funcionalidades es contextual

- **WHEN** el usuario abre el alta en `ingreso`
- **THEN** se ofrece "repetir" pero no "reintegro" ni "gasto compartido"

#### Scenario: El gasto compartido requiere un hogar de dos

- **WHEN** el usuario no tiene un hogar de dos miembros
- **THEN** no se ofrece la opción de gasto compartido

#### Scenario: Las cuotas se ofrecen junto a la cuenta de crédito

- **WHEN** el usuario selecciona una tarjeta de crédito para un gasto
- **THEN** la elección de cuotas aparece junto a la cuenta, como parte de la forma de pago
- **AND** no aparece entre las funcionalidades avanzadas

---

### Requirement: El alta preselecciona la cuenta con los datos disponibles

En modo create, el formulario SHALL preseleccionar la cuenta según este orden de preferencia, usando solo datos ya disponibles: (1) la cuenta de contexto cuando el usuario llega desde una vista de cuenta; (2) la única cuenta elegible cuando hay una sola para el tipo activo; (3) la primera cuenta elegible como fallback. La preselección nunca elige una cuenta no elegible para el tipo activo.

#### Scenario: Preselección desde una vista de cuenta

- **WHEN** el usuario abre el alta desde la vista de una cuenta específica
- **THEN** esa cuenta queda preseleccionada

#### Scenario: Preselección con una sola cuenta elegible

- **WHEN** el usuario tiene una sola cuenta elegible para el tipo activo
- **THEN** esa cuenta queda seleccionada de forma implícita

#### Scenario: Fallback a la primera elegible

- **WHEN** no hay cuenta de contexto y hay varias cuentas elegibles
- **THEN** queda preseleccionada la primera cuenta elegible

### Requirement: El alta ofrece las clasificaciones más frecuentes como aceleradores de un tap

En modo create, el formulario de alta SHALL ofrecer las clasificaciones-hoja `(categoría, subcategoría)` que el usuario usó con más frecuencia recientemente, como chips de un solo gesto, derivadas de su historial de movimientos. Un gesto sobre un chip SHALL asignar su categoría y —si la hoja la incluye— su subcategoría, dejando el movimiento listo para guardar sin abrir el selector de categoría. Los chips son una sugerencia: la selección resultante SHALL seguir siendo visible y editable, y elegir un chip nunca clasifica en silencio.

El conjunto ofrecido SHALL comenzar por las hojas del historial del propio usuario, acotadas a las compatibles con el tipo de movimiento activo, y SHALL completarse con **clasificaciones sugeridas** (categorías semilla del sistema) hasta llenar los chips, sin repetir una hoja ya presente; un usuario nuevo, sin historial, ve solo las sugerencias. Tanto el historial como las sugerencias SHALL excluir toda hoja cuya categoría o subcategoría esté archivada o ya no exista en el catálogo vigente, resolviéndose por identidad estable de la categoría/subcategoría. El ranking del historial SHALL excluir además las clasificaciones **generadas por el sistema** —las que se agregan automáticamente en otro flujo y casi nunca se cargan a mano, como el `impuesto de sellos` del pago de resumen de tarjeta— **antes** de tomar las más frecuentes, de modo que un pico de esas no desplace a las que el usuario sí carga manualmente. Si ni el historial ni las sugerencias resuelven ninguna hoja, el formulario SHALL no mostrar chips y comportarse igual que sin esta funcionalidad. Esta funcionalidad no modifica ninguna regla contable ni el significado de los campos del movimiento.

#### Scenario: Un chip frecuente asigna la clasificación de un tap

- **WHEN** el usuario abre el alta en un tipo con historial y toca un chip de clasificación frecuente cuya hoja es "Comida › Pedidos Ya"
- **THEN** el movimiento queda con esa categoría y esa subcategoría asignadas
- **AND** puede guardarse sin abrir el selector de categoría

#### Scenario: Los chips respetan el tipo activo

- **WHEN** el usuario está en el tipo `ingreso`
- **THEN** los chips ofrecidos son solo clasificaciones compatibles con `ingreso`
- **AND** ninguna hoja exclusiva de `gasto` aparece como chip

#### Scenario: Las hojas archivadas no se ofrecen

- **WHEN** una de las clasificaciones históricamente frecuentes del usuario tiene su categoría o subcategoría archivada
- **THEN** esa hoja no aparece entre los chips

#### Scenario: Una clasificación generada por el sistema no aparece aunque sea frecuente

- **WHEN** el usuario pagó un resumen de tarjeta y quedaron muchos movimientos de `impuesto de sellos` (agregados automáticamente por ese flujo) en la ventana reciente
- **THEN** `impuesto de sellos` no se ofrece como chip
- **AND** su lugar lo ocupa la siguiente clasificación más frecuente que el usuario sí carga a mano

#### Scenario: Un usuario nuevo ve clasificaciones por defecto

- **WHEN** el usuario todavía no tiene historial para el tipo activo
- **THEN** el formulario ofrece un conjunto de clasificaciones por defecto (categorías semilla del sistema)
- **AND** un tap sobre uno asigna su categoría (y subcategoría si la incluye), igual que un chip de historial

#### Scenario: Sin historial ni defaults resolubles no hay chips

- **WHEN** el usuario no tiene historial para el tipo activo y el catálogo vigente no sirve ninguna de las clasificaciones por defecto
- **THEN** el formulario no muestra chips de clasificación frecuente
- **AND** el selector de categoría funciona igual que sin esta funcionalidad

#### Scenario: En edición no se ofrecen chips

- **WHEN** el formulario se abre en modo edición de un movimiento existente
- **THEN** no se ofrecen chips de clasificación frecuente

### Requirement: La superficie del alta presenta la misma jerarquía visual en las superficies mobile (web y nativa)

El formulario de alta de movimientos SHALL presentar la misma jerarquía visual en la superficie **mobile-web** (gateada por breakpoint) y en la **app nativa**, de modo que ambas se lean como el mismo producto. Esta paridad es de **presentación**: no altera ningún campo, tipo de movimiento, regla contable ni el contrato del hook compartido. En web sigue gateada por breakpoint y el formulario **desktop** no se ve afectado.

La jerarquía compartida SHALL incluir:

- **Monto como hero.** El campo de monto SHALL presentarse como un bloque destacado con el número en tamaño grande y **centrado**, precedido por el signo del tipo activo y por el **símbolo de la moneda atenuado**. La **moneda** SHALL ofrecerse como un **chip inline** dentro del bloque de monto —no como un control segmentado separado— que al accionarse rota entre las monedas elegibles y SHALL quedar inerte cuando hay una sola. En el bloque de monto SHALL haber un **disparador de calculadora** cuando el campo la habilita.
- **Campos secundarios agrupados.** Categoría, cuenta, cuotas (cuando aplican) y fecha SHALL presentarse dentro de **un único contenedor** con separadores entre filas, en lugar de contenedores sueltos e independientes.
- **Fecha compacta.** La fecha SHALL presentarse como un disparador de calendario junto a chips de acceso rápido **Hoy/Ayer**, sin una etiqueta de campo propia.
- **Descripción slim.** La descripción SHALL presentarse como una sola línea compacta, sin una etiqueta de campo propia.

La paridad se evalúa por **rol y estructura** de los elementos (qué es el hero, qué comparte contenedor), no por igualdad de píxeles. El comportamiento de cada campo (ocultamiento de la cuenta, chips de avanzado, cuotas junto a la cuenta de crédito, etc.) SHALL permanecer como lo definen los requirements de comportamiento vigentes.

#### Scenario: El monto se presenta como hero en ambas superficies mobile

- **WHEN** el usuario abre el alta en la web-mobile o en la app nativa
- **THEN** el monto se muestra como un bloque destacado con el número grande y centrado, el signo del tipo y el símbolo de moneda atenuado
- **AND** la moneda aparece como un chip dentro de ese bloque, no como un control segmentado aparte

#### Scenario: Los campos secundarios comparten un único contenedor

- **WHEN** el usuario abre el alta en la web-mobile o en la app nativa
- **THEN** categoría, cuenta (si el selector aplica), cuotas (si aplican) y fecha se presentan dentro de un único contenedor con separadores
- **AND** no aparecen como contenedores independientes y sueltos

#### Scenario: La fecha usa disparador de calendario más chips Hoy/Ayer

- **WHEN** el usuario mira la fila de fecha del alta en cualquiera de las dos superficies mobile
- **THEN** ve un disparador de calendario acompañado de chips Hoy/Ayer
- **AND** no ve una etiqueta de campo separada para la fecha

#### Scenario: El desktop no se ve afectado

- **WHEN** el formulario de alta se renderiza en viewport de escritorio
- **THEN** conserva su maqueta de escritorio y no adopta la presentación mobile
