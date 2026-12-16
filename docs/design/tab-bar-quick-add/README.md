# Barra inferior con «+» central y abanico de alta

Boceto no-autoritativo, referencia del change `tab-bar-quick-add`. Las medidas viven en código en `QUICK_ADD_METRICS` (`@grana/ui-contracts`); si difieren, manda el código.

## Qué cambia para la persona

- El botón verde flotante desaparece. El alta de un movimiento pasa al **centro de la barra inferior**, como un «+» verde **elevado**: más grande que las pestañas y sobresaliendo la mitad por encima de la barra.
- La barra queda: **Inicio · Actividad · + · Hogar · ☰ Menú**. El menú deja de ser un círculo verde y pasa a ser una pestaña común con ícono de hamburguesa y texto «Menú». El «+» es lo único verde.
- Tocar el «+» oscurece la pantalla, el «+» gira y queda como «×», y salen tres botones en semicírculo:
  - **Escribir** (lápiz): abre el formulario de movimiento de siempre.
  - **Dictar** (micrófono): apagado, sin texto extra.
  - **Foto** (cámara): abre el formulario en Gasto con el escaneo de ticket ya lanzado (el que ya existe, spec `receipt-scan`).
  - Tocar afuera, la «×» o Escape lo cierra.
- **La barra se ve en toda la app**, también en Cuentas, Tarjetas, Ahorro y Ajustes; ahí se marca «Menú». Solo se esconde en las pantallas de carga (alta y edición, pagar un resumen, contraseña, monedas de una cuenta, saldar) y con el teclado abierto.
- El «+» hace lo mismo en todas las pantallas: abre el formulario **sin ninguna cuenta elegida**, también en el detalle de una cuenta o de una tarjeta.
- **Escritorio no cambia**: barra lateral y «Nuevo movimiento» en el encabezado.
- Web a ancho de teléfono y app nativa son idénticas.

## Archivos

| Archivo | Qué muestra |
|---|---|
| `mobile/tab-bar-quick-add.html` | App nativa: dashboard en reposo (interactivo), abanico abierto, Actividad, detalle de cuenta con la barra y «Menú» marcado |
| `web/tab-bar-quick-add.html` | Web a 375px (las mismas vistas) y escritorio como referencia sin cambios |
| `components/tab-bar.html` | La barra aislada con cada pestaña activa, y el abanico con su geometría dibujada |
| `shared.css` / `shared.js` | Tokens espejados, estilos y el comportamiento del abanico (solo para el boceto) |

Abrí primero `components/tab-bar.html` y tocá el «+».

## Medidas y por qué

- **«+» de 60px** (las pestañas usan íconos de 22px y el botón de menú actual mide 52px). Más grande que cualquier otra cosa de la barra para que se lea como «la acción», sin llegar a tapar contenido.
- **Sobresale 30px**, la mitad: el centro del «+» cae sobre el borde superior de la barra. Menos que la mitad se confunde con una pestaña; más, parece un botón flotante otra vez.
- **Borde de 5px del color de la barra** alrededor del «+»: lo despega del contenido que pasa por detrás al scrollear. Sin ese borde el verde se apoya directo sobre las tarjetas y se ve pegado.
- **Etiqueta «Nuevo»** bajo el «+», alineada con las otras cuatro: así las cinco posiciones tienen ícono y texto. Si se prefiere el «+» solo, se quita sin tocar nada más.
- **Abanico: botones de 52px, radio 108px, ángulos 145° · 90° · 35°.** 52px es el tamaño del botón de menú de hoy, ya probado al tacto. El radio deja las etiquetas de los botones de los costados por encima de la barra, sin pisar las pestañas. No es un semicírculo completo (180° · 90° · 0°): en los extremos los botones quedarían al ras de la barra y el de la derecha pegado al borde de la pantalla.
- **Orden: Dictar · Escribir · Foto.** Escribir, lo que más se usa, va arriba al centro, en línea recta desde el «+». Foto a la derecha, más cómoda para el pulgar derecho. Dictar, apagado, a la izquierda, donde molesta menos.
- **Velo navy al 58%** sobre toda la pantalla, barra incluida: el abanico queda como lo único con lo que se puede interactuar.
- **Dictar apagado**: fondo y ícono translúcidos, sin sombra y sin responder al toque. No dice «Pronto» (decisión del usuario).
- Con `prefers-reduced-motion` no hay animación: el abanico aparece y desaparece directo.

## Divergencias que fuerza la plataforma

- Zona segura inferior: en nativo la barra suma el `insets.bottom`; en web usa `env(safe-area-inset-bottom)`.
- «Foto» en web abre el selector de imágenes del navegador (en teléfono ofrece cámara o galería); en nativo, la elección entre cámara y galería que ya tiene el escaneo.
- El velo en nativo tapa también la barra de estado; en web, solo la página.

## Preguntas abiertas para el propose

- La barra sigue escondiéndose con el teclado abierto; el «+» con ella. Lo asumo así, como hoy.
- Qué pasa con el abanico abierto si la persona cambia de pestaña desde otro lado (por ejemplo, un enlace): se cierra. Lo asumo así.
