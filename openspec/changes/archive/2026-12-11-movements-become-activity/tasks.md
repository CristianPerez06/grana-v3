## 1. Preparación

- [x] 1.1 Crear la rama `feature/movements-become-activity` desde `main` (nunca commitear en `main`); verificar con `git branch --show-current`
- [x] 1.2 Elegir el número de migración contra `main` y contra los PR abiertos (`gh pr list`), no contra el working tree; anotar el número elegido en este archivo — elegido: `0004` (main llega a 0003; el único PR abierto, #238, no trae migraciones)

## 2. Base de datos

- [x] 2.1 Escribir `database/migrations/<n>_movements_page_payer_and_share.sql`: `CREATE OR REPLACE` de `get_movements_page` con el filtro `paidBy` (`me`/`other` contra `public.current_user_id()`), `onlyShared` prevaleciendo sobre `excludeShared`, y `payer_user_id` + `own_share` en cada fila; conservar el `GRANT … TO authenticated`. Verificar con `database/validate_schema.sql` en `development`
- [x] 2.2 Aplicar en `development` y refrescar el esquema de la Data API; verificar con una llamada a la RPC con `onlyShared` + `paidBy` desde la consola que devuelve las filas esperadas
- [x] 2.3 Actualizar a mano `packages/backend/src/types.ts` contra el SQL aplicado; verificar con `pnpm typecheck` y `pnpm typecheck:mobile`

## 3. Paquetes compartidos

- [x] 3.1 En `@grana/transactions`, `parseActivityParams` y `activityHref` (design §1) con tests: forma válida, valores inválidos descartados, `subcategory` sin `category` y `paidBy` sin `shared` descartados, ida y vuelta estable. Verificar con `pnpm test`
- [x] 3.2 Sumar `shared` y `paidBy` al contrato `MovementFilters` y a su proyección hacia la RPC (con `excludeShared` en falso cuando `shared` está activo); test de la proyección
- [x] 3.3 Mapper de fila compartida (design §5): «Pagaste» / «Pagó {nombre}» y «Tu parte» solo cuando `own_share ≠ amount`; tests para pagó yo, pagó el otro, reintegro compartido y reparto 100% propio
- [x] 3.4 `@grana/i18n-messages`: «Actividad» / «Activity» donde el texto nombra la sección; claves de «Compartido», «Pagó: Todos / Yo / {nombre}», «Pagaste», «Pagó {nombre}». Verificar con `grep` de «Movimientos» en los catálogos que solo quedan usos de «movimiento» como cosa

## 4. Web — Actividad

- [x] 4.1 Mover `app/(app)/transactions` a `app/(app)/activity`, agregar los `redirects()` en `next.config.ts` y actualizar todo `href`, `router.push`, `revalidatePath` e invalidación que apunte a `/transactions`. Verificar: `grep -rn "'/transactions" apps/web` solo devuelve la regla de redirección, y abrir `/transactions/<id>?from=account:x` termina en `/activity/<id>?from=account:x`
- [x] 4.2 `page.tsx` lee `searchParams`, los pasa por el codec, los valida contra las opciones de filtro y siembra `FiltersProvider` con `key` = parámetros. Verificar: llegar con mes + categoría muestra los chips, y tocar la pestaña limpia
- [x] 4.3 Quitar la card del desglose de Actividad y poner el `MonthNavigator` arriba de la lista. Verificar: un solo control de mes en la pantalla
- [x] 4.4 Filtros «Compartido» y «Pagó» en el panel y en los chips (solo con hogar; quitar «Compartido» quita «Pagó»), contando en el contador; el interruptor de mostrar compartidos cede ante el filtro sin cambiar la preferencia guardada. Verificar con los escenarios del spec `transactions`
- [x] 4.5 Filas compartidas con total, «Tu parte» y quién pagó, en toda la lista salvo la devengada de una categoría
- [x] 4.6 La fila de Actividad pasa `from=activity:<parámetros de entrada>` y `backFor` lo resuelve. Verificar: llegar desde Hogar, abrir un movimiento y volver conserva «Compartido» y el mes

## 5. Web — Inicio y Hogar

- [x] 5.1 Mudar la card a `dashboard/_components` con estado propio de modo y moneda, mes de `useDashboardMonth`, sin sub-desglose por subcategoría, con skeleton y error dentro de la card; quinto bloque y fila completa en desktop
- [x] 5.2 Tocar una categoría navega con `activityHref` (mes, moneda siempre, categoría, tipo ingreso en modo Ingresos); «Otros» no navega. Verificar: la suma de la lista a la que se llega iguala la porción tocada
- [x] 5.3 «Cuánto gastaste» lleva el mes elegido a Actividad
- [x] 5.4 Encender «Ver todos» en Hogar (`spending-breakdown.tsx`): `activityHref({ month, shared: true })`, sin el rótulo de pendiente

## 6. Nativo

- [x] 6.1 Mover `(tabs)/transactions` y `(forms)/transactions` a `activity`; actualizar la barra de pestañas, las listas de chromeless y cada navegación. Verificar con `grep -rn "/transactions" apps/mobile` y `pnpm typecheck:mobile`
- [x] 6.2 La pantalla de Actividad lee sus parámetros con el codec y siembra su estado; la pestaña navega con parámetros vacíos explícitos. Test en `lib/` de la siembra a partir de parámetros
- [x] 6.3 Quitar la card de Actividad nativa; «Compartido» y «Pagó» en `MovementFiltersSheet` y en los chips; filas compartidas con quién pagó y tu parte
- [x] 6.4 Mudar la card a `components/dashboard` con estado propio y navegación a Actividad; «Cuánto gastaste» con el mes; «Ver todos» habilitado en `SharedHero.tsx`

## 7. Cierre

- [x] 7.1 `pnpm verify` en verde
- [x] 7.2 QA a mano en web de escritorio, web a ancho de teléfono y app nativa: Hogar → Ver todos → detalle → volver; Inicio → categoría → la lista suma la porción; pestaña Actividad abre limpia; enlace viejo `/transactions` redirige. Dejar los comandos para que la persona corra la app nativa
- [x] 7.3 Archivar: barrido editorial de `/transactions` → `/activity` y «Movimientos» (sección) → «Actividad» en `openspec/specs/**` sin cambiar comportamiento; actualizar `Purpose` de `spending-by-category` y `dashboard`; actualizar `AGENTS.md` (referencias a `/transactions` como implementación de referencia, tabla de módulos). Verificar con `pnpm openspec:check`
- [x] 7.4 Aplicar la migración en `production` cuando se publique el código, y refrescar su esquema de la Data API

## 8. Fechas Desde/Hasta en lugar del selector de mes

- [x] 8.1 Helpers puros en `@grana/transactions`: rango de un mes y «¿estas fechas cubren exactamente un mes?», con tests
- [x] 8.2 Web: Actividad sin selector de mes; Desde/Hasta en el panel, sembradas con el mes actual o el `month` que llega; chip que nombra el mes; limpiar deja todo el historial; drill solo con un mes entero; texto de lista vacía
- [x] 8.3 Nativo: lo mismo en la hoja de filtros, sin `MonthNavigator` en Actividad
- [x] 8.4 Verificar con lint, typecheck (web y nativo) y tests

## 9. Misma barra en la app nativa

- [x] 9.1 Avisos de Actividad nativa arriba de la barra, en el orden de web
- [x] 9.2 Recurrencias pasa del encabezado a la barra nativa
- [x] 9.3 Mostrar/ocultar compartidos en nativo, recordado en el dispositivo (cierra #76)
- [x] 9.4 Verificar con lint, typecheck y tests
