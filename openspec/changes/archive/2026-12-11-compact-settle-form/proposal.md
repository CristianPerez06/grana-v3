# Saldar entra en una pantalla

## Why

Para pagar la deuda del hogar había que scrollear: en web con el navegador al 125 %, en web en el
teléfono (sobraban 90 px con una moneda y 150 px con dos, y el botón de pagar quedaba fuera de la
pantalla) y, por la misma distribución, en la app nativa. Además el formulario tenía un espaciado
propio, más holgado que el del resto de la app: no seguía el armazón del alta de movimiento, que
es el patrón que el spec le pide.

## What Changes

**Web (escritorio y teléfono, un mismo componente):**

- El drawer adopta el armazón del alta de movimiento: mismo encabezado, cuerpo que scrollea con
  el mismo padding y la misma separación (más ajustada en el teléfono) y **pie fijo** con
  Cancelar y Pagar en una fila. El botón de pagar queda siempre a la vista, y un error del
  servidor aparece en el pie, al lado del botón, en vez de arriba y fuera de la vista.
- «Pagar desde» y «Fecha» en la misma línea que su título. La fecha suma Hoy / Ayer.
- Total y Mitad en una sola línea cada uno.
- «Qué pasa al pagar» conserva sus dos tarjetas con la flecha: se probó en renglones y se
  descartó por cómo se leía. Entra igual, por lo que se ganó en el resto.
- El aviso verde «queda saldada» se deja de mostrar cuando repite el `$0`. Sigue para el resto y
  para la inversión.

**Nativo:** la misma distribución, con las filas agrupadas del formulario de movimiento nativo:
monto grande como en web, Total / Mitad en una línea, cuenta y fecha en una tarjeta de dos filas
con Hoy / Ayer, qué pasa al pagar en dos tarjetas con flecha (antes eran renglones sueltos), el mismo criterio para el aviso, y la explicación
de que el otro miembro confirma la cuenta, que en nativo faltaba.

Sin textos nuevos: Hoy y Ayer usan las claves que ya usa el alta de movimiento.

## Impact

- `apps/web/app/(app)/shared/settle/_components/settle-form.tsx` y `settle-drawer.tsx`.
- `apps/mobile/app/(app)/(tabs)/home/settle.tsx`.
- Spec `shared`: el requirement de saldar suma la regla de la distribución, con tres escenarios.
- Sin migración, sin cambios en la base.
