# shared Specification

## Purpose

El módulo **Compartido** permite que dos personas convivientes repartan gastos comunes. Un gasto compartido **es** una transacción real en el ledger de quien paga (impacta su `disponible`) más un reparto por porcentaje (`shared_expense_split`); la deuda entre los miembros se **deriva** de esos splits menos las liquidaciones, **por moneda** y nunca persistida. Saldar la deuda mueve plata real entre cuentas mediante movimientos de tipo `settlement` (handshake liviano: el deudor registra el pago, el receptor asigna la cuenta donde lo recibió). Es el primer caso de **lectura cruzada entre usuarios** de v3: un miembro lee las transacciones compartidas de su hogar, mientras la escritura sigue siendo del dueño. Fase 1: hogares de dos miembros, con gastos compartidos en cualquier medio (efectivo, débito, tarjeta y cuotas) y reintegros compartidos que heredan el split. Se apoya en la capability `transactions` y en la bimoneda por defecto de v3.

## Requirements

### Requirement: El usuario puede crear un hogar compartido

El sistema SHALL permitir que un usuario cree un "hogar compartido" para repartir gastos con otra persona. El hogar se modela con una tabla `household` y una tabla junction `household_member` (un miembro por fila), de modo que el modelo no presupone exactamente dos columnas de usuario. En la Fase 1 un hogar admite como máximo dos miembros. Al crear el hogar, el creador queda registrado como su primer miembro y se inicializa un split por defecto de 50·50.

#### Scenario: Creación de hogar exitosa

- **WHEN** un usuario sin hogar activo confirma la creación de un hogar con un nombre no vacío (≤ 50 caracteres)
- **THEN** el sistema inserta una fila en `household`, una fila en `household_member` con el creador, e inicializa el split por defecto en 50·50
- **AND** el usuario queda vinculado a ese hogar como miembro

#### Scenario: Un usuario no puede pertenecer a dos hogares a la vez

- **WHEN** un usuario que ya es miembro de un hogar activo intenta crear otro hogar
- **THEN** el sistema rechaza la operación con un error y no crea el segundo hogar

#### Scenario: Nombre inválido es rechazado

- **WHEN** el usuario intenta crear un hogar con nombre vacío o de más de 50 caracteres
- **THEN** el sistema rechaza el input con error de validación

### Requirement: El usuario puede invitar a otra persona con un código

El sistema SHALL permitir que un miembro de un hogar con cupo libre genere un código de invitación único, con formato legible (ej. `GRANA-XXXX`, sin caracteres ambiguos) y vencimiento a las 48 horas de su creación. El código se persiste en `household_invite`.

#### Scenario: Generación de código de invitación

- **WHEN** un miembro de un hogar con menos de dos miembros solicita invitar a alguien
- **THEN** el sistema genera un código único, lo persiste con `expires_at` 48 horas en el futuro, y lo muestra para compartir

#### Scenario: No se puede invitar si el hogar está completo

- **WHEN** un miembro de un hogar que ya tiene dos miembros intenta generar una invitación
- **THEN** el sistema rechaza la operación

### Requirement: El usuario puede unirse a un hogar con un código

El sistema SHALL permitir que un usuario sin hogar se una a un hogar existente ingresando un código de invitación válido, **únicamente a través de una operación privilegiada (`SECURITY DEFINER`) acotada al código**. El código debe existir, no estar vencido, no haber sido usado, y el hogar debe estar activo y tener cupo. La operación SHALL, de forma atómica: agregar al usuario como segundo miembro, marcar la invitación como usada, y reconfigurar el split por defecto a 50·50. Un usuario NO SHALL poder sumarse a un hogar mediante escritura directa del cliente sin una invitación válida, ni descubrir hogares ajenos enumerando invitaciones (ver el requisito de RLS).

#### Scenario: Unión exitosa con código válido

- **WHEN** un usuario sin hogar ingresa un código vigente, no usado, de un hogar activo con cupo
- **THEN** la operación privilegiada agrega al usuario como segundo miembro, marca la invitación como usada, y reconfigura el split por defecto a 50·50, todo de forma atómica

#### Scenario: Código vencido o usado es rechazado

- **WHEN** un usuario ingresa un código vencido (más de 48 h) o ya utilizado
- **THEN** el sistema rechaza la unión con un error explicativo distinguible (vencido / usado) y no modifica el hogar

#### Scenario: No se puede unir si el hogar está completo

- **WHEN** un usuario ingresa un código de un hogar que ya tiene dos miembros
- **THEN** el sistema rechaza la unión

#### Scenario: No se puede sumar a un hogar sin una invitación válida

- **WHEN** un usuario logueado intenta insertarse como miembro de un hogar ajeno por escritura directa (sin pasar por la operación privilegiada y sin un código válido)
- **THEN** la base rechaza el INSERT: el self-insert directo solo está permitido para el creador como primer miembro de su propio hogar

### Requirement: El usuario puede marcar un gasto como compartido con un split por porcentaje

El sistema SHALL permitir, mediante un toggle en el formulario de gasto, marcar un `expense` (cuenta cash/bank o tarjeta de crédito) como compartido. Un gasto compartido es una transacción **real** que impacta el saldo de quien paga, persistida con `is_shared = true` y `household_id`, más un reparto en `shared_expense_split` (una fila por miembro con su porcentaje y su monto asignado). El toggle solo está disponible si el usuario tiene un hogar activo con dos miembros. Los porcentajes SHALL sumar exactamente 100, cada uno SHALL estar entre **0 y 100**, y todos los miembros del hogar SHALL estar listados. Un porcentaje de **0** para un miembro es válido y significa que el gasto corresponde **íntegramente al otro miembro** (el pagador lo adelanta): no genera consumo propio del pagador y el otro le queda debiendo el total.

El control de reparto SHALL ofrecer los repartos frecuentes como **atajos de un gesto** —**Mitad** (50/50), **70/30**, **75/25** (los porcentajes son *tu parte*) y **Todo suyo** (el gasto es íntegramente del otro; fija `{pagador: 0, otro: 100}`)— más un disparador **"Otro"** que revela un editor de **porcentaje libre** (tu parte editable con el teclado del sistema; la del otro se calcula sola y se muestra no editable). El caso "lo pagué yo pero es 100% del otro" SHALL alcanzarse mediante el atajo **"Todo suyo"**: NO SHALL existir un toggle dedicado aparte para ese caso. NO SHALL ofrecerse un atajo "todo mío" (100% del pagador): un gasto 100% propio no se marca como compartido (se alcanza con "Otro" si hiciera falta). En **mobile**, el reparto SHALL visualizarse con una **barra proporcional Vos / [otro integrante]** —el nombre lo trae el registro de Hogar, no se escribe—, que puede mostrar porcentajes o montos. Los atajos y el editor SHALL estar disponibles tanto en el alta como en la edición. La presentación mobile de este control y su paridad entre web-mobile y nativo la fija el requirement «El despliegue de las secciones avanzadas es de superficie mínima y paritario entre las superficies mobile» de la capability `transactions`.

El split **por defecto del hogar** NO forma parte de esta relajación: su editor SHALL seguir acotado a `1..99` (el 0/100 es una decisión por-gasto, no la norma del hogar) y NO SHALL exponer el atajo "Todo suyo".

#### Scenario: Gasto compartido cash creado con split

- **WHEN** un usuario con hogar activo registra un gasto cash y activa "Compartir" con un split (ej. 50·50)
- **THEN** el sistema inserta la transacción con `type='expense'`, `is_shared=true` y `household_id`, impacta el saldo de la cuenta del pagador, e inserta una fila por miembro en `shared_expense_split`
- **AND** la suma de `amount_assigned` de los splits es igual al `amount` de la transacción

#### Scenario: Gasto que paga el usuario pero corresponde 100% al otro

- **WHEN** un usuario registra un gasto compartido y toca el atajo "Todo suyo"
- **THEN** el split queda `{pagador: 0%, otro: 100%}`, el saldo de la cuenta del pagador baja por el total, y se inserta la fila del otro con `amount_assigned` = total (y la del pagador con `0`)
- **AND** la deuda derivada refleja que el otro le debe el total al pagador
- **AND** el gasto NO aparece en el desglose "en qué se fue" del pagador (su parte es 0) y SÍ aparece completo en el del otro miembro

#### Scenario: Toggle oculto sin hogar de dos miembros

- **WHEN** un usuario sin hogar, o con un hogar de un solo miembro, abre el formulario de gasto
- **THEN** el toggle "Compartir" no se ofrece

#### Scenario: Porcentajes inválidos son rechazados

- **WHEN** el usuario confirma un gasto compartido cuyos porcentajes no suman exactamente 100, o algún porcentaje es negativo o mayor a 100
- **THEN** el sistema rechaza el input con error de validación

#### Scenario: El split por defecto del hogar no admite 0/100

- **WHEN** un usuario edita el split por defecto del hogar en `/shared/settings`
- **THEN** el editor lo mantiene acotado a `1..99` (el complemento del otro entre `99..1`)
- **AND** no se ofrece el atajo "Todo suyo" (0/100) en esa superficie

### Requirement: El reparto de un split no pierde ni inventa centavos

El sistema SHALL calcular los montos asignados de un split a partir de los porcentajes usando reparto de residuo (`Money.split`), de modo que la suma de los montos asignados sea exactamente igual al monto del gasto, sin centavos perdidos ni duplicados.

#### Scenario: Monto impar repartido 50·50

- **WHEN** se reparte un gasto de `$100,01` en un split 50·50
- **THEN** los montos asignados son `$50,01` y `$50,00` (o equivalente), y su suma es exactamente `$100,01`

### Requirement: Un gasto compartido de tarjeta en cuotas reparte el split en las cuotas hijas

El sistema SHALL soportar gastos compartidos pagados con tarjeta en cuotas. En ese caso los `shared_expense_split` se asocian a cada **cuota hija** (no a la transacción madre), de modo que cada cuota genera su propia porción de deuda en el mes de su vencimiento.

#### Scenario: Compra compartida en N cuotas

- **WHEN** un usuario registra un consumo compartido en tarjeta en 3 cuotas con split 50·50
- **THEN** el sistema crea la transacción madre y las 3 cuotas hijas, e inserta splits asociados a cada cuota hija
- **AND** la madre no tiene splits propios

### Requirement: La deuda neta del hogar se deriva por moneda y nunca se persiste

El sistema SHALL calcular la deuda neta entre los dos miembros como función pura de los splits y las liquidaciones registradas, separada por moneda (ARS y USD nunca se agregan). No existe columna de saldo de deuda cacheada; la deuda se recalcula en cada lectura. La convención de signo indica quién le debe a quién por moneda.

La derivación de deuda SHALL considerar **únicamente** splits de transacciones **compartidas** (`is_shared = true`): un split extraviado o legacy sobre una transacción no compartida NO SHALL contribuir a la deuda derivada. Esta restricción es defensiva y complementa el invariante que garantiza que una transacción no compartida no conserva splits.

#### Scenario: Deuda derivada de un único gasto compartido

- **WHEN** A paga un gasto de `$100 ARS` compartido 50·50 con B, y no hay liquidaciones
- **THEN** el sistema deriva que B le debe `$50 ARS` a A, sin persistir ese número

#### Scenario: Deuda separada por moneda

- **WHEN** hay gastos compartidos en ARS y en USD
- **THEN** el sistema reporta una deuda neta por cada moneda, nunca una suma combinada

#### Scenario: Deudas menores al centavo se descartan

- **WHEN** la deuda neta resultante en una moneda es menor a un centavo
- **THEN** el sistema la reporta como "están al día" en esa moneda

#### Scenario: Un split sobre una transacción no compartida no contamina la deuda

- **WHEN** existe una fila `shared_expense_split` cuyo `household_id` es el del hogar pero cuya transacción tiene `is_shared = false`
- **THEN** la deuda derivada la ignora (no aporta a ninguna moneda)

### Requirement: Las cuotas futuras no impactan la deuda hasta su vencimiento

El sistema SHALL excluir del cálculo de deuda las cuotas de tarjeta cuyo `due_date` es posterior al cierre del mes corriente; cada cuota recién impacta la deuda en el mes de su vencimiento.

#### Scenario: Cuota que vence el mes próximo no cuenta hoy

- **WHEN** existe una cuota compartida con `due_date` en el mes siguiente al actual
- **THEN** esa cuota no aporta a la deuda neta del periodo corriente
- **AND** sí aportará cuando llegue su mes de vencimiento

### Requirement: El reintegro de un gasto compartido se reparte y reduce la deuda

El sistema SHALL tratar un `reimbursement` asociado a un gasto compartido como un movimiento **también compartido**: hereda los porcentajes del split del gasto origen (para cuotas, los de la cuota hija correspondiente), se persiste con `is_shared = true`, `household_id` y filas en `shared_expense_split`. La función de deuda SHALL sumar los splits de gasto en positivo y los de reintegro en negativo, de modo que un reintegro recibido **reduce la deuda por la parte del miembro que no lo recibió**. Solo el reintegro **recibido** (`received_at` seteado) SHALL afectar la deuda; el pendiente no. Ambos subtipos ("a cuenta" y "en resumen") reducen la deuda por igual; el subtipo solo determina el efecto en el ledger personal de quien lo recibió (ya definido en `transactions`).

