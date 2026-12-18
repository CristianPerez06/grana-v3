# @grana/ui-tokens

Design tokens de Grana (paleta de marca, superficies, texto) compartidos entre web y mobile. Tailwind v4 es CSS-first, así que la **fuente de verdad es `theme.css`**; el mirror en JS (`tokens.cjs`) se genera por codegen.

## Por qué este package existe

Un solo lugar para los colores/variables de marca evita que web y mobile driftee en tonos. Web consume el CSS directo; mobile (cuando aterrice) consume el objeto JS generado, sin re-tipear hex a mano.

## Qué exporta

| Export | Qué es |
|---|---|
| `@grana/ui-tokens/theme.css` | Variables CSS (`:root` + variante `.dark`) y `@custom-variant dark`. **Fuente de verdad.** Web lo importa en `globals.css`. |
| `@grana/ui-tokens/tokens` | `tokens.cjs` — objeto `{ colors, borderRadius, boxShadow }` para Tailwind/RN. `colors` es `{ <name>: { DEFAULT, dark? } }`; `borderRadius`, los radios en px; `boxShadow`, el texto CSS de cada sombra. Sus tipos están en `tokens.d.cts`, con los nombres de cada mapa como unión literal. **Generados**, no editar a mano. |
| `@grana/ui-tokens/tokens.css` | El `:root` de `theme.css` sin la sintaxis de Tailwind v4. Lo importa `apps/mobile/global.css`. **Generado**, no editar a mano. |

## Reglas

- **Editá `theme.css`, nunca `tokens.cjs`.** Tras tocar `theme.css`, regenerá el mirror:
  ```bash
  pnpm --filter @grana/ui-tokens codegen
  ```
  `scripts/codegen.mjs` extrae las vars de `:root` y `.dark`, y los radios y las sombras de `@theme inline`, y reescribe `tokens.cjs`, `tokens.d.cts` y `tokens.css`.
- **Colores semánticos, no genéricos.** El negativo es `terracotta`, no rojo (ver paleta en `theme.css`). Traducí referencias de diseño a tokens — nunca pegues hex sueltos en componentes.
- **Hover y toque: el velo, nunca un gris de la paleta.** Lo que no tiene relleno propio (filas, ítems de menú, botones sin relleno, chips) usa `bg-state-hover` al pasar el mouse y `bg-state-pressed` al tocar: son translúcidos y se notan igual sobre blanco y sobre el fondo. `page`, `border-soft`, `border`, `muted` y `surface-sunken` son casi el color del fondo y no van como hover ni como toque; una prueba en cada app lo controla. Un control blanco opaco (el botón secundario) usa `bg-card-hover`. Los esqueletos de carga y los rellenos neutros usan `bg-fill-muted`.
- **En mobile, evitá los aliases shadcn-style.** Ver sección "Aliases shadcn-style" abajo — `bg-muted`, `bg-background`, `bg-primary`, etc. solo funcionan en web.

## Cómo se consume

```css
/* apps/web/app/globals.css */
@import "@grana/ui-tokens/theme.css";
```

```js
// apps/mobile/tailwind.config.js
const { colors } = require('@grana/ui-tokens/tokens')
module.exports = {
  presets: [require('nativewind/preset')],
  theme: { extend: { colors } },
}
```

### Sombras en mobile: por `style`, no por clase

En la web una sombra es una clase (`shadow-sm`, `shadow-button-primary`). En mobile se pasa por `style`, con el valor que entrega el codegen:

```tsx
import { boxShadow } from '@grana/ui-tokens/tokens'

<View className="rounded-2xl border border-border bg-card" style={[{ boxShadow: boxShadow.sm }, style]} />
```

React Native dibuja con su propio estilo `boxShadow` el mismo texto CSS que la web, con todas sus capas y el brillo `inset`. Por eso las sombras **no** se agregan a `tailwind.config.js`: el traductor de NativeWind conserva solo la primera capa de una sombra de varias, y su `shadow-sm` propio es otro valor. Una clase se vería bien en el código y dibujaría otra sombra. Los primitivos `Card` y `Button` ya la aplican; una pantalla no necesita hacerlo.

## Aliases shadcn-style — **gotcha cross-platform**

Algunos tokens en `tokens.cjs` están definidos como referencias a CSS variables, no como hex literales. Esto es deliberado: permite que un override de la var en `theme.css` se propague a múltiples aliases sin re-codegen. Pero **solo funciona en web**, porque el browser resuelve `var(--…)` en runtime. En native, NativeWind pasa la string tal cual a RN; RN no entiende CSS variables, y el background renderiza **transparente** (síntoma típico: el View tiene el tamaño correcto pero es invisible, solo se ven los píxeles residuales del `rounded`).

| Alias web | Apunta a | Token nativo equivalente |
|---|---|---|
| `bg-muted` / `text-muted-foreground` | `var(--fill-muted)` / `var(--text-muted)` | `bg-fill-muted` / `text-text-muted` |
| `bg-background` / `text-foreground` | `var(--page)` / `var(--text)` | `bg-page` / `text-text` |
| `bg-card` / `text-card-foreground` | `var(--card)` / `var(--text)` | `bg-card` / `text-text` |
| `bg-primary` / `text-primary-foreground` | `var(--navy)` / `var(--white)` | `bg-navy` / `text-white` |
| `bg-secondary` / `bg-accent` / `bg-destructive` | varias `var(--…)` | usar el structural directamente |

**Regla operativa**: en web podés usar el alias o el structural — son equivalentes. En mobile **siempre** usá el structural directamente (`bg-fill-muted`, `bg-page`, `bg-card`, `bg-navy`, `bg-emerald`, etc.). Hasta que la codegen aplane los aliases a hex literales en `tokens.cjs`, esto sigue siendo un foot-gun.

