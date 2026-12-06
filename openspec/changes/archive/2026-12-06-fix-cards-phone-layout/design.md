## Context

Ver proposal.md — Why. La web decide hoy la disposición de `/cards` y `/cards/[id]` con clases responsive en la mayoría de los bloques, pero el encabezado de grupo y la fila de tarjeta tienen una sola disposición (la de computadora) en todos los anchos, y el header del detalle pone las acciones en una columna que no se achica. La app nativa ya resuelve la lista en dos líneas con punto de estado; su detalle usa el `PageHeader` navy, con el pill de estado y la palabra «Editar» en el slot de acciones, y comparte el timeline vertical largo.

## Goals / Non-Goals

**Goals:**
- Que en celular la web y la app se vean igual en la lista, el ciclo del resumen y el «+».
- Que el cambio de disposición al cruzar `md` no haga parpadear la vista equivocada en el primer render.

**Non-Goals:**
- Rediseñar la vista de computadora, el hero de `/cards` o las cards de resumen.
- Cambiar el `PageHeader` nativo como componente: solo cambia qué le pasa el detalle de tarjeta.

## Decisions

**1. El cambio de disposición en web se hace con CSS, no con una media query en JS.** Cada bloque que cambia (encabezado de grupo, indicador de la fila, acciones del header, timeline) usa clases `md:` o monta las dos variantes y oculta una con `hidden md:flex` / `md:hidden`, como ya hace `CardsCompactView` con sus controles. Un `useIsMobile` devuelve `false` hasta montar y mostraría un instante la disposición de computadora en el teléfono — justo lo que se arregla.

**2. Las acciones del header pasan a la línea del back link en celular.** `CardHeaderActions` se renderiza dos veces: dentro del header con `hidden md:flex` (con «Registrar consumo») y en la fila de «← Tarjetas» con `md:hidden` (solo editar y archivar, `showAdd={false}`). El diálogo de confirmación vive dentro de cada instancia y solo se abre desde la visible, así que no hay dos diálogos en pantalla. Se eligió esto antes que dejar los íconos al lado del nombre porque así el nombre tiene todo el ancho.

**3. El «+» de la tarjeta es el `QuickAddFab` existente con la tarjeta como cuenta preseleccionada.** Web: `<QuickAddFab accountId={cardId} />` (el drawer ya acepta una tarjeta: es lo que hace hoy «Registrar consumo»). Nativo: `<QuickAddFab presetAccount={id} />` como hermano del `ScrollView`, igual que el detalle de cuenta. Solo en la rama `active`. Se mantiene el label accesible «Registrar movimiento» del componente; no se agrega una variante con otro texto.

**4. Un solo timeline horizontal compacto para celular, en las dos apps.** Los pasos se reparten el ancho (`flex-1`, texto centrado de 11–12px): dot + conector arriba, label y fecha abajo, y «(estimado)» en una tercera línea chica cuando corresponde. Cuatro pasos de ~80px entran en 360px menos el padding. La versión de computadora (`md+`) no cambia.

**5. Todo se compone con la librería de UI existente.** Superficies con `Card`, el «+» con `QuickAddFab`/`Fab`, acciones con `Button` o los botones de ícono que ya usa el header, íconos de `lucide-react` / `lucide-react-native` (`Pencil`, `Archive`, los mismos de hoy) y colores solo por tokens de `@grana/ui-tokens` (`bg-terracotta`, `bg-warning`, `bg-emerald`, `bg-text-soft`, …). El punto de estado de la fila reutiliza el mapa de tonos que ya tiene cada app (`DOT_CLASS` en nativo; su equivalente con tokens en web), sin hex sueltos.

**6. La fila de celular no lleva monograma.** El punto de estado toma su lugar a la izquierda (≈12px). Eso libera ≈45px: con 360px de pantalla, el nombre conserva ≈160px junto a un monto de 7 cifras (≈105px a 13–14px). El monograma sigue en `md+` y el avatar grande del header del detalle no cambia.

## Risks / Trade-offs

- [Un nombre de tarjeta muy largo + un monto en millones puede seguir truncando en 360px] → Se acepta truncar con «…» cuando de verdad no entra; lo que se elimina es el truncado a una letra. Se verifica con `$ 1.181.538,83` + `US$ 120,00`.
- [Sin monograma, en modo `Lista` (sin agrupar) se pierde la marca visual del banco] → El nombre de la tarjeta suele incluir banco y red; los logos reales de las redes quedan para un cambio aparte (no hay archivos de logos en el repo).
- [Fechas «cierra ~08/12» en un paso de ~80px quedan justas] → Se verifica en 360px; si no entra, se acorta a la fecha sola debajo del label (el label ya dice si cierra o vence).
- [El «+» puede tapar la última fila o el link «Ver todos los resúmenes»] → Espacio al final del contenido solo en celular (`pb-24 md:pb-0` en web, padding inferior en el `ScrollView` nativo).
