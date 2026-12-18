## Context

La motivación está en `proposal.md`. Acá va solo lo que condiciona el cómo.

- **Cursor.** El preflight de Tailwind v4 deja los `<button>` con la flecha del navegador, y ni `apps/web/app/globals.css` ni `theme.css` tienen una regla de cursor. Lo que hoy tiene la manito la lleva escrita a mano: hay 29 `cursor-pointer` sueltos. También hay 15 `cursor-not-allowed`, repartidos en 14 lugares. La mitad está en primitivos: `Switch`, `Segmented`, `ToggleChip`, `DropdownMenu`, `Input` y `Label`. El `Button` usa `disabled:pointer-events-none`.
- **Hover.** En la web hay unas 124 clases de hover con un gris opaco de la paleta, en unos 70 archivos. Las más repetidas son:
  - `hover:bg-page`, 41 veces, que es exactamente el color del fondo;
  - `hover:bg-border-soft`, 30;
  - `hover:bg-muted` y sus variantes con opacidad, 25;
  - `hover:bg-surface-sunken`, 10.

  Les siguen `#FBFCFD`, `var(--row-hover)` y variantes con opacidad. A eso se suma el hover de los días del calendario en `globals.css`. En el nativo hay 11 estados de toque grises: `active:bg-border-soft` 7 veces y `active:bg-page` 4.
- **Tokens.** `--page` vale `#F6F7F9`. `--border-soft` vale `#EEF1F4`, y es también el valor de los aliases `muted` y `surface-sunken`. `--shadow-sm` vale `0 1px 2px rgba(26,23,20,.05)`, un negro cálido que quedó de una paleta anterior.

  Los colores viven en `:root`. Las sombras y los radios viven en `@theme inline`. El codegen (`packages/ui-tokens/scripts/codegen.mjs`) entrega los colores y los radios en `tokens.cjs`, y el `:root` en `tokens.css`. Las sombras no se entregan.
- **Sombras en el nativo.** El `Card` nativo usa la clase `shadow-sm` de NativeWind. Esa clase no lee el token: sale del preset de la librería, `0 1px 1px rgba(0,0,0,.35)`, con elevation 1 en Android. Además, el traductor de CSS de NativeWind (`react-native-css-interop` 0.2.4) conserva solo la primera capa de un `box-shadow` de varias capas. React Native 0.86 tiene el estilo `boxShadow` propio: acepta el mismo texto que CSS, con varias capas e `inset`.
- **Fondos oscuros.** Los 27 fondos oscuros que cierran paneles son `div`, `<dialog>` o el overlay de Radix. Ninguno es un `button` ni tiene rol de control.
- **Inventario.** Se relevaron a mano los 586 elementos clickeables de la web. Ese relevamiento sirvió para dimensionar el cambio y no está en el repo. El trabajo se guía por los patrones de búsqueda de `tasks.md` y por las pruebas guardianas de D9, que garantizan que no quede nada afuera.
- **Mockup aprobado.** Está en `docs/design/interaction-states/`. Es no autoritativo: el código usa tokens, nunca los hex del mock.

## Goals / Non-Goals

**Goals:**

- Un solo mecanismo por tema, para que una pantalla nueva salga bien sin que nadie piense en esto. El cursor sale de una regla global. El hover y el toque salen de un token. Las sombras salen de un token, y ese token llega a las dos plataformas.
- Que lo arreglado no vuelva: unas pruebas fallan si reaparece el «prohibido», un gris de la paleta como hover o como toque, o una tarjeta o un botón con relleno armados a mano.

**Non-Goals:**

- Una variante de `Button` para fondo oscuro, o una variante de `Card` con tinte de alerta. Las superficies que las necesitarían quedan como están.
- Las sombras de los paneles flotantes: `--shadow-md`, `--shadow-lg`, `--shadow-xl` y las sombras propias de `Popover`, `Dialog`, `Drawer` y `DropdownMenu`.
- Diseñar el tema oscuro. Sus valores se completan para que Storybook no se rompa, y nada más.

## Decisions

### D1. Una regla de cursor global, por elemento y por rol

