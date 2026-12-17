## 1. Cotejar contra el código

- [x] 1.1 Confirmar que la fila de Guardado del dashboard lleva a `/savings` en sus dos estados, en web (`balance-card.tsx`) y en nativo (`BalanceCard.tsx`)
- [x] 1.2 Confirmar el orden del menú en la web en el celular (`app-menu.tsx`): Cuentas, Ahorro e inversión, Tarjetas, Configuración
- [x] 1.3 Confirmar que el drawer de Guardar abierto desde el módulo ofrece la moneda con la misma regla que abierto suelto, y no prellena el monto

## 2. Validar y archivar

- [x] 2.1 `pnpm openspec:validate` pasa con el change activo
- [x] 2.2 Archivar: aplicar los deltas a `savings`, `dashboard-balance` y `web-app-shell`, y mover la carpeta a `archive/`
- [x] 2.3 Buscar en `openspec/specs/savings/spec.md` y `openspec/specs/dashboard-balance/spec.md` que no quede «vista de detalle» ni «drawer de Guardar» como regla vigente
- [x] 2.4 `pnpm openspec:check` pasa
