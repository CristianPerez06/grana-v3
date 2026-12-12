# spending-by-category Specification

## Purpose

"¿En qué se fue?": el desglose de los gastos del mes agrupados por categoría, pesado por **neto** (gastos − reintegros recibidos) y **por moneda**. Vive en el **Inicio**, en web y en la app nativa, como una card más —un donut + ranking— que sigue el selector de mes del Inicio y no tiene control de mes propio. Es su **superficie única**: Actividad ya no lo muestra (change `movements-become-activity`).

Tocar una categoría abre Actividad filtrada por esa categoría, con las fechas del mes elegido y la moneda visualizada; mientras las fechas cubran exactamente ese mes, la lista suma lo mismo que el gráfico. Responde una de las tres preguntas centrales del usuario, complementando "cuánto tengo" y "qué viene".

## Requirements

### Requirement: El desglose pesa por el neto de cada categoría, por moneda

El peso de cada categoría SHALL ser el **neto por moneda** = suma de gastos de esa categoría − suma de reintegros recibidos de esa categoría (categoría derivada del gasto). El desglose SHALL ser sólo de **gastos** (los ingresos no participan). ARS y USD NO SHALL sumarse entre sí: la vista muestra **una moneda por vez**, con ARS por defecto y un toggle ARS|USD.

**El toggle se gatea por el usuario, no por el mes.** El toggle SHALL aparecer cuando el usuario **opera en USD** —tiene al menos una cuenta con moneda USD (bimoneda)—, y NO cuando el mes visualizado casualmente tuvo movimientos en USD. Gatearlo por mes haría que el control desapareciera al navegar a un mes sin gasto USD, dejando al usuario bimoneda sin forma de volver a la lectura en dólares; la pregunta que responde el gate es "¿este usuario piensa en dos monedas?", que es month-independent y por lo tanto cacheable a nivel usuario.

Cuentan los gastos con **fecha contable en el mes** seleccionado (base **devengado**): gastos cash/débito, consumos de tarjeta, y **cada cuota** de una compra en cuotas.

**Corte temporal — de CAJA, no universal.** Un gasto **on-ledger** (efectivo/débito, `status IS NULL`) con `date > hoy_AR` NO SHALL contar en el desglose: la plata no salió de ninguna cuenta todavía, así que no es gasto del mes (mismo `hoy_AR` que corta el saldo y "Balance del mes": la fecha calendario en `America/Argentina/Buenos_Aires`). Las filas de **tarjeta** (`status` 'pending'/'paid') NO SHALL cortarse por fecha: para la lente devengado la unidad de acumulación es el **mes**, no el día, así que la cuota o el consumo fechados más adelante en el mes en curso SHALL contar desde el día 1 — ya están incurridos, y esconderlos hasta que llegue su día haría que la dona arrancara vacía cada mes y se llenara sin que exista gasto nuevo.

Ese mismo corte SHALL aplicarse **idénticamente** en el desglose, en la lista drilleada de una categoría y en el drill de subcategorías: son la misma lente a distinto nivel de detalle, y la reconciliación exigida más abajo (la lista suma el peso del donut) solo se sostiene si las tres descartan exactamente las mismas filas.

**Semántica de fecha (cuotas) — explícita para evitar ambigüedad:** una compra en cuotas NO impacta su total junto en el mes de compra. Cada cuota impacta el mes de la **fecha de su transacción hija** (`date` de cada cuota, que está alineada a su período de tarjeta), no la fecha de compra de la operación original. La compra "madre" (`is_parent`, off-ledger, `account_id=null`) NUNCA cuenta. Es decir: una compra de 12 cuotas en marzo aporta solo 1/12 en marzo, 1/12 en abril, etc., cada una en el mes de su cuota.

El **pago del resumen de tarjeta NO es gasto** (cancela deuda) y NO cuenta en "En qué se fue". **El pago de resumen PUEDE aparecer en "Balance del mes" como salida de caja (lente CAJA), pero NUNCA en "En qué se fue" (lente CONSUMO)** — son lentes distintas que responden preguntas distintas, y por eso sus totales difieren a propósito.