Va en `apps/web/app/globals.css`, dentro de `@layer base`, para que una utilidad explícita pueda ganarle cuando haga falta:

```css
@layer base {
  :where(label) {
    cursor: default;
  }

  :where(label :is(input, textarea)) {
    cursor: auto;
  }

  :where(
    button,
    [role="button"],
    [role="tab"],
    [role="menuitem"],
    [role="menuitemcheckbox"],
    [role="menuitemradio"],
    [role="option"],
    [role="switch"],
    [role="checkbox"],
    [role="radio"],
    summary,
    select,
    input:is([type="checkbox"], [type="radio"], [type="file"], [type="color"]),
    label:has(input:is([type="checkbox"], [type="radio"], [type="file"]), [role="switch"], [role="checkbox"], [role="radio"])
  ) {
    cursor: pointer;
  }

  :disabled,
  [aria-disabled="true"],
  [data-disabled]:not([data-disabled="false"]),
  label:has(:disabled) {
    cursor: default;
  }
}
```

Es la regla que recomienda la guía de migración de Tailwind v4 para devolverles la manito a los botones, extendida a los roles de control y al `select` del calendario. Los enlaces con `href` ya tienen la manito del navegador.

Cuatro detalles salieron al implementarla:

- **La lista de lo clickeable va dentro de `:where()`, que no pesa nada.** Así la regla de deshabilitado le gana siempre. Hace falta porque el calendario deshabilita sus flechas de mes solo con `aria-disabled`, y un `button:not(:disabled)` le habría ganado a `[aria-disabled="true"]`.
- **`[data-disabled]` no cuenta cuando vale `"false"`.** Radix escribe el atributo vacío, pero react-day-picker lo escribe en `"false"` sobre sus desplegables habilitados.
- **Las etiquetas muestran la flecha.** Sin regla, sobre el texto de una etiqueta aparece el cursor de texto, no la flecha que pide el spec. Como el cursor se hereda, un campo de texto envuelto en una etiqueta vuelve al cursor del navegador (`auto`). Las dos reglas van antes de la lista de lo clickeable, así que la etiqueta que envuelve una casilla, una opción redonda o un interruptor conserva la manito.
- **Los desplegables de mes y año del calendario llevan la manito en la piel del calendario.** Son un `select` invisible con `cursor: inherit`, puesto por la hoja de estilos de la librería, que no está en ninguna capa y le gana a la regla de base. La manito va en su envoltorio, `.rdp-dropdown_root`, dentro de `globals.css`.

Consecuencias en el código:

- **`Button`.** Se saca `disabled:pointer-events-none` y el `cursor-pointer` de la base, y se agrega `disabled:cursor-default`. Los hovers pasan a `not-disabled:hover:…`: un botón deshabilitado no reacciona, y un `<Button asChild><Link>` sí, porque un `<a>` nunca es `:disabled`. No se usa `enabled:`, que no alcanza a los enlaces.
- **Los 15 `cursor-not-allowed`.** Desaparecen. En un control nativo o con rol de control, la regla global ya pone la flecha. En los ítems de Radix se reemplaza por `data-[disabled]:cursor-default`.
- **Los `cursor-pointer` que quedan redundantes.** Se borran. Una utilidad le gana a la capa base, así que un `cursor-pointer` sobre algo que se puede deshabilitar seguiría mostrando la manito deshabilitado. Ese es el defecto de `account-row-menu.tsx` y de `show-cents-toggle.tsx`. Un `cursor-pointer` solo queda sobre un elemento clickeable que no es un control ni tiene un rol de control.
- **Fondos oscuros.** No se toca nada: la regla no los alcanza y quedan con la flecha.
- **Etiquetas de campo.** La etiqueta de un campo, como «Fecha» arriba del selector, queda con la flecha. La etiqueta que envuelve una casilla toma la manito por el `label:has(...)`.

### D2. El velo: dos tokens translúcidos y una sola clase por estado

En `theme.css`:

