## Why

Movimientos es hoy una pantalla cerrada: solo se llega en blanco, y su portada es el gráfico «¿En qué se fue?». Otras pantallas necesitan mostrar «los movimientos de esto» —Hogar tiene un acceso «Ver todos» apagado esperando justamente eso— y no tienen cómo. Convertirla en **Actividad**, una lista a la que cualquier módulo puede mandar a la persona con los filtros ya puestos, la vuelve reutilizable. El gráfico, que responde una pregunta del mes, pasa al Inicio, que ya es la pantalla del mes.

## What Changes

- **El gráfico «¿En qué se fue?» se muda al Inicio.** Se ve igual que hoy (dona, ranking, Egresos/Ingresos, ARS/USD, créditos y neto) y sigue el mes elegido en la línea de la fecha del header. Tocar una categoría lleva a Actividad con ese mes, esa categoría y esa moneda ya filtrados; la lista que aparece suma lo mismo que la porción tocada. Actividad deja de mostrar el gráfico: sigue habiendo **un solo** lugar con esa lectura.
- **Movimientos pasa a llamarse Actividad**, en web y en la app nativa: nombre de la pestaña, título de la pantalla y dirección (`/activity`). Toda la sección se muda —detalle de un movimiento, recurrencias, «Vencimientos por revisar»—, y las direcciones viejas redirigen a las nuevas. **BREAKING** para enlaces guardados solo en apariencia: siguen funcionando por redirección.
- **Actividad puede abrir con filtros ya aplicados.** Los filtros llegan en la dirección y se leen **una sola vez, al entrar**; después viven en la pantalla como hoy: cambiar uno no toca la dirección ni recarga nada.
- **Filtro nuevo «Compartido»**: deja solo los movimientos del hogar, los de las dos personas. Cuando está activo aparece un segundo filtro, **«Pagó: Todos · Yo · {nombre}»**.
- **Toda fila de un gasto compartido dice quién pagó y cuál es tu parte**: total en grande, «Tu parte» debajo cuando hubo reparto, «Pagaste» / «Pagó {nombre}» en el subtítulo. Hoy los gastos que pagó la otra persona ya aparecen en la lista, pero se ven como si fueran tuyos.
- **Entradas con filtros**: Hogar → «Ver todos» (se enciende: abre Actividad con «Compartido» y el mes de Hogar); el gráfico en el Inicio (categoría, mes y moneda); «Cuánto gastaste» en el Inicio (lleva el mes elegido).

Fuera de alcance: copiar una dirección que refleje los filtros que se están mirando; más entradas con filtros (cuentas y tarjetas ya tienen su propia lista); cambiar cómo se calcula el gráfico o el sub-gráfico por subcategoría dentro del Inicio.

## Capabilities

### New Capabilities

(ninguna)

### Modified Capabilities

- `transactions`: la sección se llama Actividad y vive en `/activity`; los filtros pueden llegar en la dirección; filtros «Compartido» y «Pagó»; el interruptor de mostrar compartidos cede ante el filtro; la pestaña nativa abre con filtros recibidos.
- `spending-by-category`: el desglose deja de ser la portada de Movimientos y pasa al Inicio; tocar una categoría navega a Actividad en vez de filtrar una lista debajo.
- `dashboard`: el Inicio suma la card «¿En qué se fue?» y sus atajos navegan a Actividad con filtros.
- `shared`: «Ver todos» se habilita y lleva a Actividad filtrada; la presentación de filas compartidas rige en toda la lista de Actividad.
- `web-app-shell`: la pestaña se llama Actividad y apunta a `/activity`.
- `mobile-app-shell`: la pestaña se llama Actividad y su ruta es `activity`.

## Impact

- **Web**: rutas `app/(app)/transactions/**` → `app/(app)/activity/**` con redirecciones; la card del desglose pasa a `dashboard/_components`; Actividad deja de tener selector de mes: el período pasa a las fechas Desde y Hasta del panel de filtros, por defecto el mes actual; lectura de la dirección al entrar.
- **Nativo**: `(tabs)/transactions` y `(forms)/transactions` → `activity`; la card pasa al dashboard nativo; la pantalla lee los parámetros con los que se la abre.
- **Paquetes**: `@grana/transactions` gana la traducción compartida «dirección ↔ filtros» y los filtros nuevos; `@grana/i18n-messages` cambia «Movimientos» por «Actividad».
- **Base de datos**: una migración que hace que `get_movements_page` devuelva quién pagó y tu parte, y acepte el filtro «Pagó». Se aplica en `development` y después en `production`, con el refresco del esquema de la Data API; `packages/backend/src/types.ts` se actualiza a mano.
- **Specs**: además de las seis listadas, varias reglas mencionan `/transactions` o «Movimientos» solo como nombre; se actualizan al archivar, sin cambiar comportamiento.
