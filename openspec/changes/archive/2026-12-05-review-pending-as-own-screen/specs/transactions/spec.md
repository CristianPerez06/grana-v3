## ADDED Requirements

### Requirement: Los vencimientos por revisar viven en una pantalla propia, anunciada por un aviso

El sistema SHALL mostrar las ocurrencias recurrentes sin resolver separadas del historial de
movimientos, sin mezclarlas con las transacciones reales, en una **pantalla propia**: «Vencimientos
por revisar». Las filas y sus acciones SHALL vivir **sólo** en esa pantalla.

**El aviso.** El inicio de la aplicación, Movimientos y el hub de recurrencias SHALL mostrar, en lugar
de las filas, un **aviso de una sola línea** que dice cuántas ocurrencias hay por revisar («N
vencimientos por revisar») y que, al tocarlo, lleva a la pantalla propia. El aviso SHALL estar en el
inicio porque ahí empieza la sesión: cuando los vencimientos vivían sólo en Movimientos y en el hub, un
usuario podía tenerlos sin revisar y no enterarse nunca. El aviso NO SHALL desplegar filas, NO SHALL
ofrecer acciones sobre los vencimientos y NO SHALL nombrar reglas: todo eso está en la pantalla a la
que lleva. Antes era un bloque con las filas adentro, y con muchas ocurrencias empujaba el resto de la
pantalla fuera de la vista en cada visita.

El conteo del aviso SHALL incluir **toda** ocurrencia sin resolver que la pantalla lista, también las
de fecha futura —por ejemplo, la que deja desvincular—: están en la lista y se pueden resolver. El
aviso SHALL presentarse **destacado** cuando al menos una de esas ocurrencias tiene fecha de hoy o
anterior, y **neutro** cuando todas tienen fecha futura: lo que todavía no llegó no es atraso. Cuando
no hay ninguna ocurrencia sin resolver, el aviso NO SHALL renderizarse ni ocupar lugar.

**Una lectura fallida no es una lista vacía.** Si las ocurrencias sin resolver no se pudieron leer, el
lugar del aviso SHALL mostrar que no se pudieron leer y SHALL ofrecer reintentar. NO SHALL ocultarse
como si no hubiera nada por revisar.

**La pantalla.** La pantalla SHALL listar todas las ocurrencias sin resolver, sin plegar nada. Cada
fila SHALL ofrecer las acciones que el requirement «Qué se puede hacer sobre un vencimiento depende de
su estado, no de la pantalla» fija para un vencimiento existente y sin resolver: **Confirmar** —que es
registrarlo: abre el formulario con importe, cuenta y fecha—, **«Ya lo tengo cargado»** —vincularlo a
un movimiento ya cargado, con la misma lista de candidatos y la misma pregunta de conversión a
compartido que el resto de la aplicación— y **Omitir**. La pantalla NO SHALL ofrecer además «Ya lo
pagué»: sería la misma acción que Confirmar con otro nombre. Vincular desde la pantalla NO SHALL crear
ningún movimiento ni mover ningún saldo, y SHALL sacar la fila de la lista.

Cada fila SHALL indicar a qué vencimiento corresponde y su urgencia —vencido hace cuántos días, vence
hoy o vence en cuántos días—, y SHALL explicitar qué va a ocurrir al resolverla —qué movimiento se
crea, con qué fecha y en qué cuenta— antes de que el usuario confirme.

La pantalla NO SHALL nombrar reglas «trabadas» ni agregar una línea por regla con ocurrencias
acumuladas. Con muchas reglas atrasadas esas líneas se volvían un listado largo que repetía lo que la
lista ya muestra: cada ocurrencia, con su urgencia. El atraso queda a la vista por el aviso destacado
y por la urgencia de cada fila.

Cuando la materialización de vencimientos vencidos todavía tiene ocurrencias por crear, la pantalla
SHALL decirlo **una sola vez, para toda la pantalla**, y NO SHALL atribuirlo a ninguna regla. La
materialización corre por lotes acotados y continúa en corridas siguientes, así que la lista puede no
estar completa todavía. Lo que falta reconstruir es un único número de la corrida completa y no
identifica reglas.

Después de que el usuario resuelve una ocurrencia, la pantalla SHALL mostrar un **aviso de éxito
persistente y descartable**, sin temporizador. Cuando el usuario resuelve la última, la pantalla NO
SHALL vaciarse sin explicación ni llevarlo a otra pantalla por su cuenta: SHALL mostrar que está todo
al día y SHALL ofrecer volver.