Los reintegros **recibidos** (no cancelados) de esa categoría restan, por su **fecha**, sin importar su destino (`reimbursement_target`: "a cuenta" o "en resumen") — para la categorización solo importa que volvió plata a esa categoría. Les aplica el mismo corte de caja: un reintegro fechado adelante todavía no volvió.

Cuando hay al menos un crédito, el total del centro deja de ser el gasto del mes: es la suma de lo dibujado, ni bruto ni neto. Por eso la card SHALL cerrar, sólo en ese caso, mostrando **el neto del mes** = total del centro − suma de los créditos. Ese número SHALL ir **inmediatamente debajo de los créditos**, cerrando ese mismo bloque, en ambas plataformas: los tres números tienen que leerse como una sola cuenta (gastado − te devolvieron = te costó), y separarlos deja dos montos grandes sin nada que los vincule, que es justamente la pregunta que la línea viene a contestar. Sin créditos esa línea NO SHALL mostrarse: el centro ya es el neto y repetirlo sería ruido. La línea SHALL existir en **ambas plataformas** y SHALL calcularse con aritmética de dinero, no con resta de floats.

Esa línea es el puente con la card "Cuánto gastaste" del Inicio, que muestra el mismo neto en el caso corriente. Las dos pantallas PUEDEN seguir difiriendo por dos causas que esta línea no explica y que NO SHALL ocultarse detrás de ella: un balde de "Cuánto gastaste" pisado en cero (reintegro mayor que el gasto de ese medio de pago) y las filas sin cuenta asignada, que el Inicio saltea.

El neto de una categoría PUEDE quedar **negativo** (un **crédito**): cuando los reintegros recibidos de la categoría en el mes superan su gasto del mes (p. ej. un reintegro cuyo gasto original fue de un mes anterior, o un consumo de tarjeta aún no devengado). El sistema NO SHALL descartar ni capear a cero esos netos negativos: SHALL mostrarlos como **créditos** ("te devolvieron"), separados del peso de gasto y **fuera de la dona** (una dona no puede representar una porción negativa). El total/peso de la dona SHALL derivarse solo de los netos positivos. Los créditos SHALL mostrarse en **ambas plataformas**.

#### Scenario: Con una categoría en crédito, la card cierra con el neto

- **WHEN** el mes cierra con la dona en $2.211.312,91 y una categoría en crédito por $146.985,07
- **THEN** justo debajo de ese bloque aparece $2.064.327,84, cerrando la cuenta
- **AND** ese es el mismo número que la card "Cuánto gastaste" del Inicio muestra para ese mes

#### Scenario: Sin créditos no aparece la línea de cierre

- **WHEN** ninguna categoría del mes quedó en crédito
- **THEN** la card no muestra ningún neto: sin bloque de créditos no hay cuenta que cerrar
- **AND** el total del centro ya es el neto del mes

#### Scenario: El neto descuenta los reintegros recibidos

- **WHEN** una categoría tiene $100.000 de gastos en el mes y un reintegro recibido de $20.000
- **THEN** la categoría pesa $80.000 en el desglose

#### Scenario: Los consumos de tarjeta cuentan como gasto del mes

- **WHEN** el usuario tuvo un consumo de tarjeta categorizado este mes
- **THEN** ese consumo cuenta en el desglose de su categoría (aunque no haya tocado el disponible)

#### Scenario: Cada cuota cuenta en el mes que devenga

- **WHEN** el usuario compró en 12 cuotas en marzo con tarjeta
- **THEN** en el desglose de marzo cuenta solo la cuota 1/12 (no el total)
- **AND** en abril cuenta la cuota 2/12, y así sucesivamente
- **AND** la compra "madre" off-ledger nunca cuenta

#### Scenario: El pago del resumen no es gasto categorizado

- **WHEN** el usuario paga el resumen de la tarjeta en el mes
- **THEN** ese pago NO aparece en el desglose por categoría (es cancelación de deuda, no consumo)
- **AND** los consumos ya contaron en el mes en que se hicieron

#### Scenario: Una categoría puede quedar en crédito

- **WHEN** una categoría recibe en el mes un reintegro de $10.000 y no tiene gasto en ese mes (el gasto original fue antes)
- **THEN** la categoría muestra un crédito de $10.000 ("te devolvieron"), fuera de la dona
- **AND** ese crédito NO se descarta ni se capea a cero

