# recurring-rules Specification

## Purpose
Define la regla recurrente: cómo se crea, se edita, se pausa y se elimina; su calendario y las tres formas en que termina; el límite de vencimientos; el hub que proyecta lo que viene; cómo se nombra una regla; y las pantallas de regla en web y nativo.

## Requirements

### Requirement: El usuario puede crear una regla recurrente directamente, sin movimiento de origen

El sistema SHALL permitir crear una regla recurrente desde cero, sin partir de un movimiento ya registrado ni de una sugerencia. La regla SHALL persistirse en `recurrences` con `created_from_transaction_id = NULL` y `last_generated_date = NULL`, y NO SHALL crear ninguna transacción real ni ninguna instancia en el momento de la creación: la primera instancia la produce el generador de instancias.

La entrada SHALL validarse con el mismo modelo de datos que el resto del módulo (tipo funcional, cuenta o tarjeta, cuenta destino cuando aplique, moneda, monto, categoría cuando aplique, descripción, frecuencia como par `interval_count`+`interval_unit` con etiqueta preset o `custom`, `start_date`, y condición de fin opcional `end_date` y/o `max_occurrences`).

**LA CONDICIÓN DE FIN SE PIDE COMO UNA SOLA PREGUNTA.** El formulario SHALL preguntar **cómo termina la regla** y ofrecer exactamente tres respuestas mutuamente excluyentes:

- **sin límite** — ni `end_date` ni `max_occurrences`;
- **en una fecha** — `end_date`, sin `max_occurrences`;
- **después de N vencimientos** — `max_occurrences`, sin `end_date`.

Ningún control de la condición de fin SHALL estar oculto detrás de otro. En particular, el límite de vencimientos NO SHALL vivir dentro del bloque de la fecha de fin: eso obliga a pedir una cosa para llegar a la otra, y deja al usuario cargando un dato desde una pregunta que no es la que respondió.

**LO QUE NO SE VE NO SE GUARDA.** El formulario NO SHALL enviar ningún componente de la condición de fin que no corresponda a la respuesta elegida, aunque el usuario lo haya escrito antes de cambiar de respuesta. Una regla NO SHALL quedar con un límite que el usuario no puede ver en la pantalla donde lo cargó.

**REGLAS QUE YA TIENEN LAS DOS CONDICIONES.** El modelo permitía hasta ahora que una regla llevara `end_date` **y** `max_occurrences` a la vez, y la generación cortaba por la primera que se cumpliera. Las tres respuestas excluyentes rigen para lo que se crea y se edita de acá en adelante; una regla que ya tiene las dos SHALL conservarlas mientras no se toque su condición de fin. Al editarla, el sistema NO SHALL descartar una de las dos en silencio: SHALL decir que la regla tiene ambas y cuál va a quedar, y el usuario SHALL confirmarlo. Una condición de fin que desaparece sin que nadie la haya nombrado es exactamente el defecto que este cambio corrige, y no se arregla creándolo del otro lado.

El campo del límite SHALL aceptar únicamente dígitos y NO SHALL modificar su valor por desplazamiento de rueda, flechas del teclado ni controles de incremento — el mismo criterio que el resto de los campos numéricos del producto, por la misma razón: un número que cambia sin que el usuario escriba es un número que el usuario no sabe que cambió.

El server action SHALL rechazar entradas que violen los invariantes contables:
- `movement_type` SHALL ser uno de `income`, `expense`, `transfer` (los ajustes y las compras en cuotas NO admiten recurrencia).
- `income` y `expense` SHALL requerir `category_id`; `transfer` SHALL requerir `transfer_destination_account_id` distinto de `account_id` y NO SHALL llevar categoría.
- `amount` SHALL ser positivo.
- `currency_code` SHALL ser `ARS` o `USD` y SHALL ser una moneda activa de la cuenta (la bimoneda nunca se mezcla).
- `end_date`, si está presente, SHALL ser ≥ `start_date`.
- `max_occurrences`, si está presente, SHALL ser un entero ≥ 1.
- `account_id` y la cuenta destino, si aplica, SHALL pertenecer al usuario y estar activas.

Las reglas en tarjeta de crédito en moneda no-ARS NO SHALL capturar tipo de cambio al crearse **ni al confirmar cada instancia**: la conversión se resuelve al pagar el resumen, con la cotización de ese día (ver «El usuario puede confirmar una instancia recurrente», escenario «Confirmar consumo recurrente de tarjeta»). Este requirement decía antes que la cotización «se solicita al confirmar», contradiciendo a aquél; queda lo que la app hace.

El sistema SHALL ofrecer un punto de entrada para este flujo desde la pantalla de recurrencias (`/activity/recurring`).

#### Scenario: Crear un gasto recurrente desde cero

- **WHEN** el usuario abre el flujo de creación directa en `/activity/recurring` y completa un gasto mensual de `$10.000` en una cuenta cash con categoría, `start_date = 2026-06-01`
- **THEN** el sistema crea una regla recurrente de tipo `expense` con `created_from_transaction_id = NULL` y `last_generated_date = NULL`
- **AND** no crea ninguna transacción real en `transactions`
- **AND** no crea ninguna instancia en `recurrence_instances` en ese momento

#### Scenario: El límite de vencimientos se ofrece sin pedir una fecha de fin

- **WHEN** el usuario abre el formulario de creación y elige «después de N vencimientos»
- **THEN** puede escribir el límite sin activar ningún control de fecha de fin
- **AND** la regla se guarda con `max_occurrences` poblado y `end_date = NULL`

#### Scenario: Un límite escrito y después descartado no se guarda

- **WHEN** el usuario elige «después de N vencimientos», escribe `11`, y luego cambia la respuesta a «sin límite»
- **THEN** el formulario ya no muestra el límite
- **AND** al guardar, la regla queda con `max_occurrences = NULL` y `end_date = NULL`
- **AND** la regla NO queda con un límite invisible que la termine antes de tiempo

#### Scenario: El límite no cambia por desplazamiento ni por flechas

- **WHEN** el usuario escribe `11` en el límite y luego desplaza la pantalla con el puntero sobre ese campo, o presiona las flechas del teclado
- **THEN** el valor sigue siendo `11`

#### Scenario: Crear una transferencia recurrente desde cero

- **WHEN** el usuario crea una transferencia recurrente con cuenta origen y cuenta destino distintas y sin categoría
- **THEN** el sistema crea una regla `transfer` con `transfer_destination_account_id` poblado y `category_id = NULL`

#### Scenario: Rechazo de ajuste como recurrencia

- **WHEN** el usuario o una API intenta crear una regla directa con `movement_type = adjustment`
- **THEN** la action retorna error y no crea la regla

#### Scenario: Rechazo de categoría faltante en gasto

- **WHEN** el usuario intenta crear un gasto recurrente sin `category_id`
- **THEN** la action retorna error y no crea la regla

#### Scenario: Rechazo de fecha de fin anterior al inicio

- **WHEN** el usuario intenta crear una regla con `end_date` anterior a `start_date`
- **THEN** la action retorna error y no crea la regla

#### Scenario: Regla en tarjeta de crédito USD no captura fx_rate al crearse

- **WHEN** el usuario crea una regla recurrente `expense` en una tarjeta de crédito con `currency_code = USD`
- **THEN** la regla se crea sin tipo de cambio almacenado
- **AND** confirmar cada instancia tampoco pide cotización: la conversión queda para el pago del resumen

### Requirement: El detalle de una regla recurrente muestra el historial de sus instancias

El sistema SHALL mostrar, en la pantalla de detalle de una regla recurrente (`/activity/recurring/<id>`), el historial de todas las instancias que la regla generó, cualquiera sea su estado (`pending`, `confirmed`, `skipped`). Cada instancia SHALL mostrar al menos su fecha programada, su monto y su estado. Una instancia omitida (`skipped`) SHALL seguir siendo visible en este historial (no se borra de la base al omitirla).

#### Scenario: Instancia omitida queda visible en el historial

- **WHEN** el usuario omite una instancia pendiente de una regla y luego abre el detalle de esa regla
- **THEN** el historial lista esa instancia con estado "Omitida", con su fecha y monto

#### Scenario: Regla sin instancias generadas

- **WHEN** el usuario abre el detalle de una regla recién creada que aún no generó ninguna instancia
- **THEN** el historial muestra un estado vacío en lugar de una lista

### Requirement: El usuario puede crear una regla recurrente al registrar un movimiento

El sistema SHALL permitir que el usuario marque como recurrente un movimiento al registrarlo. La recurrencia SHALL ser una regla separada del movimiento real y SHALL conservar los datos necesarios para generar futuras instancias: tipo funcional, cuenta o tarjeta, cuenta destino cuando aplique, moneda, monto, categoria cuando aplique, descripcion, frecuencia, fecha de inicio y condicion de fin opcional.

La frecuencia SHALL modelarse como un par `interval_count` (entero ≥ 1) e `interval_unit` (`day | week | month | year`). El campo `frequency` SHALL persistir la etiqueta de la regla: uno de los presets (`weekly`, `biweekly`, `monthly`, `annual`) o `custom`. Los presets SHALL resolver a un par intervalo+unidad fijo: `weekly`⇒`(1, week)`, `biweekly`⇒`(2, week)`, `monthly`⇒`(1, month)`, `annual`⇒`(1, year)`. `custom` SHALL usar el par elegido por el usuario.

La condicion de fin SHALL ser opcional y poder expresarse como `end_date` (fecha límite) o `max_occurrences` (entero ≥ 1, cantidad máxima de ocurrencias). **Este camino SHALL ofrecer la misma pregunta de fin que la creación directa**, con las mismas tres respuestas y las mismas reglas sobre lo que se envía: quien convierte un movimiento en recurrencia SHALL poder decir «esto son 11 cuotas» sin salir del formulario. Una condición de fin disponible en un camino de alta y ausente en otro obliga al usuario a crear la regla de nuevo por el camino correcto.

El movimiento semilla SHALL depender de la fecha elegida:

- **`date <= hoy_AR`**: el movimiento registrado SHALL crearse como transaccion real normal usando el flujo existente, y la regla SHALL apuntar a ese movimiento mediante `created_from_transaction_id` (comportamiento actual, sin cambios).
- **`date > hoy_AR`**: el sistema NO SHALL crear ninguna transaccion real ni ninguna instancia en ese momento. SHALL crear únicamente la regla, con la semántica de la creación directa: `created_from_transaction_id = NULL`, `last_generated_date = NULL` y `start_date =` la fecha elegida, de modo que la primera instancia pendiente la produzca el generador **exactamente en esa fecha** y pase por el gate de confirmación de instancias ("Las instancias recurrentes pendientes no son transacciones reales"). El saldo NO SHALL cambiar hasta que el usuario confirme esa instancia.

#### Scenario: Ingreso recurrente creado desde registro

- **WHEN** el usuario registra un ingreso con fecha de hoy y activa "Recurrente"
- **THEN** el sistema crea el ingreso real en `transactions` con `status=NULL`
- **AND** crea una regla recurrente de tipo `income`
- **AND** no crea una segunda transaccion para la primera recurrencia

