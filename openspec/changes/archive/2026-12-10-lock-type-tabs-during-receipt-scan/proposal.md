## Why

En Nuevo movimiento › Gasto, si la persona toca «Escanear ticket» y mientras dice «Leyendo el ticket…» pasa a Ingreso, al terminar la lectura el borrador se carga en Ingreso: queda un ingreso con los datos del ticket (#223). La lectura se aplica al formulario que esté abierto cuando termina, sin mirar la pestaña.

## What Changes

- Mientras dura la lectura, las otras pestañas del tipo de movimiento (Ingreso, Otros y las secundarias) quedan deshabilitadas, atenuadas, en la web (a cualquier ancho) y en la app nativa. Gasto sigue marcada.
- Al terminar la lectura, salga bien o mal, las pestañas vuelven a funcionar.
- Se eligió bloquear en vez de descartar el resultado: así la lectura no se pierde y la persona no queda esperando algo que después no aparece.

## Capabilities

### New Capabilities

### Modified Capabilities

- `receipt-scan`: el requisito «Mientras lee, el formulario muestra la espera y no se puede usar a medias» suma que no se puede cambiar de tipo de movimiento durante la lectura.

## Impact

- `apps/web/lib/transactions/components/movement-form.tsx` (selector de tipo, móvil y escritorio).
- `apps/mobile/components/transactions/MovementForm.tsx` (selector de tipo y hoja «Otros»).
- Un test de cableado en `apps/mobile/lib/receipt-scan/__tests__/`.
