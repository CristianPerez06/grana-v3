## Context

Hoy el pago de un resumen (`payCardPeriod` en `@grana/cards`, migración 0061) tiene estas piezas:

- El RPC `pay_card_period_legs(p_period_id, p_payments, p_today, p_stamp_tax_amount)` escribe todo el dinero en una sola transacción. Primero inserta el sello como movimiento de la tarjeta, después las patas, verifica que el resumen quede saldado y barre los consumos a `paid`.
- La base del sello es el pendiente ARS del resumen, congelado antes de insertar el sello. El RPC la devuelve como `stamp_tax_base_ars`.
- El sello queda vinculado al pago por `period_payments.stamp_tax_transaction_id`. Es una columna por pata, y solo la primera la lleva.
- `revert_card_period_payment` borra el sello por ese vínculo, o por heurística en los pagos anteriores a 0050.
- La alícuota aprendida (`accounts.stamp_tax_rate`) se deriva **fuera** de la transacción, en `payCardPeriod`, y solo si era `NULL`.
- Las sugerencias del formulario salen de `suggestStampTaxAmount` y `COMMON_STAMP_TAX_RATES` (`@grana/money-logic`).

Este cambio generaliza ese circuito de un impuesto a cinco, sin cambiar cómo se reparte la plata en débitos.

## Goals / Non-Goals

**Goals:**

- Que los cinco impuestos sigan el mismo camino que hoy recorre el sello: se insertan dentro de la transacción del pago, se vinculan, se borran al deshacer y su tasa se aprende afuera.
- Que la app nativa instalada en los teléfonos siga pudiendo pagar mientras no se actualiza.

**Non-Goals:**

- Un modelo general de «cargos del resumen» (intereses, comisiones, cuotificación). La lista de impuestos es cerrada a propósito.
- Mover la base en pesos de los dólares a la base de datos: es un dato que se usa para sugerir y para aprender, no un hecho contable.

## Decisions

### 1. El RPC recibe una lista cerrada de impuestos

`pay_card_period_legs` pasa a recibir `p_charges jsonb`, con la forma `[{ kind, amount }]`. Valores posibles de `kind`:

| `kind` | Impuesto |
|---|---|
| `stamp_ars` | Sello sobre pesos |
| `stamp_usd` | Sello sobre dólares |
| `perception_income_tax` | RG 5617 |
| `vat_digital_services` | IVA RG 4240 |
| `perception_gross_income` | IIBB |

El RPC rechaza un `kind` desconocido, un `kind` repetido o un monto que no sea positivo. Un impuesto en cero no viaja.

También rechaza cualquier `kind` sobre dólares (`stamp_usd`, `perception_*`, `vat_*`) cuando alguna pata del pago es en USD: si los dólares se pagan con dólares, el banco no cobra esos impuestos. El formulario ya no los muestra en ese caso; la regla en el RPC evita que un cliente desactualizado o con un bug los registre igual.

Cada `kind` se traduce dentro del RPC a su subcategoría y a su descripción. El cliente no elige categoría: si la elige, un cliente desactualizado puede escribir en otra.

**La firma vieja se conserva** como un wrapper de una línea que llama a la nueva con `[{ kind: 'stamp_ars', amount: p_stamp_tax_amount }]`. Una versión nativa ya instalada sigue llamando a `p_stamp_tax_amount`. Si la firma vieja se borra, esos usuarios no pueden pagar hasta actualizar la app. PostgREST elige la sobrecarga por el nombre de los argumentos, así que las dos conviven.

### 2. El orden dentro del RPC: percepciones, después la base, después los sellos

1. Inserta las percepciones (`perception_*`, `vat_*`).
2. Congela la base del sello en pesos: el pendiente ARS, que ya incluye las percepciones.
3. Inserta los dos sellos.
4. Inserta las patas, verifica que el resumen quede saldado y hace el barrido, igual que hoy.

