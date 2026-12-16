## MODIFIED Requirements

### Requirement: El sistema materializa las ocurrencias vencidas sin depender de la navegación

El sistema SHALL materializar las ocurrencias vencidas de las reglas activas **en cualquier pantalla
de la aplicación**, y NO SHALL condicionarlo a que el usuario visite una ruta en particular. El
requisito aplica por igual a web y a la app nativa: hoy el feed nativo muestra las ocurrencias por
revisar pero no las materializa, lo que hace que dependan de haber abierto el hub.

La materialización SHALL ser idempotente y NO SHALL bloquear la lectura de la pantalla en la que
ocurre.

Un fallo de materialización NO SHALL anunciarse en el encabezado ni arriba de las pantallas: ahí
un aviso de error es ruido, porque la persona no puede hacer nada útil con él y el resto de la app
funciona. El encabezado sólo muestra lo que salió de una corrida que funcionó. El sistema SHALL
recordar el fallo y SHALL volver a intentar la materialización cuando la persona vuelve a la app
(la pestaña vuelve a estar a la vista en web; la app vuelve al frente en la nativa). Una corrida
que funcionó no se repite por volver a la app.

Consecuencia aceptada: hasta que una corrida salga bien, el encabezado se ve igual que el de alguien
sin vencimientos nuevos. Si la última corrida que funcionó dejó ocurrencias por crear, el aviso
«Encontramos N vencimientos anteriores para revisar» SHALL seguir visible aunque la corrida siguiente
falle, y su acción «Mostrar los siguientes» sirve de reintento.

#### Scenario: Entrar al inicio alcanza para que aparezca lo vencido

- **WHEN** el usuario abre la aplicación en el inicio, sin pasar por Actividad ni por el hub de
  recurrencias, y tiene una ocurrencia vencida
- **THEN** la ocurrencia queda materializada y visible

#### Scenario: Un fallo al actualizar no muestra ningún aviso

- **WHEN** la materialización de ocurrencias vencidas falla al abrir la app, en web o en la app nativa
- **THEN** ninguna pantalla muestra un aviso de error arriba de su contenido ni en el encabezado
- **AND** cuando la persona vuelve a la app, el sistema vuelve a intentar la materialización

#### Scenario: Una corrida que funcionó no se repite al volver

- **WHEN** la materialización salió bien y la persona sale de la app y vuelve
- **THEN** el sistema no vuelve a correrla por eso

#### Scenario: Una continuación que falla conserva el aviso de lo que falta

- **WHEN** la última corrida que funcionó dejó 120 vencimientos por crear y «Mostrar los siguientes» falla
- **THEN** sigue visible «Encontramos 120 vencimientos anteriores para revisar», sin ningún aviso de error
- **AND** tocar «Mostrar los siguientes» vuelve a intentarlo

#### Scenario: El feed nativo materializa igual que el web

- **WHEN** el usuario abre el feed de movimientos de la app nativa y tiene una ocurrencia vencida
- **THEN** la ocurrencia queda materializada, con el mismo resultado que en web

### Requirement: Lo que espera una respuesta vive en la pantalla «Por revisar», anunciada por un botón

El sistema SHALL reunir en una **pantalla propia, «Por revisar»** (`/activity/review`), todo lo que
espera una respuesta de la persona. La pantalla tiene tres secciones, siempre en este orden:

1. **Vencimientos**: las ocurrencias recurrentes sin resolver. Son lo que en el resto de las specs
   se llama «Vencimientos por revisar»; ese nombre designa ahora esta sección.
2. **Reintegros a confirmar**: los reintegros pendientes (ver la spec `reimbursements`).
3. **Sugerencias**: la sugerencia de recurrencia (ver la spec `recurring-rules`).

Las filas de vencimientos y sus acciones SHALL vivir **sólo** en esta pantalla, sin mezclarse con
las transacciones reales del historial. Una sección sin nada que mostrar NO SHALL renderizarse, ni
siquiera su título. Nada se pliega: cada sección muestra todas sus filas.