#### Scenario: Un plan de cuotas se carga entero desde el movimiento

- **WHEN** el usuario registra un gasto, activa "Recurrente" mensual y responde que termina «después de 11 vencimientos»
- **THEN** la regla se crea con `max_occurrences = 11`
- **AND** el usuario no necesita volver a crearla desde la pantalla de recurrencias para ponerle el límite

#### Scenario: Gasto de tarjeta recurrente creado desde registro

- **WHEN** el usuario registra un consumo simple en tarjeta con fecha de hoy y activa "Recurrente"
- **THEN** el sistema crea el consumo real de tarjeta con `status='pending'` y `card_period_id`
- **AND** crea una regla recurrente de tipo `expense` asociada a esa tarjeta
- **AND** la regla no modifica el estado del resumen

#### Scenario: Transferencia recurrente creada desde registro

- **WHEN** el usuario registra una transferencia con fecha de hoy y activa "Recurrente"
- **THEN** el sistema crea la transferencia real
- **AND** crea una regla recurrente con cuenta origen y cuenta destino

#### Scenario: Movimiento recurrente con fecha futura no crea semilla

- **WHEN** hoy es `2026-07-31` y el usuario registra un gasto en cuenta cash con `date = 2026-08-10` y activa "Recurrente"
- **THEN** el sistema NO inserta ninguna fila en `transactions`
- **AND** crea una regla recurrente con `created_from_transaction_id = NULL`, `last_generated_date = NULL` y `start_date = 2026-08-10`
- **AND** el saldo de la cuenta no cambia

#### Scenario: La primera instancia de una regla sembrada a futuro cae en la fecha elegida

- **WHEN** existe una regla creada desde el form con `start_date = 2026-08-10` (fecha futura, sin semilla) y la fecha financiera AR llega a `2026-08-10`
- **THEN** el generador produce una única instancia pendiente con `scheduled_date = 2026-08-10`
- **AND** el saldo cambia recién cuando el usuario confirma esa instancia

#### Scenario: Consumo recurrente de tarjeta con fecha futura tampoco crea semilla

- **WHEN** el usuario registra un consumo simple en tarjeta con `date` futura y activa "Recurrente"
- **THEN** el sistema NO inserta ningún consumo con `card_period_id`
- **AND** crea la regla `expense` asociada a la tarjeta con `start_date =` la fecha elegida
- **AND** el resumen de la tarjeta no cambia hasta que el usuario confirme la instancia cuando llegue la fecha

### Requirement: La generación de instancias recurrentes usa intervalo+unidad y corta por la primera condición de fin

El sistema SHALL calcular la fecha de cada ocurrencia recurrente aplicando `interval_count` veces la
`interval_unit`, avanzando desde `start_date`. El cálculo SHALL aplicar clamping de fin de mes:
avanzar por `month` o `year` desde un día que no existe en el mes destino SHALL caer al último día
válido de ese mes (p. ej. 31-ene + 1 mes ⇒ 28/29-feb), y el día original SHALL restaurarse en los
meses siguientes.

La generación SHALL cortar por la primera condición de fin que se cumpla (`end_date` o
`max_occurrences`).

`max_occurrences` SHALL tener **una sola definición**: cuenta ocurrencias del cronograma desde
`start_date`, incluida la ocurrencia que la regla ya tuviera cubierta por el movimiento que la creó.
El generador, la proyección de próximas ocurrencias y la pantalla SHALL derivar ese conteo del mismo
cronograma, de modo que no puedan dar números distintos para la misma regla.

**UNA POSICIÓN GASTADA ANTES DE SU FECHA NO ACORTA EL PLAN.** Resolver un vencimiento por
anticipado gasta su posición sin que su fecha haya llegado, de modo que esa posición es la única que
está **gastada y todavía por delante en el calendario** a la vez. La proyección del último
vencimiento SHALL saltearla: camina las posiciones que restan **desde hoy**, y si vuelve a producir
la que ya se gastó la cuenta dos veces y anuncia un final una posición antes del real. Una regla de
tres que resuelve la primera por anticipado SHALL seguir terminando en la tercera, y la pantalla NO
SHALL decir «restan 2» al lado de un último vencimiento que sólo deja lugar para una.

Una ocurrencia **pendiente** con fecha futura NO se saltea: su posición se gastará cuando su fecha
llegue, y el conteo normativo todavía no la suma. La distinción es entre resuelta —confirmada u
omitida— y sin resolver, la misma que usa el conteo.

**UNA REGLA CON UN VENCIMIENTO FUTURO SIN RESOLVER NO ESTÁ FINALIZADA.** «Finalizada» se deriva de
si el calendario tiene algo de hoy en adelante, y hasta que se pudo resolver por anticipado eso
equivalía a preguntar si va a PRODUCIR una ocurrencia nueva: materializar sólo llegaba hasta hoy, así
que toda ocurrencia existente era pasada. Resolver antes de la fecha rompe la equivalencia —crea hoy
la ocurrencia de noviembre—, y una regla puede quedar con todas sus posiciones materializadas y una
de ellas todavía por venir. El sistema SHALL considerar que esa regla **sigue activa**: decirle
«Finalizada» al usuario es afirmar que no va a pasar nada más cuando en noviembre le vuelve a vencer.
Un vencimiento sin resolver cuya fecha YA PASÓ no devuelve futuro: ahí «finalizada con pendientes»
es la respuesta correcta.

La proyección SHALL contestar **dónde termina el plan**, no qué es lo último que queda por venir.
Las dos respuestas coinciden mientras se resuelva en orden y se separan en cuanto alguien resuelve
por anticipado una posición POSTERIOR a otra que sigue pendiente: un plan de tres con la primera y
la tercera resueltas y la segunda sin resolver SHALL seguir terminando en la tercera. El último
vencimiento previsto SHALL ser, entonces, el mayor entre las posiciones ya gastadas por anticipado y
las que restan por caminar.

`interval_count` + `interval_unit` son la **fuente de verdad** del cronograma; `frequency` es solo la
etiqueta de presentación. Para los cuatro presets, la etiqueta y el intervalo SHALL ser coherentes
(`weekly` ⇒ 1 `week`, `biweekly` ⇒ 2 `week`, `monthly` ⇒ 1 `month`, `annual` ⇒ 1 `year`); `custom`
admite cualquier intervalo válido. Esa coherencia SHALL estar enforced por un `CHECK` en la base.

#### Scenario: Primera instancia de una regla con semilla (last_generated_date no nulo)

- **WHEN** una regla tiene `start_date = 2026-01-15`, fue creada desde un movimiento de esa fecha y
  aún no generó ocurrencias nuevas
- **THEN** la primera ocurrencia materializada vence el `2026-02-15`
- **AND** la semilla NO se vuelve a materializar: lo que fija ese piso es `reconstruct_from`, no
  `last_generated_date` — la columna vieja dejó de gobernar la generación en este change, y el piso
  se derivó de ella una sola vez, al expandir el modelo

#### Scenario: Primera instancia de una regla directa (last_generated_date nulo)

- **WHEN** una regla mensual tiene `start_date = 2026-01-15`, fue creada directamente y hoy es
  ≥ `2026-01-15`
- **THEN** la primera ocurrencia materializada vence **el `2026-01-15`**
- **AND** las siguientes se materializan igual aunque esa quede sin resolver

#### Scenario: Regla directa con start_date futuro no genera todavía

- **WHEN** una regla directa tiene `start_date = 2026-12-01` y hoy es anterior a esa fecha
- **THEN** no se materializa ninguna ocurrencia hasta que la fecha llegue

#### Scenario: Clamping de fin de mes en febrero

- **WHEN** una regla mensual tiene `start_date = 2026-01-31`
- **THEN** la ocurrencia de febrero cae el `2026-02-28`
- **AND** la de marzo vuelve al `2026-03-31`

#### Scenario: Corte por end_date

- **WHEN** una regla tiene `end_date = 2026-03-01` y la siguiente ocurrencia caería el `2026-03-15`
- **THEN** esa ocurrencia no se materializa

#### Scenario: Resolver por anticipado no mueve el final del plan

- **WHEN** una regla mensual con `max_occurrences = 3` y sus tres vencimientos en el futuro resuelve
  el primero por anticipado
- **THEN** el avance pasa a «1 de 3» y restan 2
- **AND** el último vencimiento previsto SIGUE siendo el tercero, no el segundo

#### Scenario: Una regla con un vencimiento futuro sin resolver no se muestra finalizada

- **WHEN** una regla de tres vencimientos tiene sus tres posiciones materializadas, dos resueltas por
  anticipado y la del medio sin resolver con fecha futura
- **THEN** la regla se muestra **activa**, no «Finalizada»
- **AND** cuando esa fecha pasa sin resolverse, la regla pasa a «finalizada con pendientes»

#### Scenario: Resolver por anticipado fuera de orden

- **WHEN** esa misma regla resuelve también el TERCER vencimiento por anticipado, dejando el segundo
  sin resolver
- **THEN** el avance pasa a «2 de 3» y resta 1
- **AND** el último vencimiento previsto sigue siendo el tercero, aunque lo único que quede por venir
  sea el segundo

#### Scenario: max_occurrences da el mismo número en todas las superficies

- **WHEN** una regla creada desde un movimiento tiene `max_occurrences = 3`
- **THEN** el total de ocurrencias del cronograma es 3, contando la que cubre el movimiento de origen
- **AND** el generador materializa 2 ocurrencias adicionales
- **AND** la proyección de próximas ocurrencias anuncia esas mismas 2

#### Scenario: La base rechaza un preset incoherente con su intervalo

- **WHEN** cualquier cliente intenta insertar o actualizar una regla con `frequency = 'weekly'` e
  `interval_count = 1`, `interval_unit = 'month'`
- **THEN** la base rechaza la escritura por violación del `CHECK`

#### Scenario: La generación corta cuando alcanza max_occurrences

- **WHEN** una regla con `max_occurrences = 3` ya tiene 3 instancias materializadas
- **THEN** no se generan más instancias

#### Scenario: Una frecuencia custom admite cualquier intervalo

- **WHEN** un cliente crea una regla con `frequency = 'custom'`, `interval_count = 3` e `interval_unit = 'day'`
- **THEN** la base acepta la escritura y el generador programa cada 3 días

### Requirement: El usuario puede gestionar, pausar y eliminar reglas recurrentes

El sistema SHALL exponer una pantalla `/activity/recurring` para ver y gestionar reglas recurrentes. La pantalla SHALL listar las reglas con tipo, descripcion, monto, cuenta o tarjeta, frecuencia, proxima fecha e indicador de instancia pendiente cuando exista. El sistema SHALL permitir pausar, reactivar y eliminar/desactivar reglas.

El agrupamiento de la pantalla SHALL usar el **estado mostrado** definido en "El fin de una regla se deriva de su calendario, no de una columna guardada", no la columna `status` en crudo: una regla que ya no puede producir nada NO SHALL aparecer junto a las que sí.