#### Scenario: Una moneda por vez

- **WHEN** el usuario tuvo gastos en ARS y en USD en el mes
- **THEN** el desglose muestra ARS por defecto y ofrece un toggle para ver USD
- **AND** nunca suma ARS y USD en el mismo total

#### Scenario: El toggle de moneda sobrevive a un mes sin gasto en USD

- **WHEN** el usuario tiene al menos una cuenta en USD y navega a un mes donde no hubo ningún movimiento en USD
- **THEN** el toggle ARS|USD sigue visible
- **AND** al elegir USD el desglose muestra su estado vacío de ese mes, no la lectura en ARS

#### Scenario: El usuario monomoneda no ve el toggle

- **WHEN** el usuario no tiene ninguna cuenta con moneda USD
- **THEN** el desglose no muestra el toggle ARS|USD en ninguna plataforma

#### Scenario: Un gasto de caja fechado adelante no pesa todavía

- **WHEN** hoy es el 1 de agosto y la categoría Hogar tiene un gasto de débito de $300.000 fechado el 20 de agosto
- **THEN** ese gasto NO cuenta en el desglose de agosto
- **AND** el 20 de agosto pasa a contar automáticamente

#### Scenario: La cuota de tarjeta del mes pesa desde el día 1

- **WHEN** hoy es el 1 de agosto y la categoría Hogar tiene una cuota de tarjeta de $50.000 fechada el 20 de agosto
- **THEN** esa cuota SÍ cuenta en el desglose de agosto desde hoy (ya está incurrida: la compra ocurrió antes)

### Requirement: El desglose se presenta como donut más ranking

El desglose SHALL mostrarse como un **donut** que representa el peso relativo de cada categoría, acompañado de un **ranking** ordenado de mayor a menor (categoría, monto y porcentaje). Las categorías de menor peso SHALL poder agruparse en una entrada **"Otros"** para mantener el donut legible.

#### Scenario: El donut refleja los pesos y el ranking los ordena

- **WHEN** el usuario tiene gastos en varias categorías
- **THEN** el donut muestra cada categoría proporcional a su peso
- **AND** el ranking las lista de mayor a menor con su monto y porcentaje

#### Scenario: La cola se agrupa en "Otros"

- **WHEN** hay más categorías de las que el donut muestra legiblemente
- **THEN** las de menor peso se agrupan en una entrada "Otros"

---

### Requirement: El desglose navega por mes
El desglose SHALL mostrar el mes elegido en el **selector de mes del Inicio**, que por defecto es el mes actual (según la zona horaria financiera). La card NO SHALL tener navegación de mes propia.

#### Scenario: Navegar a un mes anterior

- **WHEN** el usuario elige el mes anterior en la hoja de meses del Inicio
- **THEN** el donut y el ranking se recalculan con los gastos de ese mes

### Requirement: El desglose cuenta la parte del miembro en los movimientos compartidos

En un hogar (módulo Compartido), el desglose "En qué se fue" responde "¿en qué se fue **MI** plata?" bajo el modelo de **cuenta corriente**: un movimiento compartido pertenece a cada miembro **por su parte**, no por el total. Por lo tanto, el desglose SHALL contar la **parte de la usuaria** en los movimientos compartidos (gastos y reintegros), no su total:

- Un **gasto compartido** (`is_shared = true`) SHALL contar solo la **parte de la usuaria** = `shared_expense_split.amount_assigned` de la fila cuyo `user_id` es la usuaria. NO SHALL contar el monto total.
- Esto SHALL aplicar **sin importar quién cargó el gasto**: como la RLS del hogar expone los movimientos compartidos de ambos miembros, un gasto compartido cargado por el otro miembro SHALL contar también solo la parte de la usuaria (y NO su total).
- Un movimiento **propio no compartido** (`is_shared = false`) SHALL contar su monto **completo**.
- Si la usuaria **no tiene fila de split** en un gasto compartido (parte 0 / no asignada), ese gasto NO SHALL aparecer en su desglose (es 100% del otro miembro).
- La regla SHALL ser **simétrica para los reintegros compartidos**: un reintegro compartido SHALL netear solo la **parte de la usuaria** (`amount_assigned`), no su total, para no doble-contar contra el gasto ya contado por su parte.