- en `:root`: `--state-hover: rgba(11, 26, 43, 0.05)` y `--state-pressed: rgba(11, 26, 43, 0.075)`;
- en `.dark`: `rgba(255, 255, 255, 0.06)` y `rgba(255, 255, 255, 0.10)`;
- en `@theme inline`: `--color-state-hover` y `--color-state-pressed`.

Con eso, la web usa `hover:bg-state-hover` y `active:bg-state-pressed`. El nativo recibe los dos colores por el codegen y usa `active:bg-state-pressed`.

Reemplazos:

| Hoy | Pasa a |
|---|---|
| `hover:bg-page`, `hover:bg-border-soft`, `hover:bg-border`, `hover:bg-muted`, `hover:bg-surface-sunken`, cualquiera de ellas con `/n` o con `enabled:` delante, `hover:bg-[#FBFCFD]`, `hover:bg-[var(--row-hover)]` | `hover:bg-state-hover`, conservando el `enabled:` si lo tenía |
| `active:bg-border`, `active:bg-border-soft` | `active:bg-state-pressed` |
| `data-[highlighted]:bg-border-soft` en `DropdownMenu` | `data-[highlighted]:bg-state-hover` |
| `.grana-datepicker .rdp-day_button:hover { background-color: var(--page) }` | `var(--state-hover)` |
| En el nativo: `active:bg-page`, `active:bg-border-soft` | `active:bg-state-pressed` |

La constante `ROW_HOVER` y la variable `--row-hover` de `movement-form.tsx` se borran.

Al aplicar la tabla, cada hover se clasificó según el elemento:

- **Sin relleno propio** (filas, ítems, botones de ícono): `hover:bg-state-hover`. Son unos 90.
- **Control blanco opaco** (`bg-card`, también con prefijo como `md:bg-card`): `hover:bg-card-hover`, por D3. Son unos 25: disparadores de selectores, chips blancos y botones con borde.
- **Con relleno gris propio, o con un relleno que aparece al elegirlo**: el velo va **encima** del relleno, con una utilidad nueva de `globals.css`, `hover:veil-hover` (y `active:veil-pressed`), que lo pinta como `background-image`. Si el velo reemplazara el gris, el control se aclararía al pasar el mouse, porque el blanco con el velo es más claro que el gris de la página. Son las teclas de la calculadora, los meses del selector de mes, dos disparadores rellenos con el gris de la página y cuatro listas de opciones cuya opción elegida lleva relleno.

Si alguno de esos grises está sobre una superficie navy, el velo navy no se ve. En ese caso se usa `bg-white/10`, el velo blanco que ya usan otras superficies oscuras. Se revisa caso por caso: el primero es la barra de `savings-headline.tsx`.

### D3. Un blanco casi gris para los controles blancos opacos

El velo reemplaza al color de fondo, no se le suma. Si un botón blanco usara el velo como hover, quedaría más oscuro que la página y parecería hundirse.

Por eso los controles blancos opacos, como el botón secundario, usan un token aparte, `--card-hover`. Vale `#F7F8FA` en claro, que es el valor del mockup aprobado, y `#1B2C40` en oscuro. El borde y la sombra mantienen el contorno.

La regla para elegir es:

- lo que no tiene relleno propio usa `state-hover`;
- un control blanco opaco usa `card-hover`.

### D4. Fondo `#F1F3F6`, y la sombra de tarjeta es la `--shadow-sm` con un valor nuevo

- `--page` pasa a `#F1F3F6`.
- `--shadow-sm` pasa a `0 1px 2px rgba(11, 26, 43, 0.04), 0 1px 6px rgba(11, 26, 43, 0.05)`.

No se crea un token `--shadow-card`. `shadow-sm` ya es la sombra de las tarjetas: la usan el `Card`, la isla de la barra lateral y las pocas superficies chicas que la tienen escrita. Cambiando ese valor, todas cambian juntas.

`--shadow-md`, `--shadow-lg` y `--shadow-xl` no cambian, porque son de paneles flotantes.

### D5. Sombras de botón como tokens, y las variantes de `Button`

Tokens nuevos en `@theme inline`:

