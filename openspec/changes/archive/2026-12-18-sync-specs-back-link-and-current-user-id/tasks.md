## 1. «Volver» de las pantallas hijas

- [x] 1.1 Relevar el «Volver» de cada pantalla hija de la web (PageHeader, ficha de cuenta y de tarjeta, detalle de movimiento y de regla recurrente, pago de resumen)
- [x] 1.2 Reescribir el requirement de `page-header` sin nombres de componentes ni rutas de archivos
- [x] 1.3 Alinear `movement-detail`: quitar el requirement de ícono solo y el menú de acciones de la topbar

## 2. Identidad en la base

- [x] 2.1 Reemplazar `auth.uid()` por `public.current_user_id()` en los siete specs, revisando cada frase
- [x] 2.2 Reescribir el escenario del alta de la cuenta inicial en `accounts` (ya no hay trigger de signup)

## 3. Cierre

- [x] 3.1 `rg -n "auth\.uid\(\)" openspec/specs` solo encuentra `db-access-boundary`; `rg -n "TxHeader|TxActionsMenu|tx-header" openspec/specs` no encuentra nada
- [x] 3.2 `pnpm openspec:check` en verde