**El botón.** Actividad, el inicio de la aplicación y el hub de recurrencias SHALL mostrar el
**mismo botón «Por revisar»** en su encabezado, y tocarlo SHALL abrir la pantalla. El botón es el
único anuncio: ninguna de esas tres pantallas SHALL mostrar un aviso, un bloque o una línea sobre su
contenido para anunciar lo pendiente. Antes el inicio y el hub tenían un aviso de una línea, y
Actividad, bloques que aparecían tarde y empujaban la lista. Un solo botón, igual en las tres, hace
que la respuesta a «¿tengo algo pendiente?» se lea igual en cualquier lado.

- En escritorio, el botón SHALL ir a la izquierda de la acción principal del encabezado
  («Registrar movimiento», «Nuevo movimiento», «Nueva recurrencia»), con el ícono de reloj y un
  rótulo corto con la cantidad («3 por revisar»).
- En el celular —la web a ancho de teléfono y la app nativa—, en el header azul, como ícono de reloj
  con la cantidad en una insignia.

**El número** SHALL sumar las ocurrencias sin resolver —también las de fecha futura, como la que
deja desvincular, porque están en la lista y se pueden resolver— **más** los reintegros pendientes.
Las sugerencias NO SHALL sumar: son ideas de la app, y si encendieran el botón, el botón dejaría de
significar «tenés plata esperando una respuesta».

El botón SHALL tener como nombre accesible el total y su desglose («3 por revisar: 2 vencimientos y
1 reintegro»), omitiendo la parte que vale cero.

**El tono.** El botón SHALL presentarse **destacado** cuando al menos una ocurrencia sin resolver
tiene fecha de hoy o anterior, y **neutro** en cualquier otro caso. Los reintegros NO SHALL
destacarlo: un reintegro pendiente no tiene una fecha en la que debería haber llegado —sólo se
conoce la del consumo—, así que no hay forma honesta de decir que está atrasado. Lo que todavía no
llegó no es atraso.

**Sólo sugerencias.** Cuando no hay ocurrencias sin resolver ni reintegros pendientes pero sí una
sugerencia, el botón SHALL mostrarse **como ícono solo**, sin cantidad, sin rótulo y sin tono, con el
nombre accesible «1 sugerencia para revisar». Hay algo para mirar, pero nada urgente.

**Mientras se lee**, o cuando no hay nada pendiente ni sugerido, el botón NO SHALL mostrarse ni
reservar lugar. Como las acciones del encabezado se alinean a la derecha, que el botón aparezca o
no SHALL dejar quieto el resto de la pantalla.

**Una lectura fallida no se anuncia en el encabezado.** Si las ocurrencias sin resolver o los
reintegros pendientes no se pudieron leer y no hay una lectura anterior de los dos a la cual volver,
el botón NO SHALL mostrarse, igual que mientras se lee: el encabezado no muestra avisos de error.
Esto vale en las tres pantallas y en las dos plataformas. El botón NO SHALL mostrar un número que
sólo cuente la parte que sí se leyó —sería un total que parece completo y no lo es—, ni el ícono
solo de una sugerencia. El sistema SHALL volver a leer lo que falló cuando la persona vuelve a la
app, y el botón SHALL reaparecer con su número en cuanto una lectura sale bien. Si una lectura
anterior ya había traído datos y sólo falla la actualización, el botón SHALL seguir mostrando lo que
ya se había leído. La falla de la lectura de sugerencias NO SHALL afectar al botón: la sección de
sugerencias simplemente no se muestra.

Esto reemplaza el **estado de falla** que tenía el botón —el rótulo «No se pudo leer» en escritorio y
la insignia roja «!» en el celular—, que se leía como ruido. Consecuencia aceptada: mientras una
lectura falla, el encabezado se ve igual que el de alguien sin nada pendiente. La pantalla «Por
revisar» sí sigue diciendo, en el lugar de cada sección, qué no se pudo leer.