#### Scenario: Reintegro "a cuenta" recibido baja la deuda por la parte del otro

- **WHEN** A pagó un gasto compartido de `$100.000 ARS` 50·50 (B le debe `$50.000`) y luego recibe un reintegro "a cuenta" de `$20.000` sobre ese gasto
- **THEN** el reintegro hereda el split 50·50, el saldo de A sube `$20.000`, y la deuda de B pasa a `$40.000` (se descontó su parte, `$10.000`, del reintegro)

#### Scenario: Reintegro pendiente no afecta la deuda

- **WHEN** A declara un reintegro **esperado** (pendiente) sobre un gasto compartido, aún no recibido
- **THEN** la deuda de B no cambia hasta que el reintegro pase a recibido

#### Scenario: Reintegro reconciliado por un monto menor

- **WHEN** A esperaba un reintegro de `$20.000` sobre un gasto compartido 50·50 pero recibe `$18.000`
- **THEN** la deuda de B se reduce por su parte del monto **recibido** (`$9.000`), no del esperado

#### Scenario: Reintegro "en resumen" compartido alinea su efecto con el período

- **WHEN** A tiene un consumo compartido en tarjeta y recibe un reintegro "en resumen" sobre él
- **THEN** el reintegro hereda el split del consumo (o de la cuota que reduce) y baja la deuda de B por su parte, en el período de tarjeta correspondiente
- **AND** mientras el reintegro esté pendiente no afecta la deuda

### Requirement: El saldo entre los miembros se descompone en apertura del mes y movimiento del mes

El sistema SHALL derivar, por moneda y como función pura, la descomposición del saldo de deuda en dos términos: el **saldo de apertura** (la deuda que ya había entrado antes de que el mes corriente empezara) y el **movimiento del mes** (cuánto se movió la deuda durante el mes corriente). El saldo de hoy SHALL seguir siendo el que ya deriva la deuda neta del hogar, sin cambios: la descomposición lo explica, no lo reemplaza.

El saldo de apertura SHALL calcularse **filtrando las filas por fecha** y corriendo sobre ese subconjunto el mismo motor de deuda que deriva el saldo de hoy. Un split SHALL entrar en la apertura cuando su **mes de impacto** es anterior al mes corriente — el mes del `due_date` del período de tarjeta cuando hay uno, y el mes de la fecha del movimiento cuando no lo hay. Una liquidación SHALL entrar en la apertura cuando **su propia fecha** es anterior al mes corriente.

El movimiento del mes SHALL obtenerse **por diferencia** entre el saldo de hoy y el saldo de apertura, nunca por un segundo cálculo independiente: la identidad `apertura + movimiento = hoy` SHALL valer por construcción.

El sistema NO SHALL derivar el saldo de apertura pidiendo la deuda neta a una fecha pasada. La compuerta `asOf` de la deuda decide si ya llegó el mes de impacto de cada gasto, pero no filtra las liquidaciones por fecha, de modo que una fecha pasada devuelve un número plausible y equivocado.

#### Scenario: La apertura considera solo lo que ya había entrado a la deuda

- **WHEN** A pagó un gasto compartido el mes pasado y otro este mes
- **THEN** el saldo de apertura refleja únicamente el del mes pasado
- **AND** el movimiento del mes refleja únicamente el de este mes

#### Scenario: Una liquidación de este mes no borra la deuda que había al cierre del mes pasado

- **WHEN** B le debía `$100 ARS` a A al cierre del mes pasado y se lo pagó este mes
- **THEN** el saldo de apertura sigue diciendo que B le debía `$100 ARS` a A
- **AND** el movimiento del mes refleja el pago
- **AND** el saldo de hoy dice que están al día

#### Scenario: Los tres números cierran

- **WHEN** se deriva la descomposición para una moneda
- **THEN** el saldo de apertura más el movimiento del mes es exactamente el saldo de hoy

#### Scenario: La descomposición se deriva por moneda

- **WHEN** el hogar tiene deuda en ARS y en USD
- **THEN** el sistema deriva una apertura y un movimiento por cada moneda, nunca una suma combinada

#### Scenario: Una cuota de tarjeta entra en el mes de su vencimiento

- **WHEN** existe una cuota compartida comprada hace dos meses cuyo `due_date` cae en el mes corriente
- **THEN** esa cuota no aporta al saldo de apertura
- **AND** sí aporta al movimiento del mes

#### Scenario: Un gasto de contado entra en el mes de su fecha

- **WHEN** existe un gasto compartido en efectivo o débito, sin período de tarjeta, fechado el mes pasado
- **THEN** ese gasto aporta al saldo de apertura y no al movimiento del mes

### Requirement: La card de deuda muestra la descomposición junto al saldo, sin desbordarse

El sistema SHALL mostrar la descomposición del saldo dentro de la misma card que ya contesta "qué se deben hoy", sin agregar una card ni una pantalla. El titular (las iniciales con la flecha, el monto y la frase de quién le debe a quién) SHALL permanecer como está: la descomposición se suma debajo en pantallas chicas y al costado en escritorio.

Cada renglón de la descomposición SHALL llevar **su propia dirección**, porque el movimiento del mes puede ir para el lado contrario que el saldo de apertura. Un renglón cuyo monto es menor a un centavo SHALL decirlo en palabras en lugar de mostrar un cero.

La descomposición SHALL existir **por cada moneda activa** del hogar: cuando el dólar está activo tiene su propia descomposición, y cuando no lo está no se muestra una fila vacía.

El monto de cada renglón NO SHALL desbordar la card: cuando falta ancho, lo que se recorta SHALL ser el rótulo del renglón, nunca la cifra.

La descomposición SHALL vivir en una **superficie propia con un rótulo que la nombre**, y SHALL **cerrar con el saldo de hoy**: debajo de sus dos renglones, separada por una regla, una tercera línea repite el saldo del titular. Esa suma —y no una flecha dibujada— es lo que vincula el bloque con la cifra que explica. Las mismas líneas como texto suelto, al lado de un objeto compuesto como el titular, se leen como una nota al pie extraviada.

Esta card SHALL permanecer anclada a "hoy" y fuera del navegador de mes, y los rótulos de la descomposición SHALL nombrar el mes ("diciembre", "hasta noviembre") en vez de decir "este mes", para que no haya ambigüedad cuando el navegador esté en otro mes.

#### Scenario: En escritorio la descomposición va al costado

- **WHEN** el usuario mira la home de Compartido en una pantalla ancha
- **THEN** la descomposición se muestra al costado del titular
- **AND** la card no crece en alto por mostrarla

#### Scenario: En teléfono y en la app nativa la descomposición se apila

- **WHEN** el usuario mira la home de Compartido en un teléfono o en la app nativa
- **THEN** la descomposición se muestra debajo del titular, apilada

#### Scenario: Cada renglón lleva su dirección

- **WHEN** al cierre del mes pasado A le debía a B, y durante este mes la deuda se movió para el otro lado
- **THEN** el renglón de la apertura muestra la dirección A hacia B
- **AND** el renglón del mes muestra la dirección B hacia A

#### Scenario: Un mes sin movimiento lo dice en palabras

- **WHEN** la deuda no se movió durante el mes corriente
- **THEN** el renglón del mes lo dice en palabras en vez de mostrar un cero

#### Scenario: Un hogar sin dólares no muestra la descomposición en dólares

- **WHEN** el hogar no tiene actividad en dólares
- **THEN** la card no muestra una descomposición en dólares

#### Scenario: La descomposición cierra con el saldo del titular

- **WHEN** el usuario mira la descomposición
- **THEN** debajo de sus dos renglones, separada por una regla, aparece el saldo de hoy
- **AND** ese saldo es el mismo que muestra el titular de la card

#### Scenario: Los rótulos nombran el mes

- **WHEN** el mes corriente es diciembre
- **THEN** los renglones se rotulan "hasta noviembre" y "diciembre", no "este mes"

### Requirement: El usuario puede saldar deuda registrando una liquidación

El sistema SHALL permitir que el miembro deudor registre una liquidación (total o parcial) mediante un **drawer** (primitivo `Drawer` de `overlay-primitives`, mismo patrón que el alta de movimiento), disparado desde la home o la cuenta corriente. El drawer SHALL ofrecer **montos rápidos** (Total y parciales; el resto queda registrado en la cuenta corriente), la cuenta cash/bank de origen **con su saldo disponible** y su **identidad visual heredada** (color e icono resueltos server-side, igual que el resto de los selectores de cuenta — nunca una paleta propia por posición), la **fecha del movimiento** (editable, por defecto hoy y con piso en la fecha de alta del usuario, mismo control `DatePicker` que el alta de movimiento), una **anotación pedagógica** del monto por persona ("la parte de {otro} se registra como deuda a tu favor"), y un **aviso no bloqueante de saldo negativo** cuando la cuenta elegida quedaría en `disponible < 0`. El registro SHALL ejecutarse mediante una operación privilegiada atómica que crea la pata del pagador (movimiento `settlement`, `payer_id` server-side, en la fecha elegida) y la fila `settlement` (pendiente de asignación), sin pata huérfana. El movimiento `settlement` impacta el saldo pero NO cuenta como gasto. El monto SHALL ser mayor a cero. Un monto **mayor a la deuda vigente** en esa moneda SHALL estar permitido: salda la deuda e **invierte el saldo** por el excedente (el otro miembro queda debiéndolo), coherente con la deuda derivada; el drawer SHALL explicitar esa inversión tanto en el preview como en el estado de "enviado".

El campo de monto SHALL abrir **con la deuda vigente ya cargada**, en las dos plataformas: «Total precarga la deuda» (handoff de diseño del módulo). El valor se calcula siempre contra **la moneda activa**, nunca contra un total que mezcle ARS y USD. Cuando hay deuda en una sola moneda, el campo abre con la deuda en esa moneda, sin importar cuál sea; cuando hay deuda en las dos, aparece el selector de moneda y el campo abre con la deuda de la primera. Si la deuda llega de forma asincrónica, el campo SHALL cargarse **cuando llega**, una sola vez: nunca con un valor intermedio (un `0`, o una moneda supuesta antes de conocer la deuda), nunca pisando lo que la persona ya escribió, y nunca de nuevo porque la deuda se vuelva a leer. **Cambiar de moneda** en el selector es un pedido explícito y SHALL reemplazar el monto por la deuda de la moneda elegida: ni lo vacía ni conserva el número de la otra moneda.

El formulario de saldar SHALL entrar **sin scroll** en el caso común, con el botón de pagar a la vista, en las tres superficies: web en escritorio, web en el teléfono y la app nativa. Para eso SHALL seguir el **espaciado de los demás formularios de la app**, no uno propio: en web, el armazón del drawer de alta de movimiento (encabezado, cuerpo que scrollea y **pie fijo** con el botón de pagar —sin Cancelar, que no entra al lado en un teléfono: se cierra con la X del encabezado, como el alta de movimiento—, con el mismo padding y la misma separación entre bloques, más ajustada en el teléfono); en nativo, las filas agrupadas del formulario de movimiento nativo. En concreto:

- **Pagar desde** y **Fecha** SHALL ir en la misma línea que su título.
- La fecha SHALL ofrecer los atajos **Hoy** y **Ayer**, como el alta de movimiento, además del calendario. Ayer no se ofrece cuando cae antes de la fecha de alta del usuario.
- El campo de fecha SHALL medir lo que mide su contenido, no estirarse para llenar la fila, y SHALL ir **junto a Hoy y Ayer, alineado a la derecha**. En el teléfono la fecha va en formato corto (`11/12/26`).
- La cuenta de origen SHALL mostrar su saldo como **importe solo**, sin la palabra «disponible»: debajo del nombre de la cuenta, el número ya se lee como lo que tiene.
- La cuenta de origen SHALL mostrar su **ícono y color** (su identidad visual, la misma del listado de cuentas) en la fila de «Pagar desde» y en la lista para elegirla, en las dos plataformas.
- En el **teléfono** (web y nativo) NO SHALL mostrarse la línea «Le debés {monto} a {nombre}» sobre el monto: el chip Total ya muestra la deuda, y el monto gana aire. En escritorio se mantiene.
- El encabezado SHALL ser sólo el título «Saldar deuda», sin la línea «Compartido · {nombre}» encima.
- El selector de moneda SHALL usar la variante fina (`size="sm"`) del primitivo `Segmented`.
- Nada SHALL recortarse ni desbordar a lo ancho en un teléfono de **360 px**, en pesos ni en dólares: el saldo disponible de la cuenta, la fecha y los montos de las tarjetas entran completos.
- El símbolo junto al monto grande SHALL corresponder a la moneda activa (`$` o `U$D`, como en el alta de movimiento).
- Los montos rápidos (**Total** y **Mitad**) SHALL ocupar una sola línea cada uno, con el monto al lado del rótulo.
- **Qué pasa al pagar** SHALL conservar sus dos tarjetas (la cuenta y la deuda), con el valor de antes tachado y el de después, y una flecha entre ellas, en las dos plataformas: el espacio para eso se gana en el resto del formulario.
- El aviso de abajo SHALL aparecer sólo cuando dice algo que la tarjeta de la deuda no dice: el **resto** que queda por pagar, o la **inversión** cuando se paga de más. Cuando la deuda queda saldada, el `$0` de la tarjeta ya lo muestra y el aviso no se repite.
- La explicación de que el otro miembro confirma en qué cuenta lo recibió SHALL mostrarse en las dos plataformas.
- El formulario SHALL abrir con la **primera cuenta ya elegida**, en las dos plataformas, para que «Qué pasa al pagar» y el botón de pagar estén listos desde el primer momento; la persona la cambia si paga desde otra.
- El monto SHALL ofrecer la **calculadora** a su lado, en las dos plataformas, como el alta de movimiento.
- Un mismo monto SHALL leerse igual en web y en la app nativa: el redondeo para mostrarlo es siempre «la mitad hacia arriba» (la Mitad de $31.993 se lee $15.997 en las dos), sin depender de cómo redondea el motor de cada plataforma.

