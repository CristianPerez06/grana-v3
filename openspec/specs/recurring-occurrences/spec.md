# recurring-occurrences Specification

## Purpose
Define el vencimiento de una regla recurrente: cómo se genera y se identifica, y cómo se resuelve —confirmar, omitir, editar, vincular un movimiento ya cargado, desvincular, deshacer un pago—, incluida la pantalla «Vencimientos por revisar» y su aviso en web y nativo.

## Requirements

### Requirement: Las instancias recurrentes pendientes no son transacciones reales

El sistema SHALL representar las ocurrencias pendientes de una regla recurrente en una entidad separada de `transactions`. Una instancia pendiente SHALL ser una propuesta editable y revisable por el usuario. Mientras este pendiente, SHALL NOT impactar saldos, resumenes de tarjeta, listados contables de cuenta ni `period_payments`.

El sistema SHALL NOT usar `transactions.status` para expresar pendiente/confirmado/omitido de recurrencias. `transactions.status` SHALL permanecer reservado para el estado de consumos de tarjeta frente al resumen (`pending`/`paid`).

#### Scenario: Instancia pendiente no impacta saldo

- **WHEN** se genera una instancia pendiente de gasto cash/bank por `$10.000 ARS`
- **THEN** no se inserta ninguna fila en `transactions`
- **AND** el saldo de la cuenta no cambia

#### Scenario: Instancia pendiente de tarjeta no aparece en resumen

- **WHEN** se genera una instancia pendiente de consumo recurrente de tarjeta
- **THEN** no se inserta ninguna fila con `card_period_id`
- **AND** el resumen de la tarjeta no cambia hasta que el usuario confirme

#### Scenario: Estado de recurrencia no usa `transactions.status`

- **WHEN** una instancia recurrente esta pendiente, confirmada u omitida
- **THEN** ese estado vive en la entidad de instancia recurrente
- **AND** ninguna migracion agrega valores como `posted` o `recurrence_pending` a `transactions.status`

---

### Requirement: El usuario puede confirmar una instancia recurrente

El sistema SHALL permitir registrar el pago de una ocurrencia recurrente. Al registrarlo, el sistema
SHALL crear una transacción real usando el mismo contrato de creación que usa un movimiento manual
del mismo tipo, y la ocurrencia SHALL quedar vinculada a la transacción creada.

**REGISTRAR NO ESPERA AL VENCIMIENTO.** El sistema SHALL permitir registrar el pago de un vencimiento
**cuya fecha todavía no llegó**, sin exigir que la ocurrencia ya esté materializada. Quien paga el
alquiler el 3 no tiene por qué esperar al 23 para decirlo, y la alternativa que hoy le queda —cargar
el gasto a mano— produce exactamente el duplicado que el vencimiento del 23 va a proponerle después.

Al registrarse de forma anticipada, el vencimiento SHALL quedar resuelto **bajo su propia identidad**
—la fecha en que vencía, no la del pago—, de modo que el generador reconozca esa fecha como cubierta
cuando llegue y NO la vuelva a producir. La resolución anticipada SHALL dejar el mismo estado que
habría dejado resolverla el día del vencimiento: el sistema NO SHALL crear una ocurrencia pendiente
fechada en el futuro como paso intermedio, porque una ocurrencia pendiente con fecha futura aparecería
en el bloque de vencimientos por revisar anunciando como pendiente algo que el usuario acaba de pagar.

Registrar de forma anticipada NO SHALL mover el calendario de la regla: el vencimiento siguiente
SHALL ser el que el calendario ya preveía. El ritmo pertenece a la obligación, no a la fecha en que
el usuario eligió pagarla.

**En AMBAS plataformas**, el usuario SHALL poder ajustar **fecha de pago, importe y cuenta** al
registrar, y SHALL recibir la advertencia correspondiente si la cuenta quedara en negativo. La regla
propone los tres valores; ninguno queda fijo.

Esto corrige una divergencia que el spec fijaba antes —en nativo el registro usaba los valores de la
regla sin edición— y que el QA encontró de entrada. No era una divergencia forzada por la
plataforma, que es la única clase que las convenciones del repo admiten: el sistema operativo no
obliga a nada acá. Y el costo caía sobre el caso más común, porque **pagar antes suele venir con
otro importe**: el usuario registraba un número que sabía equivocado y después iba a corregirlo a
Actividad, además de perderse el aviso de saldo negativo. Lo único que SHALL diferir es el
envase: web lo muestra en la fila del vencimiento y nativo en una hoja, porque en un teléfono el
formulario no entra al lado de la fila.

Cualquiera sea la plataforma y el valor con que se registre: la fecha SHALL ser la del movimiento y NO
SHALL sobrescribir el vencimiento de la ocurrencia, que se conserva. La cuenta SHALL ser un override
de esa ocurrencia y NO SHALL redefinir la cuenta de la regla. El importe SHALL comportarse igual:
afecta solo a esa ocurrencia y NO SHALL reescribir el de la regla.

Registrar un pago NO SHALL avanzar el cursor de generación de la regla: la ocurrencia queda resuelta
por su propia identidad, de modo que registrar pagos en cualquier orden es seguro.

Lo que SHALL estar disponible por igual en web y en la app nativa es la **materialización** del
atraso y el **bloque de vencimientos por revisar**: que una ocurrencia exista, se vea y se pueda
resolver NO SHALL depender de la plataforma.

**LA ACCIÓN SE NOMBRA POR LO QUE LA REGLA MUEVE.** Las dos salidas se ofrecen sobre reglas de gasto,
de ingreso y de transferencia, así que el rótulo del botón y el acuse que lo sigue SHALL depender del
tipo de movimiento de la regla: un gasto se **paga**, un ingreso se **cobra** y una transferencia se
**hace**. Un rótulo único escrito para gastos le afirma al usuario que le pagó a su propio sueldo.
La elección SHALL vivir en un solo lugar compartido por las dos plataformas —son tres superficies las
que la hacen, y tres copias de la misma tabla divergen—, y un tipo que la tabla no contemple SHALL
caer en el rótulo de gasto antes que dejar una clave de traducción a la vista.

#### Scenario: La acción se nombra según el tipo de la regla

- **WHEN** el usuario mira una regla de ingreso con un vencimiento que todavía no llegó
- **THEN** la acción de registrarlo dice «Ya lo cobré», no «Ya lo pagué»
- **AND** al confirmarla, el acuse dice que se registró un cobro
- **AND** sobre una regla de transferencia las dos dicen que se hizo, no que se pagó

#### Scenario: Registrar un pago antes de que el vencimiento llegue

- **WHEN** hoy es el `2026-09-03`, una regla mensual vence el `2026-09-23` y esa ocurrencia todavía no
  está materializada, y el usuario registra su pago con fecha de hoy
- **THEN** se crea un movimiento fechado el `2026-09-03`
- **AND** la ocurrencia del `2026-09-23` queda resuelta conservando el `2026-09-23` como vencimiento
- **AND** en ningún momento queda una ocurrencia pendiente en el bloque de vencimientos por revisar

#### Scenario: Un vencimiento pagado antes no se vuelve a proponer al llegar su fecha

- **WHEN** el usuario registró el `2026-09-03` el pago del vencimiento del `2026-09-23`, y llega el
  `2026-09-23`
- **THEN** el generador NO produce una ocurrencia para el `2026-09-23`
- **AND** el bloque de vencimientos por revisar no muestra nada de esa regla por esa fecha

#### Scenario: Pagar antes no adelanta el vencimiento siguiente

