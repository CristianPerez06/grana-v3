## Context

Hoy la lista de Actividad pagina **subiendo un límite**: pide 50 filas, después 100, después 150, cada vez desde el principio, hasta un tope de 500 (`MAX_MOVEMENTS_LIMIT`). Funciona así en web (`filters-state.ts`, acción `incrementLimit`, botón «Cargar más» en `movement-list-container.tsx`) y en nativo (`useState(limit)` en `app/(app)/(tabs)/activity/index.tsx`). La función de la base `get_movements_page(p_filters, p_limit, p_offset)` ya acepta un desplazamiento (`offset`) y devuelve una fila de más para avisar si quedan otras. La función compartida `getGlobalMovementsPage` ya recibe `offset`, pero hoy no se usa.

El mes por defecto nace en un solo lugar: `seedFilters(params, currentMonth)` en `@grana/transactions`, que llaman las dos apps. Todos los atajos que llevan a Actividad (dashboard, «¿En qué se fue?», Hogar, en web y en nativo) ya mandan el mes, así que el mes por defecto solo afecta a la entrada sin parámetros.

En el calendario de fechas, web ya pasa `min`/`max` al `DatePicker` para que Desde y Hasta no se crucen, pero no limita los días futuros. El `DateField` nativo no tiene `min`/`max`: el panel corrige la fecha elegida después (`MovementFiltersSheet.tsx`, líneas ~433 y ~441).

## Goals / Non-Goals

**Goals:**
- Que la lista pida cada página una sola vez, para que bajar mucho no sea cada vez más lento.
- Que las reglas de cómo se entra a Actividad y del estado vacío sigan escritas una sola vez, en `@grana/transactions`.

**Non-Goals:**
- Dibujar solo las filas visibles. Con un historial muy largo, la lista va a tener miles de filas montadas; se acepta por ahora (ver Riesgos).
- Cambiar el detalle de cuenta: sigue con «Cargar más» y su filtrado en memoria.
- Cambiar la base de datos o la función `get_movements_page`.

## Decisions

### 1. El valor al entrar no tiene fechas, y se decide en `seedFilters`

`seedFilters(params)` deja de recibir el mes actual: si `params.month` llega, lo convierte en Desde/Hasta; si no, las fechas quedan en `null`. Como `adaptFiltersForQuery` ya omite las fechas en `null`, la lista pide todo el historial sin más cambios. Las dos apps dejan de calcular `monthOf(getTodayAR())` para sembrar.

`emptyVariant` y `clearEmptyState` dejan de tratar en Actividad unas fechas que cubren un mes como "el período de la pantalla": las fechas son filtro en las dos superficies, igual que ya pasaba en el detalle de cuenta. Si después de eso la opción `surface` ya no distingue nada, se quita. El copy de "mes vacío" deja de usarse en las dos apps; la bienvenida se sigue eligiendo con `hasAnyTransaction` cuando no hay filtros.

`isPureCategoryDrill` no cambia: sigue pidiendo fechas que cubran un mes entero, y esas siempre llegan por el link del gráfico.

### 2. Scroll infinito con páginas por desplazamiento (`useInfiniteQuery`)

Actividad pasa de "límite creciente" a **páginas fijas de 50** pedidas con `offset = filas ya cargadas`, usando `useInfiniteQuery` de TanStack en las dos apps. Cada página se pide una sola vez y se agrega a las anteriores. El aviso de que quedan filas sale de la fila de más que ya devuelve la base, **sin tope de 500**.

