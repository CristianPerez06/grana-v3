## 1. Lista de tarjetas (web en celular)

- [ ] 1.1 En `cards-compact-view.tsx`, el encabezado de grupo bajo `md` pasa a dos líneas (dot + banco + total / «N tarjetas · M en uso» + badge solo con urgencia) y en `md+` sigue en una línea; verificar a 360px que «Santander» y «Comafi» se leen completos y a 1024px que no cambió.
- [ ] 1.2 En la fila de tarjeta, bajo `md`: fechas debajo del nombre, monto a la derecha y punto de color del tono en lugar de `CardStatusPill`; en `md+` sigue el pill. Verificar a 360px que «Visa Santander» y «Amex Santander» no quedan en «V…» y que los cuatro tonos pintan el punto con tokens existentes.
- [ ] 1.3 Verificar en la app nativa que la lista ya cumple (dos líneas, punto, nombres completos) con datos de dos bancos; si algo difiere de la web, igualarlo en el mismo commit.

## 2. Header del detalle (web en celular)

- [ ] 2.1 En `card-detail-header.tsx`, bajo `md`: nombre y banco a todo el ancho junto al avatar, pill debajo del nombre, sin columna de acciones; en `md+` igual que hoy. Verificar a 360px que «Visa Comafi» / «Comafi» se leen en horizontal.
- [ ] 2.2 En `cards/[id]/page.tsx`, en la rama activa, poner editar y archivar a la derecha de «← Tarjetas» solo bajo `md` (`CardHeaderActions` con `showAdd={false}`) y dejar la instancia del header solo en `md+`; verificar que editar abre el drawer y archivar abre un único diálogo en los dos anchos.

## 3. «+» flotante en el detalle de tarjeta

- [ ] 3.1 Web: renderizar `<QuickAddFab accountId={id} />` solo en la rama activa del detalle, con `pb-24 md:pb-0` en el contenido; verificar a 360px que abre el drawer con la tarjeta elegida, que no tapa «Ver todos los resúmenes» al final, y que no aparece en `md+`, en tarjeta nueva ni en archivada.
- [ ] 3.2 Nativo: en `apps/mobile/app/(app)/cards/[id]/index.tsx`, `<QuickAddFab presetAccount={id} />` como hermano del `ScrollView` solo en la rama `active`, con espacio inferior en el scroll; verificar que abre el alta con la tarjeta elegida.
- [ ] 3.3 Actualizar el comentario de `apps/web/components/ui/fab.tsx` (dónde vive el FAB) para incluir el detalle de tarjeta.

## 4. Ciclo del resumen compacto (web y app)

- [ ] 4.1 Web: reemplazar la variante `md:hidden` de `lifecycle-timeline.tsx` por la franja horizontal compacta (pasos repartidos, dot + conector, label, fecha, «(estimado)», paso activo resaltado, pasos tocables); verificar a 360px que entran los cuatro pasos sin scroll lateral y que el resumen a pagar empieza en la primera pantalla.
- [ ] 4.2 Nativo: misma franja en `apps/mobile/components/cards/detail/LifecycleTimeline.tsx`, mismos textos y tonos; verificar en el emulador o en un teléfono con una tarjeta con a pagar + estimados.

## 5. Cierre

- [ ] 5.1 Correr `pnpm lint`, `pnpm lint:mobile`, `pnpm typecheck`, `pnpm typecheck:mobile`, `pnpm test` y `pnpm openspec:check`, todos en verde.
- [ ] 5.2 Capturas a 360px de `/cards` y `/cards/[id]` en web (antes/después) y de la app nativa, comparando las dos superficies del celular.
