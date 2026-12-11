## ADDED Requirements

### Requirement: El Inicio presenta el desglose de gastos por categoría del mes
El **Inicio** (`/dashboard` en web, la pantalla de inicio nativa) SHALL presentar, en **ambas plataformas**, la card **«¿En qué se fue?»**: el desglose de los gastos del mes agrupados por categoría. La card SHALL verse y comportarse como lo hacía en Movimientos —donut, ranking, toggle Egresos/Ingresos, toggle ARS|USD según el gate por usuario, créditos y neto de cierre—, salvo lo que este requirement y «Tocar una categoría abre sus movimientos» cambian.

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

## MODIFIED Requirements

### Requirement: El desglose navega por mes
El desglose SHALL mostrar el mes elegido en el **selector de mes del Inicio**, que por defecto es el mes actual (según la zona horaria financiera). La card NO SHALL tener navegación de mes propia.

#### Scenario: Navegar a un mes anterior

- **WHEN** el usuario elige el mes anterior en la hoja de meses del Inicio
- **THEN** el donut y el ranking se recalculan con los gastos de ese mes

## REMOVED Requirements

### Requirement: El módulo Movimientos abre con un desglose de gastos por categoría del mes
**Reason**: El desglose se muda al Inicio y Actividad deja de tener portada; Actividad deja de tener control de mes: el período se elige con las fechas Desde y Hasta de su panel de filtros.
**Migration**: Ver «El Inicio presenta el desglose de gastos por categoría del mes» en esta capability y, para las fechas de Actividad, «El módulo global de movimientos permite búsqueda y filtros» en `transactions`.

### Requirement: Tocar una categoría abre sus movimientos

**Reason**: El desglose deja de tener una lista debajo: tocar una categoría navega a Actividad, y el sub-desglose por subcategoría, el cambio de modo que limpiaba filtros y el toggle de moneda que filtraba el feed dejan de existir.
**Migration**: Ver «Tocar una categoría del Inicio abre Actividad filtrada».
