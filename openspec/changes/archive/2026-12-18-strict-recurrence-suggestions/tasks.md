## 1. Detección (`@grana/money-logic`)

- [x] 1.1 Agregar la normalización de descripción de la detección (minúsculas, sin tildes, espacios colapsados, mínimo 2 caracteres) y sumarla a la clave del patrón; verificar con tests que «Café Martínez» / «cafe martinez» / «CAFE  MARTINEZ » forman un patrón y que los movimientos sin descripción no cuentan
- [x] 1.2 Filtrar la evidencia por monto (±20 % de la mediana) y proponer la mediana de lo que queda; verificar con el escenario «Gimnasio» ($60.000 fuera, sin sugerencia)
- [x] 1.3 Reemplazar la detección de frecuencia por el recorrido de períodos distintos (design §3); verificar con los escenarios «Verdulería» (2, 4 y 30 del mes → nada) y «Netflix» (mensual)
- [x] 1.4 Huella nueva `v2|…` sin frecuencia, y lectura de huellas viejas como silencio de toda la categoría; verificar con tests que un descarte `v2` silencia el patrón en otra frecuencia y que una huella vieja silencia cualquier descripción de esa cuenta, categoría y moneda
- [x] 1.5 Las reglas existentes silencian solo por descripción igual o monto parecido; ampliar el tipo `ExistingRuleStream` con `description` y `amount`; verificar con el escenario «Netflix»/«Spotify»
- [x] 1.6 Actualizar `apps/web/lib/recurrences/__tests__/suggestions.test.ts`: reescribir los casos que agrupaban por categoría y agregar el caso «Moneda Japonesa» (un gasto único en una categoría con movimiento no se sugiere); `pnpm test` en verde

## 2. Lectura (`@grana/recurrences`)

- [x] 2.1 `getTopRecurrenceSuggestion` pide `description` y `amount` de las reglas activas o pausadas y se los pasa a la detección; verificar con `pnpm typecheck` y `pnpm typecheck:mobile`

## 3. Cierre

- [ ] 3.1 (Pendiente: la persona decidió archivar sin esta prueba manual; `pnpm verify:code` sí pasó) Abrir «Por revisar» con un historial de prueba en web, en web a ancho de teléfono y en la app nativa, y confirmar que muestran las mismas sugerencias (sin «Moneda Japonesa»); `pnpm verify` en verde
