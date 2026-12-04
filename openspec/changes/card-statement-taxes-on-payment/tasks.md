## 1. Base de datos

- [ ] 1.1 Confirmar contra `origin/main` que el número `0079` sigue libre (`git ls-tree --name-only origin/main supabase/migrations/`). Si no, tomar el siguiente.
- [ ] 1.2 Escribir `supabase/migrations/0079_card_statement_taxes.sql`, sección columnas: las cuatro tasas en `accounts`, cada una con su `CHECK (NULL OR 0 < x < 1)`, y sumarlas a `chk_credit_columns_only_for_credit`. Verificar con un test PGlite que una cuenta `bank` con `income_tax_perception_rate` es rechazada.
- [ ] 1.3 Misma migración, sección subcategorías: las tres de sistema bajo `impuestos` (`percepcion-ganancias`, `iva-servicios-digitales`, `percepcion-iibb`) con `ON CONFLICT DO NOTHING`. Verificar que correr la migración dos veces no duplica filas.
- [ ] 1.4 Misma migración, sección vínculo: tabla `period_payment_charges` (`transaction_id` UNIQUE con FK `ON DELETE CASCADE`), RLS solo `SELECT` del dueño y sin políticas de escritura. Verificar con PGlite que un `INSERT` directo como `authenticated` es rechazado y que borrar el movimiento borra el vínculo.
- [ ] 1.5 Misma migración: nueva sobrecarga `pay_card_period_legs(p_period_id, p_payments, p_today, p_charges jsonb)`.
  - Valida `kind` (lista cerrada, sin repetidos, monto > 0).
  - Inserta percepciones, congela la base del sello en pesos, inserta los sellos y vincula todo en `period_payment_charges`.
  - No escribe `stamp_tax_transaction_id`.
  - La firma vieja queda como wrapper que llama a la nueva con `stamp_ars`.

  Verificar con PGlite el caso real BBVA: $27.856,20 + US$ 7,01, cinco impuestos, un débito de $45.368,36 con cotización 1649, resumen saldado y `stamp_tax_base_ars = 33759.51`.
- [ ] 1.6 Misma migración: `revert_card_period_payment` borra los movimientos vinculados en `period_payment_charges` del grupo que revierte, antes del camino viejo del sello, y devuelve `charges_deleted`. Verificar con PGlite tres casos:
  - deshacer el pago BBVA deja la deuda en $27.856,20 y US$ 7,01, sin impuestos;
  - un pago viejo con `stamp_tax_transaction_id` se sigue revirtiendo igual;
  - borrar a mano el IVA y después deshacer no falla.
- [ ] 1.7 Actualizar a mano `packages/supabase/src/types.ts`: columnas nuevas de `accounts`, tabla `period_payment_charges`, las dos sobrecargas de `pay_card_period_legs` y el retorno de la reversión. Comparar línea por línea con la SQL y correr `pnpm typecheck` y `pnpm typecheck:mobile`.

## 2. Lógica compartida

- [ ] 2.1 En `@grana/money-logic`: tipo `StatementTaxKind`, `STATEMENT_TAX_COMMON_RATES` y `suggestStatementTaxes({ base, rates })`, que devuelve monto precargado y chips por `kind`. Test: con base 10.932,09 y RG 5617 0,30 sugiere 3.279,63, y sin tasa ofrece los chips de las tasas habituales.
- [ ] 2.2 En `@grana/validation`: `payCardPeriodSchema` reemplaza `stamp_tax_amount` por `charges: [{ kind, amount }]` y suma `usd_tax_base`, exigido si hay un impuesto sobre dólares > 0. Tests del schema para `kind` repetido, monto ≤ 0 y falta de base.
- [ ] 2.3 En `@grana/cards`:
  - `payCardPeriod` llama a la sobrecarga nueva con `p_charges`;
  - aprende la tasa de sellos con `stamp_tax_base_ars` y las otras cuatro con `usd_tax_base`, cada una solo si era `NULL`;
  - `mapPaymentError` traduce los errores nuevos del RPC (`kind` inválido o repetido).

  Tests en `mutations.test.ts`: primera vez aprende las cinco tasas, la segunda vez no reescribe ninguna.
- [ ] 2.4 En `@grana/cards`, lecturas: `getCardPeriodDetail` y el detalle de tarjeta devuelven las cuatro tasas nuevas y `paymentChargeCount` (impuestos vinculados más el sello viejo). `revertCardPeriodPayment` expone `chargesDeleted`. Tests en `detail-vm.test.ts` y `revert-card-period-payment.test.ts`.
- [ ] 2.5 `@grana/i18n-messages` (es y en):
  - el bloque «Impuestos sobre tus consumos en dólares»: base, cuatro impuestos, «no me lo cobraron», hint del IVA «solo sobre servicios digitales» y nota de la RG 5617 «a cuenta de Ganancias»;
  - errores nuevos;
  - efecto del deshacer con N impuestos;
  - las tres subcategorías.

  Verificar que las dos lenguas tienen las mismas claves.

## 3. Web

- [ ] 3.1 `pay-card-period-form.tsx`: bloque de impuestos sobre dólares cuando `pendingAmountUSD > 0`, con base, los cuatro impuestos con chips y «Sin cobro».
  - La base del sello en pesos pasa a ser pendiente ARS + percepciones confirmadas.
  - El total y la caja de desglose suman todos los impuestos.
  - El submit manda `charges` y `usd_tax_base`.

  - Disposición del bosquejo acordado con el usuario:
    - en escritorio, dos columnas: izquierda qué se paga, derecha débito, fecha, desglose, ciclo en curso y «Confirmar pago»;
    - las opciones de cada pregunta en su misma línea;
    - base e impuestos en una línea cada uno, con chips en una fila y monto editable;
    - las explicaciones detrás de un ícono de información;
    - sin el aviso «Lo aprendimos de tus pagos…»;
    - espacios entre secciones reducidos.

  Verificar en el navegador que el caso BBVA se ve entero sin scroll a 1366×768, y en una columna a 390px, hasta el total $45.368,36.
- [ ] 3.2 Diálogo «Deshacer pago»: con un solo impuesto, dice cuál; con varios, «se eliminan los N impuestos del resumen». Verificar en el navegador.

## 4. Mobile

- [ ] 4.1 `apps/mobile/components/cards/PayCardPeriodForm.tsx`: el mismo bloque, disposición compacta de una columna (sin el aviso de alícuota aprendida, explicaciones en ícono de información), orden, cálculos y validación que web, usando `suggestStatementTaxes`. Los campos van dentro del scroller de `FormScreen`. Verificar que el teclado no tapa el campo de base.
- [ ] 4.2 Diálogo de deshacer pago nativo con el mismo texto que web. Verificar con `grep` de las claves i18n que las dos apps usan las mismas.

## 5. Cierre

- [ ] 5.1 `pnpm verify` en verde.
- [ ] 5.2 Pegar `0079` en el SQL Editor de Supabase. Es un paso del usuario, y va antes de desplegar la web.
- [ ] 5.3 Prueba con el caso real: el usuario paga el resumen BBVA del cierre 19/11/26 desde la app y confirma que la cuenta baja $45.368,36 y que el resumen muestra los cinco impuestos.