La **próxima fecha** mostrada SHALL derivarse del mismo caminante de calendario que la proyección de próximas ocurrencias y que el generador, descartando **el conjunto de fechas que la regla ya cubre** —la semilla de una regla creada desde un movimiento y toda ocurrencia materializada, en cualquier estado— y NO un cursor de avance como `last_generated_date`, que dejó de gobernar la generación (ver «El hub de recurrencias proyecta lo que viene en dos ventanas, sin repetir lo ya materializado»). Nunca SHALL anunciarse como próxima una ocurrencia que ya existe, esté cubierta por un movimiento real o siga sin resolver. Una regla sin próxima fecha NO SHALL mostrarse como activa.

#### Scenario: Acceso desde Actividad

- **WHEN** el usuario abre `/activity`
- **THEN** puede navegar a `/activity/recurring`

#### Scenario: Una regla agotada no se lista entre las activas

- **WHEN** una regla con `status = 'active'` ya gastó todas las posiciones que su límite permite
- **THEN** la pantalla la agrupa como finalizada
- **AND** no la cuenta entre las activas

#### Scenario: Regla eliminada no borra historial

- **WHEN** el usuario desactiva o elimina una regla recurrente
- **THEN** las transacciones reales ya confirmadas se conservan
- **AND** conservan su trazabilidad hacia la regla

#### Scenario: Regla pausada no genera instancias

- **WHEN** el usuario pausa una regla recurrente
- **THEN** el sistema no genera nuevas instancias pendientes para esa regla
- **AND** las transacciones ya confirmadas se conservan

#### Scenario: Regla pausada puede reactivarse

- **WHEN** el usuario reactiva una regla pausada
- **THEN** el sistema vuelve a considerarla para generar la proxima instancia pendiente segun su frecuencia

#### Scenario: La próxima fecha no repite una ocurrencia ya cubierta

- **WHEN** una regla mensual fue creada a partir de un movimiento del `2026-08-07`, de modo que su semilla cubre esa fecha, y hoy es `2026-08-04`
- **THEN** el hub muestra `2026-09-07` como próxima fecha, no `2026-08-07`

### Requirement: El hub de recurrencias proyecta lo que viene en dos ventanas, sin repetir lo ya materializado

El hub de recurrencias **web** (`/activity/recurring`) SHALL mostrar una proyección informativa de las próximas ocurrencias de las reglas **activas**, en dos ventanas disjuntas: **"Próximos 7 días"** (`[hoy, hoy+7]`) y **"Próximos 30 días"** (`[hoy+8, hoy+30]`), ambas computadas con la fecha financiera AR (`getTodayAR()`). La proyección SHALL ser pura: NO SHALL leer ni escribir instancias, NO SHALL generar nada y NO SHALL sumar montos entre monedas (invariante bimoneda — cada ocurrencia muestra el suyo).

Cada fila de la proyección SHALL ofrecer, además, las dos salidas para un vencimiento que todavía no llegó —registrar el pago y vincular un movimiento ya cargado—. Eso NO contradice la pureza: la proyección sigue siendo una lectura que no escribe; las acciones escriben por su cuenta, a través de las operaciones de registro y vinculación. Por lo mismo, la tarjeta NO SHALL rotularse como «solo informativa» mientras ofrezca acciones: un rótulo que dice una cosa junto a botones que hacen otra hace que el usuario no sepa a cuál creerle.

La segunda ventana SHALL medirse en **días corridos desde hoy**, y NO SHALL recortarse al fin del mes calendario. Una ventana que termina el último día del mes se vacía sola a medida que avanza el mes —desde el día en que `hoy+8` cae en el mes siguiente, su rango empieza después de terminar— y deja al usuario sin ningún horizonte más allá de siete días justo cuando más cerca está lo que viene.

Toda proyección de ocurrencias futuras —esta y cualquier otra superficie que anuncie "lo que viene", en web o en mobile— SHALL descartar **el conjunto de fechas que la regla ya cubre**, y NO SHALL usar un cursor de avance como `last_generated_date` para decidirlo. Ese conjunto se arma de las dos únicas formas en que una ocurrencia queda cubierta: el **movimiento semilla** de una regla creada a partir de un movimiento —que no tiene fila de instancia y aun así ocupa esa fecha— y cualquier **instancia materializada**, en el estado que sea.

Un cursor no sirve porque falla en las dos direcciones. **Cubre de más**: resolver el vencimiento de agosto lo empuja más allá del de julio, que la regla todavía debía, y julio desaparece de la proyección sin haberse resuelto. **Cubre de menos**: una ocurrencia sin resolver nunca lo mueve, así que la proyección vuelve a emitir una fecha que ya tiene fila, y el mismo compromiso se cuenta dos veces —una materializada y otra proyectada—, que es el defecto del #118.

Las ocurrencias ya cubiertas quedan fuera de "lo que viene" **cualquiera sea su estado**, pero no todas están en el mismo lugar: las **sin resolver** viven en el bloque de vencimientos por revisar, y las **confirmadas y las omitidas** viven en el historial. Salen de la proyección por la misma razón —ya existen— y se encuentran en destinos distintos.

La proyección y el generador SHALL derivar de un único caminante de calendario, de modo que no puedan divergir: toda fila proyectada corresponde a una ocurrencia que el generador todavía puede producir.

Cada tarjeta SHALL mostrar **como máximo cinco filas** y ofrecer el resto detrás de un control que diga **cuántas faltan**. El control SHALL ser un interruptor: despliega la lista completa y vuelve a plegarla. La lista NO SHALL plegarse sola mientras alguien la está leyendo. Con cinco filas o menos la tarjeta NO SHALL ofrecer nada que abrir. El tope SHALL regir en **las dos** tarjetas por igual, aunque una de ellas hoy sea corta: un tope que rige en una sola se lee como un error y no como una regla.

El tope existe porque la ventana de treinta días es lo que hizo largas a estas tarjetas, y el hub es también donde se entra a editar una regla: una tarjeta de dieciséis filas empuja la lista de reglas fuera de la pantalla, de modo que el costo del arreglo cae sobre una parte de la pantalla que no tenía el problema.

#### Scenario: Una regla creada desde un movimiento no proyecta su propia semilla

- **WHEN** hoy es `2026-08-04` y existe una regla mensual creada a partir de un movimiento registrado hoy, cuyo movimiento semilla cubre el `2026-08-04`
- **THEN** "Próximos 7 días" NO muestra una ocurrencia el `2026-08-04`
- **AND** la próxima ocurrencia proyectada de esa regla es el `2026-09-04`

#### Scenario: Una regla directa sin nada cubierto proyecta su start_date

- **WHEN** hoy es `2026-08-04` y existe una regla mensual con `start_date = 2026-08-07`, sin movimiento semilla y sin ninguna instancia materializada
- **THEN** "Próximos 7 días" muestra una ocurrencia el `2026-08-07`

#### Scenario: Una ocurrencia futura ya materializada no se proyecta

- **WHEN** hoy es `2026-08-04` y una regla mensual con `start_date = 2026-08-07` ya tiene materializada la ocurrencia del `2026-08-07`
- **THEN** ninguna de las dos cards muestra una ocurrencia el `2026-08-07`
- **AND** la próxima ocurrencia proyectada es el `2026-09-07`

#### Scenario: Las dos ventanas son disjuntas

- **WHEN** hoy es `2026-08-04` y una regla proyecta ocurrencias el `2026-08-07` y el `2026-08-21`
- **THEN** la del `2026-08-07` aparece solo en "Próximos 7 días" y la del `2026-08-21` solo en "Próximos 30 días"

#### Scenario: El fin de mes no vacía la segunda ventana

- **WHEN** hoy es `2026-09-25` y una regla mensual proyecta una ocurrencia el `2026-10-23`
- **THEN** esa ocurrencia aparece en "Próximos 30 días"
- **AND** la ventana no queda vacía por haber empezado después de terminar

#### Scenario: La ventana llega hasta 30 días y no más

- **WHEN** hoy es `2026-09-25` y una regla proyecta ocurrencias el `2026-10-25` y el `2026-10-26`
- **THEN** "Próximos 30 días" muestra la del `2026-10-25`
- **AND** no muestra la del `2026-10-26`

#### Scenario: Una instancia pendiente no se anuncia además como próxima

- **WHEN** una regla tiene una instancia pendiente sin resolver fechada dentro de la ventana proyectada
- **THEN** esa ocurrencia NO aparece en la card de próximas
- **AND** el bloque de vencimientos por revisar la muestra con sus acciones

#### Scenario: Resolver un vencimiento no esconde a los anteriores

- **WHEN** una regla debe los vencimientos de julio y de agosto, y el usuario resuelve el de agosto
- **THEN** el de julio sigue apareciendo como pendiente de resolver
- **AND** no queda cubierto por haberse resuelto uno posterior

#### Scenario: La tarjeta muestra cinco y ofrece el resto

- **WHEN** una tarjeta proyecta ocho ocurrencias
- **THEN** muestra cinco filas
- **AND** ofrece un control que dice que faltan tres

#### Scenario: El control despliega y vuelve a plegar

- **WHEN** el usuario despliega una tarjeta de ocho ocurrencias
- **THEN** ve las ocho
- **AND** con el mismo control vuelve a dejarla en cinco

#### Scenario: Con cinco o menos no hay nada que abrir

- **WHEN** una tarjeta proyecta cuatro ocurrencias
- **THEN** las muestra todas
- **AND** no ofrece ningún control para ver más

#### Scenario: La proyección no suma montos entre monedas

- **WHEN** las ocurrencias proyectadas incluyen reglas en ARS y en USD
- **THEN** cada fila muestra su propio monto en su moneda y el sistema no muestra ningún total combinado

### Requirement: El sistema avisa cuando una regla recurrente duplica una existente

Al crear una regla recurrente —desde cero o desde un movimiento— el sistema SHALL detectar si el usuario ya tiene una regla **activa** con la misma `(account_id, currency_code, movement_type)` y un monto **igual o casi igual** (diferencia relativa de hasta el 1 % del mayor de los dos, inclusive), y SHALL avisarlo antes de confirmar, identificando la regla existente por su título visible y su próxima fecha. La tolerancia existe porque el duplicado real no siempre es exacto: una cuota recalculada, un redondeo o un tipeo dejan dos montos distintos por centavos que son la misma obligación (caso real: 48.733,92 y 48.723,04 del mismo préstamo).

El aviso SHALL ser **no bloqueante**: dos reglas con esos mismos campos pueden ser legítimamente distintas (dos suscripciones del mismo precio en la misma tarjeta), y la clave de detección deliberadamente ignora categoría y descripción porque en los duplicados reales esos campos difieren. El usuario SHALL poder confirmar la creación de todos modos.

El hub de recurrencias SHALL además señalar las reglas activas que colisionan con otra bajo esa misma clave, para que el usuario pueda resolverlas. La señalización SHALL ser informativa: el sistema NO SHALL eliminar, pausar ni fusionar reglas automáticamente.

El aviso al crear y la señalización en el hub SHALL existir en web y en la app nativa por igual, con la misma clave y la misma tolerancia (`@grana/recurrences`).

#### Scenario: Aviso al crear una regla que colisiona