- **WHEN** el usuario registra el `2026-09-03` el pago del vencimiento del `2026-09-23` de una regla
  mensual
- **THEN** el próximo vencimiento de la regla sigue siendo el `2026-10-23`
- **AND** NO es el `2026-10-03`

#### Scenario: Registrar un pago con otra fecha conserva el vencimiento (web)

- **WHEN** el usuario registra el pago de la ocurrencia que vencía el `2026-06-23`, con fecha
  `2026-09-03`
- **THEN** se crea un movimiento fechado el `2026-09-03`
- **AND** la ocurrencia conserva el `2026-06-23` como vencimiento

#### Scenario: Registrar un importe distinto no reescribe la regla (web)

- **WHEN** el usuario registra el pago de una ocurrencia con un importe distinto al de la regla
- **THEN** el movimiento se crea con el importe que el usuario indicó
- **AND** el importe de la regla no cambia

#### Scenario: Confirmar consumo recurrente de tarjeta

- **WHEN** el usuario registra el pago de una ocurrencia de gasto recurrente en tarjeta de crédito
- **THEN** el sistema crea un consumo de tarjeta con `status='pending'`, `card_period_id` y `due_date`
- **AND** NO exige cotización aunque la moneda sea USD: la conversión se resuelve al pagar el resumen,
  con la cotización de ese día
- **AND** el saldo cash/bank no cambia

#### Scenario: Confirmar consumo de tarjeta en periodo pagado falla

- **WHEN** una ocurrencia recurrente de tarjeta tiene fecha dentro de un periodo ya pagado
- **THEN** el registro falla con error explicativo
- **AND** no se crea ninguna transaccion
- **AND** la ocurrencia permanece sin resolver para que el usuario edite la fecha u omita

#### Scenario: Confirmar gasto cash/bank recurrente

- **WHEN** el usuario confirma una instancia de gasto recurrente en cuenta cash o bank
- **THEN** el sistema crea una transaccion `type='expense'` con `status=NULL`
- **AND** el saldo de esa cuenta baja segun las reglas existentes

#### Scenario: Confirmar transferencia recurrente

- **WHEN** el usuario confirma una instancia de transferencia recurrente
- **THEN** el sistema crea una transaccion `type='transfer'`
- **AND** el saldo de la cuenta origen baja y el de la cuenta destino sube

### Requirement: El usuario puede omitir una instancia recurrente

El sistema SHALL permitir omitir una ocurrencia recurrente. Omitir SHALL resolverla sin crear
transacción y sin modificar saldos ni resúmenes, y SHALL significar que **ese período no
corresponde** — no que hubo un error de carga.

Omitir SHALL ser una operación distinta de **deshacer la resolución** de una ocurrencia: deshacer
devuelve la ocurrencia al estado *sin resolver*, nunca a omitida, porque eso afirmaría que el período
no correspondía cuando el usuario solo se equivocó. El sistema SHALL registrar **cómo** se resolvió
cada ocurrencia, que es el dato del que depende esa distinción.

Omitir una ocurrencia NO SHALL impedir que se materialicen ni se resuelvan las siguientes.

#### Scenario: Omitir no crea movimiento

- **WHEN** el usuario omite una ocurrencia sin resolver
- **THEN** la ocurrencia queda omitida
- **AND** no se inserta ninguna fila en `transactions`

#### Scenario: Omitir gasto recurrente

- **WHEN** el usuario omite una instancia pendiente
- **THEN** la ocurrencia queda marcada como omitida, conservando su vencimiento
- **AND** no se inserta ninguna fila en `transactions`

### Requirement: El usuario puede editar una instancia antes de confirmarla

El sistema SHALL permitir editar los campos mutables de una instancia recurrente pendiente antes de confirmarla. Los cambios de fecha, descripcion, categoria, subcategoria, **cuenta** y **monto** SHALL aplicar a la instancia puntual y NO SHALL propagarse a la regla recurrente. El monto se propagaba antes, mientras una regla sólo podía tener una ocurrencia pendiente. Con varias ocurrencias resolubles en cualquier orden, resolver junio, julio y agosto con montos distintos dejaría en la regla el último que se escribió: un resultado que depende del orden de ejecución. Cambiar el monto de la regla es una acción aparte y explícita: editar la regla.

El cambio de **cuenta** SHALL ser un override de la instancia puntual y NO SHALL propagarse a la regla recurrente: las instancias futuras se siguen generando con la cuenta de la regla. Usar otro medio de pago una vez no redefine el medio por defecto.

La confirmación SHALL registrar la transacción real en la cuenta efectiva de la instancia, y SHALL derivar el tipo de movimiento resultante del tipo de esa cuenta: una cuenta de crédito produce un consumo de tarjeta (con su asignación de período), una cuenta cash/bank produce un movimiento on-ledger. La instancia confirmada SHALL conservar la cuenta con la que se confirmó, no la de la regla.

Una cuenta SHALL ser elegible para una instancia solo si pertenece al usuario, está activa, tiene **activa la moneda de la instancia** y es compatible con el tipo funcional de la regla: los ingresos y el origen de una transferencia NO SHALL admitir cuentas de crédito, y el origen de una transferencia NO SHALL ser su cuenta destino. El sistema SHALL revalidar la elegibilidad al confirmar, no solo al ofrecer las opciones.

Cuando la cuenta de la regla está archivada, el sistema SHALL permitir resolver la instancia eligiendo otra cuenta elegible, sin exigir editar la regla previamente.

#### Scenario: Editar fecha de consumo recurrente de tarjeta

- **WHEN** el usuario cambia la fecha de una instancia pendiente de tarjeta
- **THEN** la confirmacion usa la nueva fecha para asignar el `card_period_id`

#### Scenario: Editar el monto no cambia la regla

- **WHEN** el usuario confirma una instancia de una regla de $500 cambiando el monto a $620
- **THEN** la instancia se confirma con $620
- **AND** la regla sigue siendo de $500, y las siguientes instancias se generan con $500

#### Scenario: Editar la cuenta no cambia la regla

- **WHEN** el usuario confirma una instancia de una regla de gasto en la cuenta "Santander" eligiendo la cuenta "Efectivo"
- **THEN** el movimiento real se registra en "Efectivo"
- **AND** la regla recurrente sigue teniendo "Santander" como cuenta
- **AND** la próxima instancia generada se propone en "Santander"

#### Scenario: Cambiar de cuenta a tarjeta convierte la confirmación en consumo de tarjeta

- **WHEN** el usuario confirma una instancia de gasto de una regla en cuenta bancaria eligiendo una tarjeta de crédito
- **THEN** el movimiento se registra como consumo de esa tarjeta, con `card_period_id` asignado por la fecha de la instancia
- **AND** el `disponible` de las cuentas no cambia (la tarjeta es off-ledger)

#### Scenario: Solo se ofrecen cuentas con la moneda de la instancia activa

- **WHEN** el usuario abre el selector de cuenta de una instancia en USD
- **THEN** el selector lista únicamente cuentas activas con USD activo
- **AND** confirmar con una cuenta sin esa moneda activa es rechazado con un mensaje explicativo

#### Scenario: Una instancia de ingreso no admite tarjeta de crédito

- **WHEN** el usuario abre el selector de cuenta de una instancia de ingreso
- **THEN** el selector no ofrece cuentas de crédito

#### Scenario: Confirmar una instancia cuya regla apunta a una cuenta archivada

- **WHEN** la cuenta de la regla está archivada y el usuario elige otra cuenta elegible en la instancia pendiente
- **THEN** la confirmación se registra en la cuenta elegida
- **AND** no se le exige editar la regla antes de confirmar