**La pantalla ante una falla.** Si una sección no se pudo leer, la pantalla SHALL decirlo en el
lugar de esa sección y SHALL ofrecer reintentar, mostrando igual las secciones que sí se leyeron.
La sección de sugerencias es la excepción: si falla, no se muestra.

**La sección Vencimientos.** Cada fila SHALL ofrecer las acciones que el requirement «Qué se puede
hacer sobre un vencimiento depende de su estado, no de la pantalla» fija para un vencimiento
existente y sin resolver: **Confirmar** —que es registrarlo: abre el formulario con importe, cuenta
y fecha—, **«Ya lo tengo cargado»** —vincularlo a un movimiento ya cargado, con la misma lista de
candidatos y la misma pregunta de conversión a compartido que el resto de la aplicación— y
**Omitir**. La pantalla NO SHALL ofrecer además «Ya lo pagué»: sería la misma acción que Confirmar
con otro nombre. Vincular desde la pantalla NO SHALL crear ningún movimiento ni mover ningún saldo,
y SHALL sacar la fila de la lista.

Cada fila SHALL indicar a qué vencimiento corresponde y su urgencia —vencido hace cuántos días, vence
hoy o vence en cuántos días—, y SHALL explicitar qué va a ocurrir al resolverla —qué movimiento se
crea, con qué fecha y en qué cuenta— antes de que el usuario confirme.

La sección NO SHALL nombrar reglas «trabadas» ni agregar una línea por regla con ocurrencias
acumuladas. Con muchas reglas atrasadas esas líneas se volvían un listado largo que repetía lo que la
lista ya muestra: cada ocurrencia, con su urgencia. El atraso queda a la vista por el botón destacado
y por la urgencia de cada fila.

Cuando la materialización de vencimientos vencidos todavía tiene ocurrencias por crear, la pantalla
SHALL decirlo **una sola vez**, y NO SHALL atribuirlo a ninguna regla. La materialización corre por
lotes acotados y continúa en corridas siguientes, así que la lista puede no estar completa todavía.
Lo que falta reconstruir es un único número de la corrida completa y no identifica reglas.

El lenguaje de la sección SHALL expresar que hay **vencimientos por revisar** y NO SHALL afirmar
deuda ni pago: una ocurrencia sin resolver puede corresponder a un pago que el usuario ya hizo y
todavía no registró, o a uno que no hizo. El sistema NO SHALL rotular el conjunto como dinero
adeudado, ni llamarlo "pagos" —lo que afirmaría que hubo pago, que es justamente lo que no sabe—.

**Después de actuar.** Después de que el usuario resuelve una fila de cualquier sección, la pantalla
SHALL mostrar un **aviso de éxito persistente y descartable**, sin temporizador, en la pantalla y no
en la fila. Cuando ya no quedan vencimientos ni reintegros, la pantalla NO SHALL vaciarse sin
explicación ni llevarlo a otra pantalla por su cuenta: SHALL mostrar que está todo al día y SHALL
ofrecer volver. Si queda una sugerencia, SHALL seguir visible debajo.

**Volver** SHALL llevar a la pantalla desde la que el usuario tocó el botón —inicio, Actividad o el
hub—. Si llegó a la pantalla sin pasar por el botón, SHALL llevar a Actividad, de la que la pantalla
cuelga. La dirección anterior de la pantalla, `/activity/recurring/review`, SHALL redirigir a la
nueva conservando de dónde venía el usuario.

Estas reglas SHALL aplicar por igual en web y en la app nativa.

#### Scenario: El botón está en las tres pantallas

- **WHEN** el usuario tiene dos ocurrencias sin resolver y un reintegro pendiente
- **THEN** el encabezado de Actividad, el del inicio y el del hub de recurrencias muestran el mismo botón con la cantidad 3
- **AND** tocarlo en cualquiera de las tres abre la pantalla «Por revisar»