- **WHEN** el usuario crea una regla de gasto de `$450.000 ARS` en la cuenta "MP" y ya tiene una regla activa de gasto de `$450.000 ARS` en esa misma cuenta
- **THEN** el sistema avisa que ya existe una regla equivalente, mostrando su título y su próxima fecha
- **AND** permite confirmar la creación de todos modos

#### Scenario: El aviso no bloquea un duplicado legítimo

- **WHEN** el usuario ya tiene una regla "chat gpt" de `USD 20` en la tarjeta "Visa BBVA" y crea otra de `USD 20` en la misma tarjeta para "claude"
- **THEN** el sistema avisa, el usuario confirma y ambas reglas quedan activas

#### Scenario: Monto casi igual dispara el aviso

- **WHEN** el usuario ya tiene una regla activa "Prestamo Anses" de `$48.733,92 ARS` en "CA/CC" y crea otra de gasto de `$48.723,04 ARS` en esa misma cuenta
- **THEN** el sistema avisa que ya existe una regla equivalente, mostrando "Prestamo Anses" y su próxima fecha
- **AND** permite confirmar la creación de todos modos

#### Scenario: Monto o cuenta distintos no disparan el aviso

- **WHEN** el usuario crea una regla de `$450.000 ARS` en una cuenta donde su única regla activa de gasto es de `$460.000 ARS` (más de 1 % de diferencia), o en una cuenta donde no tiene ninguna regla activa
- **THEN** el sistema no muestra ningún aviso de duplicado

#### Scenario: El hub señala las reglas que colisionan

- **WHEN** el usuario tiene dos reglas activas con la misma cuenta, moneda y tipo, y montos iguales o casi iguales
- **THEN** el hub las señala como posibles duplicadas
- **AND** no las elimina, pausa ni fusiona por su cuenta

#### Scenario: Aviso y señalización en la app nativa (mobile)

- **WHEN** el usuario crea desde la app nativa una regla que colisiona con una activa, o abre el hub de recurrencias con dos reglas que colisionan
- **THEN** ve el mismo aviso no bloqueante al crear y la misma marca "Duplicada" en el hub que en web

### Requirement: El sistema puede sugerir recurrencias por patrones repetidos

El sistema MAY detectar movimientos similares repetidos y sugerir al usuario crear una regla recurrente. Una sugerencia SHALL NOT crear reglas ni instancias por si sola. El usuario SHALL poder aceptar, editar antes de crear, o descartar la sugerencia. El sistema SHOULD calcular sugerencias on-the-fly a partir del historial y SHALL persistir los descartes por patron para no insistir. Los movimientos que ya confirmaron una ocurrencia de una regla SHALL quedar fuera de la evidencia de un patrón nuevo, y ese dato SHALL venir con cada movimiento del historial que se analiza, sin mandarle a la base la lista de ids de ese historial. Si el sistema no puede saber cuáles están vinculados, NO SHALL mostrar una sugerencia.

**Qué es un patrón.** Un patrón SHALL agrupar solo movimientos del mismo tipo, la misma cuenta, la misma categoría (o la misma cuenta destino, en una transferencia), la misma moneda y la **misma descripción normalizada**: sin distinguir mayúsculas, tildes ni espacios sobrantes. Un movimiento sin descripción, o con una de menos de dos caracteres, NO SHALL contar como evidencia de ningún patrón. Compartir categoría y cuenta NO SHALL alcanzar: dos gastos de comida con descripciones distintas son dos patrones distintos.

**Montos parecidos.** Dentro de un patrón, SHALL contar como evidencia solo el movimiento cuyo monto está a no más del **20 %** del monto habitual del patrón (la mediana de sus montos). El margen es ancho a propósito: un pago fijo sube con la inflación de un mes a otro.

**Repetición real.** Un patrón SHALL sugerirse solo con **al menos tres** movimientos de evidencia, cada uno en un **período distinto** de la frecuencia detectada (semanal, quincenal, mensual o anual): dos movimientos más cerca que el mínimo de esa frecuencia NO SHALL contar como dos apariciones. Al menos dos de los intervalos entre apariciones consecutivas SHALL caer en el rango de esa frecuencia. El nombre que muestra la sugerencia SHALL ser la descripción que comparten esos movimientos.

**Reglas existentes.** Una regla activa o pausada SHALL silenciar un patrón solo si coincide en tipo, cuenta, categoría o cuenta destino y moneda, **y además** tiene la misma descripción normalizada o un monto a no más del 20 % del monto habitual del patrón. Una regla NO SHALL silenciar todos los patrones de su categoría.

**Descartes.** Descartar una sugerencia SHALL silenciar ese patrón **en cualquier frecuencia**: el mismo patrón NO SHALL volver a sugerirse con otra frecuencia. Los descartes que la persona hizo antes de este cambio, que se guardaron por categoría y frecuencia, SHALL seguir silenciando todos los patrones de esa cuenta, categoría o cuenta destino y moneda, en cualquier frecuencia: lo ya descartado no vuelve.

La sugerencia SHALL mostrarse en la sección **Sugerencias** de la pantalla «Por revisar», la última de sus tres secciones (ver «Lo que espera una respuesta vive en la pantalla «Por revisar», anunciada por un botón» en la spec `recurring-occurrences`), en web y en la app nativa. La sección SHALL mostrar una sugerencia a la vez, con cuántas más quedan detrás cuando hay más de una. Ninguna otra pantalla SHALL mostrar la sugerencia como banner o bloque: en Actividad aparecía arriba del listado, tarde, y empujaba la lista.

Una sugerencia NO SHALL sumar al número del botón «Por revisar» ni destacarlo: es una idea de la app, no algo que espera una respuesta.

#### Scenario: Sugerencia por movimientos repetidos

- **WHEN** la persona pagó «Netflix» desde la misma cuenta, en la misma categoría y moneda, en enero, febrero y marzo, por montos de $10.000, $10.500 y $11.000
- **THEN** puede mostrar una sugerencia de recurrencia mensual «Netflix» en la sección Sugerencias de «Por revisar»
- **AND** la sugerencia requiere confirmacion del usuario antes de crear la regla

#### Scenario: Un gasto único no se sugiere aunque su categoría tenga movimiento

- **WHEN** la persona tiene varios gastos de comida en la misma cuenta con descripciones distintas («Rappi», «Café», «Súper») y ayer cargó una sola vez «Moneda Japonesa» en esa categoría
- **THEN** el sistema no muestra ninguna sugerencia con el nombre «Moneda Japonesa»
- **AND** tampoco sugiere un patrón que junte gastos con descripciones distintas

#### Scenario: La descripción se compara sin mayúsculas, tildes ni espacios

- **WHEN** la persona cargó «Café Martínez», «cafe martinez» y «CAFE  MARTINEZ » en tres semanas seguidas, desde la misma cuenta y categoría
- **THEN** el sistema los cuenta como el mismo patrón

#### Scenario: Movimientos sin descripción no son evidencia

- **WHEN** la persona tiene cinco gastos mensuales en la misma cuenta y categoría, todos sin descripción
- **THEN** el sistema no sugiere ninguna recurrencia con ellos

#### Scenario: Un monto muy distinto no cuenta

- **WHEN** la persona pagó «Gimnasio» $20.000 en enero, $21.000 en febrero y $60.000 en marzo
- **THEN** el pago de $60.000 no cuenta como evidencia
- **AND** con solo dos apariciones que cuentan, el sistema no sugiere el patrón

#### Scenario: Dos apariciones en el mismo período cuentan como una

- **WHEN** la persona cargó «Verdulería» el 2, el 4 y el 30 de un mes
- **THEN** el sistema no lo sugiere como recurrencia semanal ni mensual, porque no hay tres apariciones en períodos distintos

#### Scenario: Sugerencia descartada

- **WHEN** el usuario descarta una sugerencia
- **THEN** el sistema recuerda el descarte para no insistir con el mismo patron

#### Scenario: Un patrón descartado no vuelve con otra frecuencia

- **WHEN** la persona descartó la sugerencia semanal de «Verdulería» y después sus compras de «Verdulería» pasan a ser cada quince días
- **THEN** el sistema no vuelve a sugerir «Verdulería», ni como quincenal ni con ninguna otra frecuencia

#### Scenario: Lo descartado antes de este cambio sigue silenciado

- **WHEN** la persona había descartado, antes de este cambio, la sugerencia mensual de gastos de comida en su cuenta «Banco»
- **THEN** el sistema no sugiere ningún patrón de comida en «Banco» en esa moneda, con ninguna descripción ni frecuencia

#### Scenario: Una regla silencia solo su propio pago

- **WHEN** la persona tiene una regla activa «Netflix» de $11.000 en la categoría Suscripciones de su cuenta «Banco», y además pagó «Spotify» $4.000 tres meses seguidos en esa misma cuenta y categoría
- **THEN** el sistema no sugiere «Netflix»
- **AND** sí puede sugerir «Spotify»

#### Scenario: La sugerencia no aparece en Actividad

- **WHEN** el sistema tiene una sugerencia de recurrencia y el usuario abre Actividad
- **THEN** sobre el listado no hay ningún banner de sugerencia
- **AND** la sugerencia está en la sección Sugerencias de «Por revisar»

#### Scenario: Con varias sugerencias se ve una y cuántas quedan

- **WHEN** el sistema tiene tres sugerencias sin descartar
- **THEN** la sección Sugerencias muestra una y dice que quedan dos más
- **AND** descartarla o aceptarla muestra la siguiente

#### Scenario: Lo ya vinculado no cuenta como patrón nuevo

- **WHEN** la persona pagó Netflix seis meses seguidos y cada pago confirmó una ocurrencia de su regla «Netflix»
- **THEN** el sistema no sugiere crear una regla para Netflix
- **AND** esto vale aunque el historial analizado tenga cientos de movimientos

#### Scenario: El mismo criterio en web y en la app nativa

- **WHEN** la persona abre «Por revisar» en web, en web a ancho de teléfono y en la app nativa, con el mismo historial
- **THEN** las tres superficies muestran las mismas sugerencias, en el mismo orden

### Requirement: Las recurrencias iniciales excluyen ajustes y compras en cuotas

El sistema SHALL NOT ofrecer recurrencias para ajustes ni compras en cuotas en el alcance inicial.

#### Scenario: Compra en cuotas no ofrece recurrencia

- **WHEN** el usuario registra una compra en cuotas
- **THEN** el sistema no muestra el toggle de recurrencia para esa operacion

#### Scenario: Ajuste no ofrece recurrencia

- **WHEN** el usuario registra un ajuste de saldo
- **THEN** el sistema no muestra el toggle de recurrencia

### Requirement: El toggle Repetir del drawer ofrece frecuencia personalizada

El sistema SHALL ofrecer en el toggle "Repetir" las frecuencias Semanal, Quincenal, Mensual, Anual y Personalizado. Al elegir Personalizado, SHALL mostrarse un control de intervalo `cada N · unidad` (día/semana/mes/año) con condición de fin opcional, y al guardar SHALL crear la recurrencia vía el flujo existente con el modelo intervalo+unidad.

#### Scenario: Crear una recurrencia personalizada desde el form