```css
--shadow-button-primary: 0 1px 2px rgba(11, 26, 43, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.18);
--shadow-button-primary-hover: 0 2px 6px rgba(16, 185, 129, 0.30), inset 0 1px 0 rgba(255, 255, 255, 0.18);
--shadow-button-secondary: 0 1px 2px rgba(11, 26, 43, 0.06);
--shadow-button-secondary-hover: 0 1px 3px rgba(11, 26, 43, 0.10);
```

La base de `Button` en la web suma `border border-transparent`, para que el borde del secundario no lo haga más alto que los demás. Los tamaños `md` y `lg`, que miden por padding, devuelven ese píxel (`py-[9px]`, `py-[11px]`), así que ningún botón crece. También suma `disabled:opacity-50 disabled:shadow-none disabled:cursor-default`.

`not-disabled:hover:` pesa más que un `hover:` común. Una pantalla que le da al botón un color propio tiene que escribir su hover con el mismo prefijo. Así `cn` descarta la clase de la variante en vez de conservar las dos, y gana el color de la pantalla. Son 6: el verde de WhatsApp, el terracota de «Pagar» en la tarjeta de resumen, el botón de «Cuenta corriente» de Compartido, el ojito sobre la zona oscura del saldo y los botones «⋯» de Categorías. Los dos de color terracota conservan en el hover la sombra de reposo, para no tomar el brillo verde del principal.

| Variante | Reposo | `not-disabled:hover:` | `not-disabled:active:` |
|---|---|---|---|
| `primary` | `bg-emerald text-white shadow-button-primary` | `bg-emerald-deep shadow-button-primary-hover` | `bg-emerald-deep` |
| `secondary` | `bg-card border-border text-text shadow-button-secondary` | `bg-card-hover shadow-button-secondary-hover` | `bg-state-pressed` |
| `ghost` | `bg-transparent text-text-muted` | `bg-state-hover text-text` | `bg-state-pressed` |
| `destructive` | `bg-negative/10 text-negative` | `bg-negative/17` | `bg-negative/25` |
| `link` | sin cambios | sin cambios | sin cambios |

En el nativo, `Button`:

- `primary`: `bg-emerald active:bg-emerald-deep`, con la sombra `button-primary`;
- `secondary`: `bg-card border-border active:bg-state-pressed`, con la sombra `button-secondary`;
- `ghost`: `active:bg-state-pressed`;
- `destructive`: el `bg-terracotta-soft` de hoy, con un `active:` más intenso.

La base suma `border border-transparent`. Deshabilitado no lleva sombra.

### D6. En el nativo, las sombras salen del codegen y se dibujan con el `boxShadow` de React Native

`codegen.mjs` lee los `--shadow-*` de `@theme inline`, como ya hace con los radios. Los escribe como `boxShadow`, en `tokens.cjs`, con el mismo texto CSS. También emite un `tokens.d.cts` con los nombres de cada mapa, para que TypeScript verifique que una sombra que se usa existe.

El `Card` y el `Button` nativos pasan `style={{ boxShadow: boxShadow.sm }}`, o la del botón, y la combinan con el `style` que les llegue. Se borra la clase `shadow-sm` del `Card` nativo.

Por qué no las clases de NativeWind:

- descartan la segunda capa y el brillo interno;
- su `shadow-sm` es otro valor.

Por eso tampoco se agregan las sombras a `tailwind.config.js`. Un comentario en el codegen lo explica, para que nadie lo haga después. `QuickAddFan` conserva su `shadow-lg`, porque flota y queda fuera del alcance.

### D7. Esqueletos y rellenos neutros: un token translúcido detrás del alias `muted`

`--fill-muted` vale `rgba(11, 26, 43, 0.07)` en claro y `rgba(255, 255, 255, 0.08)` en oscuro. El alias `--muted` pasa a `var(--fill-muted)` en los dos temas.

- **Web.** Las 181 barras de esqueleto (`bg-muted animate-pulse`) y los ~9 rellenos neutros (`bg-muted`) lo toman sin editar ningún archivo.
- **Nativo.** `SkeletonBlock` cambia `bg-border-soft` por `bg-fill-muted`.

