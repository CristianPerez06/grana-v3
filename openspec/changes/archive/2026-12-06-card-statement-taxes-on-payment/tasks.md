## 1. Base de datos

- [x] 1.1 Confirmar contra `origin/main` que el número `0079` sigue libre (`git ls-tree --name-only origin/main supabase/migrations/`). Si no, tomar el siguiente.
- [x] 1.2 Escribir `supabase/migrations/0079_card_statement_taxes.sql`, sección columnas: las cuatro tasas en `accounts`, cada una con su `CHECK (NULL OR 0 < x < 1)`, y sumarlas a `chk_credit_columns_only_for_credit`. Verificar con un test PGlite que una cuenta `bank` con `income_tax_perception_rate` es rechazada.
- [x] 1.3 Misma migración, sección subcategorías: las tres de sistema bajo `impuestos` (`percepcion-ganancias`, `iva-servicios-digitales`, `percepcion-iibb`) con `ON CONFLICT DO NOTHING`. Verificar que correr la migración dos veces no duplica filas.
- [x] 1.4 Misma migración, sección vínculo: tabla `period_payment_charges` (`transaction_id` UNIQUE con FK `ON DELETE CASCADE`), RLS solo `SELECT` del dueño y sin políticas de escritura. Verificar con PGlite que un `INSERT` directo como `authenticated` es rechazado y que borrar el movimiento borra el vínculo.
- [x] 1.5 Misma migración: nueva sobrecarga `pay_card_period_legs(p_period_id, p_payments, p_today, p_charges jsonb)`.
  - Valida `kind` (lista cerrada, sin repetidos, monto > 0) y rechaza impuestos sobre dólares si alguna pata es en USD.
  - Inserta percepciones, congela la base del sello en pesos, inserta los sellos y vincula todo en `period_payment_charges`.
  - No escribe `stamp_tax_transaction_id`.
  - La firma vieja queda como wrapper que llama a la nueva con `stamp_ars`.

  Verificar con PGlite:
  - el caso real BBVA: $27.856,20 + US$ 7,01, cinco impuestos, un débito de $45.368,36 con cotización 1649, resumen saldado y `stamp_tax_base_ars = 33759.51`;
  - el mismo resumen pagando los dólares con dólares: solo el sello sobre pesos, $27,86 sobre `stamp_tax_base_ars = 27856.20`, débitos de $27.884,06 y US$ 7,01;
  - un pago con pata en USD y una RG 5617 se rechaza sin escribir nada.
- [x] 1.6 Misma migración: `revert_card_period_payment` borra los movimientos vinculados en `period_payment_charges` del grupo que revierte, antes del camino viejo del sello, y devuelve `charges_deleted`. Verificar con PGlite tres casos:
  - deshacer el pago BBVA deja la deuda en $27.856,20 y US$ 7,01, sin impuestos;
  - un pago viejo con `stamp_tax_transaction_id` se sigue revirtiendo igual;
  - borrar a mano el IVA y después deshacer no falla.
- [x] 1.7 Actualizar a mano `packages/supabase/src/types.ts`: columnas nuevas de `accounts`, tabla `period_payment_charges`, las dos sobrecargas de `pay_card_period_legs` y el retorno de la reversión. Comparar línea por línea con la SQL y correr `pnpm typecheck` y `pnpm typecheck:mobile`.

## 2. Lógica compartida

- [x] 2.1 En `@grana/money-logic`: tipo `StatementTaxKind` y `suggestStatementTaxes({ base, rates })`, que devuelve el monto precargado por `kind`, o `null` sin tasa. Test: con base 10.932,09 y RG 5617 0,30 sugiere 3.279,63, y sin tasa devuelve `null`.
- [x] 2.2 En `@grana/validation`: `payCardPeriodSchema` reemplaza `stamp_tax_amount` por `charges: [{ kind, amount }]` y suma `usd_tax_base`, exigido si hay un impuesto sobre dólares > 0. Rechaza impuestos sobre dólares cuando los dólares se pagan con dólares. Tests del schema para `kind` repetido, monto ≤ 0, falta de base e impuestos sobre dólares con pago en dólares.
- [x] 2.3 En `@grana/cards`:
  - `payCardPeriod` llama a la sobrecarga nueva con `p_charges`;
  - aprende la tasa de sellos con `stamp_tax_base_ars` y las otras cuatro con `usd_tax_base`, cada una solo si era `NULL`;
  - `mapPaymentError` traduce los errores nuevos del RPC: `kind` inválido o repetido, e impuestos sobre dólares en un pago en dólares.

  Tests en `mutations.test.ts`: primera vez aprende las tres tasas que dependen del banco (sello en pesos, sello sobre dólares, IIBB) —RG 5617 e IVA usan la tasa legal y no se aprenden—, la segunda vez no reescribe ninguna.
