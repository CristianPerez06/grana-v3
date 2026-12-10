## Why

Cargar un gasto a mano desde un ticket de papel es lento: hay que copiar el total, la fecha, el comercio y elegir la categoría. Queremos probar, con personas reales y a bajo costo, si sacarle una foto al ticket y recibir el formulario ya completado ahorra ese trabajo sin meter errores en los números.

La extracción ya está construida y medida aparte (servicio publicado en `https://grana-receipt-reader.vercel.app`). Este cambio es la otra mitad: la web y la app nativa sacan o eligen la foto, la mandan y completan el formulario.

## What Changes

- En **Nuevo movimiento › Gasto** aparece un botón **«Escanear ticket»**, en la web (a cualquier ancho) y en la app nativa. La persona saca una foto o elige una de la galería; en la web, el navegador del teléfono ofrece esas dos opciones.
- Mientras el servicio lee la foto, el formulario muestra **«Leyendo el ticket…»**. La espera puede durar hasta un minuto y medio.
- Si la lectura sale bien, el formulario queda **pre-completado como borrador**: total, moneda, fecha, comercio (en la descripción), categoría y subcategoría, y el reintegro si el ticket lo trae. **No se guarda nada solo**: la persona revisa, corrige y toca Guardar como siempre.
- Lo que el servicio no pudo leer queda vacío. Los campos con dudas quedan **resaltados**, y la nota del servicio («revisá la fecha, está borrosa») se muestra arriba del formulario.
- Si la foto no parece un ticket, se avisa **«No parece un ticket»** y no se completa nada. Si la lectura falla, se avisa **«No pude leerlo, completalo a mano»** y el formulario queda como estaba.
- La foto se achica antes de mandarla y no se guarda en ningún lado.

Se prueba primero en la web a ancho de teléfono, que no necesita un build nuevo, y después en la app nativa.

**Fuera de esta prueba:** adivinar la cuenta, las cuotas, el modo de pago, los PDFs, guardar la foto o la respuesta del servicio, y el ingreso por sesión de Grana en el servicio (hoy usa una clave compartida).

## Capabilities

### New Capabilities

- `receipt-scan`: escanear un ticket de papel desde el alta de gasto y convertir la lectura en un borrador del formulario. Cubre cómo se pide la foto, qué se manda, cómo cada dato leído llena (o deja vacío) cada campo, los avisos y los estados de espera y error.

### Modified Capabilities

Ninguna. El formulario de alta sigue funcionando igual. El escaneo solo le carga valores iniciales y no cambia cómo se valida ni cómo se guarda un gasto.

## Impact

- **Paquete nuevo `@grana/receipt-scan`**: la traducción de la respuesta del servicio al formulario, compartida por las dos apps.
- **App nativa (`apps/mobile`)**: botón y flujo en el alta de gasto, y el envío directo al servicio.
- **Web (`apps/web`)**: botón y flujo en el alta de gasto, y un punto de entrada en el servidor de Grana que exige sesión, agrega la clave y reenvía la foto al servicio. La clave no llega al navegador.
- **`@grana/movement-form`**: una forma de cargar un borrador en el formulario ya abierto, sin cambiar sus reglas de validación ni de guardado.
- **Dependencias nuevas**: librerías de Expo para la cámara, la galería y achicar la foto. Esto **requiere un build nuevo** de la app (APK/iOS) por EAS; no alcanza con una actualización por Metro.
- **Configuración**: la dirección del servicio y la clave del PoC van como variables del entorno `production` de EAS y en `apps/mobile/.env`; en la web, como variables solo del servidor (`RECEIPT_SCAN_URL`, `RECEIPT_SCAN_KEY`) en `apps/web/.env` y en Vercel. En la app nativa la clave queda dentro de la app: lo que limita el gasto es el tope mensual de USD 5 del workspace de Anthropic.
- **Textos** nuevos en `@grana/i18n-messages` (es y en).
- **Base de datos**: sin cambios.
