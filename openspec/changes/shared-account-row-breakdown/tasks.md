## 1. Cálculo y datos

- [ ] 1.1 En `@grana/money-logic` (`shared.ts`), sumar `installment: { n, total } | null` a `ProjectableSplit` y `LedgerEntry`, y `items: MonthlyItem[]` a `MonthlyGroup`. `deriveMonthlyAccounts` agrega cada ítem donde hoy suma, ordenados por fecha y luego id. Verificar con un test nuevo en `__tests__/monthly-account.test.ts`: en cada grupo `count === items.length` y la suma de `items` es `amountForA`. Agregar un caso con una cuota que lleva su número y un reintegro con signo negativo.
- [ ] 1.2 En `@grana/shared` (`queries.ts`), pedir `installment_n, installments_total` en `collectDebtInputs` y pasarlos al split. Verificar que `pnpm test` siga en verde, y agregar un caso en `__tests__/current-account-screen.test.ts` donde una cuota llega a `months[…].youPaid.items` con su número.
- [ ] 1.3 Sumar las claves `shared.cuenta_corriente.installment` («cuota {n} de {total}» / «installment {n} of {total}») y `breakdown_label` en `es.json` y `en.json`. Verificar que las dos claves existan en los dos catálogos con `pnpm typecheck`.

## 2. Web

- [ ] 2.0 En `global-transaction-detail.tsx` (`backFor`), mapear `from=shared` a `/shared/cuenta-corriente` y `from=shared-months` a `/shared/cuenta-corriente/meses`. Verificar con un test de `backFor` o en el navegador que «Volver» regresa a la cuenta.

- [ ] 2.1 En `account-parts.tsx`, convertir las filas «Pagaste vos», «Pagó {name}» y «Reintegros» en desplegables: estado de lista abierta dentro de `MonthRows`, cantidad en `slate` con flecha, `aria-expanded`, y las líneas como `Link` a `/activity/{id}?from=shared` (`shared-months` en «Meses anteriores»). Montos sin signo, salvo en «Reintegros» (con signo y color). Verificar en el navegador, a 390px y a 1280px, que la lista suma lo mismo que la fila y que abrir otra pliega la anterior.
- [ ] 2.2 Verificar en «Meses anteriores» (`past-months-view.tsx`) que plegar un mes pliega su lista y que cambiar de moneda deja todo plegado.

## 3. App nativa

- [ ] 3.0 En `activity/[txId]/index.tsx` (`onBack`), mapear `from=shared` a `/home/cuenta-corriente` y `from=shared-months` a `/home/cuenta-corriente-meses`. Verificar con `pnpm typecheck:mobile` y dejarlo anotado para la QA en dispositivo.

- [ ] 3.1 En `CurrentAccountParts.tsx`, replicar el desplegable de la web: `Pressable` con `accessibilityState={{ expanded }}` y `hitSlop` donde haga falta para los 44px, líneas que hacen `router.push(`/activity/${id}?from=shared`)` (`shared-months` en «Meses anteriores»). Mismos tamaños, colores y textos que la web. Verificar con `pnpm typecheck:mobile` y `pnpm lint`.
- [ ] 3.2 En `cuenta-corriente.tsx`, darle `key={currency}` a `MonthRows` para que cambiar de moneda pliegue la lista, como en la web. Verificar con `pnpm typecheck:mobile`. Dejar anotada la prueba en dispositivo para la QA.

## 4. Cierre

- [ ] 4.1 Correr `pnpm verify` y verificar que pase entero.
