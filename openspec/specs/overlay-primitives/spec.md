# overlay-primitives Specification

## Purpose

Define los primitivos UI de overlay reutilizables para `apps/web` y `apps/mobile`: `Drawer` (panel lateral sobre scrim), `Popover` (contenido anclado a un trigger), `Segmented` (selector segmentado de opción única) y `Switch` (on/off). Cubre los contracts de props compartidos en `@grana/ui-contracts` (`DrawerProps`, `PopoverProps`, `SegmentedProps`/`SegmentedOption`, `SwitchProps`) y las dos implementaciones idiomáticas (HTML/Radix en web, React Native en mobile). Estos primitivos son la base del rediseño del formulario de movimientos como drawer.

## Requirements

### Requirement: Drawer lateral con scrim y cierre estándar

El sistema SHALL proveer un primitivo `Drawer` (web y mobile, props compartidos vía `@grana/ui-contracts`) que presente un panel deslizante sobre un scrim semitransparente. El Drawer SHALL ser controlado (`open` + `onClose`). El Drawer SHALL cerrarse al hacer click en el scrim y al presionar Esc (web). Mientras está abierto, SHALL atrapar el foco y, al cerrarse, SHALL devolver el foco al elemento que lo abrió (web). El contenido del panel SHALL poder scrollear sin mover el scrim.

**Presentación por breakpoint (web).** El panel SHALL presentarse de dos formas según el ancho del viewport:

- **En `md` y hacia arriba**: panel lateral anclado al lado indicado por `side` (default derecha), de alto completo y ancho `widthPx`.
- **Bajo `md`**: **bottom sheet** anclado al borde inferior, de ancho completo, con las esquinas superiores redondeadas, un grabber visual en el tope, alto que se ajusta al contenido con un tope de 90dvh, y un padding inferior igual a `max(8px, env(safe-area-inset-bottom))`. Las props `side` y `widthPx` SHALL ignorarse en este ancho.

El cambio de presentación SHALL ser interno al primitivo: `DrawerProps` no cambia y los consumidores no SHALL necesitar editarse ni pasar props nuevas para obtener la presentación correcta en cada ancho.

Un `Drawer` abierto bajo `md` SHALL renderizarse por encima de la tab bar del shell, no por debajo ni desplazándola.

#### Scenario: Abrir y cerrar por scrim

- **WHEN** el host setea `open = true`
- **THEN** el panel entra deslizándose sobre el scrim
- **WHEN** el usuario hace click en el scrim
- **THEN** el Drawer invoca `onClose`

#### Scenario: Cerrar con Esc (web)

- **WHEN** el Drawer está abierto y el usuario presiona Esc
- **THEN** el Drawer invoca `onClose`

#### Scenario: Foco gestionado

- **WHEN** el Drawer se abre
- **THEN** el foco entra al panel y queda atrapado dentro mientras está abierto
- **WHEN** el Drawer se cierra
- **THEN** el foco vuelve al trigger que lo abrió

#### Scenario: Bajo `md` el panel sube desde abajo

- **WHEN** un consumidor renderiza `<Drawer open side="right" widthPx={528}>` en un viewport de 375px
- **THEN** el panel se ancla al borde inferior y ocupa el ancho completo
- **AND** las esquinas superiores están redondeadas y hay un grabber en el tope
- **AND** el alto se ajusta al contenido sin superar 90dvh
- **AND** las props `side` y `widthPx` no tienen efecto

#### Scenario: En `md` y hacia arriba el panel sigue siendo lateral

- **WHEN** el mismo consumidor se renderiza en un viewport de 1280px
- **THEN** el panel se ancla al lado indicado por `side` con ancho `widthPx` y alto completo

#### Scenario: Cambiar la presentación no obliga a tocar consumidores

- **WHEN** un desarrollador compara el código de los consumidores de `Drawer` antes y después del cambio de presentación
- **THEN** ninguno pasa props nuevas ni condiciona por breakpoint
- **AND** `DrawerProps` es el mismo tipo que antes

#### Scenario: El sheet queda por encima de la tab bar

- **WHEN** un `Drawer` se abre en un viewport de 375px en una ruta que muestra tab bar
- **THEN** el panel se renderiza por encima de la tab bar
- **AND** la tab bar no se desplaza ni cambia de tamaño

#### Scenario: Un popover anidado sigue pudiendo scrollear dentro del sheet

- **WHEN** un consumidor que portalea su contenido dentro del panel vía `useDrawerContainer()` se abre en viewport de 375px
- **THEN** el contenido portaleado aterriza dentro del sheet, no en `document.body`
- **AND** el scroll-lock de `react-remove-scroll` permite scrollearlo
### Requirement: Popover anclado con cierre por afuera, scroll y Esc

