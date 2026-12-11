# Saldar abre con la deuda cargada, también en el teléfono

## Why

En el formulario de saldar, el monto arrancaba distinto según el aparato: en web abría con la
deuda ya cargada y en la app nativa abría vacío. Al cambiar de moneda pasaba lo mismo: web
mostraba la deuda de la moneda elegida y nativo vaciaba el campo. Nadie eligió esa diferencia;
fue un accidente.

La decisión ya estaba tomada en el handoff de diseño del módulo
(`docs/design/shared/redesign/README.md`, «Interactions & Behavior»): «**Total precarga la
deuda**; parcial deja el resto en la cuenta corriente». Este change la aplica en el lado que no la
cumplía y la escribe en el spec, que no decía nada sobre el valor inicial del monto ni sobre qué
pasa al cambiar de moneda.

## What Changes

**Web: nada de comportamiento.** Ya abre con la deuda de la primera moneda y, al cambiar de
moneda, carga la deuda de la nueva. El mismo formulario sirve a la ruta y al drawer en todos los
anchos, y el drawer lo vuelve a montar cada vez que se abre, así que no hay una variante
responsive que se comporte distinto.

**Nativo: dos cosas.**

1. **El valor inicial.** La deuda llega de forma asincrónica, así que no alcanza con un valor
   inicial fijo: en el primer render la deuda todavía no está y la moneda activa cae por defecto
   en pesos. El campo se carga **cuando la deuda llega**, una sola vez, sin pisar lo escrito y
   sin volver a cargarse si la deuda se relee.
2. **El cambio de moneda.** Deja de vaciar el campo y pasa a mostrar la deuda de la moneda
   elegida. Acá sí se reemplaza lo que hubiera: el número de la otra moneda estaría mal.

**Spec `shared`:** el requirement de saldar agrega la regla del monto inicial y del cambio de
moneda, con sus escenarios.

## Impact

- `apps/mobile/app/(app)/(tabs)/home/settle.tsx` y un módulo puro nuevo,
  `apps/mobile/lib/shared/settle-amount.ts`, con su test.
- Sin migración, sin cambios en la base, sin claves de i18n nuevas: el texto de la pantalla no
  cambia, cambia el valor con el que abre el campo.