- **WHEN** el usuario activa "Repetir", elige "Personalizado" con `cada 3 · meses` y confirma el movimiento
- **THEN** el sistema crea el movimiento real y una recurrencia con `interval_count = 3`, `interval_unit = month`

### Requirement: El toggle de recurrencia comunica su propósito

El toggle "Hacer recurrente" del alta de movimiento (web) SHALL comunicar para qué sirve, no solo su comportamiento, partiendo la información según el momento de la decisión:

- **Antes de activar** — la nota bajo el label (siempre visible) SHALL comunicar el propósito con ejemplos concretos, para que el usuario decida si le sirve sin tener que activarlo ("Para lo que pagás seguido: alquiler, suscripciones, el sueldo.").
- **Al activar** — el sistema SHALL mostrar un hint contextual **con color** (no texto gris tenue) que explique el mecanismo: cuando corresponde, Grana lo deja listo y el usuario lo registra con un toque, y nunca se registra sin su confirmación.

El hint SHALL ser ayuda contextual permanente mientras el toggle está activo (aparece al activar, desaparece al desactivar) y NO SHALL persistirse en `user_guidance_events` ni marcarse como visto.

Copy de referencia (canon español):
- Nota: "Para lo que pagás seguido: alquiler, suscripciones, el sueldo."
- Hint: "Cuando toca, Grana te lo deja listo y vos lo registrás con un toque. Nunca se carga solo sin tu OK."

#### Scenario: La nota visible comunica el propósito antes de activar

- **WHEN** el usuario ve el toggle "Hacer recurrente" sin activarlo
- **THEN** la nota bajo el label describe para qué sirve con ejemplos (alquiler / suscripciones / sueldo)

#### Scenario: Activar el toggle muestra el hint con el mecanismo

- **WHEN** el usuario activa el toggle "Hacer recurrente" en el alta de movimiento
- **THEN** aparece un hint contextual con tinte de color (no gris)
- **AND** el hint explica que Grana lo deja listo y el usuario lo registra con un toque, sin que se registre sin su confirmación

#### Scenario: Desactivar el toggle oculta el hint

- **WHEN** el usuario desactiva el toggle "Hacer recurrente"
- **THEN** el hint contextual desaparece
- **AND** no se persiste ningún registro de que el hint fue visto

### Requirement: El detalle de una regla recurrente usa vista read-only + edición en drawer

El sistema SHALL exponer la pantalla de detalle de una regla recurrente (`/activity/recurring/[id]`) con el mismo lenguaje de interacción que el detalle de un movimiento (`/activity/[txId]`): una **vista de solo lectura** del resumen de la regla por defecto, con las acciones en el header y la edición en un drawer. La pantalla NO SHALL abrir en modo edición.

La vista read-only SHALL mostrar el monto como protagonista junto al tipo y, en filas de metadatos, la frecuencia, la cuenta (o cuenta → destino en transferencias), la categoría cuando aplique, la próxima fecha y la fecha de fin cuando exista. La lista de instancias generadas (`RecurrenceInstancesList`) SHALL mantenerse debajo del resumen.

Las acciones SHALL vivir en el header del detalle como icon-buttons directos (no un dropdown): **Editar**, **Pausar/Reactivar** (un único control que togglea según el estado de la regla) y **Eliminar**. La acción Editar SHALL abrir un drawer; la acción Eliminar SHALL pedir confirmación mediante un diálogo (no un `confirm()` nativo).

El drawer de edición SHALL editar únicamente el field set mutable de la regla — monto, frecuencia, **fecha de referencia**, fecha de fin y descripción. La cuenta, la categoría y el tipo de movimiento se fijan al crear la regla y NO SHALL ser editables desde el detalle.

**La fecha de referencia es el ancla del calendario de la regla**, no una fecha histórica. SHALL llamarse así y no "día de vencimiento": una regla semanal o cada N días no tiene un día del mes, y ese nombre sería incorrecto justo en los casos donde el campo más hace falta. Una regla creada a partir de un movimiento hereda su fecha, y esa fecha puede ser atípica —un sueldo que un mes se acreditó antes por un feriado deja la regla anclada a ese día, y el recordatorio llega desfasado todos los meses—. Sin este campo la única salida es borrar la regla y recrearla, perdiendo su historial.

**Al cambiarla, el sistema SHALL preguntar desde qué vencimiento rige** y NO SHALL inferirlo. La pregunta SHALL ofrecer las **dos primeras fechas del cronograma nuevo** —la primera que cae hoy o después, y la siguiente— y SHALL nombrarlas como fechas concretas.

La razón es que la ambigüedad no se puede resolver por cálculo. Un ciclo cuyo vencimiento **ya se resolvió** no debe ganar otro con la fecha corregida —serían dos veces el mismo sueldo—, pero un ciclo **todavía sin resolver** sí debe pasar a la fecha nueva. Desde la base las dos situaciones son idénticas: dos fechas distintas de una misma regla. Y razonar por "período" no es una salida: una regla cada N días no tiene ninguno. Quien sabe si el vencimiento del ciclo ya está saldado es el usuario.

La elección SHALL persistirse como la vigencia de la versión nueva. Y el sistema SHALL poder **cortar la versión anterior antes** de que empiece la nueva: si la vigencia elegida es la fecha lejana, el cronograma viejo NO SHALL producir ninguna ocurrencia más en el intervalo intermedio —de otro modo el duplicado reaparece corrido un ciclo, con la fecha vieja del ciclo siguiente—. El hueco entre una versión y la que sigue NO SHALL producir nada.

Cambiarlo SHALL regir **desde el vencimiento elegido hacia adelante** y NO SHALL reinterpretar el pasado:

- Las ocurrencias **ya materializadas conservan su vencimiento**, resueltas o sin resolver. El vencimiento es inmutable —requirement "Cada ocurrencia recurrente tiene una identidad estable"—, así que una regla movida del 8 al 10 puede mostrar una ocurrencia vieja en el 8 y las siguientes en el 10. El formulario SHALL decirlo antes de guardar, en vez de dejar que el usuario lo descubra. NO SHALL decir qué hacer con esa ocurrencia: sigue disponible y el usuario la confirma u omite por separado, cuando decida.
- NO SHALL materializarse ninguna ocurrencia con fecha anterior al cambio. Mover el ancla no es reconstruir historial: el sistema ya distingue desde cuándo rige cada versión del cronograma.
- La regla SHALL poder editarse esté **activa o pausada**. Una pausa evita generar vencimientos durante ese intervalo, pero no debe impedir corregir el calendario que va a regir al reanudar.

Esta pantalla NO SHALL introducir mutaciones nuevas: reusa las operaciones existentes de actualizar, pausar, reactivar y eliminar reglas recurrentes.

#### Scenario: La pantalla abre en modo lectura

- **WHEN** el usuario abre `/activity/recurring/[id]`
- **THEN** ve el resumen de la regla en modo solo lectura (monto, frecuencia, cuenta, categoría, próxima fecha y fin si aplica)
- **AND** no hay un formulario de edición visible por defecto

#### Scenario: Editar abre el drawer con el field set reducido

- **WHEN** el usuario activa la acción Editar en el header
- **THEN** se abre un drawer con los campos editables (monto, frecuencia, fecha de referencia, fecha de fin, descripción)
- **AND** no se ofrecen controles para cambiar la cuenta, la categoría ni el tipo de movimiento
- **AND** al guardar con éxito, el drawer se cierra y el detalle refleja los nuevos valores

#### Scenario: Pausar y reactivar desde el header

- **WHEN** la regla está activa y el usuario activa la acción de estado en el header
- **THEN** la regla se pausa y el control pasa a ofrecer Reactivar
- **WHEN** la regla está pausada y el usuario activa la acción de estado
- **THEN** la regla se reactiva y el control vuelve a ofrecer Pausar

#### Scenario: Eliminar pide confirmación por diálogo

- **WHEN** el usuario activa la acción Eliminar en el header
- **THEN** el sistema muestra un diálogo de confirmación con copy contextual de la regla
- **AND** al confirmar, la regla se elimina/desactiva y el usuario vuelve a `/activity/recurring`
- **AND** al cancelar, no se realiza ninguna mutación

#### Scenario: Las instancias generadas se mantienen visibles

- **WHEN** el usuario está en el detalle de una regla con instancias generadas
- **THEN** la lista de instancias se muestra debajo del resumen, igual que antes del rework

#### Scenario: Corregir el día de vencimiento rige desde el cambio

- **WHEN** una regla mensual anclada al día 8 se edita al día 10
- **THEN** el próximo vencimiento cae el 10 del mes que corresponda
- **AND** no aparece ninguna ocurrencia nueva con fecha anterior al cambio, ni en el inicio ni en el historial de la regla

#### Scenario: Las ocurrencias que ya existían conservan su vencimiento

- **WHEN** una regla anclada al día 8 tiene una ocurrencia sin resolver del 8 y su día se corrige al 10
- **THEN** esa ocurrencia sigue venciendo el 8 y se puede resolver como estaba
- **AND** las ocurrencias siguientes vencen el 10
- **AND** el formulario avisó antes de guardar que las que ya existen conservan su fecha
- **AND** esa ocurrencia se puede confirmar u omitir por separado, como cualquier otra

#### Scenario: Una regla pausada también se puede corregir

- **WHEN** el usuario abre el drawer de edición de una regla pausada y cambia su día de vencimiento
- **THEN** el cambio se guarda
- **AND** la regla sigue pausada

#### Scenario: El ciclo en curso ya se resolvió

- **WHEN** una regla mensual anclada al 8 tiene el vencimiento del 8 de septiembre ya confirmado, y el 10 de septiembre el usuario corrige la referencia al día 10 eligiendo **el 10 de octubre** como primer vencimiento nuevo
- **THEN** no se materializa ninguna ocurrencia del 10 de septiembre
- **AND** tampoco una del 8 de octubre, que es la que produciría el cronograma viejo si siguiera vigente
- **AND** el próximo vencimiento es el 10 de octubre

#### Scenario: El ciclo en curso todavía no se resolvió

- **WHEN** una regla mensual anclada al 8 no tiene aún el vencimiento de septiembre, y el 5 de septiembre el usuario corrige la referencia al día 10 eligiendo **el 10 de septiembre**
- **THEN** el vencimiento de septiembre es el 10
- **AND** no se materializa uno del 8 de septiembre

#### Scenario: Una regla con atraso conserva las fechas viejas del atraso

- **WHEN** una regla mensual anclada al 8 debe julio y agosto sin resolver, y se corrige la referencia al día 10
- **THEN** las ocurrencias de julio y agosto se materializan el día 8, como correspondía cuando vencieron
- **AND** solo las posteriores a la vigencia elegida usan el día 10

#### Scenario: Una regla cada N días también se corrige por fechas

- **WHEN** una regla cada 3 días se corre un día y el usuario elige entre las dos fechas que ofrece el formulario
- **THEN** el sistema aplica el cronograma nuevo desde la fecha elegida
- **AND** la pregunta no menciona meses ni períodos, porque esta regla no tiene ninguno

### Requirement: El grafo de recurrencias es isomórfico en `@grana/recurrences`

