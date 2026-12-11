## 1. Tamaño compartido

- [x] 1.1 Agregar `scanPhotoSize(width, height)`, `MAX_LONG_EDGE` y `JPEG_QUALITY` a `@grana/receipt-scan`, con tests: ticket vertical topeado por el alto, foto horizontal por el ancho, foto chica sin agrandar. Correr `pnpm --filter @grana/receipt-scan test`.

## 2. Las dos apps

- [x] 2.1 Web: `downsizePhoto` usa `scanPhotoSize` sobre el bitmap (ya enderezado por `createImageBitmap`). Verificar con `pnpm typecheck`.
- [x] 2.2 Nativo: `pickPhoto` renderiza la foto, mide la imagen enderezada y recién ahí achica con `scanPhotoSize`. Verificar con `pnpm typecheck:mobile`.
- [x] 2.3 `pnpm verify` en verde.