#### Scenario: Saldar total desde el drawer

- **WHEN** A debe `$50 ARS` y elige "Total" en el drawer desde su cuenta cash
- **THEN** se registra la liquidación de `$50 ARS` (pata del pagador + fila pendiente), su saldo baja, y la deuda con B queda saldada

#### Scenario: Saldar parcial deja el resto en la cuenta corriente

- **WHEN** A debe `$50 ARS` y registra una liquidación parcial de `$30 ARS`
- **THEN** se registra `$30 ARS` y el resto (`$20 ARS`) queda como saldo vivo en la cuenta corriente

#### Scenario: Anotación pedagógica del monto por persona

- **WHEN** A abre el drawer de saldar
- **THEN** ve el detalle pedagógico de qué representa el monto (la parte del otro como deuda a su favor)

#### Scenario: Aviso de saldo negativo al saldar

- **WHEN** A elige una cuenta cuyo `disponible` quedaría en negativo tras pagar
- **THEN** el drawer muestra el aviso no bloqueante de saldo negativo, sin impedir el pago

#### Scenario: Monto que excede la deuda invierte el saldo

- **WHEN** A debe `$50 ARS` y registra una liquidación de `$70 ARS`
- **THEN** se registra la liquidación de `$70 ARS`, la deuda con B queda saldada y el saldo se invierte: B le queda debiendo `$20 ARS` a A, coherente con la deuda derivada
- **AND** el drawer explicita la inversión en el preview y en el estado de "enviado", en lugar de mostrar un `$0` silencioso

#### Scenario: Elegir la fecha de la liquidación

- **WHEN** A abre el drawer de saldar y elige una fecha anterior a hoy (no previa a su alta)
- **THEN** la pata del pagador (`settlement`) se registra con esa fecha, igual que cualquier otro movimiento

#### Scenario: El monto abre con la deuda cargada

- **WHEN** A debe `$50 ARS` (y nada en dólares) y abre la pantalla de saldar
- **THEN** el campo de monto ya muestra `50`, sin selector de moneda

#### Scenario: Deuda sólo en dólares abre en dólares

- **WHEN** A debe `US$ 30` (y nada en pesos) y abre la pantalla de saldar
- **THEN** el campo de monto muestra `30` en dólares, sin selector de moneda y sin un `0` en pesos

#### Scenario: Cambiar de moneda muestra la deuda de la moneda elegida

- **WHEN** A debe `$50 ARS` y `US$ 30`, abre la pantalla de saldar y elige USD en el selector
- **THEN** el campo abre con `50` (pesos) y, al elegir USD, pasa a mostrar `30`, no un campo vacío ni el `50` anterior

#### Scenario: La deuda que llega tarde no pisa lo escrito (mobile)

- **WHEN** la deuda se lee de forma asincrónica y se vuelve a leer mientras A está en la pantalla
- **THEN** el campo se carga una sola vez, cuando la deuda llega, y una nueva lectura no reemplaza lo que A haya escrito

#### Scenario: El formulario de saldar entra sin scroll

- **WHEN** A abre saldar en web (escritorio o teléfono) o en la app nativa, debiendo en una o en dos monedas
- **THEN** ve el monto, la cuenta, la fecha, qué pasa al pagar y el botón de pagar sin tener que scrollear

#### Scenario: Hoy y Ayer cambian la fecha

- **WHEN** A toca «Ayer» en la fila de la fecha
- **THEN** la fecha pasa a ser la de ayer, y «Hoy» la devuelve a hoy

#### Scenario: Abre con una cuenta elegida

- **WHEN** A abre saldar teniendo una o más cuentas
- **THEN** la primera cuenta aparece elegida en «Pagar desde», «Qué pasa al pagar» se muestra y el botón de pagar está habilitado
- **AND** si A elige otra cuenta, la liquidación sale de esa

#### Scenario: La Mitad se lee igual en web y en la app nativa

- **WHEN** A debe $31.993 y mira el chip Mitad
- **THEN** lee `$ 15.997` tanto en web como en la app nativa

#### Scenario: Saldar todo no repite el aviso

- **WHEN** el monto cubre exactamente la deuda
- **THEN** la tarjeta de la deuda muestra `$0` y no aparece el aviso de abajo
- **AND** con un monto menor aparece «Seguís debiéndole…», y con uno mayor aparece la inversión

### Requirement: El receptor asigna la cuenta donde recibió la liquidación

El sistema SHALL mostrarle al miembro receptor las liquidaciones pendientes de asignar, y permitirle elegir la cuenta cash/bank donde recibió el dinero. La confirmación SHALL ejecutarse mediante una **operación privilegiada atómica** que valida que el caller es el receptor y que la liquidación está pendiente, crea un movimiento `settlement` real en esa cuenta (su saldo sube, sin contar como ingreso) con la fecha de asignación, y marca la liquidación como completada, en una sola transacción. La deuda neta se recalcula en consecuencia. No existe un paso de aceptar/rechazar.

La corrección de errores SHALL ser libre mientras la liquidación está **pendiente** (solo existe la pata del pagador, que es su propio movimiento). Una vez **completada**, la pata del receptor es un movimiento de otro usuario; revertir la liquidación SHALL realizarse mediante una operación privilegiada acotada al hogar que revierte ambas patas de forma atómica, no mediante escritura cross-user desde el cliente. La tabla `settlement` NO SHALL aceptar escritura directa del cliente (INSERT/UPDATE): todas sus transiciones de estado pasan por operaciones privilegiadas.

#### Scenario: El receptor asigna su cuenta y recibe el ingreso

- **WHEN** B ve una liquidación pendiente de `$50 ARS` de A y selecciona su cuenta cash
- **THEN** la operación privilegiada crea un movimiento `settlement` entrante de `$50 ARS` en la cuenta de B, marca la liquidación como completada, y la deuda neta se reduce en consecuencia

#### Scenario: Solo el receptor puede confirmar

- **WHEN** un miembro que no es el receptor de la liquidación intenta confirmarla
- **THEN** la operación privilegiada rechaza la confirmación

#### Scenario: Corrección libre mientras está pendiente

- **WHEN** A registró una liquidación equivocada que aún está pendiente de asignación por B
- **THEN** A puede eliminar la liquidación; eliminarla borra su propia pata `settlement` (gobernada por la RLS owner-only de `transactions`) y la fila `settlement` cascadea, restaurando su saldo

#### Scenario: Revertir una liquidación completada usa una operación privilegiada

- **WHEN** se necesita deshacer una liquidación que B ya completó
- **THEN** la reversión la realiza una operación privilegiada acotada al hogar que elimina ambas patas (la de A y la de B) de forma atómica
- **AND** el cliente no intenta borrar el movimiento del otro usuario directamente

#### Scenario: Un miembro no puede mutar campos arbitrarios de una liquidación

- **WHEN** un miembro intenta hacer UPDATE directo de una fila `settlement` (cambiar monto, receptor, estado, etc.)
- **THEN** la base rechaza la escritura: no existe policy de UPDATE directa sobre `settlement`

### Requirement: El nombre del hogar se presenta readonly y se edita en un drawer enfocado (web)

En `apps/web`, la ruta `/shared/settings` SHALL mostrar el nombre actual del hogar como **valor readonly** (sin input inline), acompañado de una acción `Editar` neutra/secundaria. La acción `Editar` SHALL abrir un `Drawer` (primitivo de `overlay-primitives`) que contiene el input de nombre existente y acciones `Guardar`/`Cancelar`. El guardado SHALL invocar la misma mutación existente `updateHouseholdConfig({ name })`, sin redirect nuevo; `Cancelar`, cerrar por scrim o `Esc` SHALL descartar la edición sin efecto. El CTA `Guardar` (acción positiva de confirmación) SHALL ser el único elemento verde del flujo; el disparador `Editar` SHALL permanecer neutro/secundario.

#### Scenario: El nombre se muestra readonly con acción de edición

- **WHEN** un usuario abre `/shared/settings`
- **THEN** ve el nombre actual del hogar como texto readonly y un botón `Editar` neutro, sin input inline

#### Scenario: Editar el nombre desde el drawer

- **WHEN** el usuario presiona `Editar` en la sección de nombre
- **THEN** se abre un drawer con el input de nombre precargado y acciones `Guardar`/`Cancelar`
- **WHEN** el usuario cambia el nombre y presiona `Guardar`
- **THEN** el sistema invoca `updateHouseholdConfig({ name })`, refresca la vista y el nuevo nombre aparece readonly en la página

#### Scenario: Cancelar la edición del nombre no tiene efecto

- **WHEN** el usuario abre el drawer de nombre y lo cierra con `Cancelar`, scrim o `Esc`
- **THEN** el drawer se cierra, no se invoca ninguna mutación y el nombre permanece sin cambios

### Requirement: El usuario puede configurar el split por defecto del hogar

El sistema SHALL permitir editar el split por defecto del hogar (ej. 50·50, 60·40), que se preselecciona al marcar un gasto como compartido. Los porcentajes SHALL sumar 100 y cada uno SHALL ser ≥ 1. El split por defecto puede sobrescribirse gasto por gasto.

En `apps/web`, cuando el hogar tiene dos miembros, la sección de split por defecto de `/shared/settings` SHALL mostrar un **resumen readonly** con **ambos integrantes y su porcentaje** (de los datos que `getHousehold()` ya provee), acompañado de una acción `Editar` neutra/secundaria. La edición SHALL ocurrir en un `Drawer` enfocado que muestra el porcentaje del **primer integrante** como input **editable** y el del segundo como **complemento derivado** (`100 - primero`), sin permitir editar el segundo directamente, con acciones `Guardar`/`Cancelar`. El guardado SHALL invocar la misma mutación existente `updateHouseholdConfig({ default_split })` con el primer porcentaje editado y su complemento. Esto es una presentación legible de datos ya disponibles; no cambia la regla de derivación ni la validación. El CTA `Guardar` SHALL ser la única acción verde; el disparador `Editar` SHALL permanecer neutro/secundario.

#### Scenario: Cambiar el split por defecto a 60·40

- **WHEN** un miembro configura el split por defecto en 60·40 y guarda
- **THEN** los nuevos gastos compartidos preseleccionan 60·40, sin alterar los splits de gastos ya registrados

#### Scenario: La pantalla muestra el resumen readonly de ambos integrantes

- **WHEN** un hogar de dos miembros abre `/shared/settings`
- **THEN** la sección de split muestra un resumen readonly con el nombre y porcentaje de cada integrante, y un botón `Editar` neutro, sin input inline

#### Scenario: Editar el reparto desde el drawer deriva el complemento

- **WHEN** el usuario presiona `Editar` en la sección de reparto y se abre el drawer
- **THEN** ve el porcentaje del primer integrante como input editable y el del segundo como `100 - primero`, no editable
- **WHEN** cambia el porcentaje del primer integrante y presiona `Guardar`
- **THEN** el sistema invoca `updateHouseholdConfig({ default_split })` con el primer porcentaje y su complemento derivado, refresca la vista y el resumen readonly refleja los nuevos porcentajes

#### Scenario: Cancelar la edición del reparto no tiene efecto

- **WHEN** el usuario abre el drawer de reparto y lo cierra con `Cancelar`, scrim o `Esc`
- **THEN** el drawer se cierra, no se invoca ninguna mutación y el reparto permanece sin cambios

### Requirement: El usuario puede salir del hogar solo si no hay deuda viva

El sistema SHALL permitir que un miembro salga del hogar, desvinculándolo, siempre que no exista deuda neta pendiente en ninguna moneda ni dirección, **ni una regla de recurrencia compartida activa**. Los gastos compartidos históricos se conservan. Si el hogar queda sin miembros, se marca inactivo.

El sistema SHALL bloquear la salida mientras exista al menos una regla de recurrencia compartida activa (con `household_id` y estado activo), pidiendo al usuario que primero pause o elimine esa regla. Este bloqueo es server-side, consistente con el bloqueo por deuda viva y por liquidaciones pendientes.

**Quien sale no pierde el nombre de sus movimientos.** Antes de desvincularlo, el sistema SHALL crear para el miembro que sale una copia propia de cada categoría y subcategoría del hogar que sus movimientos o recurrencias **no compartidos** referencian, y SHALL apuntar esos movimientos y recurrencias a la copia. Los movimientos compartidos históricos siguen apuntando a la categoría del hogar. Las categorías del hogar no se borran ni cambian de dueño al salir un miembro.

