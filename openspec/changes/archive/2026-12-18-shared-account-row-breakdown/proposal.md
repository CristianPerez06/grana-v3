## Why

«Las cuentas entre ustedes» resume el mes en pocas filas: «Pagaste vos · la parte de Ana (11) + $91.900». Hoy la persona ve el total y la cantidad, pero no puede ver **cuáles** son esos 11 gastos. Si desconfía de un número, no tiene cómo revisarlo, y eso va contra el primer pilar de Grana: los números son correctos y no se esconde nada.

Llevar a Actividad filtrada no sirve para esto: Actividad ubica las compras en cuotas en el mes de la compra y la cuenta, en el mes del resumen. La lista no daría el mismo número (opciones analizadas y decisión del TL: opción 5, lista dentro de la misma pantalla).

## What Changes

- En «¿De dónde sale?» y en «Meses anteriores», tocar el texto chico de las filas **«Pagaste vos · la parte de Ana (n)»**, **«Pagó Ana · tu parte (n)»** y **«Reintegros (n)»** despliega, debajo de esa misma fila, la lista de los movimientos que forman ese número. Tocar de nuevo la pliega.
- Cada línea muestra la fecha con la que entra en el mes, el nombre del gasto y el monto que cuenta en la deuda. Una cuota dice «cuota 3 de 6» y cuenta solo esa cuota. Las líneas suman exactamente el monto de la fila.
- Tocar una línea abre el detalle de ese movimiento, el mismo que se abre desde Actividad.
- Hay una sola lista abierta por vez.
- La fila de arranque, las filas de pago y la del «=» no se despliegan.
- Igual en las tres superficies: web en computadora, web en el celular y app nativa.
- Boceto: https://claude.ai/artifact/K4yHBZGgrZCoYFgbdwCGCf, sección «Fase 2».

No se hace en este cambio:
- Llevar a Actividad filtrada ni cambiar cómo Actividad agrupa las cuotas.
- Que las filas de pago abran el detalle del pago.
- Buscar o filtrar dentro de la lista.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `shared`: las filas de gastos y reintegros de la cuenta del mes pasan a desplegar los movimientos que las forman. La regla de «sin scroll en el caso común» pasa a valer con las listas plegadas.

## Impact

- `@grana/money-logic`: la cuenta de cada mes guarda, además del total y la cantidad de cada grupo, sus movimientos.
- `@grana/shared`: la lectura de la cuenta pide también el número de cuota. No hay consulta nueva ni migración.
- Web: `apps/web/app/(app)/shared/cuenta-corriente/_components/`.
- Nativa: `apps/mobile/components/shared/CurrentAccountParts.tsx` y las dos pantallas de la cuenta.
- `@grana/i18n-messages`: textos nuevos para la cuota y la accesibilidad del desplegable.
