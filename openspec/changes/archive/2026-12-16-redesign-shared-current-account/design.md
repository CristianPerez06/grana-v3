## Context

La pantalla actual (`current-account-view.tsx` en la web y `home/cuenta-corriente.tsx` en la app nativa) dibuja lo que devuelve `getCurrentAccount` (`@grana/shared`). Por cada moneda recibe:

- un extracto de `LedgerEntry`: un asiento por movimiento, con `amountForA` y `runningForA`;
- la «ecuación» de cuatro cajas;
- la proyección `outlook`.

El cálculo de la deuda no cambia. Lo que cambia es cómo se agrupa y se dibuja. El motivo está en `proposal.md`, en «Why».

## Goals / Non-Goals

**Goals:**
- Que la agrupación por mes viva una sola vez, en un paquete, y que web y nativo la lean igual.
- Que el «Al 1 del mes» de la pantalla y la apertura de la tarjeta del Hogar sean el mismo número por construcción.

**Non-Goals:**
- Pasar a Actividad filtrada al tocar una fila. Es la fase 2, y para eso los parámetros `paidBy` y `shared` de Actividad ya existen.
- Tocar `householdDebtAt`, `householdDebtRollforward` o la base de datos.

## Decisions

**1. Una función pura nueva, `deriveMonthlyAccount`, en `@grana/money-logic`, encima del extracto.**
- Toma las `LedgerEntry` de una moneda (las que ya produce `deriveCurrentAccount`) y las agrupa por mes de impacto.
- Por cada mes devuelve:
  - apertura;
  - «pagaste vos» (suma y cantidad);
  - «pagó el otro» (suma y cantidad);
  - reintegros (suma y cantidad);
  - pagos, uno por uno, con su estado y su par de reversión;
  - cierre.
- La apertura de cada mes es el cierre del anterior, así que la identidad `apertura + filas = cierre` vale por construcción.
- La alternativa era recalcular cada mes con `householdDebtRollforward`, pero eso son dos motores que podrían diferir.
- Un test fija que la apertura del mes en curso coincide con la apertura de `householdDebtRollforward`, con los mismos datos.

**2. El mes de un asiento se toma con la misma regla que la apertura de la tarjeta.**
- Un gasto o reintegro cae en el mes de su vencimiento de tarjeta o, si no tiene, en el de su fecha.
- Un pago cae en `date.slice(0, 7)`, igual que hoy en `householdDebtRollforward`.
- Si la regla fuera distinta, el «Al 1» de esta pantalla y el de la tarjeta podrían no coincidir.

**3. La reversión se empareja con el pago original por `reverses_settlement_id`.**
- `toLedgerSettlements` pasa a traer ese campo en `LedgerSettlement`.
- `deriveMonthlyAccount` arma una caja tachada solo si el pago y su reversión caen en el mismo mes.
- Si caen en meses distintos, el original queda en su mes con una nota y la reversión aparece como fila en el suyo.

**4. El grueso de la pantalla se arma en el paquete. La moneda inicial también.**
- `getCurrentAccount` agrega `months` por moneda (el mes en curso primero), el aviso de la próxima cuota (el primer mes de `outlook` que mueve el saldo) y `initialCurrency`.
- Las dos apps solo dibujan, sin recalcular nada.

**5. «Meses anteriores» en web: una ruta propia en todos los anchos.**
- Es `/shared/cuenta-corriente/meses`, a la que lleva el link «Meses anteriores ›» en celular y en escritorio.
- No hay chips ni tira de meses en la pantalla principal (decidido en el QA: solo el link).
- En nativo es una pantalla nueva en el stack del tab Hogar (`home/cuenta-corriente-meses.tsx`), presentada igual que las demás subpantallas de Compartido.

**6. Revertir y cancelar siguen usando la acción de hoy (`deleteSettlement`).**
- Se mueven a la fila del pago, con la misma confirmación en línea y los mismos textos «Revertir» y «Cancelar pago».
- Con eso, los mensajes que dicen «cancelala» siguen apuntando a un botón que existe.

## Risks / Trade-offs

- **[Un pago a minutos de la medianoche puede caer en otro mes]** La fecha de un pago es un timestamp que se corta en UTC. Uno hecho a las 22 h del último día del mes, hora argentina, cae en el mes siguiente. → Se deja igual que la tarjeta para que los dos números coincidan, y se anota en `findings.md` para corregirlo en los dos lugares a la vez.
- **[Sacar el extracto por columnas]** Quien quiera ver gasto por gasto ya no lo tiene en esta pantalla. → Actividad con el filtro «Compartido» y «Pagó» muestra ese detalle. El atajo directo llega en la fase 2.
- **[Un mes con muchos pagos sí scrollea]** → Es aceptado en la spec: las filas de gastos son tres como máximo, y lo único que alarga la pantalla son los pagos.
