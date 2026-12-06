## Why

Un resumen con consumos en dólares trae impuestos que la pantalla de pago no sabe registrar. El caso real que lo destapó (BBVA, cierre 19/11/26, US$ 7,01 de LinkedIn) cobró, además de los consumos:

| Concepto | Monto |
|---|---|
| Impuesto de sellos sobre pesos | $33,76 |
| Impuesto de sellos sobre dólares | $15,60 |
| Percepción RG 5617 30% (a cuenta de Ganancias) | $3.279,62 |
| IVA RG 4240 21% (servicios digitales) | $2.295,73 |
| Percepción IIBB Santa Fe 3% | $327,96 |

Hoy la pantalla tiene un solo campo de sellos y nada para las percepciones. Para que el pago cierre con lo que debitó el banco, el usuario tiene que sumar los dos sellos en un campo y cargar las percepciones a mano como consumos de la tarjeta, una por una y antes de pagar.

Las percepciones se calculan sobre una base en pesos que el banco imprime en el resumen: los dólares pasados a pesos **con la cotización del cierre** ($10.932,09 = US$ 7,01 × 1.559,50). Esa no es la cotización del día del pago (1.649).

## What Changes

- **Un bloque «Impuestos sobre tus consumos en dólares»** en la pantalla de pago, solo cuando el resumen tiene deuda en dólares **y el usuario elige pagarlos en pesos**. Si los paga con dólares, el banco no cobra estos impuestos y la pantalla queda como hoy, con el sello sobre pesos como único impuesto. El bloque contiene:
  - primero, un dato nuevo: **la base en pesos** que figura en el resumen, con un ícono de información que muestra un ejemplo de dónde encontrarla;
  - **el sello sobre dólares**, separado del sello sobre pesos que ya existe;
  - **las tres percepciones**: IIBB, IVA servicios digitales y RG 5617.

  RG 5617 (30%) e IVA (21%) se calculan con la base desde el primer pago, porque su tasa es fija por ley. Sellos sobre dólares e IIBB se copian del resumen la primera vez y desde el segundo pago se sugieren solos. Siempre se pueden editar o dejar en blanco.
- **La app aprende cada tasa por tarjeta** la primera vez que el usuario confirma un monto, igual que hoy con el sello en pesos. Los meses siguientes lo sugiere sola. El usuario nunca ve porcentajes.
- **Cada impuesto queda como su propio movimiento** de la tarjeta dentro del resumen pagado, en pesos, en la categoría Impuestos. La RG 5617 tiene una subcategoría propia, «Percepción a cuenta de Ganancias», para que se pueda ver cuánto hay para recuperar.
- **El sello sobre pesos se calcula sobre la deuda en pesos incluidas las percepciones**, que es lo que hace el banco: $33.759,51 × 0,1% = $33,76. Pagando los dólares con dólares no hay percepciones y el sello sale como hoy: $27.856,20 × 0,1% = $27,86.
- **Deshacer el pago borra todos los impuestos** que registró ese pago, y el diálogo de confirmación lo dice.
- **La pantalla de pago conserva el diseño actual**, en una sola columna, con estos cambios:
  - **«¿Cómo pagás los dólares del resumen?» va primero**, con sus opciones en la misma línea, porque la respuesta decide qué hay que completar;
  - los impuestos sobre dólares aparecen directamente debajo de la cotización, sin abrir otro panel, en filas bajas;
  - la cotización del día tiene un campo chico a la derecha de su título;
  - el sello sobre pesos se titula «Impuesto de sellos ARS» y mantiene sus chips de montos sugeridos, en una sola línea, con «Sin sellos» en lugar de «No me cobraron sellos»;
  - la cuenta de débito ocupa una sola fila baja;
  - el total va a la derecha del título «Monto a pagar»;
  - la fecha va a la derecha del título «Fecha del pago», con el calendario y los chips «Hoy» y «Ayer», como en el alta de movimientos;
  - el ciclo en curso tiene un único texto de una línea: «Confirmalas con las de tu resumen del 19/11».

  Es la misma pantalla en web de escritorio, web en el celular y app nativa.
- **Se saca el aviso «Lo aprendimos de tus pagos…»** del sello sobre pesos.

**No se hace:**

- **No cambia cuántos débitos se registran.** Pesificar los dólares sigue siendo un único movimiento en la cuenta, porque coincide con el pago manual. Con débito automático el banco hace dos; se decidió no seguirlo.
- **No hay impuestos sobre consumos en pesos** más allá del sello que ya existe.
- **La RG 5617 no se trata como crédito fiscal recuperable** en los totales: cuenta como gasto en Impuestos, igual que el resto. Solo se la distingue por subcategoría.
- **No hay cuotificación, intereses ni comisiones** en este bloque.

**Pendiente para más adelante:**

- Volver a decir que un monto viene de lo aprendido en pagos anteriores, con un símbolo de información junto al monto en lugar del aviso que hoy ocupa una fila entera.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `cards`: al pesificar los dólares de un resumen, el pago registra el sello sobre dólares y las percepciones sobre esos consumos, aprende sus tasas por tarjeta y las incluye al deshacer. Cambian la base del sello en pesos, el vínculo pago↔impuestos, la reversión, el diálogo de deshacer y la pantalla nativa de pago.

El catálogo de categorías suma tres subcategorías de sistema bajo `impuestos`. La regla de enriquecimiento aditivo de `categories` ya lo cubre, así que esa capability no cambia.

## Impact

- **Base de datos** (una migración nueva):
  - cuatro tasas nuevas por tarjeta en `accounts`;
  - tres subcategorías de sistema;
  - una tabla de vínculo pago↔impuestos;
  - cambia la firma de `pay_card_period_legs`, porque recibe una lista de impuestos en vez de un monto de sello;
  - `revert_card_period_payment` borra todos los impuestos vinculados.
- **Packages:**
  - `@grana/money-logic`: la sugerencia de cada impuesto a partir de la base y la tasa aprendida;
  - `@grana/validation`: el schema del pago reemplaza `stamp_tax_amount` por la lista de impuestos y la base;
  - `@grana/cards`: `payCardPeriod` aprende las tasas, y las lecturas del detalle y de la reversión cuentan los impuestos;
  - `@grana/supabase`: tipos escritos a mano;
  - `@grana/i18n-messages`: los textos nuevos.
- **Apps:** el formulario de pago en web (`pay-card-period-form.tsx`) y en mobile (`components/cards/PayCardPeriodForm.tsx`), y el diálogo de deshacer pago en las dos.
- **Datos existentes:** los pagos ya registrados siguen deshaciéndose como hoy, por el vínculo de sello que ya existe o por la heurística de los pagos anteriores al vínculo.
