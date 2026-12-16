## 1. Unidad base nativa

- [x] 1.1 En `apps/mobile/metro.config.js`, pasar `inlineRem: 16` a `withNativeWind`, con un comentario que diga por qué. Verificar con `pnpm lint:mobile`.
- [x] 1.2 Actualizar los comentarios que hablaban de la raíz de 14px en `packages/ui-tokens/scripts/codegen.mjs` y `apps/mobile/tailwind.config.js`. Verificar: `grep -rn "14px" packages/ui-tokens/scripts apps/mobile/tailwind.config.js` no devuelve una afirmación vieja.

## 2. Cierre

- [x] 2.1 Correr `pnpm verify` y verificar que pasa. (Todos los pasos pasan; `check:unarchived` pasa recién con el archive, que va en esta misma rama.)
- [x] 2.2 Recorrida visual de la app nativa, a cargo del usuario, con Metro arrancado limpiando la caché: Inicio, Actividad, Hogar, Tarjetas, Cuentas, Ajustes, formularios y hojas, también en un teléfono angosto (360px). Verificar que textos y espacios se ven como en la web a ancho de teléfono y que nada se desborda ni corta texto. Lo que se vea mal se anota en `findings.md`.