#### Scenario: La instancia confirmada conserva la cuenta usada

- **WHEN** el usuario confirma una instancia eligiendo una cuenta distinta a la de la regla
- **THEN** el historial de instancias de la regla muestra esa instancia con la cuenta con la que se confirmó

---

### Requirement: El sistema genera todas las ocurrencias vencidas de una regla

El sistema SHALL materializar **todas** las ocurrencias vencidas de una regla activa, y NO SHALL
detenerse porque exista otra ocurrencia sin resolver. Una ocurrencia sin resolver NO SHALL impedir
que se materialicen las posteriores.

Las ocurrencias SHALL materializarse en orden de calendario. El sistema PUEDE materializarlas por
tandas cuando el atraso es grande, siempre que la **ocurrencia vigente** —la más reciente ya
vencida— quede materializada en la primera tanda: un corte que dejara afuera lo que vence hoy
reproduciría el defecto que este requirement elimina. Ninguna ocurrencia SHALL quedar fuera del
alcance del sistema por efecto de una tanda o de un tope de presentación.

El sistema SHALL materializar las ocurrencias vencidas dentro de un **horizonte de 12 meses hacia
atrás, inclusive**, calculado con la **fecha financiera argentina**. El horizonte SHALL aplicar
únicamente a la **reconstrucción automática**: el usuario SHALL poder registrar a mano un pago más
viejo en cualquier momento.

Las ocurrencias anteriores al horizonte NO SHALL materializarse. El sistema NO SHALL afirmar que el
período tiene información incompleta: esos pagos pueden haberse registrado a mano en su momento.

El horizonte NO acota por sí solo el volumen —doce meses de una regla diaria son unas 365
ocurrencias—, así que la materialización SHALL hacerse por **tandas acotadas**: abrir una pantalla NO
SHALL disparar cientos de escrituras, y la tanda SHALL completarse a lo largo de sucesivas aperturas,
con la ocurrencia vigente siempre en la primera.

Mientras queden ocurrencias por reconstruir, el sistema SHALL indicarlo **y SHALL ofrecer continuar
la reconstrucción sin cerrar la aplicación**. Sin el aviso, una lista que crece sola entre visitas es
indistinguible de un error; sin la acción, un atraso grande obligaría al usuario a abrir y cerrar la
app tantas veces como tandas queden, que no es una tarea que se le pueda pedir.

Una ocurrencia materializada por este mecanismo SHALL ser un **elemento por revisar**, no un
movimiento: NO SHALL impactar saldos, ni el gasto del mes, ni resúmenes de tarjeta hasta que el
usuario la resuelva.

Cuando el cronograma de una regla se edita, el cambio SHALL regir **desde una fecha de vigencia** y
NO SHALL reinterpretar las ocurrencias anteriores a ella. Sin esa regla, el sistema leería la
diferencia entre el cronograma nuevo y el historial viejo como huecos, y materializaría vencimientos
que nunca correspondieron.

La fecha de cada ocurrencia SHALL ser la que corresponde por cronograma, nunca la fecha actual.

#### Scenario: Usuario vuelve después de varios meses

- **WHEN** el usuario abre la app después de varios períodos sin resolver una regla mensual
- **THEN** el sistema materializa las ocurrencias vencidas de esos períodos, cada una con su propia
  fecha de vencimiento
- **AND** el usuario puede resolver cualquiera de ellas por separado, en el orden que quiera

#### Scenario: Una ocurrencia sin resolver no bloquea la siguiente

- **WHEN** una regla mensual tiene la ocurrencia de junio sin resolver y llega el vencimiento de julio
- **THEN** la ocurrencia de julio se materializa igual
- **AND** el usuario puede resolver la de julio sin haber tocado la de junio

#### Scenario: Un atraso largo no deja afuera lo que vence hoy

- **WHEN** una regla diaria acumula noventa ocurrencias sin resolver
- **THEN** la ocurrencia vigente queda materializada
- **AND** las anteriores dentro del horizonte siguen siendo accesibles y resolubles

#### Scenario: Más allá del horizonte no se reconstruye

- **WHEN** una regla mensual arrancó hace tres años y nunca se resolvió ninguna ocurrencia
- **THEN** se materializan las ocurrencias de los últimos 12 meses
- **AND** no se materializa ninguna anterior
- **AND** no se afirma que esos meses tengan información incompleta
- **AND** ningún saldo cambia por esa materialización

#### Scenario: Un atraso voluminoso no se materializa de una sola vez

- **WHEN** una regla diaria acumula un año de ocurrencias sin resolver y el usuario abre la app
- **THEN** la ocurrencia vigente queda materializada
- **AND** la pantalla no queda bloqueada esperando cientos de escrituras
- **AND** las restantes se completan en sucesivas aperturas
- **AND** mientras queden pendientes de reconstruir, la app lo indica en vez de aparentar que terminó

#### Scenario: El usuario puede continuar la reconstrucción sin salir

- **WHEN** quedan ocurrencias por reconstruir después de la primera tanda
- **THEN** la app ofrece continuar la reconstrucción
- **AND** al usarla se procesa otra tanda sin cerrar ni volver a abrir la aplicación

#### Scenario: Cambiar la frecuencia no fabrica vencimientos anteriores

- **WHEN** una regla mensual con seis meses de historial resuelto se edita a quincenal
- **THEN** no se materializa ninguna ocurrencia con fecha anterior a la vigencia del cambio
- **AND** las ocurrencias ya resueltas conservan su vencimiento original

### Requirement: Cada ocurrencia recurrente tiene una identidad estable

El sistema SHALL identificar cada ocurrencia de una regla recurrente por su **vencimiento**
(`due_date`), derivado del cronograma de la regla y NO de ninguna fecha que el usuario elija al
resolverla. Esa identidad SHALL ser única por regla y SHALL estar protegida en **todos** los estados
de la ocurrencia —pendiente, resuelta con pago, u omitida—, de modo que una ocurrencia ya resuelta no
pueda volver a materializarse.

**Excepción histórica.** Las ocurrencias resueltas **antes** de que el sistema distinguiera el
vencimiento de la fecha de pago no tienen vencimiento recuperable: el dato fue sobrescrito y no
quedó registrado en ningún lado. Para ellas el sistema SHALL declarar el vencimiento **desconocido**
en vez de aproximarlo, y una ocurrencia con vencimiento desconocido NO SHALL participar de la
identidad ni impedir que se materialice el vencimiento verdadero que le corresponda a esa fecha —
una fecha incierta ocupando una identidad real volvería a bloquear la ocurrencia legítima. El
sistema SHALL permitir corregir un vencimiento desconocido a uno exacto; hecho eso, pasa a ser
inmutable como cualquier otro.

Una vez establecido, un vencimiento exacto SHALL ser inmutable: NO SHALL poder moverse a otra fecha
ni volver a desconocido.

Esa inmutabilidad SHALL sobrevivir al retiro de la columna legada de compatibilidad. Hoy la sostiene
el mismo guard de base que deriva esa columna, así que la entrega que la retire NO SHALL eliminar el
guard entero —eso reabriría el agujero que este change cierra—: SHALL quitar únicamente sus ramas de
compatibilidad, o reemplazarlo por un guard con nombre propio que conserve la regla.

El sistema SHALL distinguir cuatro instantes que hoy se pisan entre sí, y ninguno SHALL derivarse de
otro:

