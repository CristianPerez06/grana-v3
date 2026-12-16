## Why

En el celular, la app nativa se ve más cuadrada que la web abierta a ancho de teléfono, aunque las dos pantallas pidan el mismo redondeo. La razón: la web toma los redondeos de `@grana/ui-tokens` y la app nativa no. La nativa usa los valores de fábrica de Tailwind, que miden menos con los mismos nombres. Además, la `Card` nativa usa un redondeo más chico que la web. Hoy cada pantalla nativa tiene que compensarlo a mano, y aun así no llega a la medida de la web (issue #253).

## What Changes

- La app nativa toma los redondeos de `@grana/ui-tokens`, igual que ya toma los colores. Los dos lados quedan con un único origen: cambiar un redondeo en los tokens cambia las dos plataformas.
- La `Card` nativa pasa al redondeo canónico de tarjeta (`rounded-2xl`, 18px), como la web.
- Se sacan los redondeos que se le pasan a mano a la `Card` nativa para compensar (la lista de Actividad y su esqueleto de carga).
- **Cambio visual en toda la app nativa**: todo lo que usa un redondeo con nombre cambia de medida. Botones, campos, chips y tarjetas quedan más redondeados, y lo más grande (`3xl`, como las hojas que suben desde abajo) queda un poco menos redondeado. El resultado es que se ven como en la web a ancho de teléfono.

No entra en este cambio:
- Pasar al primitivo `Card` las pantallas nativas que arman su tarjeta a mano. Es el issue #264. Después de este cambio esas tarjetas ya miden lo correcto, así que esa limpieza no cambia nada visible.
- Cambiar algún redondeo de la web. La web no se mueve.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `ui-foundations`: `@grana/ui-tokens` también sirve sus redondeos a la app nativa, no solo los colores. La `Card` nativa usa el mismo redondeo canónico que la web.

## Impact

- `packages/ui-tokens`: el generador (`scripts/codegen.mjs`) también emite los redondeos en `src/tokens.cjs`.
- `apps/mobile/tailwind.config.js`: lee los redondeos de `@grana/ui-tokens/tokens`.
- `apps/mobile/components/ui/Card.tsx`: pasa a `rounded-2xl`.
- `apps/mobile/components/movements/MovementList.tsx` y `MovementListSkeleton.tsx`: pierden el redondeo compensatorio.
- Toda la app nativa cambia visualmente: hay que recorrer las pantallas principales. La web no cambia.