Como la RLS de `shared_expense_split` expone las filas de **ambos** miembros del hogar, la resolución de "la parte de la usuaria" SHALL filtrar explícitamente por su `user_id` (no asumir que el único split visible es el suyo).

El desglose de **ingresos** NO SHALL verse afectado: el ingreso no se comparte (`is_shared` solo aplica a gastos).

#### Scenario: Un gasto compartido cuenta solo mi parte

- **WHEN** hay un gasto compartido de $100.000 al 50% (mi parte $50.000) en categoría Transporte
- **THEN** el desglose cuenta $50.000 en Transporte, no $100.000

#### Scenario: El gasto compartido del otro miembro solo cuenta mi parte

- **WHEN** mi compañero/a cargó una nafta compartida de $101.994 al 50% (mi parte $50.997)
- **THEN** el desglose cuenta $50.997 en su categoría (no $101.994, ni $0)
- **AND** no aparece el total del gasto del otro

#### Scenario: Un compartido sin parte propia no aparece

- **WHEN** hay un gasto compartido en el hogar donde la usuaria tiene 0% (sin fila de split propia)
- **THEN** ese gasto NO aparece en el desglose de la usuaria

#### Scenario: El reintegro compartido netea solo mi parte

- **WHEN** un gasto compartido cuenta por mi parte ($50.000) y recibo un reintegro compartido al 50% de $20.000 (mi parte $10.000)
- **THEN** la categoría netea $10.000 (mi parte del reintegro), quedando en $40.000
- **AND** NO se resta el total del reintegro ($20.000)

#### Scenario: Los gastos propios no se ven afectados

- **WHEN** tengo un gasto propio no compartido de $30.000
- **THEN** el desglose lo cuenta completo ($30.000)

### Requirement: El Inicio presenta el desglose de gastos por categoría del mes
El **Inicio** (`/dashboard` en web, la pantalla de inicio nativa) SHALL presentar, en **ambas plataformas**, la card **«¿En qué se fue?»**: el desglose de los gastos del mes agrupados por categoría. La card SHALL verse y comportarse como lo hacía en Actividad —donut, ranking, toggle Egresos/Ingresos, toggle ARS|USD según el gate por usuario, créditos y neto de cierre—, salvo lo que este requirement y «Tocar una categoría abre sus movimientos» cambian.

Ese Inicio es su **superficie única**: Actividad NO SHALL mostrar el desglose, ni ninguna otra pantalla una segunda copia. La lectura del mes vive en la pantalla del mes.

La card NO SHALL tener un control de mes propio: su mes es el del **selector de mes del Inicio** (la línea de la fecha del header). Cambiar el mes ahí SHALL recalcular la dona, el ranking y los créditos junto con el resto de las secciones mensuales del Inicio.

El modo (Egresos/Ingresos) y la moneda visualizada SHALL ser estado de la card: no filtran nada más del Inicio. Al montar el Inicio la card abre en Egresos y ARS.

#### Scenario: El desglose aparece en el Inicio

- **WHEN** el usuario abre el Inicio, en web o en la app nativa
- **THEN** ve la card «¿En qué se fue?» con la dona y el ranking del mes elegido en el header

#### Scenario: Actividad ya no muestra el desglose

- **WHEN** el usuario abre Actividad
- **THEN** no ve ninguna dona ni ranking por categoría

#### Scenario: El mes del header gobierna la card

- **WHEN** el usuario elige octubre en la hoja de meses del Inicio
- **THEN** la card muestra el desglose de octubre
- **AND** la card no ofrece flechas ni selector de mes propios

### Requirement: Tocar una categoría del Inicio abre Actividad filtrada
Al tocar una categoría del desglose (donut o ranking) en el Inicio, el sistema SHALL **navegar a Actividad** con los filtros que explican esa porción ya aplicados (ver el requirement de `transactions` «Actividad abre con los filtros que trae la dirección»):

- el **mes** de la card, que en Actividad se convierte en las fechas Desde y Hasta de ese mes,
- la **moneda** visualizada en la card, **siempre** —también ARS—, para que la lista que se abre sea de la misma moneda que la porción tocada,
- la **categoría** tocada,
- y, en modo **Ingresos**, el **tipo** ingreso.

