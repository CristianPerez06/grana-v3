## Why

Las sugerencias de recurrencia («Parece que esto se repite») pasaron de ayudar a molestar: la app sugiere convertir en regla cosas que la persona hizo una sola vez. Caso real: un gasto de comida en «Moneda Japonesa», cargado una única vez, apareció al día siguiente como sugerencia. Pasó porque la detección agrupa **todos** los gastos de una misma categoría y cuenta, sin mirar qué dicen ni cuánto salieron, y le pone a la sugerencia el nombre del último gasto. La regla escrita ya pedía mirar la descripción y montos parecidos; el código nunca lo hizo.

## What Changes

- Una sugerencia solo se arma con movimientos que **dicen lo mismo** (misma descripción, sin importar mayúsculas, tildes ni espacios). Un movimiento sin descripción no cuenta como evidencia.
- Los movimientos tienen que tener **montos parecidos**: los que se alejan mucho del monto habitual no cuentan.
- Hace falta **repetición real**: al menos tres apariciones, cada una en un período distinto (no dos en la misma semana o el mismo mes), con un ritmo semanal, quincenal, mensual o anual.
- **Descartar silencia ese patrón para siempre, en cualquier frecuencia**: no vuelve como «quincenal» después de descartarlo como «semanal».
- Lo que la persona **ya descartó** con la versión anterior sigue silenciado.
- Una regla existente ya no apaga las sugerencias de toda su categoría: solo las del mismo pago (misma descripción o monto parecido en la misma cuenta y categoría).

Qué queda igual: dónde se ve la sugerencia (sección Sugerencias de «Por revisar», de a una), que no suma al botón, el texto de la tarjeta, y aceptar o descartar.

Qué no se hace: aprender a reconocer el mismo comercio escrito distinto («Netflix» vs «NETFLIX.COM»), ni ofrecer una preferencia para apagar las sugerencias.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `recurring-rules`: el requirement «El sistema puede sugerir recurrencias por patrones repetidos» pasa a exigir misma descripción, montos parecidos, repetición en períodos distintos, y descarte que vale para cualquier frecuencia.

## Impact

- `packages/money-logic` (`detectRecurrenceSuggestions` y su huella de descarte): la detección es una sola y la usan web y la app nativa, así que el cambio llega a las dos superficies sin tocar pantallas.
- `packages/recurrences` (`getTopRecurrenceSuggestion`): le pasa a la detección la descripción y el monto de las reglas existentes.
- Tests de la detección (`apps/web/lib/recurrences/__tests__/suggestions.test.ts`).
- Sin migraciones: los descartes guardados se siguen leyendo tal como están.