El sistema SHALL proveer un primitivo `Popover` controlado que renderee su contenido anclado a un elemento trigger, posicionado debajo del ancla y reposicionado arriba si no entra en el viewport (clamp a los bordes). El Popover SHALL cerrarse al hacer click fuera de él, al presionar Esc y al scrollear el contenedor que lo aloja. Su contenido SHALL tener `max-height` con scroll interno cuando excede el alto disponible. En mobile el contenido PUEDE presentarse como sheet (divergencia de placement permitida por la Web↔Mobile policy), preservando el contract.

#### Scenario: Posicionamiento bajo el ancla con flip

- **WHEN** el Popover se abre y hay espacio debajo del ancla
- **THEN** se posiciona debajo del ancla
- **WHEN** no hay espacio suficiente debajo
- **THEN** se posiciona arriba del ancla, dentro del viewport

#### Scenario: Cierre por click afuera, Esc y scroll

- **WHEN** el Popover está abierto y el usuario hace click fuera de su contenido
- **THEN** invoca `onOpenChange(false)`
- **WHEN** el usuario presiona Esc
- **THEN** invoca `onOpenChange(false)`
- **WHEN** el contenedor que aloja el ancla scrollea
- **THEN** invoca `onOpenChange(false)`

### Requirement: Segmented control de selección única con opciones deshabilitables

El sistema SHALL proveer un primitivo `Segmented` controlado (`value` + `onValueChange`) que muestre N opciones en un grupo, con exactamente una activa. La opción activa SHALL distinguirse visualmente (superficie elevada). Cada opción SHALL poder marcarse `disabled` individualmente, y una opción deshabilitada SHALL NO invocar `onValueChange` al interactuarla.

El primitivo SHALL ofrecer dos tamaños por el contract compartido (`size`): `md`, el de siempre y el default, que ocupa el ancho de su contenedor; y `sm`, compacto, con el texto de las opciones al tamaño del de una etiqueta de campo, para ir en la misma línea que esa etiqueta sin verse más grande que ella. En `sm` el texto de una opción NO SHALL partirse en dos líneas.

#### Scenario: Seleccionar una opción

- **WHEN** el usuario interactúa una opción no activa y habilitada
- **THEN** `Segmented` invoca `onValueChange` con el value de esa opción

#### Scenario: Opción deshabilitada no cambia la selección

- **WHEN** una opción está `disabled` y el usuario la interactúa
- **THEN** `Segmented` no invoca `onValueChange` y la selección no cambia

#### Scenario: El tamaño chico acompaña a una etiqueta

- **WHEN** una pantalla usa `Segmented` con `size="sm"` al lado de la etiqueta de un campo
- **THEN** las opciones se ven con el texto del tamaño de la etiqueta, cada una en una sola línea
- **AND** sin `size`, el control se ve como siempre

### Requirement: Switch on/off controlado

El sistema SHALL proveer un primitivo `Switch` controlado (`checked` + `onValueChange`) con estilo on/off, donde el estado `on` use el color de acento positivo del design system. El Switch SHALL exponer `role=switch` con `aria-checked` (web) y SHALL respetar `disabled` (no invoca `onValueChange`).

#### Scenario: Alternar el switch

- **WHEN** el usuario interactúa un Switch habilitado en estado off
- **THEN** invoca `onValueChange(true)`

#### Scenario: Switch deshabilitado

- **WHEN** el Switch está `disabled` y el usuario lo interactúa
- **THEN** no invoca `onValueChange`

### Requirement: Dialog modal de confirmación con scrim, foco y errores tipados

El sistema SHALL proveer un primitivo `Dialog` controlado (`open` + `onClose`) que renderee un panel modal sobre un scrim semitransparente. El Dialog SHALL distinguirse de `Drawer` en su posicionamiento: en viewports `≥ sm` el panel SHALL renderizarse centrado vertical y horizontalmente; en viewports `< sm` el panel SHALL renderizarse como sheet pegado al borde inferior, ocupando el ancho completo. El Dialog SHALL cerrarse al hacer click en el scrim y al presionar `Esc`, invocando `onClose` en ambos casos. Mientras está abierto, SHALL atrapar el foco dentro del panel y, al cerrarse, SHALL devolver el foco al elemento que lo abrió.

El Dialog SHALL componerse de sub-componentes coordinados:

