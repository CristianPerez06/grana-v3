## Context

Hoy cada app tiene su `CategorySpendingOverviewSkeleton`, y las dos lo montan desde su `SpendingOverviewContainer` mientras la lectura del modo activo (o la de «¿usa dólares?») no resolvió. El nativo ya dibuja el título y las pestañas reales, pero fija «En qué se fue» y Egresos aunque la card esté en Ingresos, y su bajada es un bloque gris. El de la web es esqueleto entero y lleva el `aria-label` escrito a mano. `dashboard/loading.tsx` no lo incluye.

## Goals / Non-Goals

**Goals:** que las dos apps pinten el mismo encabezado de carga, que ese encabezado siga el modo, y que el label accesible salga del catálogo.

**Non-Goals:** extraer un encabezado compartido entre la card real y su esqueleto. Unificar los dos sería un refactor de la card real, que este cambio no toca.

## Decisions

**El esqueleto recibe el modo como prop (`mode: 'egresos' | 'ingresos'`) en las dos apps.** El container ya tiene el modo y lo pasa al esqueleto. Con el modo, el esqueleto elige sus textos (`spending.eyebrow` / `spending.subtitle_egresos` o `spending.income_eyebrow` / `spending.income_subtitle`) y qué pestaña marcar. `loading.tsx` de la web no tiene modo y pasa `egresos`, que es con lo que la card abre siempre (spec `spending-by-category`). Es la mínima forma de que el encabezado no mienta al cambiar de modo.

**Las pestañas del esqueleto son las reales, inertes.** En nativo se queda lo que ya hay: el `Segmented` con `pointerEvents="none"` y la opacidad atenuada. En web se replican las dos pestañas con el mismo estilo que la card real (mismo contenedor, mismo acento del modo activo) como `<button disabled>`, para que la pantalla no salte al llegar los datos. Copiar el marcado de las pestañas es preferible a exportarlas desde la card real porque la card real las arma sobre su `controller` o sus `href`, y separarlas es el refactor que quedó afuera en los Non-Goals.

**El esqueleto web se queda en `spending-overview-container.tsx`.** `loading.tsx` lo importa de ahí. Moverlo a un archivo propio solo para importarlo no cambia nada para quien usa la app.

**Label accesible:** clave nueva `transactions.spending.loading` en `es.json` («Cargando en qué se fue el mes…») y `en.json`. Web la usa en `aria-label`, nativo en `accessibilityLabel` junto al `accessibilityState` que ya declara.

## Risks / Trade-offs

- [Las pestañas del esqueleto web copian el estilo de las reales y pueden desfasarse si la card cambia] → El comentario del esqueleto lo señala, y la spec exige que el esqueleto calque el render real.
