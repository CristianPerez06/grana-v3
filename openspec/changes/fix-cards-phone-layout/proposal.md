## Why

En el celular, las pantallas de Tarjetas se ven rotas en el navegador: en el detalle, el botón «Registrar consumo» le come el ancho al nombre y el banco se lee letra por letra en vertical; en la lista, el nombre del banco queda en «S» o «C» y el de cada tarjeta en «V…». Además, el «Ciclo del resumen» ocupa media pantalla y empuja el monto a pagar —lo que la persona vino a ver— fuera de la primera vista.

## What Changes

- **Lista de tarjetas en el celular (web)**: el encabezado de cada banco pasa a dos líneas, igual que en la app nativa (banco y total a pagar arriba; «N tarjetas · M en uso» y el aviso de vencimiento abajo). El aviso solo aparece cuando hay urgencia. En cada tarjeta, la etiqueta «A pagar / Sin consumos» se reemplaza por un punto de color, como en la app, para que el nombre entre completo. En computadora no cambia nada.
- **Encabezado del detalle en el celular (web)**: nombre y banco usan todo el ancho, con la etiqueta de estado debajo del nombre; editar y archivar quedan como íconos en la línea de «← Tarjetas». En computadora no cambia.
- **«Registrar consumo» en el celular** pasa a ser el «+» flotante, con la tarjeta ya elegida en el formulario — el mismo patrón que el detalle de una cuenta. En web y en la app nativa. En computadora sigue el botón con texto en el encabezado.
- **Ciclo del resumen compacto en el celular** (web y app): de una lista vertical de 4 filas pasa a una barra horizontal de una sola franja (Pagado → A pagar → En curso → Próximo), con los pasos tocables y la marca de fecha estimada. Así el monto a pagar entra en la primera pantalla.

No se toca: los números, qué cuenta como «a pagar» o «en curso», el hero de `/cards`, los filtros, ni la vista de computadora.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `cards`: la disposición del encabezado de grupo y de la fila de tarjeta pasa a resolverse por ancho (celular = nativo y web bajo `md`) en lugar de por plataforma; el detalle define el encabezado en celular, el ciclo del resumen compacto y dónde vive «Registrar consumo».
- `transactions`: el «+» flotante suma el detalle de una tarjeta activa (web en celular y app nativa) con la tarjeta preseleccionada.

## Impact

- Web: `apps/web/app/(app)/cards/_components/` (`cards-compact-view`, `card-detail-header`, `lifecycle-timeline`), `apps/web/app/(app)/cards/[id]/` (página y `card-header-actions`), comentario de `components/ui/fab.tsx`.
- Nativo: `apps/mobile/components/cards/detail/LifecycleTimeline.tsx` y la pantalla `apps/mobile/app/(app)/cards/[id]/index.tsx` (FAB + espacio al final). La lista nativa ya cumple; solo se verifica.
- Sin cambios de datos, migraciones ni paquetes compartidos.
