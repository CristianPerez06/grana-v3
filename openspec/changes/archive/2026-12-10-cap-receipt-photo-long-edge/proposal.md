## Why

El escaneo de tickets se siente lento. Una medición con 3 tickets reales (9 lecturas, 2026-12-10) mostró que la foto que mandamos pesa entre 1,1 y 1,7 MB: la achicamos a 1568 píxeles de **ancho**, y un ticket es una tira vertical, así que queda de 1568 × 2785 o más. Pero el modelo que lee el ticket achica por su cuenta toda imagen cuyo lado más largo pase de 1568, así que más de la mitad de esos píxeles se subían para nada.

Con el lado más largo en 1568, la foto pesa entre 0,4 y 0,6 MB (un 60% menos) y la lectura salió igual en los tres tickets: mismo total, fecha, moneda y categoría, incluido un ticket largo de COTO. En el teléfono, con 4G, eso ahorra entre 1 y 2 segundos de subida. La lectura del servicio (6 a 12 segundos) no cambia: eso se ataca en el servicio y se mide con #227.

## What Changes

- La foto se achica para que su lado más largo (no su ancho) mida 1568 píxeles como máximo, en la web y en la app nativa. Calidad JPEG sin cambios (85%): bajar a 70% ahorró poco más y marcó más campos como ilegibles.
- La cuenta del tamaño vive una sola vez en `@grana/receipt-scan` (`scanPhotoSize`), y las dos apps la usan.
- En nativo, el tamaño se mide sobre la foto ya enderezada, no sobre las medidas que informa el selector, que pueden ser las de antes de rotar.

## Capabilities

### New Capabilities

### Modified Capabilities

- `receipt-scan`: el requisito «La foto se achica, se manda una sola vez y no se guarda» pasa de «1568 píxeles de ancho» a «1568 píxeles en su lado más largo».

## Impact

- `packages/receipt-scan/src/resize.ts` (nuevo) y su test.
- `apps/web/lib/receipt-scan/client.ts`.
- `apps/mobile/components/transactions/ReceiptScanButton.tsx`.