- **vencimiento** (`due_date`) — cuándo tocaba, fijado por el calendario de la regla, inmutable;
- **fecha de pago** (`transactions.date`) — cuándo salió la plata, elegida por el usuario;
- **fecha de carga** (`transactions.created_at`) — cuándo quedó registrado el movimiento;
- **fecha de resolución** (`resolved_at`) — cuándo se resolvió la ocurrencia.

Una ocurrencia **sin resolver** SHALL tener únicamente vencimiento: los otros tres nacen al
resolverla. `scheduled_date` se retira, y durante la transición sobrevive únicamente como **columna
legada de compatibilidad**.

**Qué significa `scheduled_date` en una ocurrencia histórica: una fecha legada de significado
incierto.** No se sabe si es el vencimiento que le dio origen o la fecha en que se resolvió, porque un
cliente anterior al despliegue la sobrescribe al resolver. En consecuencia:

- PUEDE usarse **únicamente** para ubicar aproximadamente la fila en una vista histórica, que es
  mejor que no mostrarla en ninguna;
- NO SHALL leerse como **vencimiento**, ni como **fecha de pago**, ni como **identidad** de la
  ocurrencia;
- NO SHALL **tapar una fecha del calendario**: una fecha incierta que reserva un día impediría
  materializar la ocurrencia real de ese día, que es el bloqueo que este change existe para quitar.

El sistema SHALL registrar además **cómo** se resolvió cada ocurrencia: con un movimiento **creado**
por la recurrencia, o con un movimiento preexistente **vinculado** por el usuario. Ese dato SHALL
escribirse en el momento de resolver, porque no es reconstruible después: es lo único que distingue un
movimiento que el sistema produjo de uno que ya era del usuario.

Resolver una ocurrencia —registrando un pago, vinculando un movimiento existente u omitiéndola— NO
SHALL alterar el cursor de generación de la regla. El sistema SHALL derivar qué falta materializar
del cronograma de la regla y del conjunto de ocurrencias ya existentes, de modo que resolverlas en
cualquier orden NO SHALL producir duplicados ni saltear ocurrencias.

#### Scenario: El vencimiento sobrevive a un pago con otra fecha

- **WHEN** una ocurrencia vence el `2026-06-23` y el usuario registra su pago con fecha `2026-09-03`
- **THEN** la ocurrencia conserva `2026-06-23` como vencimiento
- **AND** el movimiento creado queda fechado el `2026-09-03`
- **AND** el vencimiento de junio no vuelve a materializarse

#### Scenario: Resolver fuera de orden no regenera lo ya resuelto

- **WHEN** una regla mensual tiene sin resolver los vencimientos de junio, julio y agosto, y el
  usuario resuelve primero el de agosto y después el de julio
- **THEN** el vencimiento de agosto NO vuelve a materializarse
- **AND** el de junio sigue disponible sin resolver

#### Scenario: Una ocurrencia sin resolver no tiene fecha de pago

- **WHEN** el sistema materializa una ocurrencia vencida que el usuario todavía no resolvió
- **THEN** la ocurrencia tiene vencimiento
- **AND** no tiene fecha de pago, ni de carga, ni de resolución

#### Scenario: Un vencimiento histórico desconocido no bloquea el verdadero

- **WHEN** una ocurrencia resuelta antes de la distinción quedó con su vencimiento desconocido, y el
  sistema debe materializar el vencimiento real que cae en la fecha que esa ocurrencia tiene
  registrada como fecha de pago
- **THEN** el vencimiento real se materializa
- **AND** la ocurrencia histórica se conserva, con su vencimiento declarado desconocido

#### Scenario: Un vencimiento exacto no se puede mover ni borrar

- **WHEN** se intenta cambiar el vencimiento de una ocurrencia que ya lo tiene establecido, o
  declararlo desconocido
- **THEN** el sistema rechaza la operación

#### Scenario: La misma ocurrencia no puede existir dos veces

- **WHEN** un proceso intenta materializar una ocurrencia cuyo vencimiento ya tiene una instancia,
  sea pendiente, pagada u omitida
- **THEN** el sistema no crea una segunda instancia para ese vencimiento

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

### Requirement: Una regla pausada no acumula vencimientos durante la pausa

El sistema NO SHALL materializar las ocurrencias cuyo vencimiento cae mientras la regla está pausada,
y NO SHALL recuperarlas al reanudarla: pausar significa que la regla no está corriendo, no que se
sigue devengando para cobrarse junta después.

Las ocurrencias que ya existían **antes** de la pausa SHALL seguir visibles y resolubles, de modo que
el usuario pueda registrarlas u omitirlas: pausar una regla NO SHALL ocultarlas ni resolverlas por su
cuenta.

Al reanudar, el sistema SHALL tomar el **próximo vencimiento futuro respetando el calendario
original** de la regla, sin desplazarlo por la duración de la pausa.

#### Scenario: Reanudar no trae los períodos de la pausa

- **WHEN** una regla mensual del día 23 se pausa en junio y se reanuda el `2026-09-05`
- **THEN** el próximo vencimiento es el `2026-09-23`
- **AND** no se materializan vencimientos de junio, julio ni agosto

#### Scenario: Lo anterior a la pausa sigue disponible

- **WHEN** una regla tenía un vencimiento sin resolver antes de pausarse
- **THEN** ese vencimiento sigue visible y resoluble
- **AND** pausar la regla no lo oculta ni lo resuelve por su cuenta

### Requirement: El usuario puede vincular un movimiento que ya cargó a un vencimiento

El sistema SHALL permitir resolver un vencimiento señalando un movimiento **que ya existe** en el
historial del usuario, sin crear ninguna transacción nueva. Es la contracara de registrar un pago: el
usuario que ya cargó el gasto a mano necesita decir «esto que cargué el martes es el alquiler de
septiembre», y sin esa salida la app le vuelve a proponer el mismo gasto y lo empuja a cargarlo dos
veces o a perder el rastro de que lo pagó.

Al vincular, la ocurrencia SHALL quedar resuelta apuntando al movimiento existente, el sistema NO
SHALL insertar ninguna fila en `transactions`, y NO SHALL modificarse ningún saldo: ese movimiento ya
estaba contado. La ocurrencia SHALL conservar su vencimiento.

**LOS DATOS DEL MOVIMIENTO MANDAN Y LA REGLA NO SE REESCRIBE.** La fecha, el importe y la cuenta del
movimiento vinculado SHALL conservarse tal como están —el movimiento es un hecho ya ocurrido y la app
no tiene autoridad para corregirlo— y NO SHALL propagarse a la regla. Una diferencia de importe SHALL
mostrarse como información, no como advertencia ni como impedimento: el importe de una obligación
cambia, y avisar de eso cada vez convertiría el caso normal en un error.

**LA FOTO DE LA OCURRENCIA ES DEL MOVIMIENTO, POR LOS DOS CAMINOS.** Vincular termina en la misma
fila de dos maneras —creando la ocurrencia, cuando el calendario todavía no la materializó, o
resolviendo la que el generador ya dejó pendiente— y las dos SHALL dejarla igual: el importe, la
cuenta, la clasificación y la descripción que la ocurrencia guarda SHALL ser los del movimiento
vinculado, no los que la regla preveía. El destino de una transferencia, el hogar y el reparto SHALL
seguir siendo los de la REGLA por los dos caminos, porque describen la obligación y no el pago.
Una ocurrencia que conserva la foto sembrada por el generador muestra en el historial un importe que
nunca se pagó, y lo hace de la forma más difícil de ver: el número es plausible, es el de la regla, y
coincide con el de todas las demás filas.