#### Scenario: Ninguna pantalla anuncia lo pendiente sobre su contenido

- **WHEN** el usuario tiene ocurrencias sin resolver, reintegros pendientes y una sugerencia, y abre el inicio, Actividad o el hub
- **THEN** ninguna muestra un aviso, un bloque o un banner sobre su contenido
- **AND** el único anuncio es el botón del encabezado

#### Scenario: En escritorio el botón lleva rótulo, en el celular insignia

- **WHEN** el usuario tiene tres cosas por revisar y abre el inicio en escritorio
- **THEN** el botón, a la izquierda de «Nuevo movimiento», muestra el reloj y «3 por revisar»
- **AND** en la app nativa o en la web a ancho de teléfono, el header azul muestra el reloj con la insignia «3»

#### Scenario: El nombre accesible desglosa

- **WHEN** el usuario tiene dos ocurrencias sin resolver y un reintegro pendiente
- **THEN** el nombre accesible del botón es «3 por revisar: 2 vencimientos y 1 reintegro»
- **AND** con sólo dos reintegros, es «2 por revisar: 2 reintegros»

#### Scenario: Con un vencimiento que ya llegó, el botón se destaca

- **WHEN** una de las ocurrencias sin resolver tiene fecha anterior a hoy
- **THEN** el botón se muestra destacado

#### Scenario: Un reintegro solo no destaca el botón

- **WHEN** hoy es `2026-12-12`, no hay ocurrencias sin resolver y hay un reintegro pendiente de un consumo del `2026-11-02`
- **THEN** el botón muestra la cantidad 1 en tono neutro

#### Scenario: Con todo a futuro el botón es neutro

- **WHEN** hoy es `2026-10-07` y lo único pendiente es una ocurrencia desvinculada del `2026-11-23`
- **THEN** el botón se muestra neutro y su nombre accesible es «1 por revisar: 1 vencimiento»

#### Scenario: Las sugerencias no suman

- **WHEN** el usuario tiene un vencimiento sin resolver y una sugerencia de recurrencia
- **THEN** el botón muestra la cantidad 1
- **AND** la pantalla muestra la sección Sugerencias debajo de Vencimientos

#### Scenario: Con sólo una sugerencia, el botón es un ícono solo

- **WHEN** el usuario no tiene ocurrencias sin resolver ni reintegros pendientes, y sí una sugerencia
- **THEN** el botón aparece en las tres pantallas como el ícono de reloj, sin cantidad, sin rótulo y sin tono
- **AND** su nombre accesible es «1 sugerencia para revisar»
- **AND** tocarlo abre la pantalla, que muestra sólo la sección Sugerencias

#### Scenario: Sin nada pendiente no hay botón

- **WHEN** el usuario no tiene ocurrencias sin resolver, reintegros pendientes ni sugerencias
- **THEN** ni Actividad, ni el inicio, ni el hub muestran el botón ni un espacio en su lugar

#### Scenario: Mientras se lee, nada se mueve

- **WHEN** el usuario abre Actividad y la lectura de lo pendiente todavía no terminó
- **THEN** el encabezado no muestra el botón ni un espacio reservado para él
- **AND** cuando la lectura termina, con o sin nada pendiente, la barra de filtros y el listado siguen exactamente donde estaban

#### Scenario: Una lectura fallida oculta el botón

- **WHEN** la lectura de los reintegros pendientes falla, no hay datos anteriores, y la de vencimientos trajo dos
- **THEN** ni Actividad, ni el inicio, ni el hub muestran el botón: ni la cantidad 2, ni un «!», ni un espacio en su lugar
- **AND** si la persona abre `/activity/review` igual, la pantalla muestra la sección Vencimientos con sus dos filas y, en el lugar de Reintegros a confirmar, que no se pudieron leer y la opción de reintentar