Por qué hace falta: `#EEF1F4` sobre `#F1F3F6` prácticamente no se distingue. Translúcido, sobre blanco queda en `#EEEFF0`, casi el mismo tono de hoy, y sobre la página se oscurece lo suficiente para verse.

### D8. Lo armado a mano pasa a `Button` y a `Card`

Las variantes se eligen así:

| Hoy | Variante |
|---|---|
| CTA lleno verde o azul oscuro | `primary` |
| Botón gris o blanco con borde | `secondary` |
| «Cancelar» al lado de una confirmación | `secondary`, como en los diálogos que ya usan el primitivo, por ejemplo `account-confirm-dialog` |
| «Cancelar» de solo texto y solo | `ghost` |
| Confirmación de borrar, archivar o deshacer, hoy de rojo lleno o azul oscuro | `destructive`, el rojo suave, igual que «Archivar» y «Eliminar» en `account-confirm-dialog` |
| «Pagar resumen» de un resumen vencido | `destructive` |
| «Pagar resumen» de un resumen que no está vencido | `primary` |

Lo que navega usa `<Button asChild><Link>`. El tamaño se elige por alto: `sm` es 44px, `md` y `lg` dependen del padding, y `xs` es 28px. Se busca el más cercano al de hoy.

Pasan 25 acciones; la lista está en `tasks.md`. Quedan como están, con la manito por la regla global y el hover por D2:

- las acciones de solo texto: «Ver más», «Omitir guía», «+ Nuevo propósito»;
- las opciones de una lista, como «Sin ícono» en el selector de íconos;
- los controles internos de un primitivo: las teclas de la calculadora, los días del calendario, los contadores − y + y las opciones del segmentado;
- las acciones sobre fondo oscuro;
- las acciones con el color propio de su bloque, como el «Destinar» ámbar de «Sin destino» en Ahorro;
- los botones de ícono de la cabecera del detalle de un movimiento, editar y eliminar, del rediseño de Actividad. El `Button` no tiene un tamaño de ícono cuadrado de 42px; va a `findings.md`;
- el botón redondo azul oscuro que invierte una transferencia en el formulario de movimiento, que es un ícono sobre el borde de los campos, y el «+» redondo y flotante de la barra de pestañas;
- los filtros rápidos de Actividad, los chips redondos de arriba de la lista. Son opciones de un filtro, no acciones, y quedan planos, sin sombra. Lo eligió el usuario en la revisión visual: con sombra competirían con las tarjetas de los días.

El CTA de «Crear recurrencia» conserva el alto de 52px y el radio del pie del formulario de movimiento, que ya usa el `Button` así. La tecla «Aplicar» de la calculadora conserva el alto y el radio de las otras teclas.

En el nativo pasan a `Button` secundario los dos botones con borde armados a mano que aparecieron al buscar los toques grises: «Cancelar» de un reintegro pendiente y «Descartar» de una sugerencia de recurrencia. Durante el apply el nativo no se relevó entero: el relevamiento fue de la web, que es donde están el cursor y el hover. Lo cubrió después la segunda pasada, al final de esta sección.

Las tarjetas armadas a mano pasan a `Card`: 33 en total. El relevamiento del propose encontró 22. Las otras 11 aparecieron al implementar, porque su código ocupa varias líneas y la búsqueda línea por línea no las veía. Entre ellas está la tarjeta de «¿En qué se fue?» del inicio. Las que son un `<section>`, un `<nav>`, un `<ul>`, un enlace o un botón usan `<Card asChild>`, que conserva el elemento. Quedan fuera:

- los recuadros punteados, que el spec ya exceptúa;
- el esqueleto del héroe de Ahorro, en `rounded-3xl`, que es de otra jerarquía;
- la tarjeta de saldo pendiente de Compartido, con tinte de alerta. No hay variante de `Card` para ese tinte, y va a `findings.md`;
- las superficies que ya están dentro de una tarjeta: las fichas de «Cuánto gastaste» y la cara de atrás de «Próximo mes». La sombra la lleva la tarjeta que las contiene;
- la burbuja de la guía, que flota sobre la pantalla con su propia sombra, como un panel;
- la lista de cuentas archivadas, que conserva su recuadro punteado y queda sin sombra.

