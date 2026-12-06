## Why

En el celular, las pantallas de Tarjetas se ven rotas en el navegador: en el detalle, el botón «Registrar consumo» le come el ancho al nombre y el banco se lee letra por letra en vertical; en la lista, el nombre del banco queda en «S» o «C» y el de cada tarjeta en «V…». Además, el «Ciclo del resumen» ocupa media pantalla y empuja el monto a pagar —lo que la persona vino a ver— fuera de la primera vista.

## What Changes

- **Lista de tarjetas en el celular (web)**: el encabezado de cada banco pasa a dos líneas, igual que en la app nativa (banco y total a pagar arriba; «N tarjetas · M en uso» y el aviso de vencimiento abajo). El aviso solo aparece cuando hay urgencia. En cada tarjeta se saca el cuadrado con la inicial de la red (no dice mucho: el banco ya está en el encabezado y la red en el nombre) y la etiqueta «A pagar / Sin consumos» pasa a ser un punto de color a la izquierda, que se lee de un vistazo. Con ese ancho el nombre entra completo y el monto tiene lugar para una cifra más (`$ 1.181.538,83`). Vale igual en la app. En computadora no cambia nada.
- **Encabezado del detalle (web)**: se saca la etiqueta «A pagar» en todos los anchos, computadora incluida (el ciclo y la tarjeta del resumen, justo debajo, ya lo dicen). En el celular, además, nombre y banco usan todo el ancho y editar y archivar quedan como íconos en la línea de «← Tarjetas».
- **Fila punteada «Próximo · cierra …»** deja de mostrarse en el celular (web y app): repite el paso «Próximo» del ciclo, que queda a la vista y lleva a ese resumen con un toque. En computadora sigue.
- **Encabezado del detalle en la app nativa**: se sacan la etiqueta «A pagar» y la palabra «Editar»; editar queda como un ícono de lápiz, el mismo que en la web.
- **«Registrar consumo» en el celular** pasa a ser el «+» flotante, con la tarjeta ya elegida en el formulario — el mismo patrón que el detalle de una cuenta. En web y en la app nativa. En computadora sigue el botón con texto en el encabezado.
- **Ciclo del resumen compacto en el celular** (web y app): de una lista vertical de 4 filas pasa a una barra horizontal de una sola franja (A pagar → En curso → Próximo), con los pasos tocables y la marca de fecha estimada. Así el monto a pagar entra en la primera pantalla.
- **Menos repeticiones en el detalle** (web y app, todos los anchos): el ciclo pierde el paso «Pagado» (sin fecha, no se podía tocar); la tarjeta «Resumen en curso» deja de mostrar «N movimientos»; y la lista se titula «Resumen a pagar (6)» en lugar de «Movimientos · Resumen a pagar» + «6 movimientos». El recuadro con el aro «9/11» de esa tarjeta se reemplaza por una línea: «Cierra ~08/12 (estimado) · en 2 días». El resumen a pagar usa el mismo formato («Cerró el 26/11 · vence el 09/12 · en 3 días», en terracota) en lugar del «3» grande, y los textos del resumen en curso dejan de usar el color de la tarjeta (con un banco rojo parecían una alarma).

No se toca: los números, qué cuenta como «a pagar» o «en curso», el hero de `/cards`, los filtros, ni la vista de computadora salvo la etiqueta del encabezado del detalle.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `cards`: la disposición del encabezado de grupo y de la fila de tarjeta pasa a resolverse por ancho (celular = nativo y web bajo `md`) en lugar de por plataforma; el detalle define el encabezado en celular, el ciclo del resumen compacto y dónde vive «Registrar consumo».
- `transactions`: el «+» flotante suma el detalle de una tarjeta activa (web en celular y app nativa) con la tarjeta preseleccionada.

## Impact

- Web: `apps/web/app/(app)/cards/_components/` (`cards-compact-view`, `card-detail-header`, `lifecycle-timeline`), `apps/web/app/(app)/cards/[id]/` (página y `card-header-actions`), comentario de `components/ui/fab.tsx`.
- Nativo: `components/cards/Wallet.tsx` (fila sin monograma), `components/cards/detail/CardDetailHeader.tsx` (sin pill, lápiz), `components/cards/detail/LifecycleTimeline.tsx` y la pantalla `app/(app)/cards/[id]/index.tsx` (FAB + espacio al final).
- Sin cambios de datos, migraciones ni paquetes compartidos.
