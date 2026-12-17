## Why

Cuando el ahorro pasó a tener su módulo propio («Ahorro e inversión»), algunos textos de las specs quedaron describiendo cómo funcionaba antes, como un panel sobre el inicio. Quien usa la app no lo nota. Quien lee las specs, sea una persona o un agente, encuentra dos reglas que se contradicen y no sabe cuál vale (issue #277).

## What Changes

Solo cambia el texto de las specs, para que digan lo que la app ya hace. No cambia nada en pantalla.

- **`savings`:** el requisito «El guardado tiene una vista de detalle, y no entra en la navegación» se reescribe con otro título. Pierde lo que ya no vale (que es un panel sobre el inicio, sin dirección propia y sin entrada en el menú). Se queda con lo que sí vale: el total guardado, lo guardado este mes, el historial con fechas, y que lo guardado en un mes pasado no cambia el saldo al cierre de ese mes.
- **`savings`:** cuatro textos que todavía dicen «la vista de detalle» pasan a decir «el módulo». Uno de ellos decía que el formulario de Guardar hereda la moneda. Hoy, abierto desde el módulo, ofrece elegirla, igual que abierto suelto.
- **`dashboard-balance`:** la fila de Guardado lleva al módulo en sus dos estados. Con nada guardado, «Guardar algo» ya no abre el formulario: también lleva al módulo.
- **`web-app-shell`:** el menú de la web en el celular incluye «Ahorro e inversión», entre Cuentas y Tarjetas.

No se toca el código, ni la app nativa, ni otras specs que nombren el menú.

## Capabilities

### New Capabilities

(ninguna)

### Modified Capabilities

- `savings`: se renombra y reescribe el requisito de la vista de detalle, y se corrigen «El alta de guardado es contextual…» y «El detalle se organiza por propósito…».
- `dashboard-balance`: la fila de Guardado del «Resumen del mes» lleva al módulo en los dos estados.
- `web-app-shell`: el menú en el celular suma «Ahorro e inversión».

## Impact

Solo `openspec/specs/savings`, `dashboard-balance` y `web-app-shell`. Sin código, sin migraciones y sin cambios visibles.
