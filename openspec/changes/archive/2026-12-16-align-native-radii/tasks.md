## 1. Radios desde los tokens

- [x] 1.1 En `packages/ui-tokens/scripts/codegen.mjs`, leer los `--radius-*` del bloque `@theme inline` de `theme.css`, convertir `rem` a `px` con raíz 16 (dejando tal cual lo que ya está en `px`) y emitirlos como `borderRadius` en `src/tokens.cjs`, junto a `colors`. Verificar: `pnpm --filter @grana/ui-tokens codegen` regenera `tokens.cjs` con `borderRadius` `{ sm: '6px', md: '8px', lg: '12px', xl: '16px', '2xl': '18px', '3xl': '20px', '4xl': '24px', full: '9999px' }`, y `tokens.css` queda igual.
- [x] 1.2 En `apps/mobile/tailwind.config.js`, sumar `borderRadius: require('@grana/ui-tokens/tokens').borderRadius` en `theme.extend`. Verificar resolviendo la config con `tailwindcss/resolveConfig` desde `apps/mobile`: `theme.borderRadius['2xl']` vale `18px`, y `DEFAULT` y `none` siguen en sus valores por defecto.

## 2. Tarjeta nativa

- [x] 2.1 En `apps/mobile/components/ui/Card.tsx`, cambiar `rounded-xl` por `rounded-2xl`. Verificar con `pnpm typecheck:mobile`.
- [x] 2.2 Sacar el `rounded-2xl` compensatorio que se le pasa a `Card` en `apps/mobile/components/movements/MovementList.tsx` (con su comentario) y en `MovementListSkeleton.tsx`. Verificar: `grep -rn '<Card[^>]*rounded-' apps/mobile` no devuelve nada.

## 3. Cierre

- [x] 3.1 Correr `pnpm verify` y verificar que pasa. (Todos los pasos pasan; `check:unarchived` pasa recién con el archive, que va en esta misma rama.)
- [x] 3.2 Recorrida visual de la app nativa, a cargo del usuario: Inicio, Actividad, Hogar, Tarjetas, Cuentas, Ajustes, formularios y hojas. Verificar que una tarjeta (un día de Actividad, la card de saldo de Inicio) tiene las mismas esquinas que en la web a ancho de teléfono, y que ningún botón, campo o chip quedó mal. Lo que se vea raro se anota en `findings.md`.
