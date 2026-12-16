## 1. Bloque accionable en la app nativa

- [x] 1.1 Crear en `apps/mobile/components/accounts/` el bloque plegable «Reintegros a confirmar» que replica `apps/web/lib/transactions/components/pending-reimbursements-block.tsx`: encabezado tocable con ícono `Undo2` sobre `slate-soft`, título, conteo (`…pending.count`) y flecha; arranca desplegado con 1 pendiente y plegado con más; aviso de éxito descartable visible solo con el bloque desplegado; filas vía `PendingReimbursementsList` con `onResolved` guardando el aviso; acento slate con tokens, sin hex literal; sin subtítulo, como la web a ancho de teléfono. Verificar con `pnpm typecheck:mobile`.
- [x] 1.2 En `apps/mobile/app/(app)/(tabs)/accounts/[id]/index.tsx`, reemplazar `PendingReimbursementsCard` por el bloque nuevo, renderizado solo cuando la lectura de la cuenta trae al menos un pendiente (así desaparece al resolver el último, igual que el contenedor web), y pasarle el hoy financiero (`getTodayAR`) para la fecha por defecto. Borrar `PendingReimbursementsCard.tsx`. Verificar con `grep -rn PendingReimbursementsCard apps/mobile` sin resultados.
- [x] 1.3 Actualizar el comentario de `PendingReimbursementsList` que dice que el detalle de cuenta usa una tarjeta de solo lectura. Verificar leyendo el archivo.

## 2. Red de seguridad

- [x] 2.1 Agregar en `apps/mobile/lib/accounts/__tests__/` un test de cableado (lee el código, como `running-balance-wiring.test.ts`) que fije que el detalle de cuenta usa el bloque accionable con `PendingReimbursementsList` y que el bloque arranca plegado con más de un pendiente. Verificar con `pnpm test`.
- [x] 2.2 Correr `pnpm verify` y confirmar que pasa.

## 3. QA manual (la corre el usuario)

- [x] 3.1 En la app nativa y en la web a ancho de teléfono, con una cuenta con dos reintegros pendientes: el bloque arranca plegado; al desplegar, confirmar uno con otro monto deja el aviso hasta cerrarlo, el saldo refleja lo recibido y «Por revisar» deja de contarlo; cancelar el otro pide confirmación y hace desaparecer el bloque entero. Con un solo pendiente, el bloque arranca desplegado.