**Segunda pasada, por forma.** Después de la revisión visual se volvió a buscar, esta vez por la forma de la superficie y no por el nombre de la clase: un fondo `bg-card` con borde y una esquina de tarjeta, o una acción con un relleno de color fijo. Aparecieron:

- 15 tarjetas más en la web. Tenían la esquina escrita a mano, `rounded-[18px]`, que es el mismo radio que `rounded-2xl`, o una más redondeada, `rounded-3xl` o `rounded-[20px]`. Están en Recurrencias, el detalle de un movimiento y el de una cuenta, Categorías, Subcategorías y Ahorro sin nada guardado. Con estas, en la web pasan 48.
- 5 tarjetas en el nativo: la lista de cuentas activas, la tarjeta del detalle de un movimiento y su esqueleto, Ahorro sin nada guardado y el pie de Ahorro. La lista de cuentas archivadas conserva su recuadro punteado, como en la web.
- 12 botones en el nativo. Son 10 verdes: «Guardar» de los formularios de movimiento y de recurrencia, el «+» de Cuentas, Tarjetas, Categorías y Subcategorías, «Aplicar» de los filtros, «Crear» del banco propio y la acción de la lista de movimientos vacía. Y sus 2 compañeros, «Limpiar» de los filtros y «Cancelar» del banco propio, que pasan a `secondary`. Cada uno conserva su alto y su ancho.

Una tarjeta más redondeada que la canónica pasa a `Card` y conserva su esquina en el `className`. Es una tarjeta blanca con borde, así que lleva la sombra de todas. El spec decía que esas superficies eran «de otra jerarquía» y quedaban afuera; ahora eso queda solo para las que no son una tarjeta blanca con borde, como el héroe de Ahorro. El requisito de `Card` de `ui-foundations` se modifica en este change.

Quedan armados a mano en el nativo «Confirmar recepción» de un reintegro y «Crear regla» de una sugerencia de recurrencia, que son azul oscuro: el `Button` no tiene ese color. En la web, los CTA azul oscuro pasaron al verde del principal. En el nativo el usuario eligió dejarlos así, y van a `findings.md`.

Para que esos botones pasen sin cambiar de aspecto, el `Button` nativo suma lo que el de la web ya tenía:

- acepta un ícono al lado del texto;
- quien lo usa puede cambiarle el ancho, el alto, el radio y el tamaño y el peso del texto. En el nativo no hay un `cn` que combine clases que chocan, así que el primitivo saca su propia clase cuando le llega otra del mismo tipo. Las clases de texto van al texto y las demás a la caja del botón;
- anuncia a los lectores de pantalla que es un botón, y si está deshabilitado o cargando;
- mientras carga, muestra la ruedita al lado del texto, como en la web. Antes la ruedita reemplazaba el texto. Esto cambia todos los botones del nativo que cargan.

El `Card` nativo, por su lado, deja que quien lo usa cambie el radio, con el mismo mecanismo.

### D9. Pruebas guardianas que leen el código

- **Web:** `apps/web/lib/__tests__/interaction-states.test.ts`. La suite de la web solo corre `lib/**/__tests__`. La prueba recorre `app/`, `components/` y `lib/` (`.ts`, `.tsx`, `.css`) y falla nombrando archivo y línea si encuentra `not-allowed` o un hover, `active:` o `data-[highlighted]:` con un gris de la tabla de D2.
- **Nativo:** `apps/mobile/lib/__tests__/pressed-states.test.ts`. Recorre `app/` y `components/` y busca `active:bg-(page|border-soft|border|muted|surface-sunken)`. También falla con `shadow-sm`: la sombra de una tarjeta es la del `Card`, y las tarjetas de Hogar ya habían armado la suya con esa clase.

Las dos siguen el patrón de `lib/__tests__/i18n-message-keys.test.ts` en la web y de `invalidation-wiring.test.ts` en el nativo. Las dos ignoran sus propios archivos.