- En `@grana/transactions`, `getGlobalMovementsPage` devuelve además si quedan filas de verdad (sin el tope) y el desplazamiento de la página siguiente. El detalle de cuenta sigue con `limit`/`nextLimit`/`MAX_MOVEMENTS_LIMIT` tal como está.
- La identidad de la lista en la caché pasa a ser los filtros proyectados, sin el límite: `['transactions', 'page', filters]` en web y `['transactions', 'feed', { filters }]` en nativo. Al cambiar lo que se pide, cambia la clave y la lista arranca en la primera página: así se cumple "volver a la primera página solo cuando cambia lo que se pide" sin un estado `limit` que resetear. `movesTheQuery` se sigue usando en el detalle de cuenta.
- En web, Actividad deja de leer `limit` y la acción `incrementLimit` del estado de la vista (`TransactionsView`). Siguen ahí porque el detalle de cuenta comparte ese estado y su «Cargar más» no cambia. El contenedor de filtros, que hoy lee la misma consulta para saber si la lista está cargando, pasa a leer la misma consulta infinita.
- Las invalidaciones ya usan el prefijo `['transactions']`, así que también alcanzan a la consulta infinita. Al invalidar, TanStack vuelve a pedir las páginas cargadas, en orden.

Se descartó seguir subiendo el límite sin tope: cada página nueva volvería a traer todas las anteriores, y con miles de movimientos eso pesa más a cada paso. También se descartó paginar por la última fila vista: haría falta cambiar la función de la base, y el desplazamiento ya existe.

### 3. Cuándo pedir la página siguiente

- **Web:** un elemento invisible al final de la lista, observado con `IntersectionObserver` (margen de unos 600px). Cuando entra a la vista, y si quedan filas y no hay un pedido en curso, se pide la página siguiente. Sirve igual para escritorio y para web a ancho de teléfono, porque las dos usan el mismo scroll de la página.
- **Nativo:** la pestaña ya está dentro de `KeyboardAwareScrollView` (por los avisos y el FAB), no en una `FlatList`. Se usa su `onScroll` para pedir la página siguiente cuando falta menos de una pantalla para el final, con `scrollEventThrottle` moderado. No se migra a `FlatList`: obligaría a rearmar los avisos de arriba como encabezado de la lista, y eso queda fuera de este cambio.
- En las dos, el final de la lista muestra un esqueleto de filas (no un spinner, regla de mobile) mientras carga, y una acción de reintentar si la página falla.

### 4. Calendario acotado con los límites del propio selector

- **Web:** al `DatePicker` de Desde se le pasa `max = min(Hasta, hoy)` y al de Hasta `min = Desde, max = hoy`, con `hoy = getTodayAR()`. El primitivo ya deshabilita fuera de esos límites.
- **Nativo:** `DateField` suma `min?`/`max?` (los mismos nombres que el `DatePicker` web) y los pasa como `minimumDate`/`maximumDate` al selector del sistema. El panel deja de corregir fechas a mano. Hay una diferencia que impone la plataforma y se comenta en el código: en iOS la rueda muestra los días fuera de rango atenuados y vuelve sola a uno válido, y en Android el diálogo no los deja tocar.

## Risks / Trade-offs

- [Con miles de movimientos, la lista monta miles de filas, sobre todo en nativo dentro de un ScrollView] → Las filas son livianas y se cargan de a 50 solo mientras la persona baja. Si en el uso real se nota, dibujar solo las filas visibles queda como trabajo aparte.
- [Paginar por desplazamiento puede repetir o saltear una fila si cambian los datos mientras la persona baja] → Toda alta, edición o borrado invalida `['transactions']` y vuelve a pedir las páginas desde el principio, así que el desfasaje no sobrevive a una escritura.
- [Al invalidar con muchas páginas cargadas se vuelven a pedir todas, en serie] → Es lo que hace TanStack por defecto. Se acepta: es la misma cantidad de filas que hoy trae un «Cargar más» alto, repartida en pedidos de 50.
- [Las claves de traducción de "mes vacío" quedan sin usar] → Se anotan en `findings.md` y no se borran en este cambio.

## Migration Plan

No hay datos que migrar. Web y nativo se publican juntos. Para volver atrás alcanza con revertir el código; la base no cambia.
