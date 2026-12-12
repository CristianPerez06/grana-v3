## Context

Hoy existen tres piezas independientes, cada una con su read, su cache y su forma de avisar:

- **Vencimientos**: `getPendingRecurrenceInstances` bajo `QUERY_KEYS.recurrencesPendingInstances`.
  Lo consumen `ReviewPendingAlert` (inicio y hub), `ReviewPendingButton` (Actividad) y la pantalla
  `/activity/recurring/review`. Las decisiones puras —tono, estado del feed, urgencia, `from`— viven
  en `packages/recurrences/src/review-surface.ts` y web y nativo las comparten.
- **Reintegros**: `getPendingReimbursements` de `@grana/transactions`. Web lo usa en
  `PendingReimbursementsBlock` (Actividad y detalle de cuenta), y nativo en
  `PendingReimbursementsBlock` (feed) y `PendingReimbursementsCard` (detalle de cuenta, read-only).
- **Sugerencia**: `getTopRecurrenceSuggestion` bajo `QUERY_KEYS.recurrencesTopSuggestion`, con
  `staleTime` de 30 minutos. Sólo la usa el banner del feed, en web y nativo.

Los mockups están en `docs/design/review-inbox/`. No cambia la base ni ningún read: el change
reorganiza dónde se muestran tres lecturas que ya existen.

## Goals / Non-Goals

**Goals:**
- Que el estado del botón (cantidad, tono, sólo sugerencias, falla) se decida una vez para las dos
  plataformas y las tres pantallas.
- Que el botón y la pantalla compartan el cache: resolver algo en la pantalla y volver encuentra el
  botón ya actualizado, sin un fetch propio.
- Reusar las filas de hoy de cada sección, sin reescribirlas.

**Non-Goals:**
- Cambiar las acciones de cualquier fila, o cómo se confirma un reintegro.
- Mostrar más de una sugerencia a la vez.
- Tocar el bloque de reintegros del detalle de cuenta, salvo lo necesario para compartir sus filas.

## Decisions

**1. El estado del botón es una función pura en `@grana/recurrences`.** `review-surface.ts` suma
`reviewInboxState({ instances, reimbursements, suggestion }, today)`. Recibe los tres estados de
query (`isPending`, `error`, `data`) y devuelve uno de: `hidden`, `failed`, `suggestion-only` o
`count`, este último con `{ total, instances, reimbursements, tone }`. Reutiliza `reviewFeedState`
para cada lectura de plata y `reviewAlertTone` para el tono, que sólo mira los vencimientos.
Recibe los reintegros como una lista genérica (le importa la cantidad), así `@grana/recurrences`
no pasa a depender de `@grana/transactions`. Un test de paridad, como el que ya existe para la
superficie de revisión, ancla los casos de la spec.

Las reglas de combinación son estas. Si cualquiera de las dos lecturas de plata es `unreadable`, el
resultado es `failed`, aunque la otra haya traído datos: un total parcial parece completo. Si
alguna todavía está en `loading`, el resultado es `hidden`. Si suman cero y hay sugerencia, es
`suggestion-only`. La lectura de sugerencias nunca produce `failed`.

**2. Un hook por app y un botón por app, con el origen como prop.** `useReviewInbox()` monta las
tres `useQuery` con las mismas query keys que ya usan la pantalla y los bloques. Así el cache es uno
solo, y las invalidaciones que hoy corren al confirmar un reintegro
(`invalidateAfterReimbursementMutation`) o una sugerencia (`invalidateAfterSuggestionMutation`)
actualizan el botón sin agregar nada. `ReviewPendingButton` pasa a recibir
`origin: ReviewOrigin`, y lo montan los tres encabezados. `ReviewPendingAlert` se borra en las dos
apps.

**3. La ruta pasa a `/activity/review` y la vieja redirige.** `REVIEW_SCREEN_PATH` cambia, y
`reviewBackHref` cae en Actividad en lugar del hub cuando no hay `from`. Los valores de
`REVIEW_ORIGINS` no cambian (`transactions` sigue nombrando a Actividad), para no romper
direcciones con `from` ya guardadas. En web, `activity/recurring/review/page.tsx` queda como un
`redirect()` que conserva `from`. En nativo, `app/(app)/(tabs)/activity/review.tsx` es la pantalla
nueva y el archivo viejo devuelve un `<Redirect>`. Se queda en el stack de la pestaña Actividad,
como hoy, porque el `from` ya resuelve el «Volver» desde el inicio.

**4. Las filas de cada sección se extraen de su bloque, no se duplican.**
- Reintegros: de `PendingReimbursementsBlock` (web) se separa `PendingReimbursementsList`, con las
  filas y su estado por fila, y un callback `onResolved(message)`. El bloque del detalle de cuenta
  pasa a ser encabezado plegable + lista, y se comporta igual que hoy. La sección de «Por revisar»
  es título + lista. En nativo, igual con `PendingReimbursementsBlock`.
- Sugerencia: del banner se separa el cuerpo (texto, base y acciones) como
  `RecurrenceSuggestionCard`, sin el encabezado plegable. El banner deja de montarse.
- Vencimientos: `ReviewPendingList` ya es la lista de la pantalla actual y se reusa tal cual.

**5. La pantalla es dueña del aviso de éxito y del «todo al día».** Hoy cada bloque tiene su propio
aviso y su fila «todo al día». En «Por revisar» las tres secciones le avisan a la pantalla con
`onResolved`, y la pantalla muestra un único aviso persistente. El «todo al día» depende de
`reviewInboxState`: vencimientos y reintegros leídos y vacíos. El bloque del detalle de cuenta
conserva su aviso propio.

**6. En la pantalla, la falla es por sección.** Vencimientos ya muestra «no se pudo leer» con
reintentar (`reviewFeedState`). Reintegros suma el mismo tratamiento, con reintentar sobre su
propia query. La sección de sugerencias no se muestra si su lectura falla.

## Risks / Trade-offs

- **El header nativo del inicio a 320px con escala de fuente grande.** El botón ocupa unos 32px más
  su área táctil, al lado de un saludo largo. La línea de la fecha ya degrada por pasos
  (`formatTodayLine`), y el saludo se trunca. Se verifica en el QA nativo con el peor caso que ya
  define la spec del dashboard.
- **El header nativo del hub suma un segundo botón** junto al «+». Son dos íconos de 44px de área
  táctil: entran, pero hay que verificarlo.
- **Tres queries montadas en cada encabezado.** La de sugerencias escanea seis meses de historial.
  Su `staleTime` de 30 minutos hace que se calcule una vez por sesión, no en cada pantalla, y la de
  reintegros es liviana.
- **Revertir la excepción de Actividad ante una falla** cambia algo que el change anterior había
  decidido explícitamente. Está registrado como decisión del PO en la spec y en el README del
  diseño.
