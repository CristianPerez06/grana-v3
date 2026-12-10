# Tasks

## 1. La derivación

- [x] Agregar `date` a `DebtSettlement` en `packages/money-logic/src/shared.ts` y
      llenarla en `toDebtSettlements` (`packages/shared/src/queries.ts`) con
      `resolved_at ?? created_at`, igual que ya hace `toLedgerSettlements`.
- [x] Escribir `householdDebtRollforward` en `packages/money-logic/src/shared.ts`:
      calcula la apertura filtrando splits por mes de impacto y liquidaciones por
      fecha, corre `computeHouseholdBalances` sobre ese subconjunto, y devuelve el
      movimiento del mes por diferencia contra el saldo de hoy.
- [x] Tests de la derivación: la apertura ignora lo del mes, una liquidación de
      este mes no borra la apertura, los tres números cierran, cuota de tarjeta en
      su mes de vencimiento, gasto de contado en el mes de su fecha, por moneda.

## 2. La lectura

- [x] Exponer la descomposición por moneda desde `packages/shared/src/queries.ts`,
      junto con la deuda que la card ya lee (sin una segunda consulta).

## 3. La card en web

- [x] Mostrar la descomposición al costado del titular desde `lg`, y apilada
      debajo por abajo de ese ancho.
- [x] Alinear el monto a la derecha dentro de la caja y recortar el rótulo, no la
      cifra, cuando falta ancho.
- [x] Rotular los renglones con el nombre del mes, y decir en palabras el renglón
      cuyo monto es menor a un centavo.
- [x] Repetir la descomposición por cada moneda activa, y omitir la del dólar
      cuando el hogar no tiene actividad en dólares.
- [x] Ajustar el skeleton de la card si la altura cambió.

## 4. La card en la app nativa

- [x] Misma descomposición apilada en `apps/mobile/components/shared/DebtSection.tsx`,
      con los mismos rótulos y la misma regla de monedas.

## 5. Los textos

- [x] Claves nuevas en `packages/i18n-messages/src/es.json` y `en.json`, alineadas
      entre los dos diccionarios.

## 6. Validación

- [x] `pnpm typecheck`, `pnpm lint`, `pnpm lint:mobile` y los tests de la
      derivación en verde.
- [x] Comprobar que ninguna clase de layout nueva sea un no-op. Hecho por
      existencia en el repo en lugar de por CSS construido: correr el build
      habría pisado el `.next` del dev server de la usuaria. La única clase
      arbitraria nueva (`max-w-[300px]`) se reemplazó por la estándar
      `max-w-xs`, que no puede no generarse.

## 7. Cierre

- [x] Sincronizar el spec maestro y archivar el change **en esta branch**, antes
      del merge.
