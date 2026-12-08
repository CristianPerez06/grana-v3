## Why

En la app nativa, cargar o editar algo (un movimiento, una cuenta, una tarjeta, una categoría) entra **de costado**, igual que ver un detalle. En la web en el celular, el mismo formulario de movimientos **sube desde abajo**. En un mismo teléfono, la misma acción se siente distinta según dónde la abras. Además, la app nativa no sigue la convención de iOS y Android, en la que «crear o editar algo» sube desde abajo y «ver más detalle» entra de costado.

## What Changes

- Las 10 pantallas de crear o editar de la app nativa pasan a **subir desde abajo**:
  - alta y edición de movimiento;
  - recurrencia nueva;
  - alta y edición de cuenta;
  - alta y edición de tarjeta;
  - alta y edición de categoría;
  - subcategoría nueva.
  - En **iOS** se ven como la hoja nativa de Apple: casi pantalla completa, con una franja arriba donde se ve la pantalla anterior, y se cierran deslizando hacia abajo.
  - En **Android** suben y ocupan la pantalla completa. Se cierran con el «Volver» del sistema o con el del encabezado.
- Siguen siendo las mismas pantallas, con el mismo contenido, los mismos campos y el mismo manejo del teclado. Lo único que cambia es cómo entran y cómo salen.
- El enlace de salida del encabezado dice siempre «← Volver» y cierra el formulario, dejándote donde estabas. Hoy nombra un destino fijo («← Movimientos», «← Cuentas») aunque lo hayas abierto desde otro lado (por ejemplo, el «+» de Inicio), y navega a esa pantalla como si fuera nueva: puede apilar otra copia de ella en lugar de volver.
- Se presentan igual desde donde sea que se abran. Desde el «+» de Inicio, el formulario sube sobre Inicio y, al cerrarlo, seguís en Inicio: la app no salta por detrás a Movimientos.
- En ninguna de esas 10 pantallas se ve la barra de tabs. Hoy todavía aparece en la edición de movimiento y en la recurrencia nueva.
- Queda escrita una regla para toda pantalla nueva de la app nativa:
  - **ver detalle** entra de costado;
  - **crear o editar** sube desde abajo;
  - **una pregunta corta que devuelve un valor a la pantalla actual** (elegir una opción, filtrar, el menú, una acción de un solo campo) es un panel desde abajo (`BottomSheet`).

**Lo que no se hace:**

- La web no cambia. En escritorio el formulario de movimientos sigue siendo un panel lateral; en la web en el celular sigue siendo un panel desde abajo, que ya llega al 90% de la pantalla. Los demás formularios web siguen siendo páginas: el navegador no tiene una forma equivalente de «presentar» una página. Es una diferencia que impone la plataforma, no un olvido.
- No se agrega un aviso de «¿descartar cambios?» al cerrar deslizando un formulario a medio llenar. Cerrar sigue descartando, igual que hoy con «Volver».
- No se tocan los demás formularios pusheados (pago de resumen, liquidación, monedas de una cuenta, pantallas de Compartido). La regla queda escrita y se aplica cuando se los revise.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `mobile-app-shell`: nueva regla sobre cómo se presenta cada tipo de pantalla (detalle, crear/editar, pregunta corta), con las 10 pantallas de crear/editar presentadas desde abajo y sin barra de tabs.
- `page-header`: el bloque superior de altura constante admite una excepción. En iOS, un formulario que sube desde abajo ya arranca debajo de la barra de estado, así que su encabezado no suma ese espacio. El encabezado lo mide; no lo da por hecho.

## Impact

- `apps/mobile/app/(app)/`: se reorganiza en dos grupos. `(tabs)/` tiene las pestañas y todas las secciones que se abren desde ellas o desde el menú; los archivos se mueven sin cambiar por dentro. `(forms)/` tiene las diez pantallas de crear o editar. `(app)/_layout.tsx` pasa a ser un stack que presenta `(forms)` por encima de `(tabs)`. Las direcciones (`/transactions/new`, `/accounts/123/edit`, …) no cambian.
- `apps/mobile/components/layout/form-modal-options.tsx` (nuevo): la opción de presentación y el manejador de cierre que comparten las diez pantallas.
- Las diez pantallas: su enlace de salida pasa a decir «Volver» y a cerrar la pantalla en lugar de abrir otra encima.
- «Nueva cuenta» y «Eliminar tarjeta»: cierran el formulario antes de llevar al detalle de la cuenta o a la lista de tarjetas.
- `apps/mobile/components/layout/TabBar.tsx`: deja de listar formularios entre las pantallas sin barra de tabs, porque ya no viven debajo de ella.
- Sin cambios en la web, en los paquetes compartidos, en la base de datos ni en las dependencias. No hay que recompilar la app.
