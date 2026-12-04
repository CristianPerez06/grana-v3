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

- **Un bloque «Impuestos sobre tus consumos en dólares»** en la pantalla de pago, solo cuando el resumen tiene deuda en dólares. Contiene:
  - un dato nuevo, **la base en pesos** que figura en el resumen;
  - **el sello sobre dólares**, separado del sello sobre pesos que ya existe;
  - **las tres percepciones**: RG 5617, IVA servicios digitales e IIBB.

  Cada monto se sugiere solo a partir de la base, se puede editar y tiene un «no me lo cobraron».
- **La app aprende cada tasa por tarjeta** la primera vez que el usuario confirma un monto, igual que hoy con el sello en pesos. Los meses siguientes lo sugiere sola. El usuario nunca ve porcentajes.
- **Cada impuesto queda como su propio movimiento** de la tarjeta dentro del resumen pagado, en pesos, en la categoría Impuestos. La RG 5617 tiene una subcategoría propia, «Percepción a cuenta de Ganancias», para que se pueda ver cuánto hay para recuperar.
- **El sello sobre pesos se calcula sobre la deuda en pesos incluidas las percepciones**, que es lo que hace el banco: $33.759,51 × 0,1% = $33,76.
- **Deshacer el pago borra todos los impuestos** que registró ese pago, y el diálogo de confirmación lo dice.
- Web y app nativa, con la misma pantalla y las mismas reglas.

**No se hace:**

- **No cambia cuántos débitos se registran.** Pesificar los dólares sigue siendo un único movimiento en la cuenta, porque coincide con el pago manual. Con débito automático el banco hace dos; se decidió no seguirlo.
- **No hay impuestos sobre consumos en pesos** más allá del sello que ya existe.
- **La RG 5617 no se trata como crédito fiscal recuperable** en los totales: cuenta como gasto en Impuestos, igual que el resto. Solo se la distingue por subcategoría.
- **No hay cuotificación, intereses ni comisiones** en este bloque.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `cards`: el pago de un resumen registra el sello sobre dólares y las percepciones sobre consumos en dólares, aprende sus tasas por tarjeta y las incluye al deshacer. Cambian la base del sello en pesos, el vínculo pago↔impuestos, la reversión, el diálogo de deshacer y la pantalla nativa de pago.

El catálogo de categorías suma tres subcategorías de sistema bajo `impuestos`. La regla de enriquecimiento aditivo de `categories` ya lo cubre, así que esa capability no cambia.

## Impact

- **Base de datos** (una migración nueva):
  - cuatro tasas nuevas por tarjeta en `accounts`;
  - tres subcategorías de sistema;
  - una tabla de vínculo pago↔impuestos;
  - cambia la firma de `pay_card_period_legs`, porque recibe una lista de impuestos en vez de un monto de sello;
  - `revert_card_period_payment` borra todos los impuestos vinculados.
- **Packages:**
  - `@grana/money-logic`: sugerencias y tasas comunes de cada impuesto;
  - `@grana/validation`: el schema del pago reemplaza `stamp_tax_amount` por la lista de impuestos y la base;
  - `@grana/cards`: `payCardPeriod` aprende las tasas, y las lecturas del detalle y de la reversión cuentan los impuestos;
  - `@grana/supabase`: tipos escritos a mano;
  - `@grana/i18n-messages`: los textos nuevos.
- **Apps:** el formulario de pago en web (`pay-card-period-form.tsx`) y en mobile (`components/cards/PayCardPeriodForm.tsx`), y el diálogo de deshacer pago en las dos.
- **Datos existentes:** los pagos ya registrados siguen deshaciéndose como hoy, por el vínculo de sello que ya existe o por la heurística de los pagos anteriores al vínculo.