En `apps/web`, la ruta `/shared/settings` SHALL pedir **confirmación explícita** antes de ejecutar la salida: el botón "Salir del hogar" abre un `Dialog` (primitivo de confirmación definido en `overlay-primitives`) y la mutación de salida SHALL invocarse únicamente al confirmar desde el diálogo. Cancelar, cerrar por scrim o presionar `Esc` SHALL descartar la confirmación sin efecto. El bloqueo por deuda viva SHALL seguir siendo server-side; cuando la salida se bloquea, el motivo SHALL renderizarse como error inline dentro del cuerpo del diálogo, que permanece abierto. El CTA de confirmación SHALL usar `<Button variant="destructive">`.

#### Scenario: Salida bloqueada por deuda viva

- **WHEN** un miembro con deuda neta distinta de cero en alguna moneda intenta salir del hogar
- **THEN** el sistema bloquea la salida y explica que primero debe saldar la deuda

#### Scenario: Salida bloqueada por regla recurrente compartida activa

- **WHEN** un miembro sin deuda viva intenta salir del hogar pero existe una regla de recurrencia compartida activa
- **THEN** el sistema bloquea la salida y explica que primero debe pausar o eliminar esa regla recurrente compartida

#### Scenario: Salida exitosa sin deuda

- **WHEN** un miembro sin deuda viva ni reglas recurrentes compartidas activas confirma salir del hogar
- **THEN** el sistema lo desvincula, conserva los gastos compartidos históricos, y marca el hogar inactivo si queda sin miembros

#### Scenario: Quien sale conserva sus categorías del hogar como propias

- **WHEN** Julieta sale del hogar teniendo gastos propios clasificados con la categoría del hogar "Hogar - La Foresta"
- **THEN** el sistema crea la categoría propia "Hogar - La Foresta" para Julieta y apunta esos gastos a ella
- **AND** los gastos compartidos históricos del hogar siguen apuntando a la categoría del hogar
- **AND** Cristian sigue viendo y usando la categoría del hogar sin cambios

#### Scenario: La salida requiere confirmación explícita (web)

- **WHEN** un usuario en `/shared/settings` presiona "Salir del hogar"
- **THEN** se abre un diálogo de confirmación y la salida todavía NO se ejecuta
- **WHEN** el usuario cancela el diálogo (botón cancelar, scrim o Esc)
- **THEN** el diálogo se cierra y el usuario permanece en el hogar, sin efecto alguno
- **WHEN** el usuario confirma desde el diálogo
- **THEN** el sistema ejecuta la salida (sujeta al bloqueo por deuda viva) y, en éxito, lo lleva de vuelta a `/shared`

### Requirement: Las monedas del hogar son ARS y USD por defecto

El sistema SHALL operar el hogar sobre las mismas monedas que el resto de la app (ARS y USD habilitadas por defecto), sin una tabla de configuración de monedas por hogar. La deuda se calcula por moneda; no hay conversión automática entre ARS y USD.

#### Scenario: No hay conversión entre monedas

- **WHEN** existe deuda en ARS y en USD
- **THEN** el sistema las reporta y se saldan por separado, sin convertir una en la otra

### Requirement: Un miembro puede leer los datos compartidos de su hogar

El sistema SHALL aplicar Row Level Security sobre las tablas del módulo (`household`, `household_member`, `household_invite`, `shared_expense_split`, `settlement`) de forma que un usuario solo acceda a los datos de su propio hogar. En particular, las **invitaciones** (`household_invite`) SHALL ser legibles **solo por miembros** del hogar al que pertenecen; un no-miembro NO SHALL poder enumerar ni leer invitaciones ajenas (la resolución de un código para unirse ocurre dentro de la operación privilegiada de unión, no por lectura directa). Adicionalmente, un miembro SHALL poder leer las cuentas del otro miembro estrictamente en la medida necesaria para seleccionar destino/origen al liquidar.

#### Scenario: Lectura acotada al propio hogar

- **WHEN** un usuario consulta `shared_expense_split` o `settlement`
- **THEN** la base retorna únicamente las filas cuyo `household_id` corresponde al hogar del usuario

#### Scenario: Un extraño no ve datos del hogar

- **WHEN** un usuario que no pertenece a un hogar consulta sus datos compartidos
- **THEN** la base no retorna ninguna fila de ese hogar

#### Scenario: Un no-miembro no puede enumerar invitaciones ajenas

- **WHEN** un usuario logueado consulta `household_invite` de un hogar del que no es miembro
- **THEN** la base no retorna ninguna invitación (la lectura de invitaciones está acotada a miembros)

### Requirement: El dueño de un split de gasto compartido es miembro del hogar

El sistema SHALL garantizar en la base que el `user_id` de todo `shared_expense_split` sea miembro del `household_id` de ese split. No SHALL poder asignarse una parte a un usuario que no pertenece al hogar.

#### Scenario: Split a un no-miembro es rechazado

- **WHEN** se intenta insertar o actualizar un `shared_expense_split` cuyo `user_id` no es miembro del `household_id`
- **THEN** la base rechaza la operación con error de invariante

### Requirement: Un usuario pertenece a lo sumo a un hogar activo

El sistema SHALL garantizar en la base que un usuario sea miembro de **a lo sumo un hogar activo** (`household.is_active = true`) a la vez. El alta de membresía —tanto del creador como del segundo miembro vía la operación privilegiada de unión— SHALL respetar este invariante.

#### Scenario: No se puede pertenecer a dos hogares activos

- **WHEN** un usuario que ya es miembro de un hogar activo intenta agregarse a un segundo hogar activo
- **THEN** la base rechaza el alta de membresía con error de invariante

### Requirement: Las superficies visibles de Compartido usan lenguaje llano, sin jerga contable

El sistema SHALL nombrar las superficies y los rótulos visibles del módulo Compartido en **castellano natural, sin jerga contable**, de modo que un usuario sin background financiero entienda qué hace cada pantalla y de dónde sale cada número. El **modelo interno** (libro derivado por moneda, contraasiento, deuda en reloj de impacto) NO forma parte de este requisito: es interno y puede conservar su nomenclatura de dominio. Las **rutas** tampoco: son código y SHALL estar en inglés (spec `project-conventions`), como `/shared/current-account`.

En particular: el acceso desde el hub SHALL llamarse en términos de la acción ("ver el detalle"), no del objeto interno ("cuenta corriente"); la dirección de la deuda SHALL expresarse como una relación entre personas ("le debés a {name}" / "{name} te debe" / "están al día"), no con fórmulas ("a favor de"); los términos de asiento ("liquidación", "contraasiento", "importe", "ecuación") SHALL presentarse en su equivalente llano ("pago", "anulación", "monto", "desglose"), de forma **consistente** (un mismo concepto, una sola palabra en toda la superficie). El término **"reintegro"** SHALL conservarse (es preciso y conocido por la base de usuarios).

#### Scenario: El acceso desde el hub se nombra por la acción

- **WHEN** el usuario ve la franja de deuda en el hub de Compartido
- **THEN** el acceso a la pantalla de detalle se rotula como "Ver el detalle" (no "Cuenta corriente")

#### Scenario: La dirección de la deuda se lee como relación entre personas

- **WHEN** hay deuda viva en una moneda
- **THEN** la dirección se expresa como "le debés a {name}" o "{name} te debe", no como "a favor de"

#### Scenario: Un mismo concepto usa una sola palabra

- **WHEN** la pantalla menciona una liquidación en cualquier punto (filtro, agregado, aviso, confirmación)
- **THEN** usa siempre "pago" (nunca mezcla "liquidación" y "pago" para el mismo concepto)

### Requirement: La reversión de una liquidación es un contraasiento, no un borrado

El sistema SHALL revertir una liquidación **completada** mediante un **contraasiento**: la liquidación original se preserva marcada como `reversed` y se registra un asiento opuesto que anula su efecto, de modo que el historial conserva ambas líneas (la original tachada como "Revertida" y el "Contraasiento"). La reversión SHALL ejecutarse mediante una operación privilegiada acotada al hogar (`SECURITY DEFINER`), que restaura el `disponible` de ambas cuentas con patas `settlement` opuestas y deja la deuda neta como si la liquidación no hubiera ocurrido (la original y el contraasiento se cancelan). NO SHALL borrarse físicamente ninguna fila.

#### Scenario: Revertir preserva la historia

- **WHEN** se revierte una liquidación completada
- **THEN** la liquidación original queda marcada como revertida (no se borra) y se agrega un contraasiento que anula su efecto
- **AND** el extracto muestra ambas líneas y la deuda neta vuelve al estado previo

#### Scenario: El saldo de las cuentas se restaura

- **WHEN** se revierte una liquidación completada de `$X`
- **THEN** el `disponible` del pagador sube `$X` y el del receptor baja `$X` (patas opuestas), sin borrar los movimientos originales

### Requirement: Los splits de un gasto compartido respetan un invariante simétrico con is_shared

El sistema SHALL garantizar en la base un invariante **simétrico** entre `transactions.is_shared` y las filas `shared_expense_split`, evaluado **por `transaction_id`** y **diferido a fin de transacción** (los splits se insertan/borran fila por fila):

- Una transacción **compartida** (`is_shared = true`) **que porta splits** SHALL tener la suma de `amount_assigned` de sus splits **exactamente igual** a su `amount`.
- Una transacción **no compartida** (`is_shared = false`) NO SHALL conservar **ningún** split.

El invariante SHALL implementarse con dos guardas complementarias, de modo que ninguna variante incompleta pase inadvertida:

- Un chequeo que se dispara al mutar splits (INSERT/UPDATE/DELETE de `shared_expense_split`) y valida el **estado final** de la transacción (no un early-return): si es compartida, los splits suman; si no, no debe quedar ninguno.
- Un chequeo diferido sobre la transición `transactions.is_shared → false` que captura el caso de "cambié el flag pero no borré los splits" (donde ninguna fila de split cambió y el primer chequeo no se enteraría).

La transacción **madre** de una compra en cuotas es compartida pero **no porta splits propios** (viven en las cuotas hijas); queda naturalmente exenta del chequeo de suma (ninguna fila de split la referencia). La transición `is_shared = true → false` acompañada del borrado de todos los splits en la **misma transacción** SHALL pasar el invariante (al commit ya no quedan splits).

#### Scenario: Splits que no cubren el total son rechazados

- **WHEN** al cierre de una transacción los splits de un gasto compartido suman un monto distinto al `amount` de la transacción
- **THEN** la base aborta la transacción con error de invariante

#### Scenario: Reparto válido pasa el invariante

- **WHEN** un gasto de `$100,01` se reparte 50·50 en `$50,01` + `$50,00`
- **THEN** la suma es exactamente `$100,01` y el invariante se satisface

#### Scenario: Una transacción no compartida no puede conservar splits

- **WHEN** al cierre de una transacción con `is_shared = false` aún existen filas en `shared_expense_split` para su `transaction_id`
- **THEN** la base aborta la transacción con error de invariante

#### Scenario: Insertar un split sobre una transacción no compartida es rechazado

- **WHEN** se intenta insertar (o actualizar) un `shared_expense_split` cuya transacción tiene `is_shared = false`, sin ningún UPDATE de la transacción
- **THEN** al cierre la base lo rechaza con error de invariante

#### Scenario: La madre de cuotas compartida sin splits propios no viola el invariante

- **WHEN** una compra compartida en cuotas tiene la madre `is_shared = true` sin splits propios y las cuotas hijas con sus splits que suman su monto
- **THEN** el invariante se satisface (la madre no es evaluada por suma; cada hija suma su `amount`)

### Requirement: No se puede borrar ni descompartir un gasto compartido cubierto por una liquidación posterior

El sistema SHALL impedir **tanto el borrado como la descompartición** (`is_shared = true → false`) de un movimiento compartido cuando exista una liquidación (`settlement`) **vigente en el mismo hogar, en la misma moneda, con fecha igual o posterior** a la fecha de impacto del movimiento (`coalesce(due_date, date)`), porque en el extracto (cuenta corriente) esa liquidación quedó calculada sobre un saldo que incluía ese movimiento: borrarlo o descompartirlo reescribiría en silencio un saldo ya liquidado. La fecha de la liquidación es la de su movimiento de pagador (`payer_movement_id`). Recíprocamente, un movimiento **posterior a toda liquidación** de su moneda SHALL poder borrarse/descompartirse libremente (no afecta lo ya saldado), y una liquidación en una moneda NO SHALL bloquear un movimiento de la otra.

**SÓLO UNA LIQUIDACIÓN VIGENTE PROTEGE ALGO.** Las guardas SHALL considerar vigentes las liquidaciones `completed` y `pending_receipt` —en esta última la plata ya salió de la cuenta del pagador aunque el receptor todavía no haya asignado la suya—, y NO SHALL considerar vigentes ni una liquidación **correctamente revertida** (`reversed`, con su contraasiento presente) ni la fila `contra` que la neutraliza.

Una liquidación revertida no saldó nada: junto con su contraasiento suma cero. Seguir bloqueando por ella no protege ningún saldo y, peor, **convierte en falso el consejo que las guardas obligan a dar**. Revertir conserva la original y agrega un contraasiento fechado el día de la reversión, así que con el predicado anterior revertir no destrababa nada y además agregaba un bloqueo más nuevo que cualquier movimiento pasado: al usuario se le pedía hacer algo irreversible que lo dejaba igual de trabado, o peor. Una salida que no funciona es peor que no ofrecer ninguna.