- [x] 2.4 En `@grana/cards`, lecturas: `getCardPeriodDetail` y el detalle de tarjeta devuelven las cuatro tasas nuevas y `paymentChargeCount` (impuestos vinculados más el sello viejo). `revertCardPeriodPayment` expone `chargesDeleted`. Tests en `detail-vm.test.ts` y `revert-card-period-payment.test.ts`.
- [x] 2.5 `@grana/i18n-messages` (es y en):
  - el bloque «Impuestos sobre tus consumos en dólares»: base con su ejemplo, cuatro impuestos, hint «Copialos de tu resumen…» y nota de la RG 5617 «a cuenta de Ganancias»;
  - «Fecha del pago» con «Hoy» y «Ayer» (reusar las claves del formulario de movimientos si ya existen);
  - `stamp_tax_none` pasa de «No me cobraron sellos» a «Sin sellos» (y «No stamp tax» en inglés), para que los chips entren en una línea;
  - ciclo en curso: un solo texto, «Confirmalas con las de tu resumen del {date}», que reemplaza `labels.next_period_helper` y `payment.next_period_context` en la pantalla de pago (borrar las claves si nadie más las usa);
  - errores nuevos;
  - efecto del deshacer con N impuestos;
  - las tres subcategorías.

  Verificar que las dos lenguas tienen las mismas claves.

## 3. Web

- [x] 3.1 `pay-card-period-form.tsx`, con la disposición del bosquejo v8 aprobado (una columna, diseño actual):
  - «¿Cómo pagás los dólares del resumen?» primero, con las opciones en su línea;
  - con «En pesos»: cotización y, debajo, el bloque de impuestos con la base primero (ícono de información con el ejemplo, hover en web y toque en el celular) y los cuatro impuestos en filas bajas;
  - con «En dólares»: sin cotización ni bloque de impuestos, todo como hoy;
  - sello sobre pesos con su monto en línea y los chips debajo, sin el aviso «Lo aprendimos de tus pagos…»;
  - selector de cuenta en una sola fila baja (ícono chico, nombre y banco, disponible a la derecha), como variante compacta del selector, sin cambiar cómo se ve en las otras pantallas que lo usan;
  - «Monto a pagar» con el total a la derecha (o los dos débitos) y el desglose debajo;
  - «Fecha del pago» con calendario y chips «Hoy»/«Ayer» a la derecha, reusando lo del formulario de movimientos.

  Cálculo: la base del sello en pesos pasa a ser pendiente ARS + percepciones confirmadas; el total y el desglose suman todos los impuestos; el submit manda `charges` y `usd_tax_base`.

  Verificar en el navegador el caso BBVA en los dos modos: «En pesos» da $45.368,36 y «En dólares» da $27.884,06 + US$ 7,01. Revisar a 1366 de ancho y a 390.
- [x] 3.2 Diálogo «Deshacer pago»: con un solo impuesto, dice cuál; con varios, «se eliminan los N impuestos del resumen». Verificar en el navegador.

## 4. Mobile

- [x] 4.1 `apps/mobile/components/cards/PayCardPeriodForm.tsx`: la misma disposición, orden, cálculos y validación que web, usando `suggestStatementTaxes`. El selector de cuenta usa la misma fila compacta que web, como variante de `AccountSelectField`. La fecha abre el selector del sistema desde el ícono de calendario, con «Hoy»/«Ayer» al lado. Los campos van dentro del scroller de `FormScreen`. Verificar que el teclado no tapa el campo de base, y comparar con la web a 390px en el mismo commit.
- [x] 4.2 ~~ Diálogo de deshacer pago nativo con el mismo texto que web. Verificar con `grep` de las claves i18n que las dos apps usan las mismas.~~
  - **Fuera de este cambio, queda pendiente** (decisión del usuario, 2026-12-04): la app nativa nunca tuvo «Deshacer pago» —solo existe en web—, así que no hay diálogo que actualizar. Construirlo es un cambio aparte. Las claves que usaría ya existen y se comparten (`cards.revert.*`) y la regla para nombrar los impuestos borrados ya es compartida (`describeRevertedCharges` en `@grana/cards`).

## 5. Cierre

- [x] 5.1 `pnpm verify` en verde.
- [x] 5.2 Pegar `0079` en el SQL Editor de Supabase. Es un paso del usuario, y va antes de desplegar la web.
- [x] 5.3 Prueba con el caso real: el usuario paga el resumen BBVA del cierre 19/11/26 desde la app y confirma que la cuenta baja $45.368,36 y que el resumen muestra los cinco impuestos.
  - Hecha en la **web** (2026-12-06): pago en pesos con cotización 1649 → débito $45.368,36 y cinco impuestos; «Deshacer pago» devolvió el saldo y el resumen a impago; el segundo pago sugirió solos los cuatro impuestos sobre dólares. La app nativa no se pudo ver en un dispositivo desde esta sesión: queda por mirar en el teléfono.
