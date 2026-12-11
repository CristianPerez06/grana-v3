## Context

Ver `proposal.md` para el porqué. Lo que hoy condiciona el cómo:

- **Web**: los filtros de Movimientos viven en `FiltersProvider` (`apps/web/lib/transactions/filters-context.tsx` + `filters-state.ts`), que ya acepta un `initialState`. La card del desglose (`category-spending-overview-container.tsx`) **es** parte de ese estado: tocar una categoría despacha el filtro, y el modo Egresos/Ingresos limpia los filtros de drill. El control de mes de la ruta vive dentro de esa card.
- **Nativo**: la pestaña tiene su propio estado (`apps/mobile/lib/transactions/feed-filters.ts`, `useState` en `(tabs)/transactions/index.tsx`) y su `MonthNavigator` arriba.
- **Base**: `get_movements_page` (en `0001_baseline.sql`) no filtra por usuario: deja que la RLS de `transactions` decida, y esa RLS ya deja leer los compartidos del hogar. Por eso la lista **ya muestra** los gastos compartidos que cargó el otro miembro, pero la fila no sabe quién pagó ni cuál es la parte propia. La RPC ya acepta `onlyShared`, que ninguna app usa.
- **Detalle**: la salida hacia atrás se resuelve con `?from=` (`backFor` en `global-transaction-detail.tsx`); sin `from` vuelve a la lista en blanco.
- Hogar web (`shared/_components/spending-breakdown.tsx`) y nativo (`components/shared/SharedHero.tsx`) tienen el «Ver todos» apagado.

## Goals / Non-Goals

**Goals:** una sola traducción «dirección ↔ filtros» para las dos apps; mudar la card sin cambiar sus números; filtro «Compartido»/«Pagó» resuelto en la base.

**Non-Goals:** reflejar en la dirección los filtros cambiados a mano; unificar el estado de filtros de web y nativo (hoy son dos estados distintos, ver Riesgos); renombrar identificadores de código (`transactions` sigue siendo el nombre del dominio: paquetes, tablas, funciones, `lib/transactions`). Solo cambian rutas y textos.

## Decisions

### 1. Un codec compartido en `@grana/transactions`

Dos funciones puras: `parseActivityParams(params)` → filtros parciales validados por forma, y `activityHref(filters)` → `'/activity?…'`. Parámetros, en inglés y cortos: `month` (`YYYY-MM`), `currency` (`ARS`|`USD`), `type` (un `MovementTypeFilter`), `category`, `subcategory`, `account` (uuid), `shared` (`1`), `paidBy` (`me`|`other`). El codec descarta lo que no tiene forma válida y las combinaciones sin sentido (`subcategory` sin `category`, `paidBy` sin `shared`). Que una categoría o cuenta **exista** se verifica después, contra las opciones de filtro ya cargadas: un id que no aparece ahí se descarta antes de sembrar el estado. Cada app mapea el resultado a su propio estado.

`paidBy` usa `other` y no el id del otro miembro: un hogar tiene dos personas, y así el enlace no expone ids de usuario.

### 2. Sembrar una vez, no sincronizar

- **Web**: `page.tsx` (server) lee `searchParams`, los pasa por el codec y le da el resultado a `FiltersProvider` como `initialState`. El provider lleva `key` = la cadena de parámetros, así que tocar la pestaña (`/activity` sin nada) monta un estado limpio aunque la ruta sea la misma. Nada escribe en la dirección después.
- **Nativo**: la pantalla lee `useLocalSearchParams()` y siembra su `useState`; cuando cambia la identidad de los parámetros, vuelve a sembrar. La pestaña de la barra navega a `activity` **con parámetros vacíos explícitos**, porque Expo Router conserva los parámetros previos de una pestaña si no se los pisa.
- **Volver desde el detalle (web)**: la fila de Actividad pasa `from=activity:<parámetros de entrada>`; `backFor` reconstruye `/activity?<parámetros>`. En nativo la pantalla de la lista sigue montada en el stack y no hace falta.

Alternativa descartada: escribir cada cambio de filtro en la dirección sin recargar (`history.replaceState`). Funciona, pero agrega sincronización bidireccional y su propia clase de errores para un beneficio —compartir la vista exacta— que nadie pidió.

### 3. La card del desglose pasa a ser del Inicio, con estado propio

Se muda a `dashboard/_components` (web) y `components/dashboard` (nativo). Deja de leer `FiltersProvider`: modo y moneda pasan a `useState` de la card; el mes viene de `useDashboardMonth`. Tocar una categoría hace `router.push(activityHref({ month, currency, category, type? }))`. Se quita el sub-desglose por subcategoría (su estado era el filtro de subcategoría de la lista, que ya no está al lado). Los datos siguen el patrón del resto del Inicio: mes actual server-rendered en web y meses no actuales con TanStack, con skeleton dentro de la card. Lecturas y matemática no cambian (`getMonthCategoryBreakdown`, `@grana/money-logic`).

