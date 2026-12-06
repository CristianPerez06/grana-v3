## 1. Lista de tarjetas (web en celular)

- [x] 1.1 En `cards-compact-view.tsx`, el encabezado de grupo bajo `md` pasa a dos líneas (dot + banco + total / «N tarjetas · M en uso» + badge solo con urgencia) y en `md+` sigue en una línea; verificar a 360px que «Santander» y «Comafi» se leen completos y a 1024px que no cambió.
- [x] 1.2 En la fila de tarjeta, bajo `md`: sin monograma, punto de color del tono a la izquierda en lugar de `CardStatusPill`, fechas debajo del nombre y monto a la derecha; en `md+` siguen monograma y pill. Verificar a 360px con `$ 1.181.538,83` + `US$ 120,00` en «Mastercard Comafi» que nada se pisa, y que los cuatro tonos pintan el punto con tokens existentes.
- [x] 1.3 Nativo: en `components/cards/Wallet.tsx`, sacar el monograma de `CompactRowMobile` y mover el punto de estado a la izquierda, misma disposición que la web; verificar con `pnpm typecheck:mobile` y `pnpm lint:mobile` (la verificación visual va en 5.3).

## 2. Header del detalle (web en celular y app)

- [x] 2.1 En `card-detail-header.tsx`: sacar el pill de estado en todos los anchos (y la prop `tone` que deja de usarse); bajo `md`, nombre y banco a todo el ancho junto al avatar, sin columna de acciones; en `md+` acciones a la derecha como hoy. Verificar a 360px y a 1280px que no hay pill y que «Visa Comafi» / «Comafi» se leen en horizontal.
- [x] 2.2 En `cards/[id]/page.tsx`, en la rama activa, poner editar y archivar a la derecha de «← Tarjetas» solo bajo `md` (`CardHeaderActions` con `showAdd={false}`) y dejar la instancia del header solo en `md+`; verificar que editar abre el drawer y archivar abre un único diálogo en los dos anchos.
- [x] 2.3 Nativo: en `components/cards/detail/CardDetailHeader.tsx`, sacar `CardStatusPill` y el texto «Editar» del slot de acciones y poner un botón de ícono `Pencil` (lucide, blanco, `hitSlop` para los 44px, `accessibilityLabel` «Editar»); verificar que el header muestra solo nombre, banco y lápiz y que el lápiz abre la edición.

## 3. «+» flotante en el detalle de tarjeta

- [x] 3.1 Web: renderizar `<QuickAddFab accountId={id} />` solo en la rama activa del detalle, con `pb-24 md:pb-0` en el contenido; verificar a 360px que abre el drawer con la tarjeta elegida, que no tapa «Ver todos los resúmenes» al final, y que no aparece en `md+`, en tarjeta nueva ni en archivada.
- [x] 3.2 Nativo: en `apps/mobile/app/(app)/cards/[id]/index.tsx`, `<QuickAddFab presetAccount={id} />` como hermano del `ScrollView` solo en la rama `active`, con espacio inferior en el scroll; verificar con `pnpm typecheck:mobile` que la ruta de alta recibe `presetAccount` (la verificación visual va en 5.3).
- [x] 3.3 Actualizar el comentario de `apps/web/components/ui/fab.tsx` (dónde vive el FAB) para incluir el detalle de tarjeta.

## 4. Ciclo del resumen compacto (web y app)

- [x] 4.1 Web: reemplazar la variante `md:hidden` de `lifecycle-timeline.tsx` por la franja horizontal compacta (pasos repartidos, dot + conector, label, fecha, «(estimado)», paso activo resaltado, pasos tocables); verificar a 360px que entran los cuatro pasos sin scroll lateral y que el resumen a pagar empieza en la primera pantalla.
- [x] 4.2 Nativo: misma franja en `apps/mobile/components/cards/detail/LifecycleTimeline.tsx`, mismos textos y tonos; verificar con `pnpm typecheck:mobile` (la verificación visual va en 5.3).

- [x] 4.3 Ocultar la fila mini «Próximo» bajo `md` en web (`md:` en `card-detail-view`) y no renderizarla en nativo (`CardDetailView`); verificar que tocar «Próximo» en el timeline sigue mostrando ese resumen y que en `md+` la fila sigue.

## 4b. Menos repeticiones en el detalle (web y app)

- [x] 4b.1 Sacar el paso «Pagado» del timeline en web (todos los anchos) y en nativo; verificar con typecheck que `hasPaid` ya no se pasa.
- [x] 4b.2 Sacar el stat «N movimientos» de la card «Resumen en curso» en web y nativo, conservando «$ en cuotas» cuando lo hay; verificar con typecheck y lint.
- [x] 4b.3 Titular el pane de movimientos «{resumen} ({n})» con la nueva clave `movements_title` y los labels «Resumen en curso» / «Próximo resumen» (es y en), borrando las claves que quedan sin uso; verificar con `grep` que ninguna clave borrada se referencia y con `pnpm test`.
- [x] 4b.4 Reemplazar el panel de ciclo de la card «Resumen en curso» (aro «9/11», recuadro gris) por una línea «Cierra ~DD/MM (estimado) · en N días», en web (todos los anchos) y nativo, y borrar la clave `cycle_day`; verificar con typecheck, lint y `pnpm test`.
- [x] 4b.5 Card «Resumen a pagar»: cuenta regresiva en la misma línea que las fechas («· en 3 días» / «· vencido hace 2 días» / «· vence hoy», terracota), con claves plurales nuevas; card «Resumen en curso»: eyebrow y «en N días» en colores neutros. Web y nativo; verificar con typecheck, lint y `pnpm test`.

## 5. Cierre

- [x] 5.0 Revisar el diff contra la librería de UI: ningún hex suelto, ningún botón armado a mano donde corresponde `Button`/`Fab`, íconos solo de lucide.
- [x] 5.1 Correr `pnpm lint`, `pnpm lint:mobile`, `pnpm typecheck`, `pnpm typecheck:mobile`, `pnpm test` y `pnpm openspec:check`, todos en verde.
- [x] 5.2 Capturas a 360px de `/cards` y `/cards/[id]` en web, con datos de prueba (lista con un monto de 7 cifras, header, timeline) y en `md+` para confirmar que la computadora no cambió.
- [ ] 5.3 Verificación visual de la app nativa en un teléfono o emulador: lista sin monograma con un monto de 7 cifras, header con solo nombre/banco/lápiz, franja del ciclo, «+» que abre el alta con la tarjeta elegida y sin fila «Próximo». Este entorno no tiene emulador ni credenciales: la hace una persona.
