## 1. Texto de carga

- [x] 1.1 Agregar `transactions.spending.loading` en `packages/i18n-messages/src/es.json` y `en.json`; verificar que los tests de paridad de catálogos (`pnpm test`) pasan

## 2. Web

- [x] 2.1 Reescribir `CategorySpendingOverviewSkeleton` en `apps/web/app/(app)/dashboard/_components/spending-overview-container.tsx`: recibe `mode`, pinta título, bajada y pestañas reales según el modo (pestañas `disabled`, mismo estilo que la card real), skeleton solo en dona y ranking, `aria-busy` y `aria-label` desde `transactions.spending.loading`; verificar en el navegador (escritorio y ancho de teléfono) que al cargar y al pasar a Ingresos el encabezado no salta ni cambia de lugar
- [x] 2.2 Pasarle `mode` desde `SpendingOverviewContainer`; verificar con `pnpm typecheck`
- [x] 2.3 Sumar `<CategorySpendingOverviewSkeleton mode="egresos" />` a `apps/web/app/(app)/dashboard/loading.tsx` después de la fila de "Cuánto gastaste" + Compromisos, y actualizar su comentario; verificar que la carga de ruta muestra los cuatro esqueletos en orden

## 3. Nativa

- [x] 3.1 En `apps/mobile/components/dashboard/CategorySpendingOverviewSkeleton.tsx`: recibir `mode`, mostrar título y bajada reales según el modo (la bajada deja de ser un bloque gris), marcar la pestaña del modo, y declarar `accessibilityLabel` desde `transactions.spending.loading`; verificar con `pnpm typecheck:mobile`
- [x] 3.2 Pasarle `mode` desde `apps/mobile/components/dashboard/SpendingOverviewContainer.tsx`; la persona usuaria verifica en el dispositivo que al pasar a Ingresos se ve «De dónde vino» con Ingresos marcado mientras carga

## 4. Cierre

- [x] 4.1 Correr `pnpm verify` y verificar que pasa
- [x] 4.2 Archivar el change en la rama y verificar que `pnpm openspec:check` pasa
