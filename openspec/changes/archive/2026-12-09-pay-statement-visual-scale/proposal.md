## Why

Al pasar del detalle de la tarjeta a «Pagar resumen» en la computadora, la pantalla de pago parecía de otra app: etiquetas de 14 px contra 16 px, montos que no se destacaban y tarjetas más apretadas. La pantalla se había compactado para entrar en el celular, y esas medidas quedaron también en escritorio, donde sobra lugar. Además, en la fila del impuesto de sellos el campo del monto se caía al renglón de abajo, a la izquierda.

## What Changes

- En la web ancha la pantalla de pago usa la escala del detalle de la tarjeta: etiquetas y fechas a 16 px, montos a pagar más grandes y en negrita, chips, ayudas y cuentas un escalón más grandes, selector «En dólares / En pesos» del tamaño normal, y más aire en las tarjetas.
- En el celular (web y app) la pantalla queda compacta como estaba.
- Impuesto de sellos: el monto siempre en el renglón de su etiqueta, y las sugerencias debajo, alineadas a la derecha (si no entran, bajan de línea), en web y en la app.
- Una sola tarjeta: «Ciclo en curso» pasa al final de la tarjeta de los datos del pago, separado por una línea; y se quita el título «Datos del pago», que repetía el de la pantalla.
- Cuentas: un solo título, «Pagás desde», con la cuenta en pesos y la de dólares a su derecha en la computadora (en el celular, debajo). Los avisos de saldo negativo, a todo el ancho debajo de las cuentas.
- Impuesto de sellos: siempre dos sugerencias (la tasa aprendida primero) más «Sin sellos». En la computadora, etiqueta, sugerencias y monto en un solo renglón —la columna de la pantalla se ensancha un poco para que entren— y el campo del monto más angosto; en el celular, las sugerencias debajo.
- Menos aire arriba y abajo de la tarjeta en la computadora; a los costados, el mismo que el detalle de la tarjeta.
- Cuenta de débito: el saldo va solo, sin la palabra «disponible» al lado, como en el selector de cuenta del alta de movimientos (web y app).
- «Fecha del pago»: en un teléfono angosto los controles bajan debajo del título en vez de salirse del borde, en web y en la app.

## Capabilities

### New Capabilities

(ninguna)

### Modified Capabilities

- `cards`: la pantalla de pago tiene dos escalas (compacta en el celular, la del detalle de la tarjeta en escritorio) y una fila de sellos estable a cualquier ancho.

## Impact

- Web: `pay-card-period-form.tsx` y `debit-account-select.tsx` de la ruta de pago.
- Nativo: `PayCardPeriodForm.tsx` (fila de sellos y fila de fecha).
- Sin cambios de datos ni de base.