**QUÉ SE OFRECE COMO CANDIDATO.** La lista inicial SHALL contener los movimientos del usuario que
cumplan **todas** estas condiciones: ser del mismo tipo funcional que la regla, estar en la misma
moneda, **no estar ya vinculados** a ninguna otra ocurrencia, y caer en la ventana que va **desde el
vencimiento anterior hasta el vencimiento siguiente** de la regla.

La ventana SHALL derivarse del calendario de la regla y NO SHALL ser un número fijo de días: media
docena de días alrededor del vencimiento deja afuera el caso que motiva esta capacidad —pagar el 3 lo
que vence el 23—, y un número fijo que lo cubriera sería absurdo en una regla semanal. Que la ventana
de dos vencimientos consecutivos se superponga es **aceptado a propósito**: la app genuinamente no
sabe a qué período correspondió un pago, y quien sabe es el usuario. Un movimiento ya vinculado
desaparece de toda otra lista, así que no puede resolver dos vencimientos.

**EL IMPORTE Y LA CUENTA ORDENAN, NO EXCLUYEN.** El sistema SHALL ordenar los candidatos por
proximidad —misma cuenta primero, luego importe más parecido, luego fecha más cercana al
vencimiento— y NO SHALL usar ninguno de esos criterios para dejar un movimiento fuera de la lista. Un
alquiler que aumentó es justo el caso en que el usuario más necesita encontrarlo, y filtrar por
importe lo esconde exactamente ahí.

**AMPLIAR LA BÚSQUEDA SHALL estar siempre disponible**, incluso cuando la lista ya trae candidatos —
no sólo cuando queda vacía—. El sistema NO SHALL exigir que el usuario escriba una búsqueda para
llegar a la lista inicial.

**EL VENCIMIENTO SE VALIDA ANTES DE CREARLE UNA IDENTIDAD.** Vincular o registrar por anticipado
SHALL rechazar una fecha que el calendario de la regla no produce —incluida una posición que cae
dentro de una pausa, y la fecha de la semilla, ya cubierta por el movimiento que creó la regla—, una
posición que excede el tope del plan, y un vencimiento ya resuelto. Sin ese chequeo quedaría una
ocurrencia con una identidad que el calendario nunca produce, y como una posición resuelta antes de
su fecha cuenta como gastada, esa fecha fantasma consumiría una posición del límite. La regla SHALL
ser **una sola** para los dos caminos, de modo que vincular y registrar por anticipado no puedan
contestar distinto sobre la misma fecha.

La ventana de candidatos SHALL tomar sus bordes del **calendario real** —los vecinos que la regla
efectivamente produce, honrando versiones de cronograma y pausas— y no de una aritmética sobre el
intervalo vigente. Cuando el vencimiento no tiene anterior (es el primero de la regla) o no tiene
siguiente (el último de un plan con tope), el borde faltante SHALL ser un paso del calendario en esa
dirección, para que un pago hecho antes del primer vencimiento siga entrando.

#### Scenario: Vincular no crea ningún movimiento

- **WHEN** el usuario vincula un gasto que ya tenía cargado al vencimiento del `2026-09-23`
- **THEN** la ocurrencia del `2026-09-23` queda resuelta apuntando a ese movimiento
- **AND** no se inserta ninguna fila nueva en `transactions`
- **AND** ningún saldo cambia

#### Scenario: Un pago hecho veinte días antes aparece entre los candidatos

- **WHEN** el vencimiento es el `2026-09-23`, la regla es mensual y el usuario cargó un gasto el
  `2026-09-03`
- **THEN** ese gasto aparece en la lista inicial de candidatos

#### Scenario: Un importe distinto no esconde el movimiento

- **WHEN** la regla tiene un importe de `450000` y el movimiento cargado es de `610000`, dentro de la
  ventana
- **THEN** el movimiento aparece igual entre los candidatos
- **AND** la pantalla muestra la diferencia de importe como información

#### Scenario: El movimiento vinculado conserva sus datos y la regla no cambia

- **WHEN** el usuario vincula al vencimiento del `2026-09-23` un movimiento fechado el `2026-09-03`,
  de `610000`, cargado en una cuenta distinta de la de la regla
- **THEN** el movimiento conserva su fecha, su importe y su cuenta
- **AND** el importe y la cuenta de la regla no cambian
- **AND** la ocurrencia conserva el `2026-09-23` como vencimiento

#### Scenario: Vincular sobre una ocurrencia que el generador ya había creado

- **WHEN** una regla de $600 tiene el vencimiento de este mes ya materializado como pendiente, y el
  usuario lo resuelve señalando un movimiento de $2.500
- **THEN** el historial de la regla muestra ese vencimiento con **$2.500** y la descripción del
  movimiento, no los $600 de la regla
- **AND** la regla sigue siendo de $600

#### Scenario: Un movimiento ya vinculado no se ofrece para otro vencimiento

- **WHEN** un movimiento ya está vinculado al vencimiento del `2026-09-23` y el usuario abre los
  candidatos del vencimiento del `2026-10-23`
- **THEN** ese movimiento no aparece en la lista

#### Scenario: Ampliar la búsqueda está disponible con la lista llena

- **WHEN** la lista inicial de candidatos ya muestra movimientos
- **THEN** la pantalla ofrece igualmente ampliar la búsqueda

#### Scenario: Una fecha que no es un vencimiento se rechaza sin crear nada

- **WHEN** se intenta vincular un movimiento al `2026-09-15` de una regla mensual del 23
- **THEN** la operación se rechaza
- **AND** no queda ninguna ocurrencia con esa fecha

#### Scenario: Una posición más allá del tope se rechaza

- **WHEN** una regla con `max_occurrences = 3` —vencimientos el `2026-09-23`, `2026-10-23` y
  `2026-11-23`— recibe un intento de vincular al `2026-12-23`
- **THEN** la operación se rechaza explicando que el plan ya usó todos sus vencimientos

#### Scenario: Con un cambio de frecuencia, el vencimiento anterior es el de la versión vieja

- **WHEN** una regla fue semanal hasta el `2026-09-30` y mensual del 23 desde octubre, y se abren
  los candidatos del `2026-10-23`
- **THEN** la ventana empieza en el último vencimiento semanal (`2026-09-28`)
- **AND** un movimiento del `2026-09-20` NO aparece, aunque «un mes antes del 23/10» lo admitiría

#### Scenario: El primer vencimiento de una regla también admite un pago anterior

- **WHEN** el vencimiento del `2026-09-23` es el primero de su regla mensual y el usuario cargó un
  gasto el `2026-09-03`
- **THEN** ese gasto aparece entre los candidatos

### Requirement: El usuario puede desvincular un movimiento de un vencimiento

El sistema SHALL permitir deshacer una vinculación. Desvincular SHALL **conservar el movimiento** —
vuelve a estar suelto, tal como estaba antes— y devolver la ocurrencia a *sin resolver*. El sistema NO
SHALL borrar el movimiento: la recurrencia no lo creó, lo cargó el usuario, y borrarlo destruiría un
hecho real de su historial.

Desvincular NO SHALL dejar la ocurrencia **omitida**: omitir afirma que ese período no correspondía, y
lo que el usuario está diciendo al desvincular es que se equivocó de movimiento. Es la distinción que
ya rige entre deshacer y omitir.

El sistema SHALL ofrecer desvincular **únicamente sobre ocurrencias resueltas por vinculación**. Una
ocurrencia resuelta por un movimiento que la recurrencia **creó** NO SHALL ofrecer esta acción, porque
deshacerla significa borrar ese movimiento, que es la operación «Deshacer» (requirement «El usuario
puede deshacer un pago registrado de una recurrencia»).
Que el sistema pueda distinguir las dos es el motivo por el que cada ocurrencia registra **cómo** se
resolvió.

