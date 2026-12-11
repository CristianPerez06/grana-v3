# Mostrar de dónde sale el saldo entre ustedes

## Why

La card "Qué se deben hoy" contesta bien la pregunta —quién le debe a quién, y
cuánto— pero con **un número que no se explica a sí mismo**. "Le debés $47.000"
deja al lector sin saber si eso se armó este mes o viene de arrastre.

La prueba de que el problema es real: al discutir esta card, la propia autora
dudó de si la cifra era mensual o acumulada. Si quien la construyó no está
segura, un usuario no tiene ninguna chance.

La respuesta verdadera es **una sola**: la deuda es un **saldo**, no un flujo. "La
deuda de este mes" no es una deuda, es cuánto se *movió* la deuda ese mes. Así
que el acumulado se queda como protagonista, y lo que se agrega es **de dónde
sale**:

```
hasta noviembre   A ▸ B   $34.600
diciembre         B ▸ A   $12.400
                        = hoy: B ▸ A $47.000  (el titular que ya está)
```

Tres cifras que **cierran**, con la dirección propia de cada renglón —porque el
mes puede ir para el lado contrario del arrastre, y eso es justamente lo que un
saldo sin desglosar esconde.

## What Changes

**La derivación.** Una función pura nueva calcula el **saldo de apertura** del
mes (lo que ya había entrado a la deuda antes de que el mes empezara) y deja que
el movimiento del mes salga **por diferencia** contra el saldo de hoy.

Ese orden no es casual, y es lo que hace que el change sea posible sin rehacer
el motor de deuda. El camino ingenuo —pedirle a `householdDebtAt` una fecha
pasada— devuelve un número **creíble y falso**, porque `asOf` no es un cursor
temporal: es una compuerta que decide si ya llegó el mes de impacto de cada
gasto, y las liquidaciones entran **enteras, sin filtrar por fecha**. Un pago
hecho el 5 de diciembre se restaría del saldo "al 30 de noviembre".

La apertura entonces se calcula filtrando las filas por fecha —los splits por su
mes de impacto (`gateDueDate`, o la fecha del movimiento cuando no hay período
de tarjeta) y las liquidaciones por la suya— y corriendo **el mismo motor de
deuda** sobre ese subconjunto. Reusar el motor en vez de reescribir los signos,
los reintegros y los contraasientos es lo que garantiza que apertura + mes sea
hoy **por construcción**, no porque dos cálculos coincidan.

El saldo de hoy **no se toca**: sigue siendo el número que la card muestra en
producción.

**La presentación.** La descomposición vive **al costado** del titular en
escritorio (donde hay ancho de sobra y crecer para abajo empujaría la pantalla)
y **apilada debajo** en web responsive y en la app nativa. Cada renglón lleva su
dirección. Y se hace **por moneda**: cuando el dólar está activo, tiene su
propia descomposición.

## Impact

- `packages/money-logic/src/shared.ts`: la derivación nueva, y `date` en
  `DebtSettlement` (hoy la fecha existe en la base y la lectura la descarta).
- `packages/shared/src/queries.ts`: la lectura la expone junto con la deuda.
- `apps/web/app/(app)/shared/(home)/_components/debt-section.tsx` y su gemelo
  `apps/mobile/components/shared/DebtSection.tsx`.
- `packages/i18n-messages`: los rótulos de los renglones.

Fuera de alcance: el corte retrospectivo a una fecha arbitraria (el navegador de
mes sigue sin gobernar esta card, que queda anclada a "hoy").
