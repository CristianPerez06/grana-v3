## MODIFIED Requirements

### Requirement: Los reads compuestos calientes se implementan como funciones RPC de Postgres

Cuando un read requiere lógica que PostgREST no expresa en un solo roundtrip (self-joins, filtros compuestos, paginación con lookahead), el sistema SHALL implementarlo como función SQL en una migración, invocada vía `supabase.rpc(...)`. Las funciones SHALL ser `SECURITY INVOKER` para que RLS aplique con los permisos del usuario que llama.

La página global de movimientos SHALL implementarse bajo este contrato: una función que aplica **todos** los filtros en SQL (rango de fechas/mes, categoría, subcategoría incluyendo el marker "sin subcategoría", moneda, cuenta — incluyendo parents con hijos en la cuenta y card payments vía `period_payments` —, tipo funcional, texto y rango de montos), excluye reimbursements no recibidos o cancelados, resuelve el linked expense de cada reimbursement en el mismo query, devuelve por cada fila si confirmó una ocurrencia de una regla recurrente (con la misma relación que usa el filtro «Solo recurrentes»), y devuelve `limit + 1` filas para derivar `hasMore` sin queries adicionales.

Ninguna lectura de listas de movimientos SHALL averiguar la marca de recurrente con un segundo pedido que lleve los ids de las filas: las lecturas que no pasan por la RPC (el historial del detalle de cuenta, el drill de categoría) SHALL traer el dato embebido en la fila, en el mismo pedido. Un pedido cuyo largo crece con la cantidad de filas cargadas termina rechazado por el servidor antes de responder.

#### Scenario: La página de movimientos filtrada resuelve en un roundtrip

- **WHEN** el usuario aplica un filtro de texto, tipo funcional o rango de montos en `/activity`
- **THEN** el listado resultante se obtiene con una única invocación RPC que aplica todos los filtros en SQL
- **AND** el sistema NO pagina chunks descartando filas en el cliente

#### Scenario: El linked expense del reimbursement viene embebido

- **WHEN** la página de movimientos incluye un reimbursement recibido con `linked_transaction_id`
- **THEN** la respuesta de la RPC incluye los datos del gasto vinculado (descripción, categoría, fecha, monto) sin un segundo query

#### Scenario: hasMore se deriva del lookahead

- **WHEN** la RPC se invoca con `limit = 50` y existen al menos 51 filas que matchean
- **THEN** la respuesta permite derivar `hasMore = true` sin un count adicional
- **AND** el listado muestra exactamente 50 filas

#### Scenario: RLS aplica dentro de la RPC

- **WHEN** un usuario invoca la RPC de movimientos
- **THEN** solo recibe filas que las policies de RLS le permiten leer (propias o de su household)
- **AND** la función no eleva privilegios (`SECURITY INVOKER`)

#### Scenario: La marca de recurrente viene en la fila de la RPC

- **WHEN** la página de movimientos incluye un movimiento que confirmó una ocurrencia de una regla recurrente
- **THEN** la respuesta de la RPC lo indica en esa misma fila, sin un segundo query
- **AND** un movimiento que no confirmó ninguna ocurrencia viene marcado como no recurrente

#### Scenario: El historial del detalle de cuenta trae la marca embebida

- **WHEN** el detalle de cuenta lee el historial completo de la cuenta
- **THEN** cada fila trae si es recurrente en el mismo pedido que la trae
- **AND** no hay un pedido aparte con la lista de ids del historial