Al desvincular, la ocurrencia SHALL volver con los **datos de la regla** —descripción, categoría,
subcategoría, cuenta e importe—, no con los del movimiento que tenía vinculado (requirement «Un
vencimiento que vuelve a revisión recupera los datos de la regla»). El movimiento desvinculado NO
SHALL modificarse.

#### Scenario: Desvincular conserva el movimiento y devuelve el vencimiento a revisión

- **WHEN** el usuario desvincula el movimiento que había asociado al vencimiento del `2026-09-23`
- **THEN** el movimiento sigue existiendo, sin vínculo con ninguna regla
- **AND** la ocurrencia del `2026-09-23` queda *sin resolver*, conservando su vencimiento
- **AND** la ocurrencia NO queda omitida

#### Scenario: Un vencimiento desvinculado se puede volver a resolver

- **WHEN** el usuario desvincula el vencimiento del `2026-09-23` y después vincula otro movimiento
- **THEN** la ocurrencia queda resuelta por el movimiento nuevo
- **AND** la regla no gana ningún vencimiento adicional

#### Scenario: Desvincular no se ofrece sobre un pago que creó la recurrencia

- **WHEN** el usuario abre una ocurrencia que se resolvió registrando un pago, con un movimiento
  creado por la recurrencia
- **THEN** la pantalla NO ofrece desvincular

#### Scenario: Desvincular devuelve el vencimiento con los datos de la regla

- **WHEN** la regla «Prueba recurr» es de $500 en «Billetera», categoría Entretenimiento / Cine, y el usuario desvincula de su vencimiento del `2026-11-15` el movimiento «Comida» de $3.333,33 en «Visa Galicia»
- **THEN** en «Vencimientos por revisar» el vencimiento del `2026-11-15` se llama «Prueba recurr», está en «Billetera» y es de $500
- **AND** confirmarlo crea un gasto de $500 en «Billetera»
- **AND** el movimiento «Comida» sigue igual en Actividad

### Requirement: Un movimiento vinculado se rotula como vinculado, no como originado

Un movimiento que existía **antes** de resolverse la ocurrencia NO SHALL presentarse como originado en
la regla recurrente: no lo originó, el usuario lo cargó por su cuenta. El sistema SHALL rotularlo como
**vinculado** a esa recurrencia, y SHALL reservar el rótulo de origen para los movimientos que la
recurrencia efectivamente creó.

La distinción SHALL ser visible para el usuario, no sólo interna: es la misma que decide qué acción se
le ofrece para deshacer, y un rótulo que las confunda hace que dos filas idénticas en pantalla se
comporten distinto sin explicación.

#### Scenario: El historial distingue vinculado de originado

- **WHEN** el usuario abre un movimiento que vinculó a una recurrencia
- **THEN** la ficha dice que está **vinculado** a esa recurrencia
- **AND** NO dice que la recurrencia lo originó

#### Scenario: Un movimiento creado por la recurrencia conserva su rótulo de origen

- **WHEN** el usuario abre un movimiento que la recurrencia creó al registrarse un pago
- **THEN** la ficha dice que lo originó esa recurrencia

### Requirement: El usuario puede deshacer un pago registrado de una recurrencia

El sistema SHALL permitir deshacer un vencimiento resuelto registrando un pago (`resolution_kind =
'created'`). Esto incluye el pago registrado con Confirmar, desde «Vencimientos por revisar», y el
registrado por anticipado con «Ya lo pagué» / «Ya lo cobré» / «Ya la hice». Deshacer SHALL **borrar el
movimiento** que la recurrencia creó y devolver el vencimiento a *sin resolver*. El movimiento sí se
borra, porque la recurrencia lo creó: desvincular, en cambio, lo conserva porque lo cargó el usuario.

Deshacer NO SHALL dejar el vencimiento **omitido**. Omitir afirma que ese período no correspondía;
deshacer dice que el usuario se equivocó al registrarlo. Esta regla reemplaza la decisión anterior del
#104, que pasaba la ocurrencia a omitida al borrar el movimiento.

Deshacer SHALL tener **dos puertas con el mismo efecto**:

- el botón «Deshacer» en la fila de ese vencimiento en el historial de la ficha de la regla, en el
  mismo lugar donde una fila vinculada ofrece «Desvincular»;
- «Eliminar» en el detalle del movimiento.

Las dos SHALL pedir confirmación antes de borrar. La confirmación SHALL avisar que el saldo de la
cuenta cambia y qué vencimiento vuelve a quedar por revisar. Las dos SHALL aplicar las mismas guardas,
dar los mismos rechazos y dejar el mismo resultado. Web y nativo SHALL ofrecer lo mismo.

El vencimiento que vuelve a *sin resolver*:

- conserva su **fecha de vencimiento**, que es su identidad;
- recupera los **datos de la regla** (requirement «Un vencimiento que vuelve a revisión recupera los
  datos de la regla»);
- en cuanto al límite de vencimientos, sigue la regla que ya rige al devolver una ocurrencia a
  revisión. Si su fecha **todavía no llegó** (un pago anticipado), la posición vuelve a estar
  disponible y el avance retrocede. Si su fecha **ya llegó**, la posición sigue consumida. Deshacer y
  volver a registrar NO SHALL agregarle vencimientos a la regla.

Si el vencimiento tiene fecha futura, vuelve a «Vencimientos por revisar» con esa fecha, igual que un
vencimiento desvinculado.

**Pagos anteriores a la identidad de las ocurrencias.** Un pago registrado antes de que cada ocurrencia
guardara su fecha de vencimiento (migración 0064, septiembre de 2026) no sabe qué vencimiento cubría.
Como no hay fecha con la que devolverlo a revisión, deshacerlo SHALL borrar el movimiento y **sacar esa
ocurrencia del historial**: no vuelve a «por revisar» ni queda omitida. La confirmación SHALL avisarlo.
Inventarle una fecha pondría en «por revisar» un vencimiento que tal vez no existe.

**Regla eliminada.** Si la regla ya fue eliminada, deshacer SHALL borrar el movimiento y sacar la
ocurrencia del historial. Una regla eliminada no tiene «por revisar» al que volver, y la ocurrencia
solo se conservaba como rastro de un movimiento que ya no existe.

**Regla pausada.** Si la regla está pausada, el vencimiento vuelve a *sin resolver* igual que en una
regla activa: pausar no resuelve los vencimientos que ya existen.

**Lo que bloquea deshacer** son las guardas que ya bloquean borrar ese movimiento. El sistema SHALL
rechazar sin modificar nada y decir qué resolver primero:

- un **gasto compartido** con una liquidación vigente posterior: revertirla si está completada,
  cancelarla si está pendiente. Es el mismo criterio y el mismo mensaje que al desvincular, y nunca
  dice «revertí» sobre una pendiente;
- un **consumo de tarjeta en un resumen ya pagado**: primero hay que deshacer el pago del resumen desde
  la tarjeta.

El botón «Deshacer» SHALL mostrarse igual en esas filas, y al tocarlo explicar el bloqueo.
Esconderlo haría que filas iguales se comporten distinto sin explicación.

Deshacer es **todo o nada**. Si algo lo impide, ni el movimiento ni el vencimiento SHALL cambiar.

#### Scenario: Deshacer desde la ficha borra el movimiento y devuelve el vencimiento a revisión