Es lo que hace el banco. En el caso real, $33.759,51 × 0,001 = $33,76 exacto solo si la base incluye las percepciones. Este mismo orden garantiza que ningún sello entre en su propia base.

`stamp_tax_base_ars` se sigue devolviendo con ese valor.

### 3. La base en pesos de los dólares viaja en el input de la app, no en el RPC

`payCardPeriodSchema` suma `usd_tax_base` (número positivo, opcional). La validación lo exige si hay algún impuesto sobre dólares mayor a cero, y rechaza impuestos sobre dólares cuando los dólares se pagan con dólares.

`payCardPeriod` lo usa solo para aprender tasas, después del RPC. Eso replica cómo ya se aprende la alícuota del sello en pesos.

### 4. Cuatro tasas nuevas como columnas de `accounts`

Las columnas nuevas son `usd_stamp_tax_rate`, `income_tax_perception_rate`, `digital_services_vat_rate` y `gross_income_perception_rate`. Tienen el mismo `CHECK (NULL OR 0 < x < 1)` que `stamp_tax_rate`, y se suman a `chk_credit_columns_only_for_credit`.

Es el mismo patrón que la alícuota que ya existe. Una tabla aparte dejaría la tasa de sellos en un lugar y las demás en otro.

### 5. El vínculo pago↔impuestos es una tabla

La tabla nueva `period_payment_charges` tiene estas columnas:

- `id`
- `period_id`
- `payment_group_id`
- `transaction_id`, `UNIQUE`, con FK `ON DELETE CASCADE` a `transactions`
- `kind`
- `created_at`

Hacen falta varios vínculos por pago, y una columna por impuesto en `period_payments` repetiría el problema de hoy, donde el sello cuelga de una sola pata.

`ON DELETE CASCADE` da exactamente la regla de la spec: si se borra un impuesto a mano, desaparece su vínculo y nada más.

En cuanto a acceso:

- RLS solo con `SELECT` para el dueño, por el período, igual que `period_payments`.
- Sin políticas de escritura. Las escrituras vienen únicamente de los RPC `SECURITY DEFINER`.

Los pagos nuevos vinculan **también el sello en pesos** en esta tabla y dejan de escribir `period_payments.stamp_tax_transaction_id`. Esa columna queda solo para revertir pagos anteriores.

### 6. La reversión junta los dos caminos

`revert_card_period_payment`:

1. Borra los movimientos vinculados en `period_payment_charges` para los grupos que revierte. El vínculo se va con la cascada.
2. Después corre el camino viejo del sello tal como está, por `stamp_tax_transaction_id` o por heurística.

Un pago nuevo nunca llena la columna vieja, así que el camino viejo no encuentra nada y no borra dos veces.

El payload de retorno conserva `stamp_tax` y suma `charges_deleted` (int). El diálogo de deshacer lee la cantidad de impuestos de una lectura nueva en `getCardPeriodDetail`, `paymentChargeCount`, que también cuenta el sello viejo. `paymentHasStampTax` se mantiene por compatibilidad.

### 7. Sugerencias en `@grana/money-logic`, una sola función para las dos apps

Se agrega `suggestStatementTaxes({ base, rates })`. Devuelve, por `kind`, el monto precargado y `null` cuando no hay nada que sugerir. Una tasa aprendida gana y se aplica con `suggestStampTaxAmount`, que redondea. Sin tasa aprendida, RG 5617 (30%) e IVA de servicios digitales (21%) usan la tasa legal (`STATUTORY_STATEMENT_TAX_RATES`) con `Money.multiplyTruncated`, que descarta la fracción de centavo como el banco: en el resumen BBVA, 3.279,627 se cobró 3.279,62 y 2.295,739 se cobró 2.295,73. Si otro banco redondeara, el monto queda un centavo abajo y el usuario lo corrige.

