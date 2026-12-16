## Why

En la app nativa, textos, espacios y medidas se ven alrededor de un 12% más chicos que en la web a ancho de teléfono, aunque las dos usen las mismas clases. La causa: la web mide la unidad base (`rem`) con 16px, y la app nativa con 14px. Es la misma causa de fondo que los redondeos (`align-native-radii`): los mismos nombres miden distinto en cada plataforma. Se suma al issue #253.

## What Changes

- La app nativa mide la unidad base con 16px, como la web.
- **Cambio visual en toda la app nativa**: todo lo que sale de esa unidad crece alrededor de un 14%. Eso incluye tamaños de texto (`text-sm`, `text-base`, …), espacios, márgenes y medidas (`p-4`, `gap-3`, `h-10`, …). Así se ve igual que en la web a ancho de teléfono.
- No cambia lo que ya está fijo en píxeles: textos como `text-[12px]`, íconos y los redondeos, que desde `align-native-radii` llegan en píxeles.

No entra en este cambio:
- Reajustar pantallas que la app nativa haya calibrado a ojo con la unidad de 14px. Lo que se vea mal en la recorrida se anota y se decide aparte.
- La web no cambia.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `ui-foundations`: la unidad base de tamaño mide lo mismo en la web y en la app nativa.

## Impact

- `apps/mobile/metro.config.js`: NativeWind convierte `rem` con 16px.
- Comentarios que hablaban de la raíz de 14px en `packages/ui-tokens/scripts/codegen.mjs` y `apps/mobile/tailwind.config.js`.
- Toda la app nativa cambia visualmente: hay que recorrerla de nuevo, incluido un teléfono angosto. La web no cambia.