Esto NO SHALL cambiar **cómo se calcula la deuda**: el original revertido y su contraasiento siguen contando los dos y siguen cancelándose entre sí. Lo único que cambia es qué considera la guarda que hay para proteger.

El mensaje que la aplicación muestra al dispararse una guarda SHALL nombrar **la acción disponible para el estado de la liquidación que bloquea**, y NO SHALL decir siempre «revertir»: una liquidación **completada** se revierte con un contraasiento; una **pendiente de asignación** se cancela, borrando la pata del pagador —su propio movimiento—, lo que retira la fila entera. La operación de reversión sólo acepta liquidaciones completadas, de modo que indicar «revertir» sobre una pendiente manda al usuario a algo que el sistema no ofrece para ese estado.

Cancelar una pendiente SHALL ser potestad de quien la registró. Cuando la que bloquea la registró el otro miembro, el mensaje SHALL decir que tiene que cancelarla esa persona, y NO SHALL pedirle al usuario una acción que no puede ejecutar.

Cuando más de una liquidación vigente bloquea, el mensaje SHALL decirlo, para que resolver una y volver a chocar con la siguiente no se lea como que la primera no sirvió.

En todos los casos el consejo SHALL ser cierto: la acción indicada SHALL destrabar efectivamente la operación. El sistema NO SHALL indicar una salida que deje al usuario en el mismo lugar después de seguirla.

Ambas guardas SHALL vivir en la base: un trigger `BEFORE DELETE` y un trigger `BEFORE UPDATE` (acotado a la transición de `is_shared` a `false`) sobre `transactions`, evaluados **por fila**, de modo que solo se guarden las filas que **portan splits** (cada cuota hija por su propia fecha de impacto; la madre de cuotas y las patas `settlement`, que no portan splits, quedan exentas). Las guardas SHALL lanzar un `SQLSTATE` distinguible (`GRN01`) que la capa de aplicación mapea al mensaje explicativo descripto arriba, resuelto según el estado de la liquidación que bloquea.

Las dos guardas SHALL compartir el mismo criterio de vigencia. Corregir una sola dejaría el sistema contestando distinto a dos preguntas que este requirement define juntas.

**LA GUARDA SHALL EVALUARSE SOBRE LA VERDAD COMPLETA, NO SOBRE LO QUE VE QUIEN LA DISPARA.** La fila `settlement` la ven los dos miembros del hogar, pero su fecha vive en el movimiento del pagador, que es **personal** y por RLS sólo ve su dueño. Evaluada con los permisos del que ejecuta el borrado o la descompartición, la guarda no encontraba las liquidaciones registradas por el **otro** miembro y dejaba pasar la operación: protegía únicamente contra uno mismo, justo al revés de lo que el requirement busca. Las guardas SHALL correr con permisos elevados (`SECURITY DEFINER`), y la consulta de cobertura SHALL estar definida **una sola vez** y no ser invocable por la aplicación.

El **mensaje** SHALL derivarse de esa misma respuesta, no de una consulta propia del cliente. Un cliente que lista las liquidaciones del hogar no ve la fecha de las ajenas, así que cuando la que bloquea es del otro miembro no ve ninguna y cae en el consejo genérico «revertí la liquidación» —que sobre una pendiente ajena ni corresponde al estado ni es ejecutable por quien lo lee—. La aplicación SHALL preguntar por un RPC que responda con los mismos permisos que la guarda, limitado a los movimientos que el usuario ya puede ver.

#### Scenario: Borrado bloqueado por una liquidación posterior en la misma moneda

- **WHEN** un usuario intenta borrar un gasto compartido y existe una liquidación en la misma moneda con fecha igual o posterior a la del gasto
- **THEN** la base rechaza el borrado (SQLSTATE `GRN01`) y la aplicación explica qué hay que hacer con esa liquidación según su estado

#### Scenario: Descompartir bloqueado por una liquidación posterior en la misma moneda

- **WHEN** un usuario intenta descompartir un gasto compartido y existe una liquidación en la misma moneda con fecha igual o posterior a la del gasto
- **THEN** la base rechaza la transición `is_shared → false` (SQLSTATE `GRN01`) y la aplicación muestra el mensaje explicativo

#### Scenario: Movimiento posterior a toda liquidación se puede descompartir/borrar

- **WHEN** un usuario descomparte o borra un gasto compartido cuya fecha es posterior a la de toda liquidación de esa moneda en el hogar
- **THEN** la operación procede y la deuda derivada se recalcula sin ese gasto (la liquidación anterior no lo cubría)

#### Scenario: Una liquidación en otra moneda no bloquea

- **WHEN** existe una liquidación en ARS y el usuario descomparte/borra un gasto en USD (o viceversa)
- **THEN** la guarda no se dispara (la moneda no coincide)

#### Scenario: La liquidación que bloquea la registró el otro miembro

- **WHEN** existe una liquidación vigente registrada por el otro miembro del hogar, con fecha igual o posterior a la del gasto, y el dueño del gasto intenta descompartirlo o borrarlo
- **THEN** la guarda se dispara igual (SQLSTATE `GRN01`) y el mensaje nombra el estado de esa liquidación y quién la registró, aunque el usuario no pueda verla por su cuenta

#### Scenario: Revertir una liquidación no queda bloqueado por las guardas

- **WHEN** una operación privilegiada revierte una liquidación borrando o contra-asentando sus patas `settlement`
- **THEN** las guardas no se disparan (las patas son `is_shared = false`, no portan splits) y la reversión procede

#### Scenario: Una liquidación revertida deja de bloquear

- **WHEN** la única liquidación que cubría un gasto compartido fue revertida y su contraasiento existe, y el usuario intenta descompartir o borrar ese gasto
- **THEN** la guarda no se dispara y la operación procede

#### Scenario: El contraasiento no bloquea por su propia fecha

- **WHEN** el contraasiento de una liquidación revertida está fechado hoy, y el usuario intenta descompartir un gasto compartido anterior
- **THEN** la guarda no se dispara por esa fila `contra`

#### Scenario: Una liquidación pendiente de asignación sigue bloqueando

- **WHEN** existe una liquidación `pending_receipt` en la misma moneda con fecha igual o posterior a la del gasto, y el usuario intenta descompartirlo
- **THEN** la guarda se dispara: la plata ya salió de la cuenta del pagador

#### Scenario: Una liquidación completada sigue bloqueando

- **WHEN** existe una liquidación `completed` en la misma moneda con fecha igual o posterior a la del gasto, y el usuario intenta descompartirlo
- **THEN** la guarda se dispara igual que antes de esta corrección

#### Scenario: Revertir una de dos liquidaciones no destraba si la otra sigue vigente

- **WHEN** dos liquidaciones cubren la fecha del gasto, el usuario revierte una y la otra sigue `completed`
- **THEN** la guarda se sigue disparando
- **AND** el mensaje dice que hay más de una liquidación bloqueando

#### Scenario: El mensaje nombra revertir ante una liquidación completada

- **WHEN** la guarda se dispara por una liquidación `completed`
- **THEN** el mensaje indica revertir esa liquidación

#### Scenario: El mensaje nombra cancelar ante una liquidación pendiente propia

- **WHEN** la guarda se dispara por una liquidación `pending_receipt` registrada por el propio usuario
- **THEN** el mensaje indica cancelar esa liquidación, no revertirla

#### Scenario: El mensaje no pide cancelar una liquidación pendiente ajena

- **WHEN** la guarda se dispara por una liquidación `pending_receipt` registrada por el otro miembro del hogar
- **THEN** el mensaje dice que esa liquidación tiene que cancelarla quien la registró

#### Scenario: Cancelar una liquidación pendiente destraba sin tocar el predicado

- **WHEN** el pagador cancela la liquidación `pending_receipt` que bloqueaba y vuelve a intentar la operación
- **THEN** la guarda no se dispara, porque la fila de liquidación ya no existe

### Requirement: Descompartir un gasto es una operación atómica sin splits huérfanos

El sistema SHALL reconciliar la descompartición de un gasto (toggle "Compartir" → off sobre un gasto ya compartido) mediante una **única operación atómica** (RPC) que, en la misma transacción de base, marca las transacciones afectadas como `is_shared = false` / `household_id = null` y borra sus `shared_expense_split`. NO SHALL usarse el patrón cliente de `DELETE` de splits seguido de `UPDATE` del flag en llamadas separadas, que deja splits huérfanos al disparar el invariante diferido.

La operación SHALL derivar **server-side** el conjunto completo de transacciones afectadas a partir de un **único id raíz**: el gasto raíz, sus **cuotas hijas** (si es una compra en cuotas), y los **reintegros vinculados** a cualquiera de ellos. NO SHALL aceptar una lista arbitraria de ids provista por el cliente.

La operación SHALL correr con privilegios del invocador (`SECURITY INVOKER`) y validar **explícitamente** que hay un usuario autenticado y que la raíz pertenece al caller (porque las transacciones compartidas tienen lectura cross-user, un intento ajeno resultaría de otro modo en un UPDATE de cero filas y un "éxito" silencioso). SHALL bloquear las filas afectadas (`FOR UPDATE`) en orden determinista y estar acotada con `REVOKE EXECUTE FROM PUBLIC` / `GRANT EXECUTE ... TO authenticated`.

Al completarse, NO SHALL quedar ningún split sobre las transacciones descompartidas (garantizado por el invariante simétrico), y la operación SHALL estar sujeta a la guarda de liquidaciones (ver el requisito de la guarda temporal).

#### Scenario: Descompartir un gasto simple limpia sus splits atómicamente

- **WHEN** un usuario descomparte un gasto compartido simple (sin cuotas)
- **THEN** en una sola transacción la base marca el gasto `is_shared = false` / `household_id = null` y borra sus splits
- **AND** no queda ninguna fila en `shared_expense_split` para ese gasto
- **AND** la deuda derivada del hogar ya no incluye ese gasto

#### Scenario: Descompartir una compra en cuotas limpia los splits de las hijas

- **WHEN** un usuario descomparte una compra compartida en cuotas desde su transacción madre
- **THEN** la base marca la madre y todas las cuotas hijas como `is_shared = false` / `household_id = null` y borra los splits de las hijas
- **AND** no queda ningún split huérfano en ninguna cuota

#### Scenario: Descompartir arrastra los reintegros vinculados

- **WHEN** un usuario descomparte un gasto compartido que tiene un reintegro compartido vinculado
- **THEN** el reintegro también queda `is_shared = false` / `household_id = null` y sus splits se borran, en la misma operación

#### Scenario: Un usuario ajeno no puede descompartir un movimiento que no es suyo

- **WHEN** un usuario invoca la operación de descompartir sobre una transacción de otro miembro del hogar (que puede leer por RLS)
- **THEN** la operación falla con un error explícito de ownership (no un "éxito" de cero filas)

#### Scenario: Descompartir es atómico ante fallo

- **WHEN** la operación de descompartir no puede completar el borrado de todos los splits afectados
- **THEN** ni el flag `is_shared` ni los splits quedan en un estado intermedio (la transacción de base se revierte entera)

### Requirement: El home de Compartido navega el mes y carga las secciones sin recargar la página

El home de Compartido (`apps/web`, hogar activo de dos miembros) SHALL entregar su
navegación de mes y sus secciones con el mismo modelo híbrido RSC + estado de cliente
del dashboard. Este requisito define la **mecánica de entrega**; el contenido y la
semántica de cada sección (y que la deuda es "hoy") siguen definidos en
"El usuario puede ver el dashboard del hogar".

- **Mes en estado de cliente, no en la URL.** El mes seleccionado SHALL vivir en estado
  de cliente (un proveedor de contexto propio del home), NO en `searchParams`. Cambiar de
  mes NO SHALL navegar ni recargar la ruta. El estado no se persiste: al montar el home
  se abre en el mes corriente (derivado server-side de la fecha financiera). El navegador
  SHALL deshabilitar la flecha "anterior" al alcanzar el límite de meses hacia atrás y la
  flecha "siguiente" en el mes corriente.

- **Chrome siempre visible, deshabilitado hasta estar listo.** El título del hogar, el CTA
  de alta de movimiento, el ícono de Configuración y el **navegador de mes** SHALL estar
  presentes desde el primer render. Los controles interactivos (flechas del navegador, CTA
  de alta) SHALL renderizarse **deshabilitados** hasta que su dependencia resuelva
  (datos / drawer de movimiento), sin ocultar el chrome ni reemplazarlo por un skeleton de
  header.

- **Secciones independientes.** Cada sección (Gasto del hogar, Qué se deben hoy) SHALL
  cargar y fallar de forma independiente: cada una con su
  propio límite de carga (skeleton por sección) y su propio estado de error. Una sección
  lenta o en error NO SHALL bloquear a las demás. Las secciones scopeadas por mes (que
  obtienen desde el cliente) SHALL ofrecer **reintento en tarjeta** en su estado de error.
  El mes corriente SHALL renderizarse desde el servidor (seed) para pintar al instante; los
  meses no corrientes de las secciones scopeadas por mes se obtienen desde el cliente
  mostrando el skeleton en tarjeta mientras cargan.

