## Why

Hoy, en varios formularios de Grana, lo cargado se pierde sin aviso según cómo se cierre el panel o la pantalla. El caso más común es también el más fácil de provocar: en el celular, un toque que cae apenas arriba del panel, sobre el fondo oscuro, tira el formulario entero. Un formulario de crear o editar tiene que preguntar antes de tirar lo que la persona escribió, y de la misma forma en toda la app (#303, hallazgo #1 del #301).

## What Changes

- Una regla para toda la app: si un formulario de crear o editar tiene cambios sin guardar, cerrarlo pregunta «¿Descartar los cambios?» antes de tirarlos. Sin cambios, se cierra directo. Guardar nunca pregunta.
- Vale para cualquier forma de cerrar:
  - en la web, la ✕, «Cancelar», el fondo oscuro y la tecla `Esc`;
  - en la app nativa, deslizar la hoja hacia abajo (iPhone), el «Volver» del sistema (Android) y «Volver» del encabezado.
- La pregunta es igual en todos lados. En la web, la ventana propia de Grana que ya usa el formulario de movimientos, con un texto que sirve para cualquier formulario. En la app nativa, el aviso del sistema, con el mismo texto. «Seguir editando» es la opción segura.
- Alcanza a tarjeta (alta y edición), cuenta (alta y edición), recurrencia (alta y edición), categoría (alta y edición), subcategoría (alta) y movimiento (alta y edición; en la web ya preguntaba).
- **Cambia una regla de la app nativa:** hoy su spec dice que cerrar un formulario sin guardar descarta sin preguntar. Pasa a preguntar si hay cambios.
- En la web, las cuatro preguntas que hoy usan la ventana gris del navegador (alta y edición de tarjeta y de cuenta) pasan a la ventana de Grana. Son cuatro de las seis del #292.
- Un chequeo automático en cada app: una prueba falla si un formulario nuevo de crear o editar no usa la protección, o si un panel nuevo no la usa y no figura en la lista de excepciones con su motivo.
- Una línea en `AGENTS.md` que apunta a la regla, para que una sesión nueva la vea antes de armar un formulario.

**Fuera de alcance:**

- Las preguntas cortas: elegir una opción, filtrar, confirmar una acción o cambiar un solo dato (el nombre del hogar, el reparto por defecto, las fechas de un resumen, destinar o retirar en Ahorro, saldar una deuda, pagar por adelantado). Perder una de esas respuestas cuesta un toque.
- Guardar un borrador al cerrar, para que no haga falta preguntar.
- En la web, las páginas completas de respaldo (por ejemplo `/cards/new`): su «Cancelar» pregunta con la ventana de Grana, pero el navegador no deja frenar su botón «atrás» ni un enlace.
- Las otras dos ventanas del navegador del #292 (borrar una categoría o una subcategoría).

## Capabilities

### New Capabilities

- `unsaved-changes`: qué formularios preguntan antes de descartar cambios sin guardar, por qué caminos de cierre, cómo se ve la pregunta en cada app, qué queda afuera y el chequeo automático que lo sostiene.

### Modified Capabilities

- `movement-form`: la regla de «cambios sin guardar» del formulario de movimientos deja de ser propia y remite a `unsaved-changes`, que ahora la extiende a la app nativa.
- `mobile-app-shell`: cerrar una pantalla de crear o editar con cambios sin guardar pasa a preguntar, en lugar de descartar en silencio.

## Impact

- **Web:** `useDiscardGuard` y `DiscardChangesDialog` se mudan de `apps/web/app/(app)/activity/_components/` a `apps/web/components/layout/`. Los usan los paneles de tarjeta, cuenta, categoría, subcategoría y recurrencia. Los formularios de tarjeta y cuenta dejan `window.confirm`.
- **App nativa:** un hook nuevo en `apps/mobile/components/layout/`, sobre `usePreventRemove` de `expo-router/react-navigation`. Lo usan las diez pantallas de `(forms)` y el panel de edición de una recurrencia.
- **Textos:** `common.discard_changes` en `es` y `en`. Salen `transactions.discard_changes`, `cards.edit.discard_confirm` y `accounts.discard_confirm`.
- **Pruebas:** un chequeo que recorre el código en cada app, y pruebas de comportamiento en la web.
- Sin cambios en la base de datos.
