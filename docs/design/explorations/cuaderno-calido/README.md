# Rediseño visual — Actividad (dirección «cuaderno cálido»)

> **Estacionado (2026-12-12).** El PO decidió no tocar el design system todavía: primero se ordena qué se muestra en cada lugar. Esta exploración queda como referencia para cuando se retome. De acá se adoptaron, con la paleta y los componentes actuales, tres ideas: la barra de filtros (búsqueda + recurrencias + compartido + filtros), una card por día y el fondo más oscuro detrás del formulario. El trabajo vigente está en [`docs/design/activity/`](../../activity/README.md).

## Contexto

La interfaz de Grana se ve como la de un banco: azul marino, verde esmeralda, tarjetas blancas sobre un gris frío. La personalidad del producto ya existe en los textos («¿En qué se fue?», terracota en lugar de rojo), pero lo visual no la acompaña.

El objetivo es que la app invite a usarla a quien se aburre con las finanzas, sin parecerse a otras apps del rubro y sin volverse infantil.

**Alcance de esta prueba:** solo la ruta Actividad (`/activity`, web y nativa) y los formularios que se abren desde ella. El resto de la app no cambia.

**Decisión tomada con el PO (2026-12-12):** mientras dure la prueba, Actividad se va a ver distinta del resto de la app. Si la dirección funciona, se extiende pantalla por pantalla. Eso implica que la estética nueva convive con la actual, sin reemplazar los tokens ni los primitivos que comparte toda la app.

## Archivos

- `mobile/activity.html` — vista mobile, común a la web en el celular y a la app nativa: lista, primera vez, alta de gasto, alta con tarjeta + compartido, y recién guardado.
- `web/activity.html` — escritorio: lista y formulario como panel lateral.
- `components/movement-row.html` — todas las variantes de la fila.
- `shared.css` — estilos de los mocks.

Los mocks no son autoritativos: los valores literales se traducen a tokens al implementar, nunca se copian.

## Principios

1. **Papel, no banco.** El fondo es papel cálido con una trama de puntos muy suave. Las tarjetas son hojas casi blancas con un borde tibio.
2. **Tipografía con carácter donde importa.** Fraunces (serif variable) se usa para los montos grandes, los encabezados de día y los títulos de los estados vacíos. El resto sigue en Plus Jakarta Sans. Los montos de la lista quedan en Jakarta tabular para que las columnas alineen.
3. **El color lo pone la vida de la persona.** El color de la categoría es el protagonista de cada fila. Lo que no tiene categoría (transferencia, ajuste, cambio, pago de tarjeta) va en neutro.
4. **El verde con cuentagotas.** El verde se usa para lo que entra, lo elegido o lo confirmado. El botón principal pasa a tinta oscura con una sombra que lo hace sentir apretable.
5. **Mesura.** Nada de mascotas, confeti ni colores saturados. Una sola microanimación: al guardar.

## Qué no cambia

- El chrome de la app: header azul, barra de pestañas, barra lateral de escritorio.
- La bimoneda: pesos grandes, dólares subordinados, nunca sumados.
- La terracota para lo que sale (nunca rojo).
- El orden del formulario (`Tipo → Monto → Categoría → Cuenta → Fecha → Nota → Avanzadas → CTA`, ver `docs/design/movement-form/`) y todo lo que hace.
- Los datos: cada campo dibujado ya existe en la ruta.

## Propuestas que van más allá de lo visual

Hay que confirmarlas antes de specear:

1. **Aviso al guardar «Listo, anotado.» con acción «Ver».** Es un texto nuevo y una acción nueva: la acción lleva al movimiento recién creado.
2. **El botón principal en tinta en lugar de esmeralda.** Contradice la guía de `route-ui-system.md` («Emerald: acción primaria»). Si se adopta, la guía se actualiza.
3. **Columna de cuenta en escritorio.** Hoy la cuenta va en la línea secundaria; acá pasa a una columna propia, con la misma regla de mostrarse solo con 2+ cuentas.
4. **Avisos en dos columnas en escritorio.** Es la misma información, distribuida de otra forma.

## Paleta → tokens

Son tokens nuevos, propuestos para convivir con los actuales durante la prueba. Los nombres son tentativos.

| Mock | Rol | Token actual más cercano |
|---|---|---|
| `#F5F0E6` papel | fondo de ruta | `--page` (#F6F7F9, frío) |
| `#FFFCF6` hoja | superficie de tarjeta | `--card` |
| `#E4D9C6` / `#EFE7D9` | bordes | `--border` / `--border-soft` |
| `#1E1A15` tinta | texto y botón principal | `--text` (navy) |
| `#5F564B` / `#958A7B` | texto secundario / suave | `--text-muted` / `--text-soft` |
| `#0E9F6E` | positivo, selección, confirmación | `--emerald` |
| `#B5634F` | egreso | `--terracotta` |
| `#B8892C` + `#F6EACB` | vencimientos | `--warning` |
| categorías | `--cat-*` (sin cambios de matiz) | `--cat-*` |

Radios: hoja 26px, ícono 14px, controles 13–15px, pastillas 999px.

## Pendiente de mockear

- Estados de carga (esqueleto con la forma de la fila sobre papel).
- Vacío por búsqueda y por filtros.
- Panel de filtros.
- Formulario de ingreso, transferencia, ajuste y cambio.
- Edición de un movimiento.
- Detalle de un movimiento.