La entrada **«Otros»** agrupa varias categorías y NO SHALL navegar. La card NO SHALL tener un sub-desglose por subcategoría en el Inicio: acotar por subcategoría se hace con el filtro de subcategoría de Actividad.

En Actividad, cuando los únicos filtros de contenido son la categoría (opcionalmente acotada por subcategoría), la moneda y unas fechas que cubren **exactamente un mes calendario** —que es exactamente lo que trae una porción de egresos—, la lista SHALL ser la **lista de las líneas que componen el peso de esa categoría**, con la **misma lente contable (CONSUMO / devengado)** que el desglose, de modo que **la suma de los montos mostrados iguale el peso de la categoría en el donut** para ese mes y esa moneda. La lista drilleada NO SHALL usar la lente CAJA del listado general (`get_movements_page`); el listado general conserva su semántica sin cambios y se restablece al quitar el filtro de categoría.

Esta regla SHALL regir en **ambas plataformas**: web y nativo comparten la lente (`@grana/money-logic`) y la query de la lista (`getMonthCategoryLines` en `@grana/transactions`), de modo que la reconciliación no puede divergir entre ellas.

Si el usuario superpone **otro** filtro (cuenta, tipo, rango de monto, compartido o búsqueda de texto), o cambia las fechas de modo que dejan de cubrir exactamente un mes calendario, ya no está en el drill puro: el listado SHALL volver a la lente CAJA del listado general (`get_movements_page`), que respeta TODOS los filtros combinados. La reconciliación con el donut solo se promete en el estado de drill puro.

Reglas de composición de la lista drilleada (espejo del desglose):

- **Cuotas**: en un mes en que devenga una cuota, la lista SHALL mostrar la **cuota de ese mes** (la transacción hija, con su fecha de vencimiento, su monto de cuota y un indicador `n/total`), NO la compra "madre". La compra madre (`is_parent`, off-ledger) NUNCA SHALL aparecer.
- **Compartidos**: la lista SHALL mostrar **la parte del usuario** (`shared_expense_split.amount_assigned` de su `user_id`), NO el monto total de la operación. Un movimiento compartido **sin parte propia** (100% del otro miembro) NO SHALL aparecer en la lista drilleada (consistente con que el desglose no lo cuenta).
- **Reintegros — dos filas**: la lista SHALL mostrar el gasto **y** el reintegro recibido de esa categoría como **filas separadas**, con el reintegro restando; su suma neta SHALL igualar el peso de la categoría. La lista NO SHALL colapsar el reintegro en una única fila ya neteada.
- **Pago de resumen de tarjeta**: NUNCA SHALL aparecer en la lista drilleada (cancela deuda, no es consumo).

Cada fila de la lista drilleada SHALL apuntar a una **transacción real** (la cuota hija, el gasto o el reintegro), de modo que abrir su detalle muestre esa transacción. Cuando el monto mostrado en la fila difiere del monto crudo de la transacción (compartidos: parte vs total), el detalle SHALL seguir mostrando la verdad cruda (total + parte), explicando la diferencia sin contradecirla.

#### Scenario: Tocar una categoría lleva a Actividad filtrada

- **WHEN** en el Inicio, parado en noviembre y viendo ARS en Egresos, el usuario toca «Comida»
- **THEN** la app abre Actividad con los filtros «Noviembre 2026», «Comida» y «ARS»

#### Scenario: La lista a la que se llega suma el peso del donut

- **WHEN** el usuario toca una categoría cuyo peso en el donut es $100.000 en la moneda visualizada
- **THEN** Actividad muestra la lista de líneas que componen esa categoría
- **AND** la suma de los montos mostrados en la lista es $100.000

#### Scenario: Cambiar las fechas sale del drill

- **WHEN** el usuario llegó a Actividad tocando «Comida» en noviembre y cambia Hasta al 15 de noviembre
- **THEN** la lista vuelve a la lectura general, con los movimientos de «Comida» del 1 al 15 de noviembre
- **AND** ya no promete sumar el peso del donut

#### Scenario: La lista nativa suma lo mismo que la web