- `<Dialog>`: contenedor controlado.
- `<DialogHeader>`: zona del título de la confirmación (no es chrome de página, no usa `PageHeader`).
- `<DialogBody>`: zona del cuerpo (texto descriptivo + slot para errores tipados que el caller renderiza inline).
- `<DialogFooter>`: zona de CTAs (botón secundario `Cancelar` + botón primario, opcionalmente con `variant="destructive"`).

El Dialog NO SHALL imponer variantes "alert" / "info" / "destructive" — la semántica destructive se expresa vía `<Button variant="destructive">` en el footer, lo cual mantiene el primitivo agnóstico de uso. El Dialog SHALL soportar un estado en el que su CTA primario quede en `loading` (disabled + indicador visual) sin cerrar el panel — el caller controla cuándo cerrar el Dialog en función del resultado del action.

Toda ventana de confirmación de la web (borrar un movimiento o una regla recurrente, archivar o eliminar una tarjeta, deshacer el pago de un resumen, …) SHALL componer este primitivo. Ninguna pantalla SHALL armar su ventana directamente con la librería de diálogos (`@radix-ui/react-dialog`, `@radix-ui/react-alert-dialog`): solo los primitivos de `components/ui/` la usan, para que todas las confirmaciones tengan el mismo oscurecido, la misma forma y la misma fila de botones. Mientras la acción corre, el caller NO SHALL cerrar el Dialog por `Esc` ni por un click afuera.

#### Scenario: Abrir y cerrar el Dialog

- **WHEN** el host setea `open=true`
- **THEN** el scrim aparece y el panel se renderiza (centrado en `≥ sm`, sheet inferior en `< sm`)
- **WHEN** el usuario hace click en el scrim
- **THEN** el Dialog invoca `onClose`
- **WHEN** el usuario presiona `Esc`
- **THEN** el Dialog invoca `onClose`

#### Scenario: Foco gestionado

- **WHEN** el Dialog se abre
- **THEN** el foco entra al panel y queda atrapado dentro mientras está abierto
- **WHEN** el Dialog se cierra
- **THEN** el foco vuelve al elemento que lo abrió

#### Scenario: CTA destructive es responsabilidad del caller

- **WHEN** el caller compone `<DialogFooter><Button variant="destructive">Eliminar</Button></DialogFooter>`
- **THEN** el primitivo no agrega clases extra ni cambia el styling del panel
- **AND** el botón se renderiza con el styling destructive del componente `Button`

#### Scenario: Estado loading sin cerrar el Dialog

- **WHEN** el caller setea el CTA primario en `loading` mientras una action está en flight
- **THEN** el botón muestra spinner inline y queda disabled
- **AND** el Dialog NO se cierra automáticamente
- **WHEN** el caller pasa `open=false` después de un resultado exitoso
- **THEN** el Dialog se cierra

#### Scenario: Las confirmaciones se ven todas iguales

- **WHEN** la persona confirma el borrado de un movimiento, el archivado de una tarjeta o la reversión del pago de un resumen
- **THEN** la ventana es el `Dialog` de siempre: centrada en pantallas anchas, como hoja inferior en el teléfono, con el título arriba y los botones en la fila del pie
- **AND** una prueba falla si una pantalla vuelve a importar la librería de diálogos

#### Scenario: Error tipado renderizado en el cuerpo

- **WHEN** el caller renderiza un slot de error dentro de `<DialogBody>` (por ejemplo, debajo del texto descriptivo) cuando la action devuelve `!ok`
- **THEN** el primitivo no oculta ese slot ni cierra el Dialog
- **AND** el panel permanece abierto hasta que el caller setee `open=false`

### Requirement: DropdownMenu anclado a un trigger con items navegables por teclado

El sistema SHALL proveer un primitivo `DropdownMenu` que renderee un conjunto de items en columna anclados a un elemento trigger. El menu SHALL ser controlado (`open` + `onOpenChange`) y SHALL implementar: posicionamiento debajo del ancla con flip si no entra, cierre por click afuera, cierre por `Esc`, y `role="menu"` semántico. La implementación interna puede apoyarse en Radix (`@radix-ui/react-dropdown-menu`) o equivalente — el contract es el comportamiento, no el engine.

El menu SHALL componerse de:

- `<DropdownMenu>`: contenedor controlado.
- `<DropdownMenuTrigger>`: botón disparador. Es agnóstico — recibe `asChild`/children para envolver cualquier botón existente (por ejemplo, un kebab `MoreVertical`).
- `<DropdownMenuContent>`: panel del menu (anclado al trigger).
- `<DropdownMenuItem>`: item del menu, renderizado como `<button role="menuitem">`.
- `<DropdownMenuItemDestructive>`: variante styling para acciones destructive (color `text-destructive`, sin afectar role ni keyboard semantics).
- `<DropdownMenuSeparator>`: separador visual entre grupos de items.