Los reads, el generador de instancias, la detección de sugerencias y las mutations de recurrencias SHALL vivir en el package `@grana/recurrences` sobre `GranaDbClient`, consumidos por **web y mobile** (una sola implementación). El package SHALL exponer: los reads (`getRecurrences`, `getRecurrenceDetail`, `getPendingRecurrenceInstances`, `getTopRecurrenceSuggestion`, `getRecurrenceLinkForTransaction`, y los auxiliares de listado/conteo), el **generador perezoso** `generateDueRecurrenceInstances`, la **detección** `detectRecurrenceSuggestions`, y las **mutations** de ciclo de vida e instancias (`createRecurrence`, `confirmRecurrenceInstance`, `skipRecurrenceInstance`, `updateRecurrence`, `pauseRecurrence`, `resumeRecurrence`, `deleteRecurrence`, `acceptRecurrenceSuggestion`, `dismissRecurrenceSuggestion`) más los tipos del dominio.

Las funciones SHALL tomar `(supabase, userId, …)` y devolver data o un resultado `{ ok, … }`, **sin auth ni revalidación** (que quedan en el shell de cada plataforma). `confirmRecurrenceInstance` SHALL delegar en los thin creates de `@grana/transactions-mutations` al materializar una instancia; la matemática de fechas SHALL seguir en `@grana/money-logic`. `createRecurrenceFromMovement` SHALL permanecer en `@grana/transactions-mutations` (no se duplica su owner).

**Web SHALL re-apuntar** sus reads (`apps/web/lib/recurrences/queries.ts`) y server actions (`apps/web/app/_actions/recurrences.ts`) al package como wrappers thin, conservando su validación, auth y `revalidatePath`/invalidación. La extracción SHALL preservar comportamiento: la suite de tests web SHALL seguir verde sin tests de negocio nuevos.

#### Scenario: Web y mobile comparten el grafo de recurrencias

- **WHEN** se lee o muta una recurrencia desde web o desde mobile
- **THEN** ambos pasan por las funciones de `@grana/recurrences` (una sola implementación de los reads, el generador y las mutations)
- **AND** las server actions web conservan su auth + `revalidatePath` y no cambian de comportamiento (tests web verdes)

#### Scenario: Confirmar una instancia reusa los thin creates compartidos

- **WHEN** se confirma una instancia recurrente (desde web o mobile)
- **THEN** `confirmRecurrenceInstance` mapea la instancia a un plan de movimiento y delega en los thin creates de `@grana/transactions-mutations`
- **AND** la instancia queda `confirmed` con su `confirmed_transaction_id` y la regla avanza su `last_generated_date`

### Requirement: La app nativa expone el hub de recurrencias `/activity/recurring`

La app nativa SHALL exponer una pantalla hub `/activity/recurring` como thin consumer de `@grana/recurrences`. La pantalla SHALL listar las reglas del usuario agrupadas por **tabs de estado** (Activas / Pausadas / Finalizadas) con cards read-only que muestran el monto, la próxima fecha, la frecuencia, un badge de estado y un badge de **compartida** cuando la regla pertenece a un hogar. Cada tab SHALL mostrar su **estado vacío** propio cuando no hay reglas en ese estado.

El hub SHALL **materializar instancias vencidas de forma perezosa**: al enfocar la pantalla SHALL disparar `generateDueRecurrenceInstances` una sola vez por foco, fire-and-forget, e invalidar las queries del hub/pendientes cuando se generó al menos una instancia. El read path NO SHALL bloquearse esperando la generación (si falla, la instancia aparece en la próxima visita). El generador SHALL ser idempotente (un pending por regla), de modo que dobles disparos no dupliquen.

El chrome (`PageHeader` con back al feed) SHALL estar visible desde el primer paint; la carga SHALL usar un skeleton que NO tape el chrome. El hub SHALL ser accesible desde una afordancia "Recurrencias" en el header del feed de Actividad (es una pantalla pushed, no una tab — las tabs nativas están fijas). El header del hub SHALL ofrecer además una afordancia **"+"** para **crear una regla desde cero** → `/activity/recurring/new`.

#### Scenario: El hub lista las reglas por estado

- **WHEN** el usuario abre `/activity/recurring`
- **THEN** ve las tabs Activas / Pausadas / Finalizadas y, en la activa, las cards de sus reglas con monto, próxima fecha, frecuencia y badge de estado
- **AND** una regla compartida muestra además su badge de compartida
- **AND** una tab sin reglas muestra su estado vacío

#### Scenario: El hub materializa instancias vencidas al enfocar

- **WHEN** el usuario enfoca el hub y hay reglas activas con instancias vencidas sin generar
- **THEN** se dispara la generación perezosa una vez y, si se creó alguna instancia, la lista de pendientes se refresca sin recarga manual
- **AND** si la generación falla, el hub igual renderiza las reglas desde el read (no bloquea)

#### Scenario: El hub ofrece crear una regla

- **WHEN** el usuario toca la afordancia "+" del header del hub
- **THEN** navega a `/activity/recurring/new` para crear una regla desde cero

### Requirement: La app nativa expone el detalle de una regla recurrente con pausar/reanudar/eliminar

La app nativa SHALL exponer una pantalla de detalle `/activity/recurring/[id]` con el mismo lenguaje de interacción que el detalle de movimiento: una **vista read-only** del resumen de la regla y las acciones en el header como icon-buttons directos. La vista SHALL mostrar el monto como protagonista junto al tipo y, en filas de metadatos, la frecuencia, la cuenta (o cuenta → destino en transferencias), la categoría cuando aplique, la próxima fecha y la fecha de fin cuando exista. La lista de instancias generadas (pending/confirmed/skipped) SHALL mantenerse debajo del resumen.

Las acciones del header SHALL ser **Editar** (abre el form de edición en un `Drawer`; ver el requirement de edición), **Pausar/Reactivar** (un único control que togglea según el estado de la regla, vía `pauseRecurrence`/`resumeRecurrence`) y **Eliminar** (`deleteRecurrence`). Eliminar SHALL confirmar de forma **destructiva** con un `Alert.alert` nativo (el patrón de confirmación destructiva ya usado en la app) antes de ejecutar; al éxito SHALL invalidar el cache y volver al hub. El borrado SHALL ser soft-delete (preserva las instancias confirmadas, elimina las pendientes). El chrome SHALL estar visible desde el primer paint.

#### Scenario: El detalle de una regla muestra el resumen y el historial

- **WHEN** el usuario abre el detalle de una regla desde el hub
- **THEN** ve la vista read-only (monto, frecuencia, cuenta, categoría, próxima fecha, fin) y, debajo, la lista de sus instancias generadas
- **AND** el chrome (back + acciones) está presente desde el primer paint

#### Scenario: Pausar, reactivar y eliminar una regla

- **WHEN** el usuario toca Pausar en una regla activa
- **THEN** la regla pasa a pausada y el control ahora ofrece Reactivar (y viceversa)
- **AND** al tocar Eliminar, un `Alert.alert` destructivo pide confirmación; al confirmar, la regla se elimina (soft-delete), se invalida el cache y vuelve al hub

#### Scenario: El detalle ofrece editar la regla

- **WHEN** el usuario toca Editar en el header del detalle
- **THEN** se abre el form de edición (monto/frecuencia/fin/descripción) en un `Drawer`; al guardar, el detalle se invalida y el resumen refleja los cambios

### Requirement: La app nativa crea una regla recurrente desde cero

La app nativa SHALL exponer una pantalla `/activity/recurring/new` con un form **dedicado** (`RecurrenceForm`) que compone los primitivos de UI existentes (`Segmented`, `SelectField`/`SelectSheet`, `MoneyAmountInput`, `Switch`, `DateField`, `Input`, `AccountAvatar`) — NO SHALL reusar `MovementForm` (evita acoplar la creación de regla al hot path del alta de movimiento). El form SHALL cubrir tipo (ingreso/gasto/transferencia — sin ajuste/cambio/cuotas), cuenta (con la misma elegibilidad por tipo del alta: sólo el gasto admite tarjeta de crédito), moneda, monto, categoría+subcategoría (ingreso/gasto) o cuenta destino (transferencia, ≠ origen), descripción, **fecha de inicio** (default hoy), **frecuencia** (preset o `custom` con intervalo), **fecha de fin** opcional, **máximo de ocurrencias** opcional, y **compartir** (template de split; sólo gasto + hogar de dos miembros).

Al guardar, el form SHALL validar client-side los casos comunes (monto > 0; categoría requerida en ingreso/gasto; destino requerido y distinto del origen en transferencia; fin ≥ inicio) y luego invocar `createRecurrence` de `@grana/recurrences` (vía el mutator mobile, que resuelve auth y pasa el hogar). `createRecurrence` SHALL crear **sólo la regla** — sin movimiento hoy; la primera ocurrencia vencida se materializa como instancia **pendiente** (visible en el bloque de pendientes del feed y en el hub). Al éxito SHALL invalidar el cache de recurrencias y volver al hub. El chrome (`PageHeader` + back) SHALL estar visible desde el primer paint; el cuerpo del form SHALL esperar a que carguen sus inputs (cuentas, categorías, hogar).

El hub `/activity/recurring` SHALL ofrecer la entrada a esta pantalla mediante una afordancia "+" en su header.

#### Scenario: Crear una regla desde el hub

- **WHEN** el usuario toca "+" en el hub y completa el form (tipo, cuenta, monto, categoría o destino, frecuencia, fecha de inicio)
- **THEN** al guardar se crea la regla vía `createRecurrence` (sin crear un movimiento hoy), se invalida el cache y vuelve al hub, donde la regla aparece en su tab de estado
- **AND** si la fecha de inicio es hoy/pasada, la primera instancia se materializa como **pendiente** y aparece en el bloque de pendientes del feed

#### Scenario: Frecuencia custom y fecha de fin

- **WHEN** el usuario elige frecuencia `custom` e ingresa intervalo (cantidad + unidad), o activa la fecha de fin
- **THEN** el payload incluye `interval_count`/`interval_unit` (sólo en custom) y `end_date` (sólo si se activó), y `createRecurrence` los persiste
- **AND** una fecha de fin anterior a la de inicio se rechaza client-side antes de enviar

#### Scenario: Regla compartida

- **WHEN** el usuario crea un **gasto** recurrente con un hogar de dos miembros y activa "compartir" con un split
- **THEN** el payload incluye el `shared` template (household_id + splits) que semillará el split de cada instancia generada
- **AND** en ingreso o transferencia la opción de compartir no se ofrece

### Requirement: La app nativa edita los campos mutables de una regla recurrente

La app nativa SHALL permitir editar una regla existente desde el detalle `/activity/recurring/[id]` mediante un form (`RecurrenceEditForm`) montado en un `Drawer` (bottom sheet) que se abre con una afordancia **Editar** en el header del detalle. El form SHALL editar únicamente el **subconjunto mutable**: monto, frecuencia (sólo presets — weekly/biweekly/monthly/annual, sin `custom`), fecha de fin (opcional) y descripción. Cuenta, categoría y tipo de movimiento SHALL ser **inmutables** (fijados en la creación; la instancia es un snapshot de la regla) y NO SHALL aparecer en el form — paridad con el drawer de edición web.

