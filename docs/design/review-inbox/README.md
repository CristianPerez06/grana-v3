# «Por revisar» — vencimientos, reintegros y sugerencias en una sola pantalla

## Contexto

Issue #254. Hoy hay tres cosas que esperan una respuesta de la persona, y cada una avisa a su manera:

- **Vencimientos por revisar**: un botón en el encabezado de Actividad y una línea en Inicio y en el hub, que llevan a su pantalla (`/activity/recurring/review`).
- **Reintegros a confirmar**: un bloque arriba del listado de Actividad.
- **Sugerencia de recurrencia**: un banner arriba del listado de Actividad.

Los dos bloques de Actividad aparecen tarde mientras cargan y empujan la lista hacia abajo.

> Las maquetas son una **referencia visual, no la norma**. La norma va a ser la spec del change. Los hex de `shared.css` copian `@grana/ui-tokens` solo para que el mock se vea fiel: la implementación usa los tokens.

## Decisiones

Del triage (issue #254):

1. Una sola pantalla, **«Por revisar»**, con tres secciones en este orden: **Vencimientos**, **Reintegros a confirmar** y **Sugerencias**.
2. **El número del botón y del aviso cuenta vencimientos + reintegros.** Las sugerencias están en la pantalla, pero no suman.
3. **Inicio** también pasa a «Por revisar», con todo junto.
4. **Los bloques de reintegros y de sugerencia se van de Actividad.**

Tomadas en la exploración (2026-12-12), confirmadas por el PO:

5. **Un solo botón en el encabezado de Actividad, Inicio y el hub de recurrencias** (decisión del PO después de ver la primera versión). Igual en las tres: mismo número, mismo color, mismo destino. Se van los avisos de una línea de Inicio y del hub, igual que los bloques de Actividad. En escritorio va a la izquierda de la acción principal de cada pantalla; en el celular, en el header azul.
6. **Color:** dorado solo si algún **vencimiento** ya llegó a su fecha. Un reintegro pendiente no tiene una fecha en la que «debería» haber llegado (solo se sabe la fecha de la compra), así que por sí solo deja el botón neutro.
7. **El desglose** («2 vencimientos y 1 reintegro») va en el nombre accesible del botón y en las secciones de la pantalla.
8. **Ruta:** `/activity/review`. La ruta vieja redirige a la nueva.
9. **Solo sugerencias:** el botón aparece como ícono solo, sin número ni color. El triage ya admitía la opción «aparece pero no cuenta la sugerencia».
10. **Lectura fallida:** ~~el botón se muestra en rojo («No se pudo leer» en escritorio, «!» en el celular)~~. Reemplazado por `quiet-header-errors` (#258): ante una lectura fallida el botón no aparece, igual que mientras carga, y se vuelve a leer al volver a la app. La pantalla «Por revisar» sí explica qué no se pudo leer y ofrece reintentar.
11. **Web y nativo iguales.**
12. **El detalle de cuenta conserva su bloque «Reintegros a confirmar»**, en web y en nativo.
13. **«Todo al día»** habla de vencimientos y reintegros. Si queda una sugerencia, sigue visible debajo.

## Archivos

| Archivo | Qué muestra |
|---|---|
| `web/review-inbox.html` | Escritorio: el botón en Actividad, Inicio y el hub (lo que se va, tachado), la pantalla con las tres secciones, solo una sugerencia y «Todo al día» |
| `mobile/review-inbox.html` | Web a ancho de teléfono y app nativa: el botón en Actividad, Inicio y el hub, la pantalla (arriba y abajo), solo un reintegro y solo una sugerencia |
| `components/review-button.html` | Tabla de estados del botón: número, color y nombre accesible en cada caso |
| `shared.css` | Estilos de los mocks: los de `docs/design/activity/` más las piezas nuevas |

## Implementación inspeccionada

- `apps/web/lib/transactions/components/pending-reimbursements-block.tsx` y su container en `apps/web/app/(app)/activity/_components/`: filas, campos de monto y fecha, Confirmar y Cancelar.
- `apps/web/lib/recurrences/components/recurrence-suggestion-banner.tsx`: una sugerencia a la vez, con «Crear recurrencia» y «Descartar».
- `apps/mobile/components/transactions/PendingReimbursementsBlock.tsx` y `apps/mobile/components/recurrences/RecurrenceSuggestionBanner.tsx`: sus equivalentes nativos en la pestaña Actividad.
- `apps/web/app/(app)/accounts/[id]/_components/pending-reimbursements-account-container.tsx` y `apps/mobile/components/accounts/PendingReimbursementsCard.tsx`: el bloque del detalle de cuenta, que se queda.

## Specs que toca

- `activity`: Actividad deja de tener bloques sobre el listado.
- `recurring-occurrences`: el aviso de una línea desaparece; el botón y la pantalla pasan a «Por revisar», con un conteo nuevo.
- `dashboard`: el botón entra en el encabezado de Inicio.
- `reimbursements`: los pendientes se listan en «Por revisar» y en el detalle de cuenta, no en Actividad.
- `recurring-rules`: dónde se muestra la sugerencia.

## Antecedentes

- `docs/design/activity/`: el botón del encabezado de Actividad (`tidy-activity-screen`).
- `docs/design/review-pending-screen/`: la pantalla de vencimientos y el aviso de una línea.