#### Scenario: Al recuperarse la lectura, el botón vuelve

- **WHEN** la lectura de los reintegros había fallado y el botón no se mostraba
- **AND** la persona vuelve a la app y la lectura sale bien, con un reintegro pendiente y dos vencimientos
- **THEN** el botón vuelve a mostrarse con la cantidad 3

#### Scenario: Una actualización fallida conserva lo que ya se leyó

- **WHEN** el botón mostraba 3 y una actualización posterior de los vencimientos falla
- **THEN** el botón sigue mostrando 3

#### Scenario: La falla de las sugerencias no se nota en el botón

- **WHEN** la lectura de sugerencias falla y hay un vencimiento sin resolver
- **THEN** el botón muestra la cantidad 1 en su tono normal
- **AND** la pantalla no muestra la sección Sugerencias

#### Scenario: Las secciones van en orden fijo y una vacía no se muestra

- **WHEN** el usuario tiene un reintegro pendiente y una sugerencia, y ninguna ocurrencia sin resolver
- **THEN** la pantalla muestra «Reintegros a confirmar» y debajo «Sugerencias»
- **AND** no muestra el título «Vencimientos» ni un estado vacío en su lugar

#### Scenario: La sección Vencimientos lista todo sin plegar

- **WHEN** el usuario abre la pantalla con siete ocurrencias sin resolver
- **THEN** la sección Vencimientos muestra las siete filas, cada una con su urgencia y lo que va a crear al resolverla
- **AND** no hay nada que desplegar para verlas

#### Scenario: Volver lleva a donde estaba

- **WHEN** el usuario toca el botón desde el inicio y después toca volver en la pantalla
- **THEN** vuelve al inicio

#### Scenario: Sin botón de origen, volver lleva a Actividad

- **WHEN** el usuario abre `/activity/review` directamente y toca volver
- **THEN** llega a Actividad

#### Scenario: La dirección anterior redirige

- **WHEN** el usuario abre `/activity/recurring/review?from=hub`
- **THEN** llega a `/activity/review` y volver lo lleva al hub

#### Scenario: Resolver lo último deja la pantalla al día

- **WHEN** el usuario confirma la última ocurrencia sin resolver y no hay reintegros pendientes, pero sí una sugerencia
- **THEN** la pantalla sigue abierta, con el aviso de éxito y la indicación de que está todo al día
- **AND** ofrece volver
- **AND** la sugerencia sigue visible debajo
- **AND** al volver, el encabezado de origen muestra el botón como ícono solo

#### Scenario: Muchas ocurrencias de una regla no generan una línea propia

- **WHEN** hoy es `2026-09-15` y una regla tiene veintisiete ocurrencias sin resolver, la más vieja del `2026-06-10`
- **THEN** la sección Vencimientos muestra las veintisiete filas, cada una con su urgencia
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
- **THEN** ese vencimiento aparece en la sección Vencimientos, con fecha futura, y cuenta en el botón
- **AND** «Ya lo tengo cargado» en esa fila permite vincularle otro movimiento

#### Scenario: La pantalla no ofrece «Ya lo pagué»

- **WHEN** el usuario mira una fila de la sección Vencimientos
- **THEN** ve Confirmar, «Ya lo tengo cargado» y Omitir
- **AND** no ve «Ya lo pagué», porque Confirmar es esa misma acción

#### Scenario: El lenguaje no afirma deuda

- **WHEN** la sección Vencimientos lista tres ocurrencias sin resolver de una misma regla
- **THEN** la pantalla las presenta como vencimientos por revisar
- **AND** no afirma que el usuario debe esa suma
- **AND** no afirma que esos pagos ya ocurrieron

#### Scenario: Movimiento confirmado aparece en historial

- **WHEN** el usuario confirma una instancia recurrente
- **THEN** se crea una transaccion real
- **AND** el movimiento aparece en el historial global segun su fecha contable

