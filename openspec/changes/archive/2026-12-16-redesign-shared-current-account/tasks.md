## 1. Lógica compartida

- [x] 1.1 Agregar `reversesId` a `LedgerSettlement` y llenarlo en `toLedgerSettlements` desde `reverses_settlement_id`. Para verificarlo, `pnpm typecheck` y `pnpm typecheck:mobile` pasan.
- [x] 1.2 Implementar `deriveMonthlyAccount` en `packages/money-logic/src/shared.ts`. Agrupa por mes de impacto y devuelve, por mes, la apertura, «pagaste vos», «pagó el otro» y reintegros (cada uno con suma y cantidad), los pagos con su estado y su par de reversión, y el cierre. Para verificarlo, sus tests cubren:
  - el caso del boceto: 43.000 + 91.900 − 37.500 − 40.000 = 57.400;
  - el encadenamiento entre meses;
  - el mes sin movimientos, que no se lista;
  - la reversión en el mismo mes y en otro mes;
  - el pago pendiente, que cuenta;
  - la cuota futura, que no entra.
- [x] 1.3 Actualizar el comentario de `deriveCurrentAccount`, que cita el requisito eliminado «El usuario puede ver la cuenta corriente del hogar», para que apunte a «La cuenta del mes explica el saldo de hoy». Se verifica con un `grep` del nombre viejo en `packages/`, que no devuelve nada.
- [x] 1.4 Test de paridad: con los mismos datos, la apertura del mes en curso de `deriveMonthlyAccount` es igual a la apertura de `householdDebtRollforward`, y el cierre es igual a `householdDebtAt`.
- [x] 1.5 Extender `getCurrentAccount` (`@grana/shared`) con `months` por moneda, el aviso de la próxima cuota (sacado de `outlook`) e `initialCurrency`. Lo que la pantalla nueva no use, se quita. Para verificarlo, hay tests de `initialCurrency`: pesos a mano y dólares con deuda dan Dólares; en cualquier otro caso, Pesos.

## 2. Textos

- [x] 2.1 Reescribir `shared.cuenta_corriente` en `es.json` y `en.json`: frases de «Hoy», filas, «Al 1 de», «= Al {fecha}», «Falta que {name} lo confirme», «Se revirtió el {fecha} · no cuenta», «Revertir», «Cancelar pago», el aviso de la próxima cuota y «Meses anteriores». Se borran las claves que ya no se usan. Para verificarlo, `grep` de cada clave borrada en `apps/` no devuelve nada, y `pnpm test` pasa.

## 3. Web

- [x] 3.1 Reescribir `current-account-view.tsx`.
  - Celular: el saldo de hoy en una columna centrada, con frase, monto, dibujo y el botón «Pagarle a {name}».
  - Escritorio: el saldo de hoy con las caras en las puntas, la frase y el monto sobre la flecha, y el botón a la derecha.
  - Debajo, «¿De dónde sale?» con el link a «Meses anteriores» en todos los anchos.
  - El botón usa el primitivo `Button`.
  - Para verificarlo, los cinco estados del boceto (te debe, debés, a mano, pendiente, revertido) coinciden con el canvas.
- [x] 3.2 Crear la ruta `/shared/cuenta-corriente/meses` para el teléfono: un mes abierto por vez y los demás plegados con su cierre. El link se ve solo por debajo de `md`, y la ruta declara `backLink` a la pantalla anterior. Para verificarlo, en un viewport de 390 px el link abre la lista y «Volver» regresa.
- [x] 3.3 Mover «Revertir» y «Cancelar pago» a la fila del pago, con confirmación en línea. Para verificarlo: cancelar un pendiente recalcula el saldo, y revertir un completado deja la caja tachada.
- [x] 3.4 Para verificar el «sin scroll», sacar capturas con Playwright a 1280×720 y a 390×844 con el caso común: el «=» y «Meses anteriores» se ven sin scrollear.

## 4. App nativa

- [x] 4.1 Reescribir `apps/mobile/app/(app)/(tabs)/home/cuenta-corriente.tsx` igual que la web en el teléfono, con el botón primario de la app. Para verificarlo, `pnpm typecheck:mobile` pasa y se hace una comparación visual en el simulador o el dispositivo contra el boceto de celular.
- [x] 4.2 Crear `home/cuenta-corriente-meses.tsx`, presentada igual que las demás subpantallas de Compartido. Para verificarlo, se abre desde «Meses anteriores» y vuelve con «Volver».
- [x] 4.3 Llevar «Revertir» y «Cancelar pago» a la fila del pago, con la misma confirmación que en web, e invalidar las consultas de deuda después de usarlos. Para verificarlo, después de cancelar, la tarjeta del Hogar y esta pantalla muestran el mismo saldo.

## 5. Cierre

- [x] 5.1 Correr `pnpm verify` y confirmar que pasa.