- **WHEN** el usuario nativo toca una categoría cuyo peso en el donut es $100.000
- **THEN** Actividad nativa muestra la lista devengada de esa categoría
- **AND** la suma de los montos mostrados es $100.000
- **AND** coincide con lo que web muestra para el mismo mes, categoría y moneda

#### Scenario: Tocar una categoría de ingresos

- **WHEN** en modo Ingresos el usuario toca «Sueldo»
- **THEN** Actividad abre con los filtros tipo ingreso, «Sueldo», la moneda visualizada y el mes de la card

#### Scenario: Tocar en USD lleva la moneda

- **WHEN** el usuario cambia la card a USD y toca una categoría
- **THEN** Actividad abre filtrada en USD, con el chip «USD» visible

#### Scenario: «Otros» no navega

- **WHEN** el usuario toca la entrada «Otros»
- **THEN** la app no navega

#### Scenario: Una cuota se muestra por su mes de vencimiento

- **WHEN** el usuario compró una notebook en 6 cuotas y el mes visualizado contiene la cuota 3/6 por $100.000
- **AND** toca la categoría de esa compra
- **THEN** la lista muestra la cuota "3/6" por $100.000 (no la compra madre por su total)
- **AND** la compra madre off-ledger no aparece

#### Scenario: Un gasto compartido muestra la parte del usuario

- **WHEN** el usuario tuvo un súper compartido 50/50 de $10.000 y toca la categoría "Comida"
- **THEN** la fila del súper muestra la parte del usuario ($5.000)
- **AND** ese $5.000 es lo que aporta a la suma de la lista (igual que al donut)

#### Scenario: Un compartido 100% del otro no aparece en el drill

- **WHEN** existe un gasto compartido asignado 100% al otro miembro en la categoría tocada
- **THEN** ese gasto NO aparece en la lista drilleada
- **AND** la suma de la lista sigue igualando el peso del donut (que tampoco lo cuenta)

#### Scenario: Un reintegro se muestra como fila separada que resta

- **WHEN** una categoría tiene un gasto de $10.000 y un reintegro recibido de $3.000 en el mes
- **AND** el usuario toca esa categoría
- **THEN** la lista muestra dos filas: el gasto ($10.000) y el reintegro (−$3.000)
- **AND** la suma neta de la lista es $7.000, igual al peso de la categoría en el donut

#### Scenario: Abrir el detalle de una fila drilleada muestra la transacción real

- **WHEN** el usuario toca la fila de un súper compartido que la lista muestra a $5.000 (su parte)
- **THEN** el detalle del movimiento muestra el total real ($10.000) y su parte ($5.000)

#### Scenario: Quitar la categoría restablece el listado general

- **WHEN** el usuario quita el chip de la categoría en Actividad
- **THEN** la lista vuelve al listado general de movimientos (lente CAJA, sin cambios de semántica)

#### Scenario: Superponer otro filtro sale del drill y vuelve a la lente CAJA

- **WHEN** el usuario tiene una categoría activa y además aplica un filtro de cuenta, tipo, monto, compartido o una búsqueda de texto
- **THEN** el listado usa la lente CAJA general que respeta todos los filtros combinados (no la lista devengada)
- **AND** el sistema no promete que ese listado sume el peso del donut

### Requirement: El componente de gastos por categoría usa la variante híbrida donut + ranking compacto y respeta off-ledger

El componente `CategorySpendingOverview`, que dibuja la card «¿En qué se fue?» del Inicio (ver `spending-by-category`), SHALL renderizar la variante **híbrida donut grande + ranking compacto**:

- Un donut estático de aproximadamente 200px de diámetro con stroke ancho (~32px), renderizado en SVG puro sin librería de charts y sin animación de entrada. Los segmentos del donut representan las categorías del ranking en sus colores definidos en los tokens (`--cat-1` a `--cat-5`, con `--cat-5` o un color secundario para "otros").
- En el centro del donut, un bloque tipográfico con un eyebrow ("GASTADO"), el monto total del mes en la moneda activa con tipografía display tabular, y una caption con el conteo de categorías ("en 8 categorías").
- A la derecha del donut, un **ranking compacto** de hasta cinco filas, **una línea por categoría** (sin meta line apilada). Cada fila SHALL llevar:
  - Un dot del color de la categoría correspondiente al segmento del donut.
  - El emoji y nombre de la categoría.
  - El porcentaje sobre el total, alineado a la derecha del nombre.
  - El monto de la categoría con tipografía tabular, alineado a la derecha del porcentaje.
