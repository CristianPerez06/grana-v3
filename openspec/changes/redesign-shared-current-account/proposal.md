## Why

La pantalla «Las cuentas entre ustedes» (el «ver el detalle» de la deuda del hogar) hoy se entiende solo si uno sabe de contabilidad. Muestra un extracto con columnas Fecha / Movimiento / Qué cambia / Monto / Saldo, una «ecuación» de cuatro cajas, filtros y una proyección. Alguien sin formación en finanzas no puede contestar lo único que vino a preguntar: **¿por qué le debo esto a Ana, o por qué Ana me debe esto?** La app sale al Play Store en días, y esta es la pantalla donde se juega la confianza en el número.

El rediseño se acordó sobre un boceto (canvas «Grana · Las cuentas entre ustedes (boceto)»), en celular y en computadora.

## What Changes

- **Arriba, el saldo de hoy en grande, con un dibujo.** Muestra las caras de las dos personas, una flecha que va del que debe al que cobra y el monto en medio. La flecha es verde si te deben, terracota si debés y gris si están a mano. Cuando debés aparece el botón «Pagarle a Ana», que abre el mismo flujo de saldar que ya existe.
  - En el celular, todo va en una columna centrada: frase, monto, dibujo y botón.
  - En la computadora, el dibujo cruza la tarjeta: la frase y el monto van sobre la flecha, y el botón queda a la derecha.
- **«¿De dónde sale?»: la cuenta del mes en curso**, en pocas filas con signo y color:
  - **Al 1 del mes:** lo que ya se arrastraba. Aparece solo si alguien debía algo.
  - **Pagaste vos:** la suma de la parte del otro en lo que pagaste, con la cantidad de gastos entre paréntesis.
  - **Pagó Ana:** la suma de tu parte en lo que pagó ella, con la cantidad entre paréntesis.
  - **Reintegros**, cuando los hay.
  - **Cada pago entre ustedes**, uno por fila. Un pago sin confirmar lleva la marca «Falta que Ana lo confirme». Un pago revertido se ve tachado junto a su reversión, para que se note que no cuenta.
  - **Una fila final con «=»** que da exactamente el saldo de hoy.
- **Verde con + lo que te favorece, terracota con − lo que va en tu contra.** Los pagos entre ustedes van en gris.
- **«Meses anteriores»:** cada mes cerrado se ve con la misma cuenta, empezando por el cierre del mes anterior. Así se puede seguir la cadena hacia atrás.
  - En el celular es una pantalla aparte, con un mes abierto por vez.
  - En la computadora es una tira de meses debajo de la cuenta.
- **Pesos y dólares se ven por separado**, con un selector Pesos / Dólares. Nunca se suman.
- **La próxima cuota que va a cambiar el saldo se avisa en una línea**, por ejemplo «En enero entra la cuota 4 de 6 de la heladera: Ana te pasaría a deber $67.400». Reemplaza el tramo «Lo que se viene».
- **Todo entra sin scroll** en los tres lugares: la web en la computadora, la web en el teléfono y la app nativa.
- **BREAKING (de pantalla):**
  - Se quitan el extracto por columnas, la «ecuación» de cuatro cajas y los filtros por tipo y persona.
  - Revertir un pago completado o cancelar uno pendiente sigue siendo posible, ahora desde la fila del pago.

**Qué no se hace en este cambio:**
- Tocar una fila **no lleva** a Actividad filtrada. Queda para una segunda fase.
- No cambia cómo se calcula la deuda.
- No cambia la tarjeta de deuda de la home del Hogar.

## Capabilities

### New Capabilities

(ninguna)

### Modified Capabilities

- `shared`:
  - Se reescribe cómo se presenta la pantalla de detalle, en web y en la app nativa.
  - Se agregan las reglas de la cuenta del mes y de los meses anteriores encadenados.
  - Se quitan los filtros del requisito nativo.

## Impact

- `apps/web/app/(app)/shared/cuenta-corriente/` (la vista se reescribe).
- `apps/mobile/app/(app)/(tabs)/home/cuenta-corriente.tsx`, más una pantalla nativa nueva para «Meses anteriores».
- `packages/money-logic/src/shared.ts`: la agrupación pura por mes de la cuenta corriente.
- `packages/shared/src/queries.ts`: los datos que se le pasan a la pantalla.
- Textos en `packages/i18n-messages/src/{es,en}.json` (sección `shared.cuenta_corriente`).
- Sin migraciones ni cambios de base de datos.
