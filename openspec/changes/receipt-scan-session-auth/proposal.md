## Why

La app nativa lleva adentro la clave del servicio que lee tickets: cualquiera que la desarme puede sacarla y usar el servicio a nuestro costo. Era una excepción aceptada mientras la app se repartía solo entre conocidos. Con la publicación en las tiendas deja de valer (issue #268).

## What Changes

- El servicio de lectura deja de pedir una clave fija y pasa a pedir **la sesión de Grana de la persona**. Lo que alguien saque de desarmar la app no sirve para usarlo.
- **La clave desaparece de las dos apps, y las dos usan el mismo camino.** La app nativa y el navegador mandan la foto directo al servicio, con la sesión de la persona. La web deja de pasar la foto por su propio servidor: ese paso solo existía para esconder la clave.
- **Tope de 5 lecturas por persona por día**, contado en hora argentina. Cuenta cada lectura que el servicio acepta, salga bien o mal, porque cada una tiene costo. Al llegar al tope, la persona ve un aviso propio («Ya usaste las 5 lecturas de hoy…»), el formulario queda como estaba y puede cargar el gasto a mano.
- «Escanear ticket» aparece cuando la app conoce la dirección del servicio. Ya no hace falta la clave para que aparezca.
- **BREAKING (solo builds internos viejos):** cuando el servicio deje de aceptar la clave, las versiones nativas armadas antes de este cambio van a mostrar «No pude leerlo» al escanear. Se arreglan instalando la versión nueva.

Fuera de alcance:

- Comprobar que el pedido viene de nuestra app original y no de una copia. Es mucho trabajo para el riesgo que hay.
- Mostrar cuántas lecturas le quedan a la persona antes de llegar al tope.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `receipt-scan`: el acceso al servicio pasa de una clave a la sesión de la persona, en las dos apps; se suma el tope diario y su aviso; cambia cuándo se ofrece el botón.

## Impact

- **Servicio de lectura** (repositorio aparte, `grana-receipt-reader`): cambia el control de acceso, se agrega el tope, la lista de ramas de Neon en las que confía y la de sitios web que pueden llamarlo desde el navegador.
- **Base de datos:** una migración nueva con el contador diario y la función que lo consume, aplicada en `development` y en `production`.
- **`@grana/receipt-scan`:** arma el pedido con la sesión para las dos apps y reconoce la respuesta «tope alcanzado».
- **Web:** se borra la ruta `/api/receipt-scan`; el navegador manda la foto directo al servicio y el formulario muestra el aviso nuevo.
- **App nativa:** manda la sesión directo al servicio y muestra el aviso nuevo.
- **Configuración:** sale `RECEIPT_SCAN_KEY` de la web y `EXPO_PUBLIC_RECEIPT_SCAN_KEY` de la app nativa. En la web, `RECEIPT_SCAN_URL` pasa a ser `NEXT_PUBLIC_RECEIPT_SCAN_URL`, porque ahora la necesita el navegador; no es un secreto. Se actualizan `apps/mobile/EAS_SETUP.md` y la fila de variables de entorno de `AGENTS.md`.
- **Textos:** una clave nueva en `@grana/i18n-messages` (es y en).