- **WHEN** el usuario toca «Deshacer» en la fila del vencimiento del `2026-09-10` de «Celular», resuelto con un gasto de $14.482 que la recurrencia creó, y confirma
- **THEN** el gasto de $14.482 desaparece de Actividad y el saldo de su cuenta sube $14.482
- **AND** el vencimiento del `2026-09-10` aparece en «Vencimientos por revisar»
- **AND** en el historial de la ficha esa fila figura sin resolver, no omitida

#### Scenario: Las dos puertas dejan el mismo resultado

- **WHEN** un vencimiento resuelto registrando se deshace desde la ficha, y otro igual se deshace eliminando su movimiento desde el detalle
- **THEN** los dos movimientos quedan borrados
- **AND** los dos vencimientos quedan sin resolver, con su fecha y con los datos de la regla

#### Scenario: Deshacer pide confirmación

- **WHEN** el usuario toca «Deshacer» en una fila del historial
- **THEN** el sistema muestra una confirmación que avisa que el saldo cambia y que el vencimiento vuelve a quedar por revisar
- **AND** no borra nada si el usuario cancela

#### Scenario: Deshacer un pago anticipado libera la posición

- **WHEN** hoy es `2026-10-08`, una regla con límite de 3 vencimientos tiene registrado por anticipado el del `2026-11-10`, y el usuario lo deshace
- **THEN** el vencimiento del `2026-11-10` queda sin resolver, en «Vencimientos por revisar»
- **AND** la regla vuelve a contar ese vencimiento como pendiente de su límite: el avance retrocede uno

#### Scenario: Deshacer un pago cuya fecha ya pasó no devuelve la posición

- **WHEN** hoy es `2026-10-08` y el usuario deshace el pago del vencimiento del `2026-09-10` de una regla con límite
- **THEN** el vencimiento queda sin resolver
- **AND** la regla sigue contando esa posición como consumida

#### Scenario: Deshacer y volver a registrar no agrega vencimientos

- **WHEN** el usuario deshace el pago del vencimiento del `2026-09-10` y después lo vuelve a registrar
- **THEN** la regla tiene un solo vencimiento del `2026-09-10`, resuelto
- **AND** su plan no ganó ningún vencimiento

#### Scenario: Deshacer un pago anterior a septiembre lo saca del historial

- **WHEN** el usuario deshace un pago registrado antes de que las ocurrencias guardaran su fecha de vencimiento
- **THEN** la confirmación avisa que ese pago no vuelve a quedar por revisar
- **AND** al confirmar, el movimiento se borra y la fila sale del historial de la ficha
- **AND** no aparece nada nuevo en «Vencimientos por revisar»

#### Scenario: Deshacer un gasto compartido con una liquidación vigente dice qué resolver

- **WHEN** el vencimiento se resolvió con un gasto compartido y hay una liquidación completada del hogar, en esa moneda, fechada después
- **THEN** el sistema rechaza deshacer y dice que primero hay que revertir esa liquidación
- **AND** el movimiento y el vencimiento quedan como estaban

#### Scenario: Una liquidación pendiente pide cancelarla, no revertirla

- **WHEN** la liquidación que bloquea deshacer está pendiente
- **THEN** el mensaje dice que primero hay que cancelarla
- **AND** NO dice «revertí»

#### Scenario: Deshacer un consumo en un resumen pagado dice dónde se resuelve

- **WHEN** el vencimiento se resolvió con un consumo de tarjeta que está en un resumen ya pagado, y el usuario toca «Deshacer»
- **THEN** el sistema rechaza deshacer sin modificar nada
- **AND** dice que primero hay que deshacer el pago del resumen desde la tarjeta

#### Scenario: Deshacer un consumo en un resumen abierto funciona

- **WHEN** el vencimiento se resolvió con un consumo de tarjeta cuyo resumen todavía no se pagó
- **THEN** deshacer borra el consumo y el total del resumen baja en ese importe
- **AND** el vencimiento vuelve a quedar sin resolver

#### Scenario: Web y nativo ofrecen deshacer igual

- **WHEN** el usuario abre la ficha de una regla con un vencimiento resuelto registrando, en web a 360 px y en la app nativa
- **THEN** las dos muestran «Deshacer» en esa fila, con la misma confirmación y el mismo resultado

### Requirement: Un vencimiento que vuelve a revisión recupera los datos de la regla

Cuando un vencimiento resuelto vuelve a *sin resolver*, el sistema SHALL restaurarle los datos de la
**regla**: descripción, categoría, subcategoría, cuenta e importe. Vale para tres casos:

- desvincular;
- deshacer un pago registrado;
- eliminar el movimiento que lo resolvía.

Su fecha de vencimiento NO SHALL cambiar. La moneda, el destino de una transferencia, el hogar y el
reparto nunca dejaron de ser los de la regla y siguen así.