### Requirement: La app nativa muestra el botón y la pantalla «Por revisar»

El inicio, el feed de Actividad y el hub de recurrencias nativos SHALL mostrar en su header el
**botón «Por revisar»** que define el requirement «Lo que espera una respuesta vive en la pantalla
«Por revisar», anunciada por un botón», y tocarlo SHALL abrir la pantalla nativa «Por revisar», en
la misma ruta que en web (`/activity/review`). La ruta nativa anterior
(`/activity/recurring/review`) SHALL redirigir a la nueva. La pantalla es un thin consumer de
`@grana/recurrences` y de `@grana/transactions`.

Por cada instancia pendiente de la sección Vencimientos, la pantalla SHALL ofrecer **Confirmar**,
**«Ya lo tengo cargado»** y **Omitir**, con paridad con web. «Ya lo tengo cargado» SHALL abrir la
misma hoja de candidatos que usan el hub y el detalle de la regla, con la misma pregunta de
conversión a compartido, y al vincular SHALL invalidar lo mismo que vincular desde esas pantallas.
Confirmar SHALL invocar `confirmRecurrenceInstance` (materializa el movimiento real vía los thin
creates compartidos), invalidando el botón, la pantalla y el hub. Omitir SHALL invocar
`skipRecurrenceInstance`. En esta slice, confirmar SHALL usar el **snapshot** de la instancia (sin
edición inline de monto, fecha o descripción). Las instancias **compartidas** SHALL mostrarse con su
badge y, al confirmarse, crear el gasto compartido con su split (paridad con `shared-recurrences`).
El **warning de saldo negativo** al confirmar queda **diferido** (nicety read-only que requiere el
read de saldos por cuenta). Su ausencia no bloquea el confirmar.

La sección **Reintegros a confirmar** SHALL comportarse como dice «La app nativa muestra los
reintegros pendientes accionables en «Por revisar»» (spec `reimbursements`). La sección
**Sugerencias** SHALL mostrar la sugerencia que `getTopRecurrenceSuggestion` detecta, con **Crear
recurrencia** (crea la regla vía `acceptRecurrenceSuggestion`) y **Descartar**
(`dismissRecurrenceSuggestion`, idempotente por fingerprint), y SHALL ofrecer ir a la regla recién
creada. El feed de Actividad NO SHALL mostrar el banner de sugerencia.

**Presentación.** El botón y la pantalla SHALL componer los primitivos del design system nativo y
SHALL expresar sus colores con los tokens de `@grana/ui-tokens`. El botón destacado SHALL ser
**dorado** (`warning`, `warning-bg`); el neutro SHALL usar slate. El botón no tiene estado de
falla: una lectura fallida lo oculta, como en web. Los títulos de sección SHALL distinguirse con el mismo criterio: dorado para Vencimientos,
slate para Reintegros a confirmar y neutro para Sugerencias. NO SHALL copiarse el hex literal que
la implementación web escribe inline. El botón SHALL tener un área táctil de al menos 44px aunque su
ícono sea más chico.

**Feedback después de actuar.** Confirmar, omitir, vincular, confirmar o cancelar un reintegro, y
crear o descartar una sugerencia SHALL dejar en la pantalla un **aviso de éxito persistente y
descartable**, con la copy de esa acción y una acción de cierre. El aviso NO SHALL autodescartarse
por temporizador: es lo único que explica por qué una fila desapareció, así que no puede irse antes
de que el usuario lo mire. El aviso SHALL vivir en la **pantalla** y no en la fila, porque un aviso
montado en la fila se desmontaría con ella. Sin vencimientos ni reintegros, la pantalla SHALL mostrar
que está todo al día y ofrecer volver.

Los copies SHALL leerse del catálogo compartido `@grana/i18n-messages`.

