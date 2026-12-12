## ADDED Requirements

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