- **Scope por mes vs "hoy".** Solo **Gasto del hogar** SHALL reobtener datos al cambiar el
  mes (su clave de lectura incluye el mes seleccionado).
  **Qué se deben hoy** SHALL permanecer anclada a "hoy": su lectura NO SHALL incluir el
  mes seleccionado en su clave ni reobtener al navegar el mes.

#### Scenario: Cambiar de mes no recarga la ruta

- **WHEN** el usuario toca una flecha del navegador de mes
- **THEN** el mes seleccionado cambia en estado de cliente sin navegación ni recarga de la ruta (la URL no cambia)
- **AND** solo Gasto del hogar reobtiene datos para el mes nuevo
- **AND** Qué se deben hoy permanece sin cambios

#### Scenario: El chrome del header aparece desde el primer render, deshabilitado hasta estar listo

- **WHEN** el home se está cargando por primera vez
- **THEN** el título del hogar, el navegador de mes, el CTA de alta y el ícono de Configuración están visibles
- **AND** las flechas del navegador y el CTA de alta están deshabilitados hasta que sus datos/drawer resuelven
- **AND** el header nunca se reemplaza por un skeleton

#### Scenario: Una sección en error no bloquea a las demás

- **WHEN** la lectura de una sección falla
- **THEN** esa sección muestra su propio estado de error en tarjeta (con acción de reintento en las secciones scopeadas por mes)
- **AND** las demás secciones se renderizan normalmente con sus propios datos

#### Scenario: Un mes no corriente se obtiene desde el cliente con skeleton en tarjeta

- **WHEN** el usuario navega a un mes distinto del corriente
- **THEN** Gasto del hogar muestra su skeleton en tarjeta mientras obtiene los datos del mes desde el cliente
- **AND** al resolver muestran los datos del mes seleccionado sin haber navegado la ruta

### Requirement: Las subpantallas de Compartido se pushean desde el tab Hogar (mobile)

En `apps/mobile`, las pantallas de setup, saldar (`settle`), configuración (`settings`) y cuenta corriente SHALL presentarse como rutas **pusheadas** desde el tab Hogar. Configuración y cuenta corriente SHALL mostrar el tab bar con Hogar marcado; saldar es una pantalla de carga y SHALL presentarse sin tab bar (ver capability `mobile-app-shell`). Cada subpantalla SHALL usar `PageHeader` con back-link visible desde el primer paint.

#### Scenario: Configuración y cuenta corriente conservan el tab bar

- **WHEN** un usuario navega desde el tab Hogar a la configuración del hogar o a la cuenta corriente
- **THEN** la pantalla se presenta con el tab bar y Hogar marcado
- **AND** el `PageHeader` muestra el back-link desde el primer paint

#### Scenario: Una subpantalla oculta el tab bar

- **WHEN** un usuario navega desde el tab Hogar a saldar una deuda
- **THEN** la pantalla se presenta sin tab bar
- **AND** el `PageHeader` muestra el back-link desde el primer paint

### Requirement: El flujo de saldar deuda existe en la app nativa (mobile)

En `apps/mobile`, la pantalla de saldar deuda SHALL permitir al pagador registrar una liquidación cumpliendo el comportamiento de dominio ya definido (selección de moneda cuando debe en más de una, monto vía `MoneyAmountInput`, chips rápidos de total/mitad, selector de cuenta con saldos, preview de impacto antes/después, aviso no bloqueante de saldo negativo, submit que deja la liquidación en `pending_receipt`). El receptor SHALL poder asignar la cuenta receptora desde la home (tarjeta de liquidación pendiente), disparando la operación atómica de confirmación.

#### Scenario: El pagador registra una liquidación desde mobile

- **WHEN** un usuario con deuda viva completa el flujo de saldar en la app nativa
- **THEN** se crea la liquidación en estado `pending_receipt`
- **AND** el monto quedó acotado a la deuda de esa moneda

#### Scenario: El receptor asigna la cuenta desde la home nativa

- **WHEN** el receptor toca "asignar cuenta" en una liquidación pendiente en el tab Hogar
- **THEN** la liquidación pasa a completada de forma atómica (movimiento del receptor creado)

### Requirement: La configuración del hogar existe en la app nativa (mobile)

En `apps/mobile`, la pantalla de configuración del hogar SHALL exponer, mediante drawers/sheets nativos idiomáticos, la edición del nombre del hogar, la configuración del split por defecto (primer miembro editable 1..99%, el segundo derivado), la invitación cuando hay menos de dos miembros, y el salir del hogar (bloqueado si hay deuda viva, liquidaciones pendientes o recurrencias compartidas activas), cumpliendo el comportamiento de dominio ya definido para esas operaciones.

#### Scenario: Editar el nombre del hogar desde mobile

- **WHEN** un usuario edita el nombre del hogar en el drawer de configuración nativo
- **THEN** el nombre se actualiza y se refleja en la home

#### Scenario: Salir del hogar bloqueado por deuda

- **WHEN** un usuario intenta salir del hogar con deuda viva desde mobile
- **THEN** la operación se bloquea con el mensaje correspondiente

### Requirement: Un movimiento compartido solo referencia categorías legibles por todo el hogar

El sistema SHALL garantizar que la categoría y la subcategoría de todo movimiento compartido (`is_shared = true`) sean del sistema o del hogar de ese movimiento, nunca propias de un miembro. La garantía SHALL vivir en la base: al crear o modificar un movimiento compartido cuya categoría o subcategoría es propia de quien lo carga, esa categoría o subcategoría SHALL pasar automáticamente al hogar del movimiento. La misma regla aplica a las reglas de recurrencia compartidas.

La regla es automática y silenciosa a propósito: pedirle al usuario que decida la propiedad de la categoría antes de compartir es una pregunta que no entiende, y compartir "después" un gasto ya categorizado es un camino tan válido como compartir al cargar.

La migración de este cambio SHALL aplicar la misma regla sobre lo ya cargado, de modo que después de aplicarla no exista ningún movimiento ni recurrencia compartida con categoría o subcategoría propia.

#### Scenario: Compartir un gasto con categoría propia la pasa al hogar

- **WHEN** Cristian carga o marca como compartido un gasto con su categoría propia "Hogar - La Foresta"
- **THEN** la categoría pasa al hogar en la misma operación
- **AND** Julieta ve el gasto con su nombre de categoría en la dona, la lista y los chips de filtro

#### Scenario: Compartir un gasto con subcategoría propia bajo categoría del sistema

- **WHEN** Julieta comparte un gasto clasificado como "Comida > Verdulería", con "Verdulería" subcategoría propia
- **THEN** "Verdulería" pasa al hogar
- **AND** Cristian ve el gasto con su subcategoría

#### Scenario: La migración deja cero compartidos con categoría privada

- **WHEN** se aplica la migración sobre una base con movimientos compartidos que usan categorías propias
- **THEN** cada una de esas categorías y subcategorías queda con el `household_id` del movimiento
- **AND** no queda ningún movimiento ni recurrencia compartida que referencie una categoría o subcategoría propia

### Requirement: El usuario puede ver la home del hogar, con acceso a sus movimientos en Actividad
El sistema SHALL ofrecer una pantalla de hogar (home de Compartido) organizada por **mes**, con un navegador de mes (`‹ mes ›`). El navegador **gobierna solo la actividad del mes** (gasto y desglose): la **deuda NO depende del navegador** — es "hoy" (deuda neta a hoy). Para el mes seleccionado, la pantalla SHALL mostrar:

- **Hero "Gasto del hogar · neto":** el **neto protagonista** (`gastaron − reintegros`) en grande, con el bruto y los reintegros como dato secundario al costado. El gasto se cuenta en base **DEVENGADO** (por fecha de compra; cada cuota en su mes), total del hogar (ambas partes). El **título es el nombre de la card y NO SHALL compartir su fila con ninguna cifra**: ocupa el renglón completo y entra en una línea. **Bimoneda** (USD subordinado): el neto en dólares SHALL mostrarse **debajo del titular en pesos** y con la misma presentación que la card principal de Inicio — pill de moneda más monto, **sin palabra que lo califique** —, y solo cuando el mes tuvo actividad en dólares: un `USD $0,00` permanente es una afirmación sobre nada que le roba el renglón al titular. El hero SHALL mostrar además:
  - **La comparación con el mes anterior**, **al costado del titular**: cuánto más o menos gastó el hogar que el mes previo, en porcentaje entero, sobre el **neto** y en la **moneda del titular**. La dirección SHALL comunicarse con una **flecha** — hacia arriba cuando gastó más, hacia abajo cuando gastó menos — en lugar de las palabras "más" y "menos", y el bloque SHALL exponer la **frase completa como texto accesible**, porque una flecha sola no la lee un lector de pantalla. Cuando el mes previo no tiene gasto, el porcentaje no es calculable y la línea SHALL decir que no hay con qué comparar, nunca un porcentaje inventado ni "0%".
  - **"Quién puso la plata":** un tramo por miembro del hogar, con su monto y su porcentaje, en la **moneda del titular**. El reparto es **NETO** (lo que cada uno pagó menos los reintegros que recibió) y atribuye cada gasto a **quien lo pagó**, no a quien le tocaba. La suma de los tramos SHALL ser exactamente el titular de la card. Un miembro con neto negativo (le reintegraron más de lo que puso) SHALL mostrar su monto con signo y **sin tramo de barra**; los porcentajes se calculan sobre la suma de los netos positivos, de modo que nunca excedan el 100%. La sección SHALL ocultarse cuando no hay nada que repartir en esa moneda.
  - **"En qué gastaron":** el desglose por categoría en ARS y USD con **drill inline conservado** (tocar una categoría despliega sus movimientos sin navegar fuera). La sección SHALL ofrecer, al pie del desglose, el acceso **«Ver todos»**, **habilitado**, que abre **Actividad** con el filtro **«Compartido»** y el **mes** que muestra la home (ver el requirement de `transactions` «Actividad abre con los filtros que trae la dirección»). El acceso NO SHALL llevar categoría ni moneda: es el mes completo del hogar.
- **Deuda fuera del hero:** la deuda neta por moneda vive en una **franja/tile propia fija en "hoy"** (no en el hero navegable), en lenguaje claro ("le debés a X" / "X te debe" / "están al día"), con accesos a **Saldar** (cuando hay deuda viva) y a **Ver el detalle** (la pantalla de cuenta corriente). El acceso se rotula por la acción, no por el objeto interno. Presentada con `text-expense`/`text-income`, nunca en rojo.

La cabecera del hero SHALL agrupar **las dos cifras a un lado** (el neto en pesos y, debajo, el neto en dólares: la misma pregunta en dos monedas) y **los dos calificadores al otro** (la comparación con el mes anterior y, debajo, el bruto y los reintegros: de qué se compone el neto). El título no es ninguna de las dos cosas y por eso no comparte fila con ellas.

El hero contesta **dos preguntas distintas sobre la misma plata** y los rótulos SHALL mantenerlas separadas: "tu parte neta" es **lo que te correspondía**, y "quién puso la plata" es **quién la adelantó**. Que no coincidan no es un error — es exactamente el origen de la deuda que muestra la otra card.

La home NO SHALL llevar su propia **lista de movimientos** del mes. Los movimientos del mes se alcanzan desde el acceso **"Ver todos"** al pie de "En qué gastaron", que abre Actividad filtrada. Los movimientos de una categoría siguen visibles también en el **drill inline** del desglose, que es donde el usuario los busca con una pregunta en la mano.

La lista de **Actividad** SHALL presentar **todo** movimiento compartido —con o sin el filtro «Compartido», lo haya cargado la persona o el otro miembro— como **log de gastos** y no como estado de deuda (la deuda vive, sin ambigüedad, en la franja de deuda). Cada fila SHALL mostrar dos cifras **fijas e invariantes a quién pagó**: el **total del movimiento como protagonista** (`amount`, en grande), presentado como gasto (`−`, `text-expense`; el reintegro con `+`/`text-income` si recibido); y la **parte propia del usuario como detalle secundario** ("Tu parte: {monto}", en chico, debajo), mostrada solo cuando hubo reparto real (`ownShare ≠ amount`). La fila NO SHALL mostrar rótulos de perspectiva de deuda que cambien de significado según el pagador ("parte de {nombre}"): el detalle secundario es siempre la parte propia. Quién pagó se conserva en el subtítulo ("Pagaste" / "Pagó {nombre}"). La regla sobrevive a la sección que la estrenó porque fue una decisión de producto, no un detalle de esa pantalla. La única excepción es la **lista devengada de una categoría** a la que se llega desde el desglose del Inicio (`spending-by-category`): ahí la fila muestra la parte propia como monto, porque esa lista tiene que sumar lo mismo que la porción del gráfico; quién pagó se sigue diciendo en el subtítulo.

La home NO SHALL mostrar una **proyección** del saldo del hogar. La proyección existe y se lee en la pantalla de cuenta corriente, al pie de un extracto que explica cómo se llegó al saldo; en la home, sin ese contexto, pedía interpretar un gráfico cuyo significado todavía no está resuelto. Queda pendiente decidir qué debe decir antes de volver a mostrarla.

La pantalla SHALL ofrecer el **alta de movimiento** (CTA primary en web de escritorio; el «+» de la barra inferior en el celular) y el acceso a **Configuración del hogar** como ícono. Los integrantes NO se muestran en la home.