**Volver** SHALL llevar a la pantalla desde la que el usuario tocó el aviso —inicio, Movimientos o el
hub—. Si llegó a la pantalla sin pasar por un aviso, SHALL llevar al hub de recurrencias.

El lenguaje del aviso y de la pantalla SHALL expresar que hay **vencimientos por revisar** y NO SHALL
afirmar deuda ni pago: una ocurrencia sin resolver puede corresponder a un pago que el usuario ya hizo
y todavía no registró, o a uno que no hizo. El sistema NO SHALL rotular el conjunto como dinero
adeudado, ni llamarlo "pagos" —lo que afirmaría que hubo pago, que es justamente lo que no sabe—.

Estas reglas SHALL aplicar por igual en web y en la app nativa.

#### Scenario: El aviso está en el inicio

- **WHEN** el usuario abre la aplicación y tiene ocurrencias recurrentes sin resolver
- **THEN** el inicio muestra el aviso con cuántas hay por revisar, sin navegar a Movimientos ni al hub
- **AND** tocar el aviso abre la pantalla «Vencimientos por revisar»

#### Scenario: El aviso ocupa una línea aunque haya muchas ocurrencias

- **WHEN** el usuario tiene treinta ocurrencias sin resolver de seis reglas distintas y abre Movimientos
- **THEN** ve un único aviso de una línea que dice «30 vencimientos por revisar»
- **AND** el aviso no muestra filas, ni nombres de reglas, ni acciones

#### Scenario: Con algo vencido el aviso se destaca

- **WHEN** una de las ocurrencias sin resolver tiene fecha anterior a hoy
- **THEN** el aviso se muestra destacado

#### Scenario: Con todo a futuro el aviso es neutro

- **WHEN** hoy es `2026-10-07` y la única ocurrencia sin resolver es una desvinculada del `2026-11-23`
- **THEN** el aviso se muestra neutro y dice «1 vencimiento por revisar»

#### Scenario: Sin nada por revisar no hay aviso

- **WHEN** el usuario no tiene ocurrencias sin resolver
- **THEN** ni el inicio, ni Movimientos, ni el hub muestran el aviso ni un estado vacío en su lugar

#### Scenario: Una lectura fallida no se presenta como nada por revisar

- **WHEN** la lectura de las ocurrencias sin resolver falla y no hay datos anteriores
- **THEN** en el lugar del aviso el sistema informa que no pudo leerlas y ofrece reintentar

#### Scenario: Pendiente recurrente visible sobre el historial

- **WHEN** existen instancias recurrentes pendientes
- **THEN** `/transactions` muestra el aviso arriba del historial
- **AND** debajo muestra el historial real de movimientos, sin ninguna fila de pendientes mezclada

#### Scenario: La pantalla lista todo sin plegar

- **WHEN** el usuario toca el aviso con siete ocurrencias sin resolver
- **THEN** la pantalla «Vencimientos por revisar» muestra las siete filas, cada una con su urgencia y lo
  que va a crear al resolverla
- **AND** no hay nada que desplegar para verlas

#### Scenario: Volver lleva a donde estaba

- **WHEN** el usuario toca el aviso desde el inicio y después toca volver en la pantalla
- **THEN** vuelve al inicio

#### Scenario: Sin aviso de origen, volver lleva al hub

- **WHEN** el usuario abre la dirección de la pantalla directamente y toca volver
- **THEN** llega al hub de recurrencias

#### Scenario: Resolver el último deja la pantalla al día

- **WHEN** el usuario confirma la última ocurrencia sin resolver
- **THEN** la pantalla sigue abierta, con el aviso de éxito y la indicación de que está todo al día
- **AND** ofrece volver
- **AND** al volver, la pantalla de origen ya no muestra el aviso

#### Scenario: Muchas ocurrencias de una regla no generan una línea propia

- **WHEN** hoy es `2026-09-15` y una regla tiene veintisiete ocurrencias sin resolver, la más vieja del `2026-06-10`
- **THEN** la pantalla muestra las veintisiete filas, cada una con su urgencia
- **AND** no agrega una línea que nombre la regla como trabada

#### Scenario: Con reconstrucción pendiente se dice una sola vez, y de nadie en particular

- **WHEN** la materialización todavía tiene ocurrencias por crear
- **THEN** la pantalla dice una sola vez que todavía se están recuperando vencimientos anteriores
- **AND** no se lo atribuye a ninguna regla

#### Scenario: Vincular un vencimiento vencido desde la pantalla