La afordancia de navegación al **hub de recurrencias** SHALL vivir en la barra de filtros de la
pantalla de Actividad (el ícono Recurrencias), y NO SHALL duplicarse en el botón «Por revisar»: el
botón lleva a la pantalla «Por revisar», no al hub.

#### Scenario: Tocar el botón abre la pantalla nativa

- **WHEN** el usuario tiene algo por revisar y toca el botón en el header del inicio, de Actividad o del hub
- **THEN** se abre la pantalla nativa «Por revisar» con sus secciones

#### Scenario: El hub nativo muestra el botón

- **WHEN** el usuario abre el hub de recurrencias en la app nativa y tiene ocurrencias sin resolver
- **THEN** el header del hub muestra el botón «Por revisar», igual que en web
- **AND** el hub no muestra ningún aviso arriba de su contenido

#### Scenario: Confirmar una instancia pendiente desde la pantalla

- **WHEN** el usuario toca Confirmar en una instancia recurrente pendiente
- **THEN** se crea el movimiento real (vía `confirmRecurrenceInstance`), la instancia queda confirmada, y el botón, la pantalla y el hub se invalidan
- **AND** confirmar usa el snapshot de la instancia (sin edición inline en esta slice)

#### Scenario: Omitir una instancia pendiente

- **WHEN** el usuario toca Omitir en una instancia pendiente
- **THEN** la instancia queda `skipped` (sin crear movimiento) y la regla avanza su cursor para no re-proponer esa fecha

#### Scenario: Una lectura fallida no muestra «!» en la app nativa

- **WHEN** la lectura de los vencimientos falla al abrir la app nativa y no hay datos anteriores
- **THEN** el header no muestra el botón ni una insignia «!»
- **AND** cuando la app vuelve al frente y la lectura sale bien, el botón aparece con su número

#### Scenario: El botón usa los tokens del design system

- **WHEN** el botón se muestra destacado
- **THEN** su acento dorado sale de los tokens (`warning`, `warning-bg`), no de un hex literal

#### Scenario: Actuar deja un aviso de éxito descartable

- **WHEN** el usuario confirma u omite una instancia con éxito y todavía quedan otras pendientes
- **THEN** la pantalla muestra un aviso con la copy de la acción y un control de cierre
- **AND** el aviso sigue visible hasta que el usuario lo cierra o vuelve a actuar, sin autodescartarse por temporizador

#### Scenario: Vaciar la pantalla actuando muestra "todo al día"

- **WHEN** el usuario confirma (u omite) la última instancia pendiente y no hay reintegros pendientes
- **THEN** la pantalla sigue abierta, con su aviso de éxito y la indicación de que está todo al día
- **AND** ofrece volver a la pantalla de origen

#### Scenario: Sin nada pendiente no hay botón ni aviso

- **WHEN** el usuario abre la pestaña Actividad sin instancias pendientes, reintegros pendientes ni sugerencias
- **THEN** el header no muestra el botón y el feed no muestra ningún aviso (nada ocupa espacio ni muestra un empty-state)

#### Scenario: Crear o descartar una sugerencia

- **WHEN** la pantalla muestra una sugerencia de recurrencia
- **THEN** Crear recurrencia crea la regla (`acceptRecurrenceSuggestion`) y ofrece ir a ella; Descartar la oculta de forma idempotente (`dismissRecurrenceSuggestion`)
- **AND** el feed de Actividad no muestra ningún banner de sugerencia

#### Scenario: El acceso al hub vive en la barra de filtros

- **WHEN** el usuario está en la pestaña Actividad
- **THEN** la afordancia para ir al hub de recurrencias es el ícono Recurrencias de la barra de filtros
- **AND** el botón «Por revisar» no la duplica

#### Scenario: Una instancia compartida se confirma como gasto compartido

- **WHEN** el usuario confirma una instancia recurrente **compartida** (con hogar + split)
- **THEN** se crea un gasto compartido con el split heredado de la regla
- **AND** la instancia se muestra con su badge de compartida en la sección Vencimientos