#### Scenario: El navegador mueve solo la actividad, no la deuda ni la proyección

- **WHEN** el usuario cambia el navegador de mes
- **THEN** cambian el gasto del mes y su desglose
- **AND** la deuda (de hoy) NO cambia

#### Scenario: El neto es protagonista

- **WHEN** el mes tiene gastos y reintegros compartidos
- **THEN** el hero muestra el neto en grande y el bruto/reintegros como dato secundario

#### Scenario: El título de la card no compite con ninguna cifra

- **WHEN** la pantalla se ve a ancho de teléfono
- **THEN** el título de la card ocupa su fila completa y entra en una línea
- **AND** ninguna cifra comparte esa fila

#### Scenario: El neto en dólares se presenta como en la card de Inicio

- **WHEN** el mes tuvo gasto o reintegro compartido en dólares
- **THEN** el neto en USD se muestra debajo del titular en pesos, con la pill de moneda y el monto
- **AND** NO se acompaña de ninguna palabra que lo califique

#### Scenario: Un mes sin dólares no muestra la línea de dólares

- **WHEN** el mes no tuvo ningún gasto ni reintegro compartido en dólares
- **THEN** el hero NO muestra la línea de USD

#### Scenario: Los tramos de quién puso la plata suman el titular

- **WHEN** en el mes el usuario pagó `$70.000` de gastos compartidos y el otro miembro pagó `$30.000`, sin reintegros
- **THEN** el titular del hero muestra `$100.000`
- **AND** "Quién puso la plata" muestra dos tramos, `$70.000` (70%) y `$30.000` (30%)
- **AND** la suma de los montos de los tramos es exactamente el titular

#### Scenario: El reparto es neto de reintegros

- **WHEN** el usuario pagó `$70.000` y recibió un reintegro de `$20.000` sobre un gasto compartido, y el otro miembro pagó `$30.000`
- **THEN** el titular del hero muestra `$80.000` (neto del hogar)
- **AND** el tramo del usuario muestra `$50.000` y el del otro miembro `$30.000`

#### Scenario: Un neto negativo no dibuja tramo y no desborda los porcentajes

- **WHEN** un miembro recibió más reintegros de los que puso en el mes (su neto es negativo)
- **THEN** su monto se muestra con signo negativo
- **AND** NO se dibuja tramo de barra para ese miembro
- **AND** la suma de los porcentajes mostrados no supera el 100%

#### Scenario: La comparación con el mes anterior

- **WHEN** el neto del hogar del mes seleccionado es `$180.000` y el del mes anterior fue `$150.000`
- **THEN** el hero muestra, al costado del titular, una flecha hacia arriba y `20%`
- **AND** NO usa las palabras "más" ni "menos" para indicar la dirección
- **AND** el bloque expone a un lector de pantalla la frase completa ("20% más que en {mes}")

#### Scenario: El mes anterior sin gasto no inventa un porcentaje

- **WHEN** el mes anterior no tiene gasto compartido y el mes seleccionado sí
- **THEN** la línea de comparación dice que no hay mes anterior con qué comparar
- **AND** NO muestra un porcentaje
- **AND** NO muestra flecha, que indicaría una dirección que no existe

#### Scenario: «Ver todos» abre Actividad con los compartidos del mes

- **WHEN** el usuario, con la home de Hogar en octubre, toca «Ver todos» al pie de "En qué gastaron"
- **THEN** la app abre Actividad en octubre con el filtro «Compartido» activo
- **AND** la lista muestra los gastos compartidos de las dos personas
- **AND** el acceso ya no lleva el rótulo de pendiente

#### Scenario: Un gasto que pagó la otra persona dice quién pagó

- **WHEN** la lista de Actividad, sin ningún filtro, muestra un gasto compartido que pagó Ana
- **THEN** el subtítulo de la fila dice «Pagó Ana»
- **AND** el monto protagonista es el total y debajo se muestra «Tu parte»

#### Scenario: El total es protagonista y la parte propia el detalle, invariantes a quién pagó

- **WHEN** la lista de Actividad muestra un gasto compartido de `$10.000` mitad y mitad, sin importar si lo pagó el usuario o el otro miembro
- **THEN** el monto protagonista de la fila es el total `−$10.000`, en `text-expense`
- **AND** debajo se muestra "Tu parte: $5.000" como dato secundario
- **AND** NO se muestra el rótulo "parte de {nombre}"

#### Scenario: El reintegro muestra el total como protagonista y la parte propia debajo

- **WHEN** la lista de Actividad muestra un reintegro recibido de un gasto compartido mitad y mitad, de `$4.000` total
- **THEN** el monto protagonista de la fila es el total `+$4.000`, en `text-income`
- **AND** debajo se muestra "Tu parte: $2.000"

#### Scenario: Un movimiento 100% propio no repite la cifra

- **WHEN** la lista de Actividad muestra un movimiento cuyo reparto deja la parte propia igual al total (`ownShare = amount`)
- **THEN** la fila muestra el total como protagonista y OCULTA la línea "Tu parte" (sería redundante)

### Requirement: El tab Hogar muestra el módulo Compartido en la app nativa (mobile)

En `apps/mobile`, el tab **Hogar** SHALL renderizar el módulo Compartido real —no un placeholder ni un `return null`— con los mismos tres estados que la home de web, resueltos por la presencia y composición del hogar del usuario:

1. **Sin hogar:** el formulario de setup inline (crear / unirse con código).
2. **Esperando segundo miembro:** la tarjeta de invitación (generar código, copiar, compartir).
3. **Hogar activo:** el dashboard del hogar (hero de gasto neto con navegador de mes, franja de deuda fija en "hoy"), con el alta de movimiento desde el **«+» de la barra inferior** y el acceso a Configuración como ícono.

El comportamiento de dominio de cada estado SHALL cumplir las requirements ya definidas para la home de Compartido; esta requirement fija que el consumidor nativo existe y respeta el chrome mobile: `PageHeader` con chrome visible desde el primer paint (título/acciones presentes, deshabilitados hasta cargar; nunca ocultos tras un skeleton) y `SafeAreaView` con `edges={['top']}`.

El hero nativo SHALL mostrar las mismas secciones y en el mismo orden que la web —neto protagonista, bimoneda, parte propia, **comparación con el mes anterior**, **quién puso la plata** y desglose por categoría— con las mismas reglas de cálculo: reparto **neto** atribuido a quien pagó, tramos que suman el titular, sin tramo para un neto negativo, y porcentajes sobre los netos positivos. El acceso al mes completo SHALL mostrarse deshabilitado con su rótulo visible de pendiente, igual que en web.

#### Scenario: Sin hogar, el tab Hogar muestra el setup

- **WHEN** un usuario sin hogar abre el tab Hogar
- **THEN** ve el formulario de setup (crear / unirse con código)
- **AND** no ve un placeholder ni una pantalla vacía

#### Scenario: Esperando miembro, el tab Hogar muestra la invitación

- **WHEN** un usuario con hogar de un solo miembro abre el tab Hogar
- **THEN** ve la tarjeta de invitación con generar/copiar/compartir código

#### Scenario: Hogar activo, el tab Hogar muestra el dashboard

- **WHEN** un usuario con hogar de dos miembros abre el tab Hogar
- **THEN** ve el hero de gasto neto con navegador de mes y la franja de deuda a hoy
- **AND** el alta de movimiento se ofrece desde el «+» de la barra inferior, sin botón flotante
- **AND** el header muestra el acceso a Configuración

#### Scenario: El hero nativo muestra las dos lecturas del mes

- **WHEN** el usuario abre el tab Hogar con un hogar activo de dos personas y gasto compartido en el mes
- **THEN** ve el neto del hogar como protagonista
- **AND** ve la comparación con el mes anterior
- **AND** ve "Quién puso la plata" con un tramo por miembro
- **AND** ve el desglose por categoría

### Requirement: El usuario ve el saldo del hogar explicado en una cuenta corta

El sistema SHALL ofrecer una pantalla (`/shared/current-account`) que explica la deuda entre los dos miembros **por moneda**, derivada de los mismos gastos compartidos, reintegros y pagos que la deuda (nunca persistida). De cara al usuario se titula en **lenguaje llano** ("Las cuentas entre ustedes"); "cuenta corriente" queda como nombre interno del dominio, y la ruta va en inglés como toda ruta (`current-account`, con sus meses anteriores en `current-account/months`).

La pantalla SHALL mostrar una sola moneda por vez; ARS y USD NO SHALL sumarse ni convertirse. Cuando el hogar comparte algo en dólares (un gasto, un reintegro o un pago en USD), la pantalla SHALL ofrecer un selector **ARS / USD** — el mismo control compacto que el de saldar, con los códigos de moneda como en el resto de la app — **arriba, dentro de la primera card** (la del saldo de hoy), nunca en el encabezado; en "Meses anteriores", arriba de los meses. Cuando el hogar no comparte nada en dólares, el selector NO SHALL mostrarse y la pantalla muestra pesos. Al abrir, SHALL mostrar pesos, salvo que en pesos estén a mano y en dólares haya deuda, en cuyo caso SHALL mostrar dólares.

La pantalla SHALL tener, en este orden:

1. **El saldo de hoy**: una frase que expresa la relación entre personas ("Hoy le debés a {name}" / "Hoy {name} te debe" / "Hoy están a mano"), sin coma después de "Hoy"; el **monto**; y un **dibujo** con la cara de cada miembro (con su nombre) unidas por una flecha que va del que debe al que cobra — verde (`emerald`) cuando te deben, terracota cuando debés, y una línea gris sin dirección con un "=" o "$0" cuando están a mano. Cuando el usuario debe, SHALL ofrecer el botón **"Pagarle a {name}"**, que abre el flujo de saldar existente.
2. **"¿De dónde sale?"**: la cuenta del mes en curso, hasta hoy (ver «La cuenta del mes explica el saldo de hoy»).
3. **"Meses anteriores"**: el acceso a los meses cerrados (ver «Los meses anteriores se ven como la misma cuenta, encadenados»).

Cuando la proyección del hogar indica que el mes siguiente cambia el saldo, la pantalla SHALL mostrar **una sola línea de aviso** con lo que entra y cómo quedaría el saldo (p. ej. "En enero entra la cuota 4 de 6 de la heladera: {name} te pasaría a deber $67.400"). Cuando hay un pago pendiente de confirmación, el saldo de hoy SHALL ir acompañado de una línea que lo dice ("Tu pago de $30.000 espera que {name} confirme que lo recibió").

Los colores SHALL ser los de la paleta de Grana; la cara del usuario SHALL usar `slate` y la del otro miembro `plum`, en todas las superficies.

#### Scenario: El saldo de hoy se lee como una relación entre personas

- **WHEN** el usuario le debe `$18.600` a Ana en pesos
- **THEN** ve "Hoy le debés a Ana", el monto `$18.600` y la flecha terracota que va de su cara a la de Ana
- **AND** ve el botón "Pagarle a Ana"

#### Scenario: Cuando te deben no hay botón de pago

- **WHEN** Ana le debe al usuario
- **THEN** ve "Hoy Ana te debe", el monto y la flecha verde de la cara de Ana a la suya
- **AND** no ve ningún botón de pago

#### Scenario: A mano

- **WHEN** en la moneda elegida nadie le debe a nadie
- **THEN** ve "Hoy están a mano" y el dibujo sin dirección, en gris

#### Scenario: Una moneda por vez, sin fusionar

- **WHEN** el hogar tiene deuda en pesos y en dólares
- **THEN** la pantalla muestra una moneda por vez y el selector permite pasar a la otra
- **AND** ningún número de la pantalla suma pesos y dólares

#### Scenario: Sin dólares no hay selector

- **WHEN** el hogar nunca compartió nada en dólares
- **THEN** la pantalla muestra pesos y no muestra el selector ARS / USD

#### Scenario: Abre en la moneda que tiene deuda

- **WHEN** en pesos están a mano y en dólares hay deuda
- **THEN** la pantalla abre mostrando dólares

#### Scenario: El saldo coincide con la deuda derivada

- **WHEN** el usuario abre la pantalla en una moneda
- **THEN** el monto del saldo de hoy es exactamente la deuda neta derivada del hogar en esa moneda

### Requirement: La pantalla de detalle de la deuda existe en la app nativa con sus caminos de escritura (mobile)

En `apps/mobile`, la pantalla de cuenta corriente SHALL mostrar lo mismo que la web en el teléfono — saldo de hoy con su dibujo, "¿De dónde sale?" y el acceso a "Meses anteriores" — y SHALL soportar sus caminos de escritura desde la fila de cada pago: revertir uno completado (contraasiento vía `reverse_settlement`) y cancelar uno pendiente, cumpliendo el comportamiento de dominio ya definido (la reversión es contraasiento, no borrado). "Meses anteriores" SHALL ser una pantalla nativa propia, empujada desde esta.

#### Scenario: Ver la cuenta por moneda en mobile

- **WHEN** un usuario abre la pantalla en la app nativa
- **THEN** ve el saldo de hoy y la cuenta del mes de la moneda elegida
- **AND** si el hogar comparte algo en dólares, puede pasar de ARS a USD y viceversa

#### Scenario: Revertir un pago completado desde mobile

