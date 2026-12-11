# Tareas

## Web

- [x] 1. Verificado en el código que web ya cumple: `settle-form.tsx` siembra el monto con la
      deuda de la primera moneda y `onCurrencyChange` lo reemplaza por la de la moneda elegida.
      La ruta y el drawer usan el mismo componente en todos los anchos, y el drawer remonta su
      contenido al abrirse. No se tocó.

## Nativo

- [x] 2. `apps/mobile/lib/shared/settle-amount.ts`: `initialSettleAmount` (qué valor sembrar, o
      `null` mientras la deuda no llegó) y `settleAmountFor` (la deuda de una moneda).
- [x] 3. `settle.tsx` siembra el monto una sola vez, cuando hay deuda, sin pisar lo escrito y
      sin reaccionar a una relectura. No usa la `activeCurrency` de la pantalla, que mientras
      la deuda no llegó cae en 'ARS'.
- [x] 4. El cambio de moneda reemplaza el monto por la deuda de la moneda elegida en vez de
      vaciarlo.
- [x] 5. Test de los dos helpers: espera mientras no hay deuda, sólo pesos, sólo dólares, las
      dos monedas, moneda elegida, no pisa lo escrito, cambio de moneda.
- [ ] 6. Probarlo en un teléfono con los tres casos de bimoneda. **Destildada a propósito**: la
      app nativa no corre en este entorno. Anotada en `docs/qa/pruebas-pendientes.md`.

## Spec

- [x] 7. Delta en `openspec/specs/shared/spec.md`: la regla del monto inicial y del cambio de
      moneda en el requirement de saldar, con cuatro escenarios. El delta se armó extrayendo el
      requirement del spec vivo con un script, para no perder ninguno de sus seis escenarios.

## Validaciones

- [x] 8. `pnpm verify` (ver el resultado en el PR).

## Cierre

- [x] 9. Change archivado en la branch, antes del merge.
