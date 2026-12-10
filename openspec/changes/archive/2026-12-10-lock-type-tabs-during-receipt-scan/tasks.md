## 1. Bloquear el tipo durante la lectura

- [x] 1.1 Web: en el selector de tipo de `movement-form.tsx`, deshabilitar las pestañas no activas y el disparador de «Otros» mientras `scanning` es true (tira móvil), y las opciones no activas del `Segmented` (escritorio). Verificar con `pnpm typecheck` y `pnpm lint`.
- [x] 1.2 Nativo: en `MovementForm.tsx`, deshabilitar y atenuar las pestañas no activas y el botón «Otros» mientras `scanning` es true, con `accessibilityState.disabled`. Verificar con `pnpm typecheck:mobile`.
- [x] 1.3 Test de cableado que lee el código de las dos pantallas y exige que el selector de tipo dependa de `scanning`. Correr `pnpm --filter mobile test`.
