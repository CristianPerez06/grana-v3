## Context

- Los radios viven en `packages/ui-tokens/src/theme.css`, dentro del bloque `@theme inline`, en `rem` (`--radius-2xl: 1.125rem`). El codegen (`scripts/codegen.mjs`) hoy solo lee el bloque `:root` y emite colores, así que los radios nunca llegan a `tokens.cjs`.
- `apps/mobile/tailwind.config.js` extiende solo `colors` desde `@grana/ui-tokens/tokens`. Los radios caen en los valores por defecto de Tailwind v3, también en `rem`.
- **NativeWind convierte `rem` con 14px, no con 16px** (`inlineRem = 14`, valor por defecto de `withNativeWind`; `apps/mobile/metro.config.js` no lo cambia). La web usa la raíz del navegador, 16px. Por eso hoy, en la app nativa, `rounded-xl` mide 10,5px y `rounded-2xl` 14px, no los 12px y 16px que dice el issue #253.

## Goals / Non-Goals

**Goals:**
- Que cada radio con nombre mida en la app nativa exactamente lo mismo, en píxeles, que en la web.
- Un único origen: `theme.css`.

**Non-Goals:**
- Cambiar la unidad base de la app nativa (`inlineRem`). Eso movería también todos los textos y espacios, y es otra discusión.
- Migrar al primitivo `Card` las tarjetas hechas a mano (#264).

## Decisions

**El codegen emite los radios en píxeles, convertidos con la raíz de la web (16px).** Lee los `--radius-*` del bloque `@theme inline`, convierte `Xrem` → `X*16px` (`1.125rem` → `18px`) y deja tal cual lo que ya está en `px` (`--radius-full: 9999px`). Los escribe como `borderRadius` en `tokens.cjs`, junto a `colors`. `apps/mobile/tailwind.config.js` los lee en `theme.extend.borderRadius`, que pisa los valores por defecto de esos nombres y deja intactos `rounded` (sin sufijo) y `rounded-none`.

Pasarlos en `rem` no sirve: con la raíz de 14px de NativeWind, `rounded-2xl` mediría 15,75px. Los píxeles hacen explícito que el valor es el que ve la web.

**La `Card` nativa pasa a `rounded-2xl` y se borran las compensaciones** que se le pasan por `className` (`MovementList` y `MovementListSkeleton`).

## Risks / Trade-offs

- **Todo radio con nombre cambia en la app nativa, en las ~340 piezas que los usan.** Antes → después: `sm` 1,75 → 6, `md` 5,25 → 8, `lg` 7 → 12, `xl` 10,5 → 16, `2xl` 14 → 18, `3xl` 21 → 20 (px). Es el objetivo, pero obliga a recorrer la app: un chip o un campo chico con `rounded-lg` puede quedar casi como una píldora. Mitigación: recorrida visual de las pantallas principales antes de cerrar.
- `rounded` sin sufijo sigue en el valor por defecto (4px en la web, 3,5px en la nativa por la misma raíz). No hay token para ese nombre, así que queda fuera.