Los impuestos sobre dólares no tienen chips de tasas habituales, a diferencia del sello sobre pesos. El sello sobre dólares y el IIBB la primera vez se copian del resumen, que el usuario tiene a mano porque de ahí sale la base: dependen de la provincia y del banco, y una tasa genérica sugeriría montos que no coinciden. RG 5617 e IVA no tienen ese problema: la tasa es la misma para todos por ley (decisión del usuario durante la prueba, 2026-12-04). Cualquier impuesto se puede dejar en blanco si el resumen no lo trae.

Web y mobile llaman a la misma función. Ninguna pantalla multiplica montos.

### 8. La pantalla conserva el diseño actual, en una columna

Se probaron dos columnas en escritorio y un panel aparte para los impuestos. Se descartaron: el usuario prefiere el largo de la página al ancho, y abrir un panel es un paso de más cuando los impuestos siempre hay que cargarlos al pesificar.

La pantalla actual se mantiene y cambia en estos puntos:

- la pregunta de cómo se pagan los dólares va primero, en una línea con sus opciones;
- el bloque de impuestos va inline, en filas bajas, solo con «En pesos»;
- la cotización, el sello y la fecha llevan su campo a la derecha del título;
- el sello sobre pesos mantiene sus chips, en una sola línea gracias a «Sin sellos»;
- la cuenta de débito usa una variante compacta del selector, de una fila, solo en esta pantalla;
- el total va a la derecha de «Monto a pagar»;
- la fecha usa el ícono de calendario y los chips «Hoy»/«Ayer» del formulario de movimientos;
- el ciclo en curso tiene un solo texto de una línea.

En la app nativa, el ícono de calendario abre el selector del sistema; es la única diferencia que pone la plataforma.

### 9. Subcategorías y migración

La migración `0079` (la más alta en `main` es `0078`) agrega con `ON CONFLICT DO NOTHING` tres subcategorías de sistema bajo `impuestos`:

| `canonical_name` | Nombre |
|---|---|
| `percepcion-ganancias` | Percepción a cuenta de Ganancias |
| `iva-servicios-digitales` | IVA servicios digitales |
| `percepcion-iibb` | Percepción de Ingresos Brutos |

Las traducciones van en `subcategories.*`. El sello sobre dólares usa la subcategoría `impuesto-de-sellos` existente, con la descripción «Impuesto de sellos (dólares)».

**Consecuencia para la heurística vieja:** un resumen pagado con los dos sellos tiene dos movimientos `impuesto-de-sellos`. Como esos pagos siempre están vinculados, la heurística (que solo corre sin vínculo) no los ve.

## Risks / Trade-offs

- **[Riesgo]** La migración se pega a mano en el dashboard y la web se despliega aparte. Si la web nueva sale antes que la migración, el pago falla porque no encuentra `p_charges`. → **Mitigación:** la tarea de despliegue aplica la migración primero. La firma vieja sigue viva para el orden inverso.
- **[Riesgo]** La tasa de IVA se aprende sobre toda la base, pero el banco la cobra solo sobre los servicios digitales. Un mes con compras en dólares que no son servicios digitales sugiere IVA de más. → **Mitigación:** siempre es editable y una corrección no reescribe lo aprendido.
- **[Trade-off]** El sello sobre dólares del caso real ($15,60 sobre $10.932,09) no corresponde a una alícuota redonda. La tasa aprendida reproduce ese mes exacto y los siguientes son aproximados. Se acepta porque la pantalla pide confirmar mirando el resumen.
- **[Trade-off]** `types.ts` se escribe a mano. La firma nueva del RPC, la tabla y las columnas se copian de la SQL línea por línea, y `typecheck` solo prueba que el código coincide con ese archivo.

## Migration Plan

1. Pegar `0079` en el SQL Editor de Supabase.
2. Desplegar la web.
3. Publicar la app nativa. Mientras tanto, la versión vieja sigue pagando por la firma vieja, sin impuestos sobre dólares.

**Rollback:** volver a desplegar la web anterior. Sigue funcionando porque la firma vieja existe. Las columnas, la tabla y las subcategorías nuevas no estorban.