- **WHEN** una regla de sueldo tiene el vencimiento del `2026-09-25` sin resolver y el usuario ya cargó ese ingreso
- **AND** toca «Ya lo tengo cargado» en esa fila y elige el ingreso
- **THEN** el vencimiento queda resuelto vinculado a ese ingreso y sale de la lista
- **AND** no se crea ningún movimiento y el saldo no cambia

#### Scenario: Un vencimiento desvinculado se vuelve a vincular desde la pantalla

- **WHEN** el usuario desvincula el movimiento del vencimiento del `2026-11-23` y hoy es el `2026-10-07`
- **THEN** ese vencimiento aparece en la pantalla de por revisar, con fecha futura, y cuenta en el aviso
- **AND** «Ya lo tengo cargado» en esa fila permite vincularle otro movimiento

#### Scenario: La pantalla no ofrece «Ya lo pagué»

- **WHEN** el usuario mira una fila de la pantalla de vencimientos por revisar
- **THEN** ve Confirmar, «Ya lo tengo cargado» y Omitir
- **AND** no ve «Ya lo pagué», porque Confirmar es esa misma acción

#### Scenario: El lenguaje no afirma deuda

- **WHEN** la pantalla lista tres ocurrencias sin resolver de una misma regla
- **THEN** el aviso y la pantalla las presentan como vencimientos por revisar
- **AND** no afirman que el usuario debe esa suma
- **AND** no afirman que esos pagos ya ocurrieron

#### Scenario: Movimiento confirmado aparece en historial

- **WHEN** el usuario confirma una instancia recurrente
- **THEN** se crea una transaccion real
- **AND** el movimiento aparece en el historial global segun su fecha contable

### Requirement: La app nativa muestra el aviso de vencimientos por revisar, su pantalla y la sugerencia en el feed

El inicio, el feed de Movimientos y el hub de recurrencias nativos SHALL mostrar el **aviso de
vencimientos por revisar** que define el requirement «Los vencimientos por revisar viven en una
pantalla propia, anunciada por un aviso», y tocarlo SHALL abrir la pantalla nativa «Vencimientos por
revisar», en la misma ruta que en web (`/transactions/recurring/review`). La pantalla es un thin
consumer de `@grana/recurrences`.

Por cada instancia pendiente, la pantalla SHALL ofrecer **Confirmar**, **«Ya lo tengo cargado»** y
**Omitir**, con paridad con web. «Ya lo tengo cargado» SHALL abrir la misma hoja de candidatos que
usan el hub y el detalle de la regla, con la misma pregunta de conversión a compartido, y al vincular
SHALL invalidar lo mismo que vincular desde esas pantallas. Confirmar SHALL invocar
`confirmRecurrenceInstance` (materializa el movimiento real vía los thin creates compartidos),
invalidando el aviso, la pantalla y el hub. Omitir SHALL invocar `skipRecurrenceInstance`. En esta
slice, confirmar SHALL usar el **snapshot** de la instancia (sin edición inline de monto, fecha o
descripción). Las instancias **compartidas** SHALL mostrarse con su badge y, al confirmarse, crear el
gasto compartido con su split (paridad con `shared-recurrences`). El **warning de saldo negativo** al
confirmar queda **diferido** (nicety read-only que requiere el read de saldos por cuenta). Su ausencia
no bloquea el confirmar.

**Presentación.** El aviso y la pantalla SHALL componer los primitivos del design system nativo y
SHALL expresar sus colores con los tokens de `@grana/ui-tokens`. El destacado del aviso SHALL ser
**dorado** (`warning`, `warning-bg`): algo que vence, distinto del slate informacional del bloque de
reintegros. El aviso neutro SHALL usar slate. NO SHALL copiarse el hex literal que la implementación
web escribe inline. El aviso SHALL tener un área táctil de al menos 44px: toda la fila es
tocable.

**Feedback después de actuar.** Confirmar u omitir con éxito SHALL dejar en la pantalla un **aviso de
éxito persistente y descartable** (`…pending.confirmed_success` / `…pending.skipped_success`, con
acción de cierre etiquetada `…pending.close_notice`). El aviso NO SHALL autodescartarse por
temporizador: es lo único que explica por qué la lista se vació, así que no puede irse antes de que el
usuario lo mire. El aviso SHALL vivir en la **pantalla** y no en la fila, porque un aviso montado en la
fila se desmontaría con ella justo cuando la lista se vacía. Con la lista vacía, la pantalla SHALL
mostrar que está todo al día y ofrecer volver.

Los copies SHALL leerse del catálogo compartido `@grana/i18n-messages` (`recurrences.pending.*`).