- **WHEN** un usuario revierte un pago completado desde su fila
- **THEN** se registra un contraasiento (no se borra el pago original)

#### Scenario: Ver un mes anterior en mobile

- **WHEN** un usuario toca "Meses anteriores"
- **THEN** se abre una pantalla con la cuenta de cada mes cerrado

### Requirement: La cuenta del mes explica el saldo de hoy

La sección "¿De dónde sale?" SHALL presentar, por moneda, la cuenta del **mes en curso hasta hoy** como una lista corta de filas, cada una con su monto **firmado desde el punto de vista del usuario** (+ lo que lo favorece, − lo que va en su contra), y una fila final **"="** igual al saldo de hoy. Las filas SHALL ser:

- **Saldo al 1 de {mes}**: el saldo con el que abrió el mes. La fila SHALL encabezarse con la dirección del saldo ("Arrancaste a favor" / "Arrancaste debiendo"), en el color de su dirección y con fondo del mismo tono, como las demás filas; la fecha va debajo. SHALL mostrarse **solo si ese saldo no es cero**.
- **Pagaste vos**: la suma de la parte del otro miembro en los gastos compartidos que pagó el usuario e impactan en el mes, con la cantidad de gastos entre paréntesis ("de Ana (11)"). Fondo y monto en verde (`emerald`). SHALL omitirse si no hay ninguno.
- **Pagó {name}**: la suma de la parte del usuario en los gastos compartidos que pagó el otro, con la cantidad entre paréntesis ("tu parte (7)"). Fondo y monto en terracota. SHALL omitirse si no hay ninguno.
- **Reintegros**: la suma del efecto de los reintegros recibidos sobre gastos compartidos que impactan en el mes, con la cantidad de reintegros ("2 movimientos"; que son de gastos compartidos se sobreentiende en la pantalla), con el signo y color de su efecto. SHALL omitirse si no hay ninguno.
- **Un pago por fila**, en orden de fecha, con las caras de quien paga y quien cobra ("{name} te pagó" / "Le pagaste a {name}") y su fecha, en gris (`navy` sobre `border-soft`).

Un gasto o reintegro SHALL entrar en el mes de su **mes de impacto** (el del vencimiento del período de tarjeta cuando lo hay; si no, el de su fecha) y un pago en el mes de **su propia fecha**, con la misma regla que la descomposición de apertura y movimiento del mes. La identidad `al 1 del mes + filas del mes = saldo de hoy` SHALL valer por construcción, y el "Al 1 del mes" SHALL coincidir con la apertura de la card de deuda del Hogar. Las cuotas y gastos con impacto en un mes futuro NO SHALL aparecer.

Las filas de gastos y de reintegros SHALL desplegar los movimientos que las forman (ver «Cada grupo de la cuenta despliega los movimientos que lo forman»). Las filas de pago solo ofrecen sus acciones (ver «Un pago se revierte o se cancela desde su fila»). La fila de apertura y la fila "=" son solo información y NO SHALL ser tocables.

#### Scenario: La cuenta cierra con el saldo de hoy

- **WHEN** el mes abrió con Ana debiéndole `$43.000` al usuario, el usuario pagó gastos cuya parte de Ana suma `$91.900`, Ana pagó gastos cuya parte del usuario suma `$37.500`, y Ana le pagó `$40.000`
- **THEN** ve las filas `+ $43.000`, `+ $91.900`, `− $37.500`, `− $40.000`
- **AND** la fila "=" dice "Hoy Ana te debe" `$57.400`

#### Scenario: Sin arrastre no hay fila de apertura

- **WHEN** al 1 del mes estaban a mano
- **THEN** la fila "Al 1 de {mes}" no aparece

#### Scenario: La cantidad va entre paréntesis

- **WHEN** el usuario pagó 11 gastos compartidos en el mes
- **THEN** la fila "Pagaste vos" dice "de Ana (11)" y muestra un solo monto: la suma de las partes

#### Scenario: Una cuota futura no entra

- **WHEN** existe una cuota compartida cuyo vencimiento cae el mes que viene
- **THEN** no suma en ninguna fila del mes en curso

#### Scenario: Un pago sin confirmar se ve marcado y cuenta

- **WHEN** el usuario envió un pago que Ana todavía no confirmó
- **THEN** la fila del pago lleva el borde punteado y la marca "Falta que Ana lo confirme"
- **AND** su monto entra en la cuenta, como en la deuda

#### Scenario: Un pago revertido se ve tachado junto a su reversión

- **WHEN** un pago del mes fue revertido en el mismo mes
- **THEN** se ve una sola caja con el pago original tachado y debajo "Se revirtió el {fecha} · no cuenta" con el monto opuesto
- **AND** el par no cambia el resultado de la cuenta

### Requirement: Los meses anteriores se ven como la misma cuenta, encadenados

"Meses anteriores" SHALL mostrar cada mes cerrado con la **misma cuenta** que "¿De dónde sale?": su "Al 1", sus filas y una fila final "= Al {último día} {relación} {monto}". El "Al 1" de cada mes SHALL ser exactamente el cierre del mes anterior. Los meses SHALL listarse del más reciente al más viejo, desde el mes anterior al actual hasta el primer mes con movimientos; un mes sin movimientos NO SHALL listarse (su cierre es el del mes anterior).

En todas las superficies (web de escritorio, web en el teléfono y nativo) SHALL ser una pantalla propia, a la que se llega desde el acceso «Meses anteriores ›» de "¿De dónde sale?", con un mes abierto por vez y los demás plegados mostrando su cierre en el color de su dirección. Tocar el mes abierto SHALL plegarlo, sin abrir otro. La pantalla principal NO SHALL mostrar chips ni una tira de meses: muestra sólo la cuenta del mes en curso.

#### Scenario: Los meses se encadenan

- **WHEN** noviembre cerró con Ana debiéndole `$43.000` al usuario
- **THEN** diciembre abre con "Arrancaste a favor · Saldo al 1 de diciembre `+ $43.000`", en verde
- **AND** la cuenta de noviembre termina en "= Al 30 nov Ana te debía `$43.000`"

#### Scenario: Un mes sin movimientos no se lista

- **WHEN** en octubre no hubo gastos, reintegros ni pagos en la moneda elegida
- **THEN** octubre no aparece en "Meses anteriores"

#### Scenario: Un pago revertido en otro mes

- **WHEN** un pago de noviembre se revirtió en diciembre
- **THEN** noviembre muestra el pago como contado, con la nota de que se revirtió el {fecha}
- **AND** diciembre muestra la reversión como una fila propia con su monto

### Requirement: Un pago se revierte o se cancela desde su fila

En "¿De dónde sale?" y en "Meses anteriores", la fila de un pago **completado** SHALL ofrecer "Revertir" y la de un pago **pendiente** SHALL ofrecer "Cancelar pago", cada una con una confirmación en la misma fila antes de ejecutarse. Revertir SHALL registrar el contraasiento; cancelar SHALL quitar el pago pendiente. Un pago ya revertido o una reversión NO SHALL ofrecer ninguna acción. Tras la acción, la pantalla SHALL mostrar el saldo y la cuenta recalculados.

#### Scenario: Cancelar un pago pendiente

- **WHEN** el usuario toca "Cancelar pago" en un pago pendiente y confirma
- **THEN** el pago deja de figurar y el saldo de hoy se recalcula sin él

#### Scenario: Revertir pide confirmación

- **WHEN** el usuario toca "Revertir" en un pago completado
- **THEN** la fila pide confirmar antes de registrar el contraasiento

### Requirement: La pantalla de detalle de la deuda entra sin scroll en el caso común

En las tres superficies — web en escritorio (1280×720), web en el teléfono y la app nativa (390×844) — la pantalla SHALL mostrar el saldo de hoy, la cuenta del mes completa y el acceso a "Meses anteriores" **sin scroll** cuando el mes tiene hasta un pago, ningún aviso extra además del de pago pendiente o de la próxima cuota, y **todas las listas de movimientos plegadas**. Con más filas, o con una lista desplegada, la pantalla MAY scrollear, pero las filas de gastos SHALL seguir siendo como máximo tres (agrupadas por quién pagó), de modo que con las listas plegadas la longitud dependa solo de la cantidad de pagos del mes.

#### Scenario: El caso común entra en el teléfono

- **WHEN** el usuario abre la pantalla en un teléfono de 390×844 con apertura, gastos de los dos y un pago en el mes
- **THEN** ve el saldo, la cuenta completa con su "=" y el acceso a meses anteriores sin hacer scroll

#### Scenario: Cincuenta gastos no alargan la cuenta

- **WHEN** el mes tiene cincuenta gastos compartidos
- **THEN** "¿De dónde sale?" sigue mostrando una fila por quién pagó, con la cantidad entre paréntesis
- **AND** los cincuenta gastos solo aparecen si el usuario despliega esa fila

### Requirement: Cada grupo de la cuenta despliega los movimientos que lo forman

En "¿De dónde sale?" y en "Meses anteriores", las filas **Pagaste vos**, **Pagó {name}** y **Reintegros** SHALL poder desplegarse. El texto de la cantidad ("de Ana (11)", "tu parte (7)", "2 movimientos") SHALL verse como tocable, con una flecha que indica si la lista está abierta o cerrada, y tocar la fila SHALL abrir debajo de ella, dentro de la misma fila, la lista de los movimientos que la forman. Tocarla de nuevo SHALL plegarla.

La lista SHALL salir del **mismo cálculo** que la fila: tiene exactamente tantas líneas como dice el paréntesis, y sus montos suman exactamente el monto de la fila. Cada línea SHALL mostrar:

- la **fecha con la que entra en el mes** (el vencimiento del resumen cuando lo hay; si no, para un reintegro la fecha en que se cobró y para un gasto su propia fecha), en formato corto ("5 dic");
- el **nombre** del movimiento: su descripción; si no tiene, su subcategoría; si tampoco, su categoría (un reintegro toma el nombre del gasto que devuelve);
- para una cuota, "cuota {n} de {total}";
- el **monto que cuenta en la deuda**: la parte del otro o la propia de ese movimiento, y para una cuota, la de esa cuota sola. En "Pagaste vos" y "Pagó {name}" el monto va sin signo, porque la fila ya lo lleva; en "Reintegros" cada línea lleva su signo y su color, porque un reintegro puede mover la cuenta para cualquiera de los dos lados.

Las líneas SHALL ordenarse por esa fecha, de la más nueva a la más vieja, como las demás listas de la app. Tocar una línea SHALL abrir el detalle de ese movimiento (el de una cuota abre la cuota), el mismo que se abre desde Actividad, también cuando el movimiento lo cargó el otro miembro. «Volver» desde ese detalle SHALL regresar a la pantalla de la que salió («Las cuentas entre ustedes» o «Meses anteriores»), no a Actividad, y la SHALL mostrar como la dejó: en la misma moneda, con el mismo mes abierto en "Meses anteriores" y con la misma lista desplegada. Entrar a la pantalla de cualquier otra forma la abre con las listas plegadas.

SHALL haber una sola lista abierta por vez en la pantalla: abrir otra pliega la anterior. Al cambiar de moneda, o al plegar un mes en "Meses anteriores", las listas SHALL quedar plegadas. La lista SHALL mostrarse al instante, sin una espera de carga propia. La fila de arranque, las filas de pago y la fila "=" NO SHALL desplegarse.

El comportamiento SHALL ser el mismo en la web en computadora, en la web en el teléfono y en la app nativa.

#### Scenario: La lista suma lo mismo que la fila

- **WHEN** la fila dice "Pagaste vos · de Ana (11)" `+ $91.900` y el usuario toca "de Ana (11)"
- **THEN** debajo de la fila aparecen 11 líneas
- **AND** sus montos suman `$91.900`

#### Scenario: Una cuota cuenta sola

- **WHEN** en diciembre vence la cuota 3 de 6 de una heladera compartida, cuya parte de Ana en esa cuota es `$15.000`
- **THEN** la lista de "Pagaste vos" de diciembre muestra "Heladera · cuota 3 de 6" con `$15.000`
- **AND** la compra no aparece por su total

#### Scenario: Un reintegro lleva su signo

- **WHEN** en noviembre el usuario cobró un reintegro de un gasto compartido que había pagado él
- **THEN** la línea del reintegro en "Reintegros" muestra su monto con `−` y en terracota

#### Scenario: Una sola lista abierta

- **WHEN** la lista de "Pagaste vos" está abierta y el usuario toca "tu parte (7)"
- **THEN** se abre la lista de "Pagó Ana" y la de "Pagaste vos" se pliega

#### Scenario: Una línea abre el movimiento

- **WHEN** el usuario toca la línea de un gasto que cargó Ana
- **THEN** se abre el detalle de ese movimiento
- **AND** «Volver» lo devuelve a «Las cuentas entre ustedes»

#### Scenario: Volver encuentra la lista abierta

- **WHEN** el usuario, en dólares, despliega "tu parte (7)", toca una línea y desde el detalle toca «Volver»
- **THEN** vuelve a «Las cuentas entre ustedes» en dólares, con la lista de "tu parte (7)" desplegada

#### Scenario: Las filas de pago no se despliegan

- **WHEN** el usuario toca una fila "Ana te pagó"
- **THEN** no se despliega ninguna lista
