## Why

El servicio que lee los tickets dejó de devolver el CUIT, los ítems y el medio de pago (con sus cuotas): la app nunca los usaba y escribirlos era lo que más demoraba cada lectura (grana-receipt-reader PR #1, de ~6,9 s a ~3,7 s en promedio). La spec `receipt-scan` todavía los nombra como datos del borrador que no llenan ningún campo: sigue siendo cierto, pero describe un borrador que ya no existe.

## What Changes

- El requisito «Una lectura buena carga un borrador que la persona revisa antes de guardar» deja de enumerar CUIT, ítems, modo de pago y cuotas, y dice en general que cualquier otro dato del borrador no llena ningún campo.
- Nada cambia para la persona: el formulario se completa igual que antes.
- Los comentarios del código de `@grana/receipt-scan` que nombraban esos datos se actualizan.

## Capabilities

### New Capabilities

### Modified Capabilities

- `receipt-scan`: el requisito «Una lectura buena carga un borrador que la persona revisa antes de guardar» deja de nombrar datos que el servicio ya no devuelve.

## Impact

- `openspec/specs/receipt-scan/spec.md`.
- Comentarios en `packages/receipt-scan/src/types.ts` y `packages/receipt-scan/src/draft-to-prefill.ts`. Sin cambios de comportamiento.
