## 1. Lista de tarjetas (web en celular)

- [ ] 1.1 En `cards-compact-view.tsx`, el encabezado de grupo bajo `md` pasa a dos líneas (dot + banco + total / «N tarjetas · M en uso» + badge solo con urgencia) y en `md+` sigue en una línea; verificar a 360px que «Santander» y «Comafi» se leen completos y a 1024px que no cambió.
- [ ] 1.2 En la fila de tarjeta, bajo `md`: sin monograma, punto de color del tono a la izquierda en lugar de `CardStatusPill`, fechas debajo del nombre y monto a la derecha; en `md+` siguen monograma y pill. Verificar a 360px con `$ 1.181.538,83` + `US$ 120,00` en «Mastercard Comafi» que nada se pisa, y que los cuatro tonos pintan el punto con tokens existentes.
- [ ] 1.3 Nativo: en `components/cards/Wallet.tsx`, sacar el monograma de `CompactRowMobile` y mover el punto de estado a la izquierda, misma disposición que la web; verificar el mismo caso de 7 cifras en el emulador.

## 2. Header del detalle (web en celular y app)

- [ ] 2.1 En `card-detail-header.tsx`, bajo `md`: nombre y banco a todo el ancho junto al avatar, sin pill y sin columna de acciones; en `md+` igual que hoy. Verificar a 360px que «Visa Comafi» / «Comafi» se leen en horizontal y no hay pill.
- [ ] 2.2 En `cards/[id]/page.tsx`, en la rama activa, poner editar y archivar a la derecha de «← Tarjetas» solo bajo `md` (`CardHeaderActions` con `showAdd={false}`) y dejar la instancia del header solo en `md+`; verificar que editar abre el drawer y archivar abre un único diálogo en los dos anchos.
- [ ] 2.3 Nativo: en `components/cards/detail/CardDetailHeader.tsx`, sacar `CardStatusPill` y el texto «Editar» del slot de acciones y poner un botón de ícono `Pencil` (lucide, blanco, `hitSlop` para los 44px, `accessibilityLabel` «Editar»); verificar que el header muestra solo nombre, banco y lápiz y que el lápiz abre la edición.

## 3. «+» flotante en el detalle de tarjeta

- [ ] 3.1 Web: renderizar `<QuickAddFab accountId={id} />` solo en la rama activa del detalle, con `pb-24 md:pb-0` en el contenido; verificar a 360px que abre el drawer con la tarjeta elegida, que no tapa «Ver todos los resúmenes» al final, y que no aparece en `md+`, en tarjeta nueva ni en archivada.
- [ ] 3.2 Nativo: en `apps/mobile/app/(app)/cards/[id]/index.tsx`, `<QuickAddFab presetAccount={id} />` como hermano del `ScrollView` solo en la rama `active`, con espacio inferior en el scroll; verificar que abre el alta con la tarjeta elegida.
- [ ] 3.3 Actualizar el comentario de `apps/web/components/ui/fab.tsx` (dónde vive el FAB) para incluir el detalle de tarjeta.

## 4. Ciclo del resumen compacto (web y app)

- [ ] 4.1 Web: reemplazar la variante `md:hidden` de `lifecycle-timeline.tsx` por la franja horizontal compacta (pasos repartidos, dot + conector, label, fecha, «(estimado)», paso activo resaltado, pasos tocables); verificar a 360px que entran los cuatro pasos sin scroll lateral y que el resumen a pagar empieza en la primera pantalla.
- [ ] 4.2 Nativo: misma franja en `apps/mobile/components/cards/detail/LifecycleTimeline.tsx`, mismos textos y tonos; verificar en el emulador o en un teléfono con una tarjeta con a pagar + estimados.

## 5. Cierre

- [ ] 5.0 Revisar el diff contra la librería de UI: ningún hex suelto, ningún botón armado a mano donde corresponde `Button`/`Fab`, íconos solo de lucide.
- [ ] 5.1 Correr `pnpm lint`, `pnpm lint:mobile`, `pnpm typecheck`, `pnpm typecheck:mobile`, `pnpm test` y `pnpm openspec:check`, todos en verde.
- [ ] 5.2 Capturas a 360px de `/cards` y `/cards/[id]` en web (antes/después) y de la app nativa, comparando las dos superficies del celular.