El feed SHALL mostrar además un **banner de sugerencia de recurrencia** cuando `getTopRecurrenceSuggestion` detecta un patrón repetido, con **Aceptar** (crea la regla vía `acceptRecurrenceSuggestion`) y **Descartar** (`dismissRecurrenceSuggestion`, idempotente por fingerprint). El banner SHALL ofrecer un deep-link a la regla.

La afordancia de navegación al **hub de recurrencias** SHALL vivir en el `PageHeader` de la pantalla
de Movimientos, y NO SHALL duplicarse en el aviso ni en el banner: el aviso lleva a los vencimientos
por revisar, no al hub.

#### Scenario: Tocar el aviso abre la pantalla nativa

- **WHEN** el usuario tiene ocurrencias sin resolver y toca el aviso en el inicio, en Movimientos o en el hub
- **THEN** se abre la pantalla nativa «Vencimientos por revisar» con todas las filas

#### Scenario: El hub nativo muestra el aviso

- **WHEN** el usuario abre el hub de recurrencias en la app nativa y tiene ocurrencias sin resolver
- **THEN** el hub muestra el aviso arriba de su contenido, igual que en web

#### Scenario: Confirmar una instancia pendiente desde la pantalla

- **WHEN** el usuario toca Confirmar en una instancia recurrente pendiente
- **THEN** se crea el movimiento real (vía `confirmRecurrenceInstance`), la instancia queda confirmada, y el aviso, la pantalla y el hub se invalidan
- **AND** confirmar usa el snapshot de la instancia (sin edición inline en esta slice)

#### Scenario: Omitir una instancia pendiente

- **WHEN** el usuario toca Omitir en una instancia pendiente
- **THEN** la instancia queda `skipped` (sin crear movimiento) y la regla avanza su cursor para no re-proponer esa fecha

#### Scenario: El aviso usa los tokens del design system

- **WHEN** el aviso se muestra destacado
- **THEN** su acento dorado sale de los tokens (`warning`, `warning-bg`), no de un hex literal

#### Scenario: Actuar deja un aviso de éxito descartable

- **WHEN** el usuario confirma u omite una instancia con éxito y todavía quedan otras pendientes
- **THEN** la pantalla muestra un aviso con la copy de la acción (`confirmed_success` u `skipped_success`) y un control de cierre
- **AND** el aviso sigue visible hasta que el usuario lo cierra o vuelve a actuar, sin autodescartarse por temporizador

#### Scenario: Vaciar la lista actuando muestra "todo al día"

- **WHEN** el usuario confirma (u omite) la última instancia pendiente
- **THEN** la pantalla sigue abierta, con su aviso de éxito y la indicación de que está todo al día
- **AND** ofrece volver a la pantalla de origen

#### Scenario: Sin instancias pendientes no hay aviso

- **WHEN** el usuario abre la pestaña Movimientos sin instancias recurrentes pendientes
- **THEN** el aviso no se renderiza (no ocupa espacio ni muestra un empty-state en el feed)

#### Scenario: Aceptar o descartar una sugerencia

- **WHEN** el feed muestra un banner de sugerencia de recurrencia
- **THEN** Aceptar crea la regla (`acceptRecurrenceSuggestion`) y ofrece ir a ella; Descartar la oculta de forma idempotente (`dismissRecurrenceSuggestion`)

#### Scenario: El acceso al hub vive en el header de la pantalla

- **WHEN** el usuario está en la pestaña Movimientos
- **THEN** la afordancia para ir al hub de recurrencias está en el `PageHeader` de la pantalla
- **AND** ni el aviso ni el banner de sugerencia la duplican

#### Scenario: Una instancia compartida se confirma como gasto compartido

- **WHEN** el usuario confirma una instancia recurrente **compartida** (con hogar + split)
- **THEN** se crea un gasto compartido con el split heredado de la regla
- **AND** la instancia se muestra con su badge de compartida en la pantalla de por revisar

### Requirement: Las superficies de recurrencias nombran una regla con un orden único

El sistema SHALL derivar el nombre visible de una regla recurrente en este orden: **descripción** →
**subcategoría** → **categoría** → **etiqueta del tipo de movimiento**. El mismo orden SHALL aplicar
al nombre de una ocurrencia, leído de los valores propios de esa ocurrencia.

El alcance SHALL ser **las superficies de recurrencias** —el hub y sus tarjetas de lo que viene, la
pantalla «Vencimientos por revisar», la ficha de la regla y el banner de sugerencia, en web y en la
app nativa—, y todas SHALL derivar el nombre de **una misma decisión**, de modo que no puedan
divergir entre sí.

