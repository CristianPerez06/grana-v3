## Why

Hoy Actividad abre con Desde/Hasta ya completados con el mes en curso, así que la persona ve un chip y un contador por un filtro que nunca eligió. Para ver más atrás tiene que tocar «Cargar más» de a 50 movimientos, con un tope de 500. Además, el calendario de fechas deja elegir días futuros y, en la app nativa, deja tocar días que arman un rango imposible. Es el issue #247.

## What Changes

- **BREAKING (comportamiento):** Actividad sin filtros muestra **todos** los movimientos. Arranca por lo más reciente (arriba quedan el mes en curso y los movimientos con fecha futura que ya estén cargados) y sigue hacia atrás hasta el primero. Ya no hay un mes por defecto: Desde/Hasta vacíos significan "sin límite de fechas", sin chip y sin sumar al contador. Esto reemplaza lo que decidió `movements-become-activity`, según lo cual se entraba con el mes en curso puesto como filtro.
- **Scroll infinito en Actividad** (web de escritorio, web en celular y app nativa): al llegar al final de la lista se cargan los movimientos siguientes, sin botón y sin tope, hasta que no queda ninguno. «Cargar más» desaparece de Actividad.
- **Las fechas son un filtro como cualquier otro**, también cuando llegan por un link. Un link con mes, sea el actual u otro, completa Desde/Hasta y muestra el chip con el nombre del mes. Quitar el chip vuelve a la lista completa.
- **El estado vacío deja de tener una variante "mes vacío"** en Actividad. Sin filtros, un mes sin movimientos no es un estado: debajo se ven los del mes anterior. Con fechas puestas y nada en ellas, se muestra la variante de "ningún movimiento cumple los filtros".
- **Calendario acotado** en el panel de filtros, en las tres superficies: los días posteriores a hoy aparecen deshabilitados, en Hasta se deshabilitan los anteriores a Desde y en Desde los posteriores a Hasta. En nativo, hoy esos días se corrigen en silencio; pasan a estar deshabilitados, como en web.

**Fuera de alcance:**
- El detalle de una cuenta conserva su «Cargar más» y su lógica de fechas. Este cambio solo toca Actividad.
- Los movimientos con fecha futura no se pueden alcanzar con un rango de fechas. Se ven sin filtros o con cualquier otro filtro. Fue una decisión aceptada.
- No cambia la base de datos: la lectura paginada que ya existe alcanza.

## Capabilities

### New Capabilities
<!-- ninguna -->

### Modified Capabilities
- `transactions`: el período por defecto de Actividad (sin fechas = todo), la paginación (scroll infinito en lugar de «Cargar más»), el estado vacío, la siembra desde la dirección y el estado por defecto al entrar o recargar, el feed nativo y los límites del calendario de fechas.

## Impact

- `packages/transactions`: `movement-filters-state.ts` (siembra sin mes por defecto, estado vacío sin caso especial de mes) y la lectura paginada `getGlobalMovementsPage` (por posición, sin tope de 500 para Actividad).
- `apps/web`: estado de la vista de Actividad (`filters-state.ts`, `filters-context.tsx`, `query-keys.ts`), la lista (`movement-list-container.tsx`), el contenedor de filtros que comparte la query key y el panel de fechas (`movement-filters.tsx`).
- `apps/mobile`: la pestaña Actividad (`app/(app)/(tabs)/activity/index.tsx`), la hoja de filtros (`MovementFiltersSheet.tsx`) y `DateField` (límites mínimo y máximo).
- Tests de `@grana/transactions`, del reducer web y de los cableados nativos que hoy fijan el mes por defecto.
