# Cursor, hover y sombras en toda la app

Boceto no autoritativo. Es la referencia del change `cursor-hover-and-shadows`. Los valores viven en código, en `packages/ui-tokens/src/theme.css`, y si difieren del boceto, manda el código.

## Qué cambia para la persona

- **Cursor (web).** Todo lo que se puede tocar muestra la manito y todo lo deshabilitado muestra la flecha. No hay cursor de «prohibido» en ningún lado. Los fondos oscuros que cierran un panel siguen con la flecha: no son un botón, son la forma de salir.
- **Hover y toque.** Las filas, los ítems, los botones sin relleno y los chips se cubren con un velo navy translúcido al pasar el mouse. En el celular el velo aparece al tocar. El velo se nota igual sobre una tarjeta blanca que sobre el fondo gris. Antes el hover era un gris casi idéntico al fondo y el elemento parecía un hueco.
- **Fondo y tarjetas.** El fondo de las pantallas pasa a un gris un poco más marcado. Todas las tarjetas llevan la misma sombra suave, en la web y en el celular. La barra lateral sigue blanca.
- **Botones:**
  - el principal lleva una sombra mínima con brillo arriba;
  - el secundario pasa a blanco con borde y sombra;
  - el que no tiene relleno y el destructivo quedan planos;
  - deshabilitados, ninguno lleva sombra.
- **Esqueletos de carga.** Pasan a un gris translúcido, para que se vean sobre el fondo nuevo.

## Archivo

| Archivo | Qué muestra |
|---|---|
| `web/interaction-states.html` | Arriba, los botones de hoy al lado de la propuesta, sobre el fondo y dentro de una tarjeta. Abajo, la misma pantalla en cuatro variantes: hoy, A, B y C. En cada variante, una fila, un chip, un ítem de la barra y un botón se muestran siempre en hover, para comparar sin mover el mouse. |

Se eligió la **variante C**.

No hay boceto nativo. En el celular no hay cursor ni hover: cambian el fondo, las sombras y el velo al tocar. Salen de los mismos tokens, así que se ven igual que en la web a ancho de teléfono.

## Del boceto a los tokens

| En el boceto | Token | Valor |
|---|---|---|
| Fondo `#F1F3F6` | `--page` | `#F1F3F6` |
| Hover `rgba(11,26,43,.05)` | `--state-hover` | `rgba(11, 26, 43, 0.05)` |
| Presionado `rgba(11,26,43,.075)` | `--state-pressed` | `rgba(11, 26, 43, 0.075)` |
| Sombra de tarjeta | `--shadow-sm` | `0 1px 2px rgba(11, 26, 43, 0.04), 0 1px 6px rgba(11, 26, 43, 0.05)` |
| Principal en reposo | `--shadow-button-primary` | `0 1px 2px rgba(11, 26, 43, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.18)` |
| Principal con hover | `--shadow-button-primary-hover` | `0 2px 6px rgba(16, 185, 129, 0.30), inset 0 1px 0 rgba(255, 255, 255, 0.18)` |
| Secundario en reposo | `--shadow-button-secondary` | `0 1px 2px rgba(11, 26, 43, 0.06)` |
| Secundario con hover | `--shadow-button-secondary-hover` | `0 1px 3px rgba(11, 26, 43, 0.10)` |
| Fondo del secundario con hover `#F7F8FA` | `--card-hover` | `#F7F8FA` |
| (no está en el boceto) Esqueletos y rellenos neutros | `--fill-muted` | `rgba(11, 26, 43, 0.07)` |

## Lo que el boceto simplifica

- **El ítem activo de la barra lateral.** El boceto lo pinta con el velo. En la app sigue en verde, con texto verde y fondo verde translúcido, como dice el spec `web-app-shell`.
- **El botón «Guardar» de la grilla.** Es azul oscuro en el boceto. En la app, el principal es el verde.
- **El borde del secundario con hover.** En el boceto se oscurece, pero no hay token para ese gris. En la app el borde queda igual y el contorno lo sostiene la sombra, que crece.
- **El borde del secundario en reposo.** El boceto usa `#E1E5EB`. En la app usa `--border`, que vale `#E6EAEF`.