La descripción va primero porque es lo único que el usuario escribió sobre esa regla en particular.
La subcategoría va antes que la categoría porque es la que distingue: «Internet» y «Gas» dicen qué
es cada regla, mientras que las dos se llaman «Servicios» —tres reglas de servicios bajo el mismo
nombre son tres filas que hay que abrir para saber cuál es cuál—. La etiqueta del tipo va última:
no identifica nada, y por eso mismo nunca falta.

Un valor **en blanco** SHALL contar como ausente: una descripción de espacios no es un nombre y el
sistema SHALL seguir bajando por la lista en lugar de dibujar una fila sin texto.

Toda superficie que nombre una regla SHALL leer los valores **de la regla**, nunca los de una de sus
ocurrencias: la clasificación y la descripción de una ocurrencia son su propia foto, editable de a
una fila, de modo que leerlas haría que editar una pendiente renombre una frase que habla de la
regla, y que renombrar la regla no la cambie.

La **ficha de la regla** SHALL mostrar la subcategoría cuando la tenga, junto a la categoría: sin ese
dato el nombre que aparece arriba no tiene origen visible en la pantalla que lo explica.

Estas reglas SHALL aplicar por igual en web y en la app nativa.

**Los «Compromisos del próximo mes» del inicio quedan FUERA de ese alcance, y es una divergencia
conocida.** Esa lectura arma el nombre por su cuenta: respeta el mismo orden, pero toma el nombre
**guardado** de la categoría en lugar del traducido y no tiene última instancia. En inglés el hub
dice «Services» y el inicio sigue diciendo «Servicios» sobre la misma regla, y una transferencia sin
clasificación queda sin nombre. Cerrarla exige que esa lectura entregue la **clasificación** en vez
del texto ya armado, para que cada superficie lo resuelva con su propio catálogo; es trabajo propio y
hasta que se haga el sistema NO SHALL darse por cumplido en esa pantalla.

#### Scenario: Sin descripción, la subcategoría le gana a la categoría

- **WHEN** una regla sin descripción tiene categoría «Servicios» y subcategoría «Internet»
- **THEN** las superficies que la nombran la llaman «Internet»
- **AND** no la llaman «Servicios»

#### Scenario: La descripción le gana a la clasificación

- **WHEN** una regla con descripción «Fibra hogar» tiene subcategoría «Internet»
- **THEN** se la nombra «Fibra hogar»

#### Scenario: Sin descripción ni clasificación, queda la etiqueta del tipo

- **WHEN** una regla de transferencia no tiene descripción ni categoría ni subcategoría
- **THEN** se la nombra «Transferencia»

#### Scenario: Una fila por revisar nombra su ocurrencia, no la regla

- **WHEN** una regla llamada «Fibra hogar» tiene una ocurrencia sin resolver cuya descripción quedó en
  «Internet»
- **THEN** la fila de esa ocurrencia en «Vencimientos por revisar» muestra «Internet», que es lo que
  describe a esa ocurrencia
- **AND** la ficha de la regla y el hub la siguen llamando «Fibra hogar»

#### Scenario: La ficha muestra de dónde sale el nombre

- **WHEN** el usuario abre una regla sin descripción, con categoría «Servicios» y subcategoría «Internet»
- **THEN** la ficha muestra las dos, categoría y subcategoría

## REMOVED Requirements

### Requirement: El módulo Movimientos muestra los vencimientos por revisar separados del historial
**Reason**: Las filas dejan el bloque plegable de Inicio, Movimientos y el hub y pasan a una pantalla propia, y desaparece el aviso de regla trabada. La herramienta de specs no permite quitar escenarios de un requirement modificado, así que se reemplaza entero.
**Migration**: Reemplazado por «Los vencimientos por revisar viven en una pantalla propia, anunciada por un aviso». Sin migración de datos.

### Requirement: La app nativa muestra los pendientes recurrentes y la sugerencia en el feed
**Reason**: El feed nativo deja de mostrar el bloque plegable: muestra el aviso, y las filas viven en la pantalla nueva.
**Migration**: Reemplazado por «La app nativa muestra el aviso de vencimientos por revisar, su pantalla y la sugerencia en el feed». Sin migración de datos.

### Requirement: Una regla recurrente se nombra con un orden único en las superficies de recurrencias
**Reason**: Sale el escenario del aviso de regla trabada, porque ese aviso deja de existir, y el alcance pasa a nombrar la pantalla de por revisar en lugar del bloque. Las reglas de nombre no cambian.
**Migration**: Reemplazado por «Las superficies de recurrencias nombran una regla con un orden único», con el mismo orden de nombre. Sin migración de datos.