Con la segunda pasada de D8 se suma una tercera, en las dos apps:

- **Tarjetas y botones:** `card-and-button-primitives.test.ts`, en `apps/web/lib/__tests__/` y en `apps/mobile/lib/__tests__/`. Lee cada archivo con el compilador de TypeScript, como árbol de sintaxis y no como líneas de texto. Un `className` ocupa varias líneas y junta sus clases con `cn()` o con constantes del mismo archivo, y la búsqueda por línea ya había dejado pasar tarjetas. Falla nombrando archivo y línea si:
  - un elemento que no es `Card` junta `bg-card`, un borde y una esquina de tarjeta: `rounded-2xl` o mayor, o un radio de 18px o más escrito a mano;
  - una acción que no es `Button` tiene un relleno de color de acción que está siempre puesto. En la web, las acciones son `button`, `a` y `Link`; en el nativo, `Pressable`, los `Touchable*` y `Link`. Un relleno que depende de una condición es el de un estado elegido, como el de un chip, y no cuenta.

  Quedan exentos por regla los recuadros punteados, los archivos de los primitivos y el panel de una ventana. Lo demás que sigue armado a mano a propósito está en una lista dentro de la prueba, con cuántos hay por archivo y por qué. Una entrada que deja de coincidir también hace fallar la prueba, así que la lista solo puede achicarse. La prueba verifica además que recorrió más de 100 archivos, para que una ruta mal escrita no la deje pasando sin mirar nada.

### D10. El mockup va al repo

`docs/design/interaction-states/` contiene dos archivos:

- `README.md`: qué se decidió, a qué token corresponde cada valor y qué ve cada superficie.
- `web/interaction-states.html`: el mockup aprobado, tal cual.

No hay mock nativo. En el celular solo cambian el fondo, las sombras y el velo al tocar, y salen de los mismos tokens.

## Risks / Trade-offs

- **[Un gris claro pintado directo sobre la página pierde contraste]** El `#EEF1F4` de `border-soft` queda casi igual al `#F1F3F6` del fondo nuevo. → Los esqueletos se resuelven con D7 y el secundario con D5. Para el resto se hace una pasada visual por las tres vistas. Lo que se pierda pasa a `bg-fill-muted`. Los candidatos son la pista de un segmentado y los chips con `bg-border-soft` directo sobre el fondo.
- **[Sin `pointer-events-none`, un click sobre un botón deshabilitado ya no llega a lo que está detrás]** Es lo correcto: un botón deshabilitado no hace nada. → Antes de tocar el `Button` se busca un `Button` que se deshabilite dentro de una fila o tarjeta clickeable, y se prueba ese caso.
- **[Un `cursor-pointer` que sobreviva le gana a la regla de deshabilitado]** La prueba guardiana no lo detecta. → Una tarea revisa cada `cursor-pointer` que quede.
- **[El `boxShadow` nativo con `overflow-hidden`]** En iOS el recorte puede comerse la sombra, y no está verificado en Android. → Se prueba en un dispositivo, en iOS y en Android, una tarjeta de día de Actividad, que tiene `overflow-hidden`. Si se recorta, la sombra pasa a un `View` envoltorio dentro del primitivo `Card`, que es un solo lugar.
- **[NativeWind y `style` en el mismo `Pressable`]** En el repo hay un caso documentado en que NativeWind ignoró el `className` sobre un `Animated.View` con `style`. → Se verifica en un dispositivo que el `Button` conserva sus clases.
- **[La prueba de tarjetas y botones reconoce clases, no lo que se ve]** Una tarjeta armada con `style`, o con un color que no está en su lista, no la hace fallar. → Es una red para el caso que ya pasó dos veces, no una garantía. La revisión visual sigue siendo la que cierra.
- **[El alias `muted` translúcido se oscurece si se apila sobre otro relleno translúcido]** → Son pocos rellenos neutros, y la pasada visual los cubre.

## Migration Plan

Sin datos ni base. No hay dependencias nativas nuevas, así que la app del celular toma el cambio con el paquete de JavaScript, sin recompilar el binario. Volver atrás es revertir el commit.