**Keyboard semantics.** Cuando el menu está abierto, las flechas `↑` y `↓` SHALL mover el foco roving entre items; `Enter` o `Space` SHALL invocar el `onClick` del item enfocado; `Esc` SHALL cerrar el menu. Items con `disabled` SHALL ser skippeados por la navegación con flechas y NO invocar `onClick`.

El menu NO SHALL soportar sub-menus en este primitivo (un solo nivel). Si emerge necesidad, se evalúa en un change separado.

#### Scenario: El menu se ancla al trigger con flip

- **WHEN** el usuario clickea el `DropdownMenuTrigger`
- **THEN** el `DropdownMenuContent` se renderiza anclado debajo del trigger
- **AND** si no hay espacio debajo, se reposiciona arriba (flip)
- **WHEN** el usuario hace click fuera del menu
- **THEN** el menu se cierra

#### Scenario: Navegación por teclado entre items

- **WHEN** el menu está abierto y el usuario presiona `↓`
- **THEN** el foco se mueve al siguiente item habilitado
- **WHEN** el usuario presiona `↑` desde el primer item
- **THEN** el foco no se mueve (no hay wrap-around opinado; aceptable como default)
- **WHEN** el usuario presiona `Enter` o `Space` sobre un item enfocado
- **THEN** el menu invoca el `onClick` del item
- **AND** el menu se cierra automáticamente después de invocar `onClick` (default)
- **WHEN** el usuario presiona `Esc`
- **THEN** el menu se cierra

#### Scenario: Items disabled no son navegables ni invocan onClick

- **WHEN** un `<DropdownMenuItem disabled>` está en el menu
- **THEN** la navegación con flechas lo skippea
- **AND** el click no invoca `onClick`

#### Scenario: Variante destructive cambia el styling sin cambiar la semántica

- **WHEN** un item se renderiza como `<DropdownMenuItemDestructive>`
- **THEN** su texto/ícono usan `text-destructive`
- **AND** sigue siendo `role="menuitem"` y participa de la navegación por teclado

#### Scenario: El trigger es agnóstico — envuelve cualquier botón

- **WHEN** el caller compone `<DropdownMenuTrigger asChild><button aria-label="Acciones"><MoreVertical/></button></DropdownMenuTrigger>`
- **THEN** el primitivo no agrega un botón propio
- **AND** el botón del caller recibe los handlers de apertura del menu

### Requirement: Los overlays con scrim comparten una sola intensidad de oscurecido

Todo overlay de la app que oscurece la pantalla detrás de su panel —`Drawer` y `Dialog` en web; `Drawer`, `BottomSheet` y las hojas propias con scrim en la app nativa (como la del selector de mes y la de filtros de movimientos)— SHALL usar **el mismo color de scrim**: el navy de la marca a ~60% de opacidad. En web, el desenfoque suave que acompaña al scrim SHALL mantenerse. Antes era ~30%, y con un formulario abierto el resto de la pantalla seguía compitiendo por la atención.

El color del scrim SHALL definirse **una sola vez** en `@grana/ui-tokens` y leerse desde ahí en las dos plataformas. NO SHALL escribirse como valor literal en cada overlay.

Las pantallas que el sistema operativo presenta como modal —en la app nativa, los formularios del grupo `(forms)`, entre ellos el alta de movimiento— quedan fuera: su oscurecido lo dibuja el sistema y no es configurable.

#### Scenario: El panel de alta en web oscurece bastante el fondo

- **WHEN** el usuario abre «Registrar movimiento» en Actividad, en escritorio o a ancho de teléfono
- **THEN** el resto de la pantalla queda detrás de un scrim navy a ~60% de opacidad
- **AND** el formulario es lo único que se lee con claridad

#### Scenario: Todos los overlays oscurecen igual

- **WHEN** el usuario abre, en la app nativa, la hoja de filtros de Actividad y después el selector de mes del dashboard
- **THEN** las dos oscurecen el fondo con el mismo color e intensidad
- **AND** un diálogo de confirmación en web usa también ese mismo scrim

#### Scenario: El valor vive en un solo lugar

- **WHEN** un desarrollador busca dónde se define el color del scrim
- **THEN** lo encuentra una sola vez en `@grana/ui-tokens`
- **AND** ningún overlay de web ni de la app nativa lo escribe como valor literal