Al guardar, el form SHALL validar el monto (> 0) y luego invocar `updateRecurrence` de `@grana/recurrences` (vía el mutator mobile). Al éxito SHALL invalidar el detalle (`['recurrences','detail',id]`) y el hub, y cerrar el sheet; el resumen read-only SHALL reflejar los valores nuevos.

#### Scenario: Editar el monto y la frecuencia de una regla

- **WHEN** el usuario toca Editar en el detalle, cambia el monto y/o la frecuencia y guarda
- **THEN** se invoca `updateRecurrence` con el patch, se invalida el detalle y el hub, el sheet se cierra y el resumen muestra los valores nuevos

#### Scenario: El form de edición no expone cuenta, categoría ni tipo

- **WHEN** el usuario abre el form de edición de una regla
- **THEN** ve monto, frecuencia, fecha de fin y descripción, pero NO controles para cambiar la cuenta, la categoría o el tipo de movimiento
- **AND** la frecuencia ofrece sólo los presets (sin `custom`)

### Requirement: Una regla con límite de vencimientos dice en qué punto está y cuándo va a terminar

Cuando una regla tiene `max_occurrences`, su detalle SHALL mostrar **cuántos vencimientos lleva de cuántos**, **cuántos le quedan** y **la fecha del último vencimiento previsto**. Un límite que decide cuándo la regla deja de avisar y que el usuario no puede leer en ninguna pantalla es indistinguible de no tener límite, y la regla parece indefinida hasta el día en que deja de recordar.

El conteo SHALL expresarse en **posiciones del calendario de la regla**, la misma unidad que usa el corte de la generación (ver "La generación de instancias recurrentes usa intervalo+unidad y corta por la primera condición de fin"). NO SHALL contarse por filas de `recurrence_instances`: una regla sembrada por un movimiento no tiene fila para su primera ocurrencia, y una posición producida mientras nada estaba generando tampoco — contar filas le atribuye a una regla agotada vencimientos que no le quedan.

**UNA POSICIÓN SE CONSUME AL LLEGAR SU FECHA O AL RESOLVERSE ANTES, LO QUE PASE PRIMERO — Y UNA SOLA VEZ.** Las dos condiciones SHALL combinarse como una unión, nunca como una suma: una posición cuya fecha llegó **y** que además está resuelta cuenta **una**. Sin la segunda condición, quien paga el vencimiento del 23 el día 3 ve la regla en «0 de 3» con un vencimiento ya resuelto, y el avance queda atrasado hasta un intervalo entero. Sin la unión, esa misma posición se contaría dos veces al llegar su fecha y el plan perdería un vencimiento que nunca se usó.

**ESTAR POR REVISAR Y HABER CONSUMIDO UNA POSICIÓN SON COSAS DISTINTAS.** Devolver una ocurrencia a *sin resolver* SHALL cambiar sólo lo primero. Si su fecha **todavía no llegó**, la posición vuelve a estar disponible y el avance retrocede; si su fecha **ya pasó**, la posición sigue consumida aunque la ocurrencia esté otra vez por revisar, porque el calendario ya la produjo y ningún estado de resolución puede devolverle a la regla un día que transcurrió. En los dos casos el plan SHALL conservar exactamente las posiciones que tenía: resolver, deshacer y volver a resolver NO SHALL agregar ninguna.

**UNA PAUSA MIRA HACIA ADELANTE.** El día en que se pausa una regla SHALL seguir perteneciendo a su calendario: una pausa afecta los días **posteriores** al que se abre. La regla estuvo activa parte de ese día, así que la ocurrencia que cae ahí es suya —**haya corrido o no el generador todavía**— y una pausa NO SHALL quitarle a la regla esa posición. Si el generador ya pasó, la instancia existe y la posición está gastada; si todavía no pasó, la posición sigue debida y se va a producir. El estado del generador no cambia de quién es el día.

Esto no es una sutileza de presentación: el mismo conteo corta la generación. Con la lectura anterior, una regla de 3 vencimientos que produjo el primero y se pausó ese mismo día quedaba en «0 de 3» y seguía generando **tres más** — cuatro cuotas en un plan de tres. Una fecha no lleva hora, así que el calendario no puede saber si la pausa fue antes o después de la ocurrencia de ese día; la regla se resuelve en la única dirección que no puede destruir un compromiso ya asumido.

La fecha guardada en `paused_from` SHALL seguir siendo el día real en que el usuario pausó. Lo que cambia es cómo se **lee** el intervalo, no lo que se registra: guardar el día siguiente haría que el historial mienta sobre cuándo ocurrió.

El **último vencimiento previsto** SHALL calcularse con el mismo caminante de calendario que produce las fechas reales, honrando versiones de cronograma, pausas y correcciones de ancla. NO SHALL persistirse: una regla que se pausa o a la que se le corrige el día de vencimiento cambia esa fecha, y un valor guardado quedaría mintiendo.

**UNA REGLA PAUSADA NO TIENE FECHA FINAL, Y ESO NO ES LO MISMO QUE NO TENER FUTURO.** Son dos preguntas distintas y SHALL responderse por separado:

- **«¿le queda algo?»** — se responde igual que en cualquier otra regla, preguntándole al calendario si produciría alguna ocurrencia; para una regla pausada esa pregunta SHALL evaluarse **como si se reanudara hoy**, ignorando la pausa abierta. Una pausa abierta hace que el caminante no produzca ninguna fecha, así que preguntarle sin más daría que toda regla pausada terminó — y una pausa es una interrupción, no un final.
- **«¿cuándo termina?»** — no tiene respuesta mientras la pausa esté abierta: la fecha del último vencimiento depende de cuándo el usuario reanude, y eso todavía no pasó.

El sistema SHALL mostrar el avance de todas formas —las posiciones gastadas no dependen del futuro— y en lugar de una fecha SHALL decir que el final se calcula al reanudar. NO SHALL mostrar una fecha estimada como si fuera cierta.

Una regla **sin** `max_occurrences` NO SHALL mostrar ninguno de estos datos —no hay tope contra el cual medir un avance—, y lo que su detalle diga sobre el final SHALL depender de su `end_date`: si la tiene, SHALL decir que termina en esa fecha; sólo si no tiene ninguna de las dos SHALL decir que se repite sin límite. Decirle «sin límite» a una regla que termina el 31 de diciembre es afirmar lo contrario de lo que la regla hace.

#### Scenario: El detalle muestra el avance del plan

- **WHEN** el usuario abre una regla mensual con `max_occurrences = 11` que ya gastó una posición, anclada al 10 de septiembre de 2026
- **THEN** el detalle muestra que lleva 1 de 11 vencimientos
- **AND** que le quedan 10
- **AND** que el último vencimiento previsto es el 10 de julio de 2027

#### Scenario: Resolver un vencimiento antes de su fecha consume su posición

- **WHEN** hoy es el `2026-09-03` y una regla con `max_occurrences = 3` —vencimientos el `2026-09-23`,
  el `2026-10-23` y el `2026-11-23`— tiene resuelto el del `2026-09-23`
- **THEN** el detalle muestra que lleva 1 de 3
- **AND** le quedan el `2026-10-23` y el `2026-11-23`

#### Scenario: La posición resuelta antes no se cuenta otra vez al llegar su fecha

- **WHEN** la regla del escenario anterior llega al `2026-09-23` con ese vencimiento ya resuelto
- **THEN** el detalle sigue mostrando que lleva 1 de 3
- **AND** NO muestra 2 de 3

#### Scenario: Devolver a revisión antes del vencimiento libera la posición

- **WHEN** hoy es el `2026-09-05`, el vencimiento del `2026-09-23` estaba resuelto y el usuario lo
  devuelve a *sin resolver*
- **THEN** el vencimiento del `2026-09-23` queda por revisar
- **AND** el detalle vuelve a mostrar 0 de 3, porque su fecha todavía no llegó
- **AND** el plan sigue teniendo tres posiciones: `2026-09-23`, `2026-10-23` y `2026-11-23`

#### Scenario: Devolver a revisión después del vencimiento conserva la posición

- **WHEN** hoy es el `2026-09-25`, el vencimiento del `2026-09-23` estaba resuelto y el usuario lo
  devuelve a *sin resolver*
- **THEN** el vencimiento del `2026-09-23` queda por revisar
- **AND** el detalle sigue mostrando 1 de 3, porque su fecha ya pasó
- **AND** el plan sigue teniendo tres posiciones, sin agregar una cuarta

#### Scenario: Pausar el día de un vencimiento no borra ese vencimiento

- **WHEN** una regla mensual con `max_occurrences = 3` produce su primera ocurrencia hoy y el usuario pausa la regla ese mismo día
- **THEN** el detalle sigue mostrando que lleva 1 de 3
- **AND** la regla NO genera una cuarta ocurrencia cuando se reanuda

#### Scenario: Pausar antes de que corra el generador tampoco borra el vencimiento de ese día

- **WHEN** el usuario pausa una regla el día en que le toca vencer, antes de que el generador haya creado la instancia
- **THEN** ese vencimiento sigue debido
- **AND** el avance de la regla lo cuenta igual que si la instancia ya existiera

#### Scenario: Una pausa reanudada días después saltea sólo los días intermedios

- **WHEN** una regla se pausa un día y se reanuda dos días más tarde
- **THEN** la ocurrencia del día en que se pausó sigue contando
- **AND** sólo el día estrictamente interior a la pausa queda sin producir

#### Scenario: El avance no cuenta filas

- **WHEN** una regla creada a partir de un movimiento tiene `max_occurrences = 3` y su primera ocurrencia está cubierta por el movimiento semilla, que no tiene fila en `recurrence_instances`
- **THEN** el detalle informa que lleva 1 de 3, no 0 de 3

#### Scenario: El último vencimiento previsto se mueve con la regla

- **WHEN** el usuario corrige la fecha de referencia de una regla con límite
- **THEN** el último vencimiento previsto que muestra el detalle se recalcula según el cronograma corregido

#### Scenario: Una regla pausada muestra el avance pero no una fecha final

- **WHEN** el usuario abre una regla con límite que está pausada, con la pausa todavía abierta
- **THEN** el detalle muestra cuántos vencimientos lleva y cuántos le quedan
- **AND** en lugar del último vencimiento previsto dice que se va a calcular cuando la regla se reanude
- **AND** no muestra ninguna fecha estimada

#### Scenario: Una regla sin límite no inventa un final

- **WHEN** el usuario abre una regla sin `end_date` ni `max_occurrences`
- **THEN** el detalle no muestra avance ni último vencimiento previsto
- **AND** dice que la regla se repite sin límite

#### Scenario: Una regla que termina por fecha no se anuncia como indefinida

- **WHEN** el usuario abre una regla con `end_date` y sin `max_occurrences`
- **THEN** el detalle no muestra avance ni cuántos vencimientos le quedan
- **AND** dice que la regla termina en esa fecha
- **AND** NO dice que se repite sin límite

### Requirement: El fin de una regla se deriva de su calendario, no de una columna guardada