En Actividad, la regla que decide entre la lista devengada y la general ya existe y se conserva; solo se suma «compartido» a los filtros que sacan del drill puro.

Ubicación: quinto lugar en el orden de bloques (después de Compromisos) y fila propia a ancho completo en desktop. No toca la grilla actual de dos columnas.

### 4. Una migración sobre `get_movements_page`

`CREATE OR REPLACE` de la función, con:

- filtro `paidBy`: `me` → `t.user_id = public.current_user_id()`, `other` → `t.user_id <> public.current_user_id()`;
- `onlyShared` prevalece: la condición de `excludeShared` se ignora cuando `onlyShared` es verdadero (además, el cliente no manda las dos a la vez);
- dos campos más por fila: `payer_user_id` (`t.user_id`) y `own_share` (el `amount_assigned` del split de `current_user_id()`, `null` si no es compartido).

El número se elige contra `main` al aplicar (hoy el último es `0003`). Se aplica en `development` y se refresca el esquema de la Data API; `production` cuando se publica. `packages/backend/src/types.ts` se edita a mano contra el SQL.

### 5. La fila compartida resuelve quién pagó en el mapper

`toFinancialMovement` (o su equivalente para filas de la RPC) recibe `currentUserId` y los miembros del hogar (ya cargados por los formularios) y arma «Pagaste» / «Pagó {nombre}» y «Tu parte». Vive en `@grana/transactions` para que web y nativo rendericen lo mismo.

### 6. Renombrar rutas, no código

- Web: `git mv app/(app)/transactions app/(app)/activity`; `redirects()` en `next.config.ts` para `/transactions` y `/transactions/:path*` → `/activity…` (permanente, conserva la consulta). Se actualizan todos los `href` y `revalidatePath` de `/transactions`.
- Nativo: `(tabs)/transactions` → `(tabs)/activity` y `(forms)/transactions` → `(forms)/activity`; la barra de pestañas, las listas de chromeless y cada `router.push('/transactions…')`.
- i18n: las claves que dicen «Movimientos» como **nombre de la sección** pasan a «Actividad» / «Activity»; «movimiento» como cosa no cambia.

## Risks / Trade-offs

- [Recargar descarta los filtros cambiados a mano] → es el comportamiento elegido; queda escrito en el spec.
- [Expo Router conserva parámetros de pestaña] → navegar con parámetros vacíos explícitos y probarlo en el dispositivo (tarea de QA).
- [Web y nativo tienen dos estados de filtros distintos] → el codec compartido garantiza que el mismo enlace siembre lo mismo; unificar los estados queda fuera y se anota en `findings.md`.
- [Un redirect permanente queda en caché del navegador] → aceptable: no hay vuelta atrás prevista a `/transactions`.
- [La RPC cambia de forma] → los campos nuevos son aditivos; un cliente viejo los ignora. El orden de despliegue es base primero, código después.
- [Las reglas en `openspec/specs` mencionan `/transactions` y «Movimientos» en muchos lugares solo como nombre] → barrido editorial al archivar, sin tocar comportamiento.

## Decisión: fechas Desde/Hasta en lugar del selector de mes

Pedido de la persona durante la prueba a mano: Actividad no tiene selector de mes; el período se elige con **Desde** y **Hasta** en el panel de filtros (web) y en la hoja (nativo). Las dos plataformas ya tenían ese par de campos para el detalle de cuenta, así que se reusan.

- **Por defecto**: el mes actual, del 1 al último día. Se decidió así para que abrir Actividad siga mostrando «este mes», como antes.
- **Las fechas son un filtro más**: chip removible (nombra el mes cuando cubren uno entero), cuentan en el contador, y quitarlas —o «Limpiar todo»— deja todo el historial.
- **El parámetro `month` de la dirección no cambia**: el códec compartido sigue igual y la pantalla lo convierte en Desde/Hasta al sembrar. Los enlaces del Inicio y de Hogar no se tocan.
- **Drill de categoría**: sigue siendo la lista devengada solo si las fechas cubren exactamente un mes calendario; ese mes es el que lee `getMonthCategoryLines`. Cualquier otro tramo vuelve a la lectura general.
- **Web**: el estado de filtros gana `dateMode: 'month' | 'range'`. Actividad siembra `'range'` (sin rango ⇒ sin límite de fechas, no cae al mes); el detalle de cuenta queda en `'month'` y no cambia de comportamiento.
- **Lista vacía**: si el único filtro son fechas de un mes entero, se mantiene el texto «No hay movimientos en {mes}» en lugar del de «sin resultados con estos filtros».