Es la regla que hace que la fila se reconozca. En el hub y en la ficha la regla tiene un nombre; si el
vencimiento vuelve con el nombre del movimiento, el usuario no puede relacionarlos. Y si lo confirma,
se crearía algo que la regla no dice (#186).

Al resolverse, el vencimiento SÍ SHALL seguir copiando los datos del movimiento, tanto al registrar
como al vincular, para que el historial muestre lo que pasó de verdad. Lo que este requirement fija es
la vuelta, no la ida.

Consecuencia aceptada: una corrección hecha a mano solo sobre ese vencimiento (importe, cuenta,
descripción o categoría distintos de los de la regla) se pierde al volver a revisión. El vencimiento
no guarda los datos que tenía antes de resolverse, y la regla es la única fuente que el usuario
reconoce.

Si la cuenta de la regla está archivada, el vencimiento vuelve igual con esa cuenta. Al confirmarlo
rige lo que ya rige para una cuenta de regla archivada: el usuario elige otra cuenta elegible.

#### Scenario: El vencimiento recupera nombre, cuenta, categoría e importe de la regla

- **WHEN** la regla «Prueba recurr» es de $500 en «Billetera», Entretenimiento / Cine, y su vencimiento del `2026-11-15` vuelve a revisión después de haber estado resuelto con «Comida», $3.333,33, en «Visa Galicia»
- **THEN** el vencimiento del `2026-11-15` queda con descripción, categoría, subcategoría, cuenta e importe de «Prueba recurr»
- **AND** su fecha sigue siendo el `2026-11-15`

#### Scenario: Una corrección manual del vencimiento se pierde al volver

- **WHEN** el usuario confirmó el vencimiento del `2026-09-10` de una regla de $500 cambiando el importe a $620, y después lo deshace
- **THEN** el vencimiento vuelve a revisión con $500, el importe de la regla

#### Scenario: Al resolverse, el historial sigue mostrando lo real

- **WHEN** el usuario vincula al vencimiento de una regla de $500 un movimiento de $750
- **THEN** el historial de la ficha muestra ese vencimiento con $750

### Requirement: Las acciones sobre un vencimiento dependen de su estado, no de la pantalla

El sistema SHALL distinguir dos preguntas que hoy se contestan con el mismo dato: **qué vencimiento se
anuncia como próximo** y **sobre qué vencimiento se puede operar**. La primera existe para no nombrar
dos veces la misma fecha, y por eso descarta lo que ya existe. La segunda NO SHALL excluir un
vencimiento por el hecho de que ya exista como fila: lo que el usuario necesita resolver es,
justamente, lo que ya existe y sigue sin resolver. Usar la definición de «próximo» para decidir sobre
qué se puede operar es lo que dejó sin salida a un vencimiento materializado (#162).

Lo que se ofrece SHALL depender únicamente del **estado del vencimiento**, igual en toda pantalla que
lo muestre:

- **Proyectado** —el calendario lo produce y todavía no existe como fila—: el hub y la ficha de la
  regla SHALL ofrecer **registrarlo** («Ya lo pagué» / «Ya lo cobré» / «Ya la hice», según el tipo de
  la regla) y **vincularlo** a un movimiento ya cargado («Ya lo tengo cargado»).
- **Existente y sin resolver**, cualquiera sea su fecha —vencido, de hoy o futuro—: toda superficie
  que lo muestre SHALL ofrecer **registrarlo**, **vincularlo** y **omitirlo**. Registrarlo y
  confirmarlo son la misma acción: confirmar ya abre el formulario con importe, cuenta y fecha.
- **Resuelto registrando** (`resolution_kind = 'created'`): el historial de la regla SHALL ofrecer
  **deshacer**, que borra el movimiento que la recurrencia creó y devuelve el vencimiento a *sin
  resolver*. El detalle del movimiento lo ofrece como «Eliminar», con el mismo efecto. Ninguna otra
  superficie SHALL ofrecerlo.
- **Resuelto vinculando** (`resolution_kind = 'linked'`): el historial de la regla SHALL ofrecer
  **desvincular**, y ninguna otra superficie SHALL hacerlo.
- **Omitido**: no SHALL ofrecerse ninguna acción de deshacer. Deshacer una omisión queda fuera de
  este requirement.

La **ficha de la regla** SHALL seguir anunciando como «próxima fecha» la primera fecha que el
calendario todavía no produjo. Los vencimientos existentes sin resolver se operan desde **su propia
fila del historial**, no desde la próxima fecha: apuntar los botones de la próxima fecha «al más
viejo sin resolver» resuelve uno y deja a los demás igual de huérfanos.

Una regla **pausada** NO SHALL ofrecer registrar ni vincular por anticipado: una pausa es la regla
diciendo que no está corriendo. Sus vencimientos **ya existentes** sin resolver SHALL seguir
ofreciendo lo mismo que los de una regla activa, porque pausar no los resuelve.

El hub SHALL ofrecer las acciones sobre el **mismo conjunto** de vencimientos proyectados en web y en
nativo. Hoy web las ofrece sobre cada ocurrencia proyectada dentro de treinta días, y ninguna si la
próxima cae más lejos; nativo las ofrece sobre la próxima de cada regla, sin tope de días. No es una
divergencia forzada por la plataforma. El conjunto SHALL ser el de nativo: **la próxima ocurrencia
de cada regla activa**, además de cada fila que la proyección muestre.

**DIVERGENCIA CONOCIDA (#162).** El bloque de vencimientos por revisar ya cumple este requirement:
cada fila ofrece confirmar —que es registrar—, vincular y omitir, también sobre una ocurrencia
desvinculada con fecha futura. Lo que todavía no lo cumple: el **historial de la ficha de la regla**
no ofrece ninguna acción sobre sus filas sin resolver, y el **hub web** no ofrece las acciones sobre
el mismo conjunto que el nativo. Hasta que ese change se haga, el sistema NO SHALL darse por cumplido
en el historial de la ficha ni en el hub web; este requirement fija lo que esas pantallas tienen que
ofrecer, no afirma que ya lo ofrezcan.

#### Scenario: Un vencimiento proyectado ofrece registrar y vincular

- **WHEN** una regla activa tiene su próximo vencimiento el `2026-10-23`, todavía sin fila, y hoy es el `2026-10-07`
- **THEN** el hub y la ficha de la regla ofrecen registrarlo y vincularlo sobre esa fecha
- **AND** no ofrecen omitirlo, porque no existe nada que omitir

#### Scenario: Un vencimiento existente sin resolver ofrece registrar, vincular y omitir

- **WHEN** el generador materializó el vencimiento del `2026-09-25` y sigue sin resolver
- **THEN** el bloque de vencimientos por revisar y la fila de ese vencimiento en el historial de la regla ofrecen registrarlo, vincularlo y omitirlo
- **AND** la ficha anuncia como próxima fecha la siguiente que el calendario todavía no produjo, no el `2026-09-25`

#### Scenario: Un vencimiento desvinculado se puede volver a vincular

- **WHEN** el usuario desvincula el movimiento del vencimiento del `2026-11-23`, cuya fecha todavía no llegó
- **THEN** ese vencimiento queda existente y sin resolver, con fecha futura
- **AND** sigue ofreciendo registrarlo, vincularlo y omitirlo, aunque ya exista como fila

#### Scenario: Lo resuelto registrando ofrece deshacer, no desvincular

- **WHEN** el usuario abre en el historial una ocurrencia resuelta con un movimiento que la recurrencia creó
- **THEN** la fila ofrece «Deshacer»
- **AND** NO ofrece desvincular

#### Scenario: Lo resuelto vinculando ofrece desvincular, no deshacer

- **WHEN** el usuario abre en el historial una ocurrencia resuelta con un movimiento que vinculó
- **THEN** la fila ofrece «Desvincular»
- **AND** NO ofrece «Deshacer»

#### Scenario: Una regla pausada no ofrece resolver por anticipado

- **WHEN** una regla está pausada y su calendario produciría un vencimiento el `2026-10-23`
- **THEN** ni el hub ni la ficha ofrecen registrarlo ni vincularlo
- **AND** un vencimiento que ya existía sin resolver antes de la pausa sigue ofreciendo registrar, vincular y omitir

#### Scenario: Web y nativo ofrecen las acciones sobre los mismos vencimientos

- **WHEN** una regla mensual activa tiene su próximo vencimiento a treinta y cinco días de hoy
- **THEN** el hub web y el hub nativo ofrecen registrarlo y vincularlo sobre esa misma fecha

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

### Requirement: Borrar el movimiento que resolvía un vencimiento lo reabre, por cualquier camino

Cuando se borra un movimiento que resolvía un vencimiento, ese vencimiento SHALL volver a *sin resolver*, igual que al deshacer un pago registrado. Vale para cualquier borrado:

- el botón «Deshacer» de la ficha de la regla;
- «Eliminar» en el detalle del movimiento;
- cualquier otro camino que borre la fila del movimiento.

La garantía SHALL vivir **en la base de datos**, al borrarse el movimiento, y NO en cada pantalla ni en cada app. Una regla que depende de que cada cliente se acuerde de aplicarla se rompe con el primer camino que no lo hace. El vencimiento quedaría resuelto por un movimiento que ya no existe y nunca volvería a «Por revisar».

Al reabrirse, el vencimiento SHALL quedar como lo describen «El usuario puede deshacer un pago registrado de una recurrencia» y «Un vencimiento que vuelve a revisión recupera los datos de la regla»:

- conserva su fecha de vencimiento y recupera los datos de la regla;
- NO queda omitido;
- un vencimiento sin fecha recuperable, o uno de una regla eliminada, sale del historial.

#### Scenario: Un borrado fuera de las dos puertas también reabre el vencimiento

- **WHEN** el movimiento que resolvía el vencimiento del `2026-11-15` de una regla activa se borra por un camino que no es «Deshacer» ni «Eliminar»
- **THEN** el vencimiento del `2026-11-15` vuelve a «Vencimientos por revisar», con los datos de la regla
- **AND** no queda omitido

#### Scenario: El movimiento de una regla eliminada no deja un vencimiento huérfano

- **WHEN** se borra el movimiento que resolvía un vencimiento de una regla que ya fue eliminada
- **THEN** esa ocurrencia sale del historial
- **AND** no aparece en «Por revisar»