El sistema SHALL mostrar como **finalizada** toda regla que no pueda producir ninguna ocurrencia futura, aunque su columna `recurrences.status` diga `active` o `paused`. El estado mostrado SHALL derivarse en cada lectura del calendario de la regla y de su condición de fin; el sistema NO SHALL reescribir `recurrences.status` para expresarlo.

**UNA REGLA ELIMINADA SIGUE ELIMINADA.** `status = 'deleted'` NO SHALL derivarse a finalizada ni a ningún otro estado: una regla que el usuario borró queda fuera de las superficies que listan reglas vivas, y llamarla «finalizada» la devolvería a una lista de la que fue sacada a propósito. La derivación SHALL aplicarse únicamente a reglas activas y pausadas.

**LA PREGUNTA ES SI EL CALENDARIO TIENE ALGO POR DELANTE**, no si el tope se agotó. Una regla puede quedarse sin futuro por su `end_date`, por su límite, o por las dos. El estado mostrado SHALL derivarse de si el caminante de calendario —el mismo que anuncia la próxima fecha— produce alguna ocurrencia a partir de hoy; las posiciones gastadas y los vencimientos sin resolver dicen **cómo** terminó y qué queda por hacer, no **si** terminó. Inferirlo de `end_date` y del conteo deja afuera a las reglas que terminaron por fecha.

**Para una regla pausada, esa pregunta SHALL hacerse ignorando la pausa abierta**, es decir evaluando el calendario como si la regla se reanudara hoy. Una pausa sin fecha de reanudación hace que el caminante no produzca ninguna ocurrencia, de modo que preguntarle tal cual daría que toda regla pausada está finalizada — el error opuesto al que este requirement corrige. Que no se sepa **cuándo** va a terminar no significa que ya haya terminado.

Esta derivación SHALL aplicarse a **todas** las reglas, sin distinguir cuándo fueron creadas. Aplicarla sólo a las nuevas haría que dos reglas idénticas se muestren distinto según su fecha de alta, y dejaría a las reglas ya agotadas presentándose como activas — que es la situación que este cambio corrige.

El estado mostrado SHALL distinguir dos formas del final:

- **finalizada**: no quedan posiciones futuras ni vencimientos sin resolver;
- **finalizada, con vencimientos por revisar**: no quedan posiciones futuras, pero hay instancias todavía sin confirmar ni omitir. El usuario SHALL poder resolverlas; el sistema NO SHALL ocultarlas por haber terminado la regla.

El estado mostrado SHALL recalcularse ante cualquier cambio que altere lo que la regla puede producir. En particular, **ampliar el límite SHALL devolver la regla a activa** y **quitarlo SHALL volverla indefinida**, sin ninguna operación adicional del usuario y sin tocar `recurrences.status`.

Una regla **pausada** NO SHALL mostrarse como finalizada mientras su calendario todavía tenga posiciones por delante: una pausa es una interrupción, no un final.

#### Scenario: Una regla que agotó su límite se muestra finalizada

- **WHEN** una regla con `max_occurrences = 1` ya gastó esa posición y su columna `status` dice `active`
- **THEN** el sistema la muestra como finalizada
- **AND** `recurrences.status` sigue diciendo `active`

#### Scenario: Ampliar el límite reactiva la regla

- **WHEN** el usuario cambia el límite de esa regla de 1 a 11
- **THEN** el sistema vuelve a mostrarla como activa
- **AND** anuncia su próxima fecha de vencimiento

#### Scenario: Quitar el límite la vuelve indefinida

- **WHEN** el usuario le quita el límite a una regla que estaba finalizada por haberlo agotado
- **THEN** el sistema vuelve a mostrarla como activa
- **AND** su detalle deja de mostrar avance y último vencimiento previsto

#### Scenario: Terminada pero con algo por resolver

- **WHEN** una regla agotó su límite y su último vencimiento sigue pendiente de confirmar u omitir
- **THEN** el sistema la muestra como finalizada indicando que queda un vencimiento por revisar
- **AND** el usuario puede confirmarlo u omitirlo

#### Scenario: Una regla terminada por fecha también se muestra finalizada

- **WHEN** una regla sin `max_occurrences` tiene `end_date` ya pasada y su columna `status` dice `active`
- **THEN** el sistema la muestra como finalizada
- **AND** lo hace sin depender de ningún conteo de posiciones

#### Scenario: Una regla terminada por fecha con algo sin resolver

- **WHEN** una regla pasó su `end_date` y su último vencimiento sigue sin confirmar ni omitir
- **THEN** el sistema la muestra como finalizada indicando que queda un vencimiento por revisar

#### Scenario: Una regla eliminada no reaparece como finalizada

- **WHEN** una regla con `status = 'deleted'` no puede producir ninguna ocurrencia futura
- **THEN** el sistema NO la muestra como finalizada
- **AND** sigue fuera de las superficies que listan reglas vivas

#### Scenario: Una pausa no es un final

- **WHEN** el usuario pausa una regla sin límite
- **THEN** el sistema la muestra como pausada, no como finalizada

#### Scenario: Una pausa abierta no convierte la regla en finalizada

- **WHEN** una regla con límite y posiciones por delante está pausada sin fecha de reanudación, de modo que su calendario hoy no produce ninguna ocurrencia
- **THEN** el sistema evalúa su calendario como si se reanudara hoy
- **AND** la muestra como pausada, no como finalizada
- **AND** no muestra ninguna fecha de último vencimiento

#### Scenario: Una regla pausada que ya no tendría futuro al reanudarse sí está finalizada

- **WHEN** una regla pausada ya gastó todas las posiciones que su límite permite
- **THEN** el sistema la muestra como finalizada
- **AND** lo hace porque reanudarla hoy tampoco produciría ninguna ocurrencia

### Requirement: Cambiar el límite de una regla no puede volver su avance imposible

El sistema SHALL permitir cambiar y quitar el límite de una regla existente desde su edición, en web y en nativo.

**UN LÍMITE NUEVO NO PUEDE SER MENOR QUE LO YA GASTADO.** El sistema SHALL rechazar un `max_occurrences` inferior a las posiciones que la regla ya gastó, y SHALL decir cuántas son. Aceptarlo produciría un avance que se satura contra su propio tope y muestra «3 de 3» sobre una regla que en realidad recorrió cinco: un número que no describe ninguna realidad y que además presentaría como terminada una regla por un motivo falso.

**EL RECHAZO VIVE EN EL CAMINO DE ESCRITURA, NO EN EL FORMULARIO.** La validación SHALL ejecutarse en el punto autoritativo que persiste el cambio —el mismo que ya rechaza un `end_date` anterior al `start_date`—, contando las posiciones gastadas con la lectura normativa y no con un número que el cliente haya mandado. El formulario PUEDE anticiparla para dar un mensaje inmediato, pero esa anticipación NO SHALL ser la garantía: un formulario es una comodidad y se lo puede saltear, y el modelo tiene que quedar íntegro igual. Un invariante que sólo se comprueba en la pantalla donde se carga el dato es exactamente el defecto que originó este cambio.

Igualar el límite a las posiciones ya gastadas SÍ SHALL aceptarse: es la forma de decir «esto ya terminó», y el estado mostrado pasa a finalizada por el camino normal.

Quitar el límite SHALL dejar la regla sin `max_occurrences`, y su final vuelve a depender únicamente de su `end_date` si la tiene.

#### Scenario: Reducir el límite por debajo de lo gastado se rechaza

- **WHEN** una regla ya gastó cinco posiciones y el usuario intenta ponerle un límite de tres
- **THEN** el sistema rechaza el cambio
- **AND** le dice que la regla ya lleva cinco vencimientos
- **AND** la regla conserva el límite que tenía

#### Scenario: El rechazo no depende de haber pasado por el formulario

- **WHEN** una escritura que no pasó por el formulario intenta ponerle a esa misma regla un límite de tres
- **THEN** el camino de escritura la rechaza igual
- **AND** la regla conserva el límite que tenía

#### Scenario: Igualar el límite a lo gastado termina la regla

- **WHEN** una regla que gastó cinco posiciones recibe un límite de cinco
- **THEN** el sistema acepta el cambio
- **AND** pasa a mostrarla como finalizada

#### Scenario: Quitar el límite

- **WHEN** el usuario le quita el límite a una regla que lo tenía
- **THEN** la regla queda con `max_occurrences = NULL`
- **AND** su detalle deja de mostrar avance y último vencimiento previsto

### Requirement: Los rechazos del módulo de recurrencias se dicen en el idioma del usuario

Todo mensaje con el que el módulo de recurrencias rechaza una operación y que llega a pantalla
—regla no encontrada, instancia ya resuelta, cuenta sin esa moneda activa, cuenta archivada,
transferencia sin destino, reparto que no coincide con el hogar, y los demás— SHALL salir del
catálogo de textos de la aplicación, en el idioma del usuario, en web y en la app nativa por igual.

El módulo compartido NO SHALL ser quien elige el texto: SHALL identificar cada rechazo con un
**código** y cada plataforma SHALL traducirlo con su propio catálogo, que es el mismo mecanismo con
el que ya se traducen los rechazos de vincular y registrar por anticipado. El catálogo SHALL tener
texto para cada código en los dos idiomas, y los dos textos SHALL ser distintos: una traducción
pegada del español pasa cualquier chequeo de existencia.

Un rechazo sin código —un error de la base que el módulo sólo puede repetir— SHALL mostrarse con el
mensaje genérico traducido, nunca con el texto crudo del motor.

Hoy no es así: los mensajes están escritos en español dentro del módulo compartido. Web los muestra
tal cual aunque la app esté en inglés, y nativo los degrada a «Algo salió mal» en todas las
operaciones salvo crear y editar, de modo que el usuario no sabe qué pasó.

#### Scenario: Un rechazo se muestra traducido en web

- **WHEN** la app está en inglés y el usuario intenta confirmar una ocurrencia que otro proceso ya resolvió
- **THEN** el mensaje que ve está en inglés
- **AND** dice que la ocurrencia ya fue resuelta, no un texto genérico

#### Scenario: Un rechazo se muestra con su motivo en la app nativa

- **WHEN** desde la app nativa el usuario intenta reactivar una regla que fue eliminada
- **THEN** el mensaje dice que la regla está eliminada y no puede reactivarse, en el idioma de la app
- **AND** no dice «Algo salió mal»

#### Scenario: El catálogo cubre cada código en los dos idiomas

- **WHEN** se agrega un rechazo nuevo al módulo con su código
- **THEN** una prueba falla si el catálogo no tiene texto para ese código en español y en inglés
- **AND** falla también si los dos textos son iguales

### Requirement: Las superficies de recurrencias nombran una regla con un orden único

El sistema SHALL derivar el nombre visible de una regla recurrente en este orden: **descripción** →
**subcategoría** → **categoría** → **etiqueta del tipo de movimiento**. El mismo orden SHALL aplicar
al nombre de una ocurrencia, leído de los valores propios de esa ocurrencia.

El alcance SHALL ser **las superficies de recurrencias** —el hub y sus tarjetas de lo que viene, la
sección Vencimientos de «Por revisar», la ficha de la regla y la sección Sugerencias, en web y en la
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