- Una sexta fila colapsada agrega las categorías restantes ("+ N categorías más · {monto}"), si las hay, con el mismo layout de una sola línea.
- Un footer con la nota explícita del principio off-ledger ("Sin contar consumos en tarjeta sin pagar"). NO SHALL renderizar un link "Ver el detalle →" salvo que exista un destino real al cual drill-downear.

El componente SHALL mantener el switcher ARS/USD. NO SHALL tener navegación de mes propia: su mes es el del selector de mes del Inicio.

#### Alcance del "Gastado" — off-ledger respetado

El cálculo del breakdown SHALL excluir cualquier expense que viva en una cuenta `type='credit'` (consumos directos y cuotas hijas, todos con `card_period_id IS NOT NULL`). Esos consumos son **off-ledger**: no afectan el `disponible` del usuario hasta que se paga el resumen, y el donut titulado "Gastado" SHALL reflejar fielmente lo que efectivamente salió del disponible.

Como **trabajo diferido** (no scope de este change): cuando se paga un resumen, el monto pagado SHOULD distribuirse entre las categorías de los consumos que ese pago cubrió, atribuyéndolas al mes del pago. La query actual también excluye los pagos de resumen del breakdown (vía `period_payments?.length > 0`), por lo cual el card spending hoy **no aparece** ni cuando devenga ni cuando se paga; el TODO en `getMonthCategoryBreakdown` documenta el walk pendiente.

#### Scenario: El componente muestra donut + ranking compacto

- **WHEN** el usuario tiene movimientos del mes con cinco o más categorías
- **THEN** el componente renderiza un donut de aproximadamente 200px con cinco segmentos coloreados
- **AND** el centro del donut muestra el total del mes
- **AND** a la derecha del donut hay un ranking de cinco filas, una sola línea por fila, con dot + emoji + nombre + porcentaje + monto

#### Scenario: El footer informa la regla off-ledger sin prometer drill-down inexistente

- **WHEN** el componente se renderiza
- **THEN** el footer incluye explícitamente "Sin contar consumos en tarjeta sin pagar"
- **AND** NO renderiza un link "Ver el detalle →" mientras no exista una vista expandida real a la que llevar al usuario

#### Scenario: El donut es estático

- **WHEN** el componente se renderiza inicialmente
- **THEN** los segmentos del donut aparecen en su estado final sin animación de entrada
- **AND** el componente no aplica animaciones decorativas en hover ni en cambio de moneda

#### Scenario: La sexta fila colapsa las categorías restantes

- **WHEN** el ranking tiene seis o más categorías
- **THEN** las primeras cinco se listan individualmente
- **AND** la sexta fila agrega las restantes en "+ N categorías más" con su porcentaje y monto en la misma fila

#### Scenario: El breakdown excluye gastos en cuentas de tarjeta

- **WHEN** el usuario tiene consumos directos o cuotas hijas con `card_period_id NOT NULL` en el mes activo
- **THEN** esos rows NO contribuyen al total ni a ningún slice del donut
- **AND** un mes que solo tiene actividad de tarjeta SHALL mostrar el empty state del componente

### Requirement: `buildSubcategorySlices` está disponible en `@grana/money-logic`

El paquete `@grana/money-logic` SHALL exportar una función `buildSubcategorySlices(input: SubcategorySliceInput[])` que retorne `{ total: number, slices: Array<SubcategorySliceInput & { percentage: number }> }`. La función SHALL ordenar por `value` descendente, calcular percentages que sumen 100, y aceptar un slice con `subcategoryId: null` que representa el bucket "Sin subcategoría".

#### Scenario: Construcción de slices con bucket "Sin subcategoría"

- **WHEN** se llama `buildSubcategorySlices([{ subcategoryId: 'a', value: 60, ...}, { subcategoryId: null, value: 40, ... }])`
- **THEN** retorna `{ total: 100, slices: [{ id: 'a', percentage: 60, ... }, { id: null, percentage: 40, ... }] }`
- **AND** los slices están ordenados por value descendente
