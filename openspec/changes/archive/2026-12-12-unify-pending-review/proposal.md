## Why

Hoy hay tres cosas que esperan una respuesta de la persona, y cada una avisa a su manera.
Los vencimientos usan un botón en Actividad y una línea en Inicio y en el hub. Los reintegros
esperados usan un bloque arriba de la lista de Actividad, y la sugerencia de recurrencia, un
banner en el mismo lugar. Los dos bloques de Actividad aparecen tarde mientras cargan y empujan
la lista hacia abajo. Además, quien quiere saber «¿qué tengo pendiente?» tiene que buscar en
tres lugares (issue #254).

## What Changes

- Una sola pantalla, **«Por revisar»**, en `/activity/review`, con tres secciones en este orden:
  **Vencimientos**, **Reintegros a confirmar** y **Sugerencias**. Cada sección conserva las
  acciones que tiene hoy. Una sección sin nada no se muestra.
- Un solo **botón «Por revisar»** en el encabezado de **Actividad, Inicio y el hub de
  recurrencias**, igual en las tres pantallas y en web y nativo. Lleva a esa pantalla.
  - El número suma **vencimientos + reintegros**, porque es plata esperando una respuesta.
    Las sugerencias no suman.
  - **Dorado** si algún vencimiento ya llegó a su fecha. Si no, neutro. Un reintegro por sí solo
    nunca lo vuelve dorado: no tiene una fecha en la que debería haber llegado.
  - Si lo único pendiente es una sugerencia, el botón aparece como un ícono solo, sin número ni
    color.
  - Si no se pudo leer lo pendiente, el botón se muestra en rojo, en las tres pantallas, y la
    pantalla explica qué pasó y ofrece reintentar. **Esto cambia** la regla de Actividad, que hoy
    oculta el botón cuando la lectura falla. Antes la falla quedaba a la vista en el aviso de
    Inicio; ese aviso se va, y ocultar el botón la escondería.
  - Mientras se lee, o sin nada pendiente, el botón no aparece ni reserva lugar.
- **Se van**: el bloque de reintegros y el banner de sugerencia de Actividad (web y nativo), y el
  aviso de una línea de Inicio y del hub. Arriba de la lista de Actividad no queda ningún bloque.
- «Volver» lleva a la pantalla desde la que se tocó el botón. Si se llegó por la dirección,
  lleva a Actividad. La dirección vieja, `/activity/recurring/review`, redirige a la nueva.
- **Se queda**: el bloque «Reintegros a confirmar» del detalle de cada cuenta. Ahí no salta nada,
  y es donde tiene sentido ver qué plata le falta entrar a esa cuenta.

Fuera de alcance: cambiar cómo se resuelve cada cosa (las filas y sus acciones no cambian),
mostrar más de una sugerencia a la vez, y el backlog grande de vencimientos (#163).

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `recurring-occurrences`: la pantalla de vencimientos pasa a ser «Por revisar», con tres
  secciones. El aviso de una línea desaparece, y el botón del encabezado pasa a estar en tres
  pantallas, con un conteo, un tono y un estado de error nuevos. El requirement nativo se ajusta
  igual.
- `reimbursements`: los reintegros pendientes se listan en «Por revisar» y en el detalle de
  cuenta, ya no arriba de Actividad. El requirement nativo pasa del feed a la pantalla.
- `recurring-rules`: la sugerencia se muestra en la sección «Sugerencias» de «Por revisar», no
  como banner.
- `activity`: el encabezado lleva el botón «Por revisar», y Actividad deja de tener bloques
  sobre el listado (web y nativo).
- `dashboard`: el encabezado de Inicio suma el botón «Por revisar».

## Impact

- Web: `apps/web/app/(app)/activity/review/` (nueva), redirección desde
  `activity/recurring/review`, encabezados de `activity`, `dashboard` y `activity/recurring`, y
  la pantalla y el botón de `apps/web/lib/recurrences/components/`. Los contenedores de bloque y
  banner de `activity/_components/` dejan de montarse.
- Nativo: la pantalla nueva en `apps/mobile/app/(app)/(tabs)/activity/review.tsx`, con
  redirección desde la vieja, `DashboardHeader`, el header del hub y la pestaña Actividad.
- Compartido: el estado del botón (conteo, tono, sugerencia, falla) se decide una vez en
  `@grana/recurrences` (`review-surface.ts`).
- Sin cambios de base de datos ni de reads: se combinan las tres lecturas que ya existen.
- Copies nuevos en `@grana/i18n-messages`.
- Mockups: `docs/design/review-inbox/`.
