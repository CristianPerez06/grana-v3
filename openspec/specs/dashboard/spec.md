# dashboard Specification

## Purpose

Define la pantalla `/dashboard` como landing universal post-login y post-onboarding, con la misma composición en web y en la app nativa: el header con el saludo, la fecha que funciona como selector de mes y su hoja de meses alcanzables; el layout por plataforma; el eye toggle que enmascara los importes; los montos por moneda; la tira «Compartido»; los rótulos de cada sección; la tolerancia a datos parciales y los skeletons de carga; y la regla de que el dashboard es read-only y sus atajos llevan a cada módulo con su contexto.

Cada card tiene su propia spec: el saldo disponible, «Dónde está» y el «Resumen del mes» en `dashboard-balance`; «Cuánto gastaste» y su tira de ritmo en `dashboard-spending`; los compromisos del próximo mes en `dashboard-commitments`; y el desglose por categoría «¿En qué se fue?» en `spending-by-category`.

## Requirements

### Requirement: El dashboard usa un layout multi-columna en desktop (web)
En desktop, el contenido del dashboard SHALL limitarse a un ancho máximo de 1080px centrado, junto a un sidebar de navegación de 248px, con una separación uniforme entre cards.

La grilla SHALL organizarse en tres franjas:

- **Fila 1**: la card "Saldo disponible total" a **ancho completo**.
- **Fila 2**: dos columnas —"Cuánto gastaste" y "Compromisos del próximo mes"— con la segunda algo más ancha que la primera. Las dos cards SHALL terminar **alineadas a la misma altura**, empujando la tira de ritmo al pie de su card cuando sobra espacio.
- **Fila 3**: la card "¿En qué se fue?" a **ancho completo**.
- **Pie**: la tira "Compartido" a ancho completo, cuando corresponde renderizarla.

Por debajo del ancho máximo de contenido, el layout SHALL colapsar a **una sola columna** y el sidebar SHALL ocultarse. El diseño mobile SHALL ser la referencia para los anchos chicos.

#### Scenario: Desktop ancho

- **WHEN** el usuario abre el dashboard en una ventana más ancha que el contenido máximo
- **THEN** la card de saldo ocupa el ancho completo y debajo quedan "Cuánto gastaste" y "Compromisos" en dos columnas
- **AND** las dos cards de la segunda fila terminan a la misma altura
- **AND** debajo, "¿En qué se fue?" ocupa el ancho completo

#### Scenario: Ventana angosta

- **WHEN** el ancho de la ventana baja del ancho máximo de contenido
- **THEN** las cards se apilan en una sola columna
- **AND** el sidebar deja de renderizarse

### Requirement: El header del dashboard saluda al usuario y muestra la fecha de hoy

El header del dashboard SHALL mostrar un saludo `Hola, {name}` usando el nombre del perfil (key `dashboard.welcome`), con fallback a `dashboard.welcome_anon` ("Hola") cuando el perfil no tiene nombre. El saludo NO SHALL llevar punto final: lo que cierra la frase es el nombre de la persona, y un punto detrás lo hacía leer como un dato pegado desde el perfil en vez de como el saludo que es. El header SHALL mostrar la fecha del día calculada desde la zona horaria financiera del usuario vía `getTodayAR()`; NO SHALL usar `new Date()` directo del navegador/servidor. El botón "Nuevo movimiento" vive en este header **solo en desktop-web** (viewport `≥md`) — en mobile-web el acceso primario para registrar es el «+» de la barra inferior (spec `movement-form`) y NO se renderiza en el header. En desktop el saludo es el título grande del header; en la app nativa el saludo se pinta dentro del header navy.

El header SHALL llevar el **botón «Por revisar»** (spec `recurring-occurrences`) —en desktop-web a la izquierda de "Nuevo movimiento", en mobile a la derecha del saludo— sin depender de la query del perfil; el contenido NO SHALL anunciar lo pendiente.

El header SHALL contener **exactamente dos piezas de contenido**: el saludo y la línea de la fecha, una por fila. NO SHALL alojar el `eye toggle` ni el navegador mensual, que viven en la card de saldo y en la propia línea de la fecha respectivamente (ver sus requirements). El header es identidad de página —quién sos y qué día es—; un control de alcance metido ahí competía por ancho con el nombre de la persona y prometía gobernar cosas que no gobierna.

**La línea de la fecha ES el selector de mes**, no un rótulo pasivo al lado de uno. SHALL ser activable (tap/click, con rol y foco accesibles) y SHALL abrir la hoja de meses. SHALL llevar un indicador visual permanente de que es un control —un caret junto al texto— porque sin él nada distingue una fecha tocable de una fecha impresa. La línea SHALL estar habilitada desde el primer paint: NO SHALL depender de la query del nombre del perfil, que es la única razón por la que los controles del header se renderizaban disabled.

El texto de la línea SHALL reflejar **desde dónde está mirado el dashboard**:

- Parado en el **mes corriente**, SHALL decir la fecha de hoy completa (`Miércoles, 2 de septiembre`), porque el saldo es el de hoy.
- Parado en **cualquier otro mes**, SHALL decir ese mes y su año (`Agosto 2026`), porque el saldo se corta al último día de ese mes.
- Parado fuera del mes corriente, SHALL ofrecer junto a la línea una acción **"Volver a hoy"** que devuelve la selección al mes corriente. NO SHALL renderizarse en el mes corriente.

La línea NO SHALL decir "al cierre de". Eso ya lo dice el rótulo de la card de saldo (ver "El Hero muestra el disponible total bimoneda", en `dashboard-balance`), pegado al número que califica; decirlo también acá es el mismo hecho dos veces y, medido, no entra: a 320px la fila queda con 2px de margen, que no es margen.

La línea SHALL ocupar **un solo renglón en todo ancho**, y cuando no entre SHALL **degradar por pasos, no de entrada**:

1. Texto completo (`Miércoles, 2 de septiembre`).
2. Sin el día de la semana (`2 de septiembre`) — es la parte menos informativa, porque el número del día ya está.
3. Elipsis como piso.

NO SHALL acortarse el mes a tres letras de manera incondicional: eso era un parche para el ancho que le robaban los controles, y al irse los controles la línea tiene el ancho entero. La degradación SHALL vivir en una única función compartida por ambas plataformas (`formatTodayLine` en `@grana/dashboard`), no duplicada por app.

La degradación NO es hipotética: la app NO topea el escalado de fuente del sistema, y a 320px en la app nativa la fila deja de entrar alrededor de 1.40× de escala. Los pasos SHALL ejercitarse con el peor caso —el día de la semana más largo, el mes más largo y un día de dos cifras— y no con una fecha cualquiera.

En **web**, el header SHALL renderizarse desde el primer paint sin esperar al fetch del contenido del dashboard. Para lograrlo, el header y sus providers de estado (`EyeMaskProvider`, `DashboardMonthProvider`) SHALL montarse desde `apps/web/app/(app)/dashboard/layout.tsx` (Variant C del spec `route-loading-and-errors`), no desde `page.tsx`. El layout SHALL ser un Server Component async que lee las preferencias server-side necesarias para inicializar los providers (ej. `getEyeMasked()`, el mes actual vía `getTodayAR()`); el `page.tsx` SHALL ser sync para no suspender el segmento. Como el chrome vive en el layout, queda persistente entre cualquier transición de `{children}` (loading, error, navegación a hijos), garantizando el primer paint inmediato del header.

Como el nombre del perfil se resuelve client-side (vía el cliente de datos del browser), el header SHALL exhibir un **estado de carga** mientras esa query no resuelve: el saludo SHALL usar el fallback `dashboard.welcome_anon` ("Hola") aunque exista un perfil con nombre. En desktop-web el botón "Nuevo movimiento" SHALL renderizarse disabled durante ese estado (ver su requirement). Cuando la query resuelve, el header SHALL actualizarse al saludo personalizado. Si la query falla, el header SHALL permanecer indefinidamente en el saludo anon pero el botón SHALL habilitarse igual para no bloquear al usuario.

La fecha del header NO SHALL depender de esa query: SHALL calcularse en el server o en el primer render con `getTodayAR()` y mantenerse estable entre el estado disabled y el habilitado.

#### Scenario: Saludo con nombre del perfil

- **WHEN** el usuario con nombre "Cristian" carga `/dashboard`
- **THEN** el header termina mostrando "Hola, Cristian" (sin punto final)
- **AND** muestra la fecha de hoy en la zona horaria financiera (AR)

#### Scenario: Saludo sin nombre usa fallback

- **WHEN** el usuario no tiene nombre cargado en el perfil
- **THEN** el header muestra "Hola"

#### Scenario: La fecha de hoy se calcula desde la zona financiera

- **WHEN** se renderiza la fecha del header del dashboard
- **THEN** el valor se deriva de `getTodayAR()` y NO de `new Date()` directo

#### Scenario: La línea de la fecha se ve como un control

- **WHEN** el usuario abre el dashboard parado en el mes corriente
- **THEN** la línea muestra la fecha completa de hoy junto a un caret
- **AND** activarla abre la hoja de meses
- **AND** no se renderiza ninguna acción "Volver a hoy"

#### Scenario: Parado en otro mes la línea nombra ese mes

- **WHEN** el usuario, un 2 de septiembre de 2026, elige agosto de 2026
- **THEN** la línea pasa a decir "Agosto 2026" en lugar de la fecha de hoy
- **AND** aparece junto a ella la acción "Volver a hoy"
- **AND** activar "Volver a hoy" devuelve la línea a "Miércoles, 2 de septiembre"

#### Scenario: La línea degrada por pasos antes de truncar

- **WHEN** el ancho disponible no alcanza para "Miércoles, 30 de septiembre"
- **THEN** la línea cae primero a "30 de septiembre", conservando el mes completo
- **AND** solo si tampoco entra trunca con elipsis
- **AND** en ningún caso envuelve a un segundo renglón

#### Scenario: El header no aloja el selector ni el eye toggle

- **WHEN** el usuario abre el dashboard en cualquier viewport
- **THEN** el header contiene únicamente el saludo y la línea de la fecha (más sus acciones)
- **AND** el `eye toggle` se renderiza dentro de la card de saldo
- **AND** no existe un pill `‹ Mes Año ›` en el header

#### Scenario: La lente funciona antes de que resuelva la query del perfil

- **WHEN** un usuario navega a `/dashboard` y la query del nombre del perfil todavía no resolvió
- **THEN** el header ya está montado con el saludo "Hola" (fallback `dashboard.welcome_anon`)
- **AND** muestra la fecha de hoy correctamente
- **AND** la línea de la fecha ya es activable: abre la hoja de meses sin esperar a esa query

#### Scenario: El header se ve antes de que resuelva la query del perfil (desktop-web)

- **WHEN** un usuario web en viewport `≥md` navega a `/dashboard` y la query del nombre del perfil todavía no resolvió
- **THEN** el header ya está montado con el saludo "Hola" (fallback `dashboard.welcome_anon`)
- **AND** el botón "Nuevo movimiento" está visible pero disabled

#### Scenario: El header se ve antes de que resuelva la query del perfil (mobile-web)

- **WHEN** un usuario web en viewport `<md` navega a `/dashboard` y la query del nombre del perfil todavía no resolvió
- **THEN** el header ya está montado con el saludo "Hola" (fallback `dashboard.welcome_anon`)
- **AND** muestra la fecha de hoy correctamente
- **AND** el botón "Nuevo movimiento" NO se renderiza en el header (su lugar lo ocupa el «+» de la barra inferior)

#### Scenario: Resolver la query actualiza el saludo (web)

- **WHEN** la query del perfil resuelve con `full_name = "Cristian Perez"` después de mostrar el estado inicial
- **THEN** el saludo del header pasa a "Hola, Cristian"
- **AND** el botón "Nuevo movimiento", donde se renderice, se habilita

#### Scenario: Fallo de la query no deja el header bloqueado (web)

- **WHEN** la query del perfil falla
- **THEN** el saludo se mantiene en "Hola" (fallback anon)
- **AND** el botón "Nuevo movimiento", donde se renderice, se habilita igual para no bloquear al usuario

#### Scenario: El header persiste durante navegación entre rutas hermanas del shell (web)

- **WHEN** un usuario está en `/activity` y navega a `/dashboard`
- **THEN** durante la transición del segmento, el header del dashboard aparece desde el primer paint del nuevo segmento (proviene de `dashboard/layout.tsx`)
- **AND** el área del contenido muestra los skeletons shape-matched (de `dashboard/loading.tsx`) mientras el `page.tsx` resuelve
- **AND** el header NO se reemplaza por un spinner full-screen del layout group `(app)` en ningún momento

#### Scenario: El header persiste durante el loading del contenido tras un redirect desde login (web)

- **WHEN** un usuario completa el login y el servidor redirige a `/dashboard`
- **AND** el `(app)/layout.tsx` resolvió su auth check (fuera del scope de este requirement)
- **THEN** el siguiente paint visible del usuario incluye el header del dashboard (desde `dashboard/layout.tsx`)
- **AND** el área del contenido muestra los skeletons shape-matched mientras las server queries del dashboard resuelven
- **AND** el usuario NO ve un spinner full-screen entre el login y el dashboard

### Requirement: El selector de mes del dashboard gobierna las secciones mensuales
El dashboard SHALL exponer un selector de mes cuyo estado vive en un context client-side compartido (`DashboardMonthProvider` en web; su espejo nativo en mobile), inicializado en el mes actual derivado de `getTodayAR()`. Su **superficie es la línea de la fecha del header**, idéntica en las dos plataformas: la línea nombra el mes seleccionado y, al activarse, abre la hoja de meses (ver el requirement de la hoja). El dashboard NO SHALL renderizar el pill `‹ Mes Año ›` (`MonthNavigator`) en su header; ese componente sigue existiendo y en uso en la home de Hogar.

El selector NO SHALL ocupar alto propio: ni una fila full-width —que costaba ~44px de la pantalla donde el alto es el recurso escaso, y que la app nativa ya tuvo y descartó— ni un pill al lado de la fecha, que le robaba el ancho a una línea que necesita todo el suyo.

Cambiar el mes seleccionado SHALL actualizar **en simultáneo la card de saldo completa** —el saldo, el desglose "Dónde está" y "Resumen del mes"—, la card **"Cuánto gastaste"**, la card **"¿En qué se fue?"** y la card **"Compromisos del próximo mes"**. El saldo deja de ser "de hoy": se corta al último día del mes seleccionado. Es lo que permite que los tres montos del resumen cierren contra él; dejar el saldo de hoy encima de los flujos de otro mes rompía la única verificación que la card ofrece al usuario.

La card de compromisos SHALL seguir al selector con un **desfasaje de un mes**: parado en el mes M, muestra los compromisos del mes **M+1** (ver el requirement de la card "Comprometido"). Ese desfasaje NO es una inconsistencia sino la condición para que los dos montos de la pantalla sean comparables: el saldo corta el último día de M y la ventana de compromisos abre el 1º de M+1, de modo que en **toda** posición del selector las dos lecturas son **disjuntas y contiguas** —sin solape y sin hueco—. Una ventana que cubriera el mismo mes M contaría compromisos cuyo pago ya salió del saldo que la card de arriba muestra.

La tira "Compartido" NO SHALL seguir al selector: muestra el neto vigente del hogar.

La navegación de mes NO SHALL modificar la URL/ruta ni provocar una navegación; el mes seleccionado NO se persiste (al re-montar, abre en el mes actual; en nativo, salir del tab y volver resetea al mes actual vía remount de su propio provider — el eye toggle ya NO comparte ese mecanismo, porque su estado persiste). El rango alcanzable SHALL ser **hasta 12 meses hacia atrás y ninguno hacia el futuro** — en consecuencia la ventana de compromisos nunca se proyecta más allá de "mes actual + 1", que es el mismo horizonte que la card ya tenía. Cada sección mensual SHALL obtener los datos del mes no-actual client-side (web: TanStack sobre el cliente del browser; nativo: su hook TanStack existente) mostrando su propio estado de carga in-card; en web el mes actual llega server-rendered como initial data.

#### Scenario: Cambiar el mes mueve la card de saldo entera

- **WHEN** el usuario en agosto 2026 elige julio 2026 desde la hoja de meses
- **THEN** el saldo, "Dónde está", "Resumen del mes", "Cuánto gastaste" y "¿En qué se fue?" muestran julio 2026
- **AND** el saldo es el del cierre de julio, no el de hoy
- **AND** no hay navegación de ruta ni recarga de pantalla

#### Scenario: Compromisos sigue al selector con un mes de desfasaje

- **WHEN** el usuario elige junio 2026
- **THEN** la card de compromisos muestra la ventana `2026-07-01..2026-07-31`
- **AND** su encabezado nombra julio, no el mes siguiente a hoy
- **AND** la tira "Compartido" no cambia

#### Scenario: El selector no ocupa alto propio

- **WHEN** el usuario abre el dashboard en un viewport angosto
- **THEN** no existe ninguna fila ni pill dedicada al selector de mes
- **AND** la única superficie del selector es la línea de la fecha, que el header ya gastaba

#### Scenario: El límite de navegación es el rango alcanzable

- **WHEN** el usuario abre la hoja de meses estando en el mes actual
- **THEN** puede elegir cualquiera de los 12 meses anteriores y el actual
- **AND** ningún mes futuro es elegible

#### Scenario: Mes no-actual se fetchea client-side con loading in-card

- **WHEN** el usuario navega a un mes cuyos datos no están cargados
- **THEN** cada sección mensual muestra su skeleton in-card (título y chrome visibles) mientras su fetch resuelve
- **AND** una falla en el fetch de una sección muestra error compacto en esa sección sin romper las otras

### Requirement: La hoja de meses ofrece cada mes alcanzable a un toque

Activar la línea de la fecha SHALL abrir una **superficie de selección de mes**, con una implementación por plataforma y props compartidas en `@grana/ui-contracts`.

Su presentación depende del ancho, porque una grilla de meses es un **picker** y un picker va al lado de lo que cambia:

- **Web desde `md`**: un popover anclado bajo la línea de la fecha. Un panel lateral de alto completo —que es como se presenta el `Drawer` en ese viewport— es el peso de un formulario para el peso de un selector de fecha.
- **Web debajo de `md`**: bottom sheet, según el spec `web-app-shell`.
- **Nativo**: overlay que SHALL cumplir las reglas de `mobile-app-shell` para superficies que montan un `Modal`.

En las tres, cerrar sin elegir NO SHALL cambiar la selección.

La hoja SHALL listar los meses del rango alcanzable —el mes corriente y los 12 anteriores— agrupados por año, y elegir cualquiera de ellos SHALL costar **un solo toque**. Reemplaza a las flechas `‹ ›`, con las que llegar al mes más lejano costaba once toques y que no escalan si el rango crece.

Los meses **no alcanzables SHALL renderizarse visibles pero deshabilitados**, no ausentes: así la regla —no se navega al futuro, y hacia atrás se llega hasta 12 meses— se ve de una, en lugar de descubrirse tropezando con un control muerto. El mes actualmente seleccionado SHALL estar marcado de forma distinguible.

La hoja SHALL nombrar en su pie el **desfasaje de la card de compromisos**: que muestra el mes siguiente al elegido. Es la única superficie de la UI donde esa regla puede explicarse en el momento en que importa; hoy no se explica en ninguna.

Elegir un mes SHALL cerrar la hoja y aplicar la selección al `DashboardMonthProvider`. Descartar la hoja sin elegir (scrim, gesto o `Escape`) NO SHALL cambiar la selección. La hoja SHALL devolver el foco a la línea de la fecha al cerrarse.

#### Scenario: Cualquier mes alcanzable a un toque

- **WHEN** el usuario, parado en septiembre de 2026, abre la hoja y toca "Sep" bajo el año 2025
- **THEN** la selección pasa a septiembre de 2025 con un solo toque
- **AND** la hoja se cierra y el dashboard se actualiza a ese mes

#### Scenario: Los meses no alcanzables se ven deshabilitados

- **WHEN** el usuario, parado en septiembre de 2026, abre la hoja
- **THEN** octubre, noviembre y diciembre de 2026 aparecen visibles y deshabilitados
- **AND** los meses anteriores a septiembre de 2025 también aparecen deshabilitados
- **AND** septiembre de 2026 aparece marcado como el mes seleccionado

#### Scenario: En desktop se ancla, no ocupa el costado

- **WHEN** el usuario activa la línea de la fecha en web en viewport `≥md`
- **THEN** la grilla se abre anclada debajo de la línea de la fecha
- **AND** NO se presenta como panel lateral de alto completo

#### Scenario: Descartar la hoja no cambia nada

- **WHEN** el usuario abre la hoja y la descarta sin elegir un mes
- **THEN** la selección de mes queda como estaba
- **AND** el foco vuelve a la línea de la fecha

#### Scenario: La hoja explica el desfasaje de compromisos

- **WHEN** el usuario abre la hoja de meses
- **THEN** el pie de la hoja dice que la card de compromisos muestra el mes siguiente al elegido

---

### Requirement: El header del dashboard ofrece un acceso primario para registrar un movimiento (web)

En web **desktop** (viewport `≥md`), el header del dashboard SHALL incluir un botón primario "Nuevo movimiento" (estilo `positive`/emerald) que, al activarse, **abre el drawer de creación de movimiento** sobre el dashboard (invoca `useMovementDrawer().openCreate()`), sin navegación a otra ruta. El label del botón SHALL leerse del catálogo i18n (no hardcodeado). En web **mobile** (viewport `<md`), el botón NO SHALL renderizarse en el header: el acceso primario en ese viewport es el «+» de la barra inferior definido en la spec `movement-form`. En la app nativa este acceso NO es parte del header del dashboard; el acceso primario es el mismo «+» de la barra inferior.

Mientras el header esté en su estado de carga (ver requirement del saludo) **o el `MovementDrawerProvider` aún no esté disponible** (queries `accounts/categories/household` cargadas por `MovementDrawerLoader` aún pendientes), el botón "Nuevo movimiento" — cuando se renderice en el viewport activo — SHALL renderizarse en estado **disabled**: SHALL aparecer con su tipografía e ícono completos pero sin handler de click activo (sin envolver un `<Link>` ni equivalente navegable) y SHALL no responder a clicks. Cuando el header sale del estado de carga **y** el provider está listo, el botón SHALL pasar a su rendering normal: un `<Button>` que al click invoca `useMovementDrawer().openCreate()`.

#### Scenario: El botón abre el drawer de creación de movimiento (desktop-web)

- **WHEN** un usuario web en viewport `≥md` toca "Nuevo movimiento" en el header del dashboard una vez habilitado
- **THEN** se abre el drawer de creación de movimiento sobre el dashboard sin navegación
- **AND** el dashboard permanece visible detrás del scrim

#### Scenario: El label del botón es traducible

- **WHEN** un desarrollador inspecciona el botón "Nuevo movimiento"
- **THEN** su label se obtiene del catálogo i18n, sin string hardcodeado

#### Scenario: El botón se renderiza disabled mientras el header carga (desktop-web)

- **WHEN** el header del dashboard está en su estado de carga en viewport `≥md` (query del nombre sin resolver)
- **THEN** "Nuevo movimiento" se muestra con su label e ícono pero deshabilitado
- **AND** no responde a clicks
- **AND** NO envuelve a un `<Link>` ni invoca el drawer (no es accionable mientras está disabled)

#### Scenario: El botón se renderiza disabled mientras el drawer no está listo (desktop-web)

- **WHEN** el header del dashboard ya cargó su saludo pero el `MovementDrawerProvider` aún no está disponible en viewport `≥md`
- **THEN** "Nuevo movimiento" se muestra con su label e ícono pero deshabilitado (estado disabled estándar del componente `Button`)
- **AND** no responde a clicks (no abre el drawer ni navega a ninguna URL)
- **AND** cuando el provider resuelve, el botón pasa a habilitado

#### Scenario: El botón no se renderiza en mobile-web

- **WHEN** un usuario web en viewport `<md` abre `/dashboard`
- **THEN** el header NO contiene el botón "Nuevo movimiento" en ningún estado (loading o habilitado)
- **AND** el acceso primario para registrar un movimiento en ese viewport es el «+» de la barra inferior definido en la spec `movement-form`

### Requirement: El eye toggle enmascara todos los importes del dashboard

El sistema SHALL exponer un botón "ojo" que, al activarse, reemplaza visualmente todos los importes numéricos del dashboard por un placeholder genérico (`••••••` o equivalente) sin alterar los datos subyacentes. El estado del eye toggle SHALL persistir **por dispositivo** y SHALL respetarse en los tres momentos en que el usuario puede perderlo: al navegar dentro del dashboard, al salir de la pantalla y volver, y al cerrar y reabrir la aplicación. Es una preferencia declarada, no un gesto momentáneo: quien lo activa no debería tener que volver a activarlo. En **web** el estado SHALL persistirse en la cookie `eye_masked`, leída server-side por el layout del dashboard, para que el primer paint ya venga enmascarado y no haya un destello de importes reales. En **nativo** SHALL persistirse en el almacenamiento local del dispositivo por el mismo camino que `show_cents` (`apps/mobile/lib/preferences.ts` + `PreferencesProvider`, montado en el layout de la app), y mientras la lectura asincrónica no resuelva los importes SHALL mostrarse enmascarados — ante la duda se tapa, nunca se destapa. La preferencia es independiente por plataforma, igual que `show_cents` y `locale`; unificarlas es el change `migrate-ui-prefs-to-db`.

El botón SHALL vivir **dentro de la card de saldo**, la primera card del dashboard, en las dos plataformas. Ahí es donde empiezan los montos que enmascara, y es una preferencia de privacidad —no un control de alcance—, así que no comparte naturaleza con el selector de mes ni tiene por qué compartir fila con él. NO SHALL renderizarse en el header del dashboard.

En **ambas plataformas**, el toggle SHALL aplicar al menos a: Hero "Para gastar · hoy" (importes ARS y USD), card "Dónde está" (saldos por cuenta y fila "En dólares"), "Balance del mes" (neto, ingresos, gastos, la línea "Ajustes" cuando se muestre, strip USD y la línea "vas {neto} este mes" del header de la card) y "En qué se fue" (montos de la leyenda y total del centro de la dona — los porcentajes NO se enmascaran).

Como el toggle ya no vive en el header, NO SHALL depender del estado de carga de la query del nombre del perfil: SHALL estar habilitado en cuanto la card de saldo se renderiza, incluida su versión skeleton. El `eye toggle` SHALL implementarse en web usando el UI `Button` con `variant="ghost"` y `size="icon"` (no como `<button>` artesanal) para reusar foco accesible, cursor y estilos de disabled.

#### Scenario: Activar el toggle enmascara todos los importes

- **WHEN** el usuario está en `/dashboard` con todos los importes visibles y toca el botón "ojo"
- **THEN** todos los importes numéricos visibles se reemplazan por `••••••`
- **AND** los labels, fechas, categorías y porcentajes permanecen visibles

#### Scenario: El toggle vive en la card de saldo, no en el header

- **WHEN** el usuario abre el dashboard en cualquier viewport, en web o en nativo
- **THEN** el botón "ojo" se renderiza dentro de la card de saldo
- **AND** el header no contiene ningún botón "ojo"

#### Scenario: El toggle no espera a la query del perfil

- **WHEN** la card de saldo ya se renderizó pero la query del nombre del perfil no resolvió
- **THEN** el botón "ojo" responde a la interacción normalmente
---

#### Scenario: El ojo se respeta al volver a la pantalla y al reabrir la app

- **WHEN** el usuario activa el ojo en el dashboard, sale a otra pantalla y vuelve
- **THEN** los importes siguen enmascarados
- **WHEN** además cierra la aplicación por completo y la vuelve a abrir
- **THEN** los importes siguen enmascarados desde el primer paint, sin destello de importes reales
- **AND** el selector de mes SÍ volvió al mes actual, porque su estado no persiste

### Requirement: El dashboard tolera datos parciales sin romperse

El dashboard SHALL renderizar sin errores frente a cualquier combinación de datos faltantes: usuario sin cuentas, sin movimientos en el mes, sin ingresos acreditados, sin tarjetas, sin gastos fijos y sin actividad compartida. Cada bloque SHALL manejar su propio estado vacío con un mensaje neutral y nunca dejar la pantalla en blanco.

Cada bloque SHALL distinguir entre **cero** y **ausencia de dato**: un monto en cero se muestra como cero, mientras que una métrica que no se puede calcular —señaladamente el ritmo cuando no hubo ingresos en el mes— SHALL mostrar un mensaje explicativo y NO SHALL mostrarse como 0%. La misma distinción rige el estado de carga: una lectura pendiente es ausencia de dato, no cero (ver el requirement de skeletons).

Ninguna derivación SHALL dividir por cero ni producir `NaN`, `Infinity` o un porcentaje fuera de rango cuando su denominador es cero.

Cada bloque SHALL renderizarse de forma **independiente tanto en loading como en errores**: una query lenta o fallida en un bloque NO SHALL bloquear ni romper el renderizado de los demás. En web, esta independencia SHALL implementarse envolviendo cada bloque en su propio `<Suspense>` con su skeleton shape-matched como `fallback`, y haciendo que cada uno fetchee su data en un container dedicado que degrade a un estado de error compacto si su query falla. NO SHALL existir un único `<Suspense>` que englobe a varios bloques bloqueando el streaming entre ellos. En nativo, cada bloque posee su query TanStack y su swap region de alto estable (ver requirement del shell mobile).

Cada bloque SHALL declarar un `min-height` sobre el root del componente real y sobre su **skeleton** correspondiente, de forma que el alto del hueco no cambie entre el estado de carga, el estado con datos y el estado de error compacto. NO SHALL haber layout shift visible cuando un bloque pasa de su skeleton al contenido real. La tira Compartido queda exceptuada: no tiene skeleton (es condicional) y por lo tanto no reserva alto.

#### Scenario: Usuario recién onboardeado

- **WHEN** un usuario sin ningún movimiento abre el dashboard
- **THEN** cada bloque muestra su estado vacío correspondiente
- **AND** ninguna sección rompe ni muestra `NaN`

#### Scenario: Cero y ausencia de dato no se confunden

- **WHEN** el usuario gastó en el mes pero no acreditó ningún ingreso
- **THEN** "Cuánto gastaste" muestra sus montos reales
- **AND** el ritmo muestra su mensaje de indeterminado en lugar de 0%

#### Scenario: Un bloque lento no bloquea a los demás

- **WHEN** la lectura del saldo resuelve antes que la de "Cuánto gastaste"
- **THEN** la card de saldo muestra sus datos
- **AND** "Cuánto gastaste" sigue mostrando su skeleton hasta que su propia lectura resuelva

#### Scenario: El skeleton ocupa el mismo alto que el contenido

- **WHEN** un bloque del dashboard está mostrando su skeleton y luego su query resuelve
- **THEN** el hueco que ocupaba el skeleton es el mismo que ocupa el contenido real (min-height matcheado)

---

### Requirement: Las queries y agregaciones del dashboard viven en un package compartido

Las queries de lectura del dashboard (`getDashboardHero`, `getMonthBalanceSeries`, `getMonthCategoryBreakdown`) y las funciones puras de agregación (`aggregateHero`, `buildMonthBalanceSeries`) SHALL vivir en `packages/dashboard/` bajo el nombre `@grana/dashboard`. El package SHALL exponer su `src/index.ts` sin paso de build, siguiendo la convención del monorepo. El package SHALL ser RN-compatible: NO depende de `react`, `next`, APIs del DOM, ni APIs de Node específicas.

`getUpcomingFortnight`, `hasUserMovements`, `buildUpcomingFortnight` y los tipos `Upcoming*` fueron retirados del package por `dashboard-mobile-parity`: la sección "Lo que viene" y la welcome card no existen en ninguna plataforma y el package NO SHALL exportar código sin consumidores (recuperable de git si una vista futura los retoma).

Todas las queries SHALL recibir el cliente de datos por parámetro (client-injected), de modo que cada plataforma inyecte el suyo (server client en web, client mobile en mobile). En particular, `getMonthCategoryBreakdown(supabase, month)` SHALL netear los reintegros recibidos contra la categoría derivada de su gasto de origen y respetar el invariante "Off-ledger credit cards", reusando la matemática pura de `@grana/money-logic` (`computeCategoryNet`, `buildCategorySlices`); el package NO SHALL duplicar esa matemática.

Ambas apps (web y mobile) SHALL consumir esas queries y tipos desde `@grana/dashboard`. La app web NO SHALL retener copias locales de esos módulos. El `getMonthSubcategoryBreakdown` (drill de subcategorías), usado solo por el desglose completo, PUEDE permanecer fuera del package hasta que el desglose completo aterrice en mobile.

#### Scenario: Web importa queries desde el package

- **WHEN** un componente del dashboard web necesita los saldos del Hero
- **THEN** el componente importa `getDashboardHero` desde `@grana/dashboard`
- **AND** NO importa desde `@/lib/dashboard/queries`

#### Scenario: Mobile importa queries desde el mismo package

- **WHEN** la pantalla del dashboard mobile necesita los saldos del Hero
- **THEN** el componente importa `getDashboardHero` desde `@grana/dashboard`
- **AND** la build de Metro resuelve el módulo sin errores

#### Scenario: El package no rompe la build de mobile por dependencias DOM

- **WHEN** se ejecuta `pnpm --filter mobile typecheck` y un build de Metro tras agregar un import desde `@grana/dashboard`
- **THEN** ningún archivo del package referencia APIs del DOM ni de Node específicas
- **AND** la build no reporta `Unable to resolve module` ni errores de tipo

#### Scenario: El package no exporta las queries retiradas

- **WHEN** se inspecciona `packages/dashboard/src/index.ts`
- **THEN** NO exporta `getUpcomingFortnight`, `hasUserMovements`, `buildUpcomingFortnight` ni tipos `Upcoming*`
- **AND** `pnpm --filter web typecheck` y `pnpm --filter mobile typecheck` pasan (ningún consumidor los importaba)

#### Scenario: El breakdown por categoría se consume compartido desde ambas plataformas

- **WHEN** "En qué se fue" necesita el breakdown del mes (web o mobile)
- **THEN** obtiene los datos vía `getMonthCategoryBreakdown(supabase, month)` desde `@grana/dashboard`
- **AND** ambas plataformas obtienen el mismo neto por categoría ante los mismos datos

---

### Requirement: Los componentes del dashboard mobile siguen la convención de naming espejo del web

Los componentes del dashboard SHALL llamarse igual que sus pares web a nivel de export PascalCase, sobre la composición vigente que fija el requisito «El dashboard es la landing universal y suma el desglose por categoría»: `BalanceCard` + `BalanceCardSkeleton`, `SpentCard` + `SpentCardSkeleton` + `SpentTile`, `CommittedSection` + `CommittedSkeleton` + `CommittedBody` + `CommittedRow`, `SpendingOverviewContainer` + `CategorySpendingOverview` + `CategorySpendingOverviewSkeleton`, `SharedStrip`, más el chrome compartido `DashboardHeader`, `MonthNavigator`, `MaskedAmount`, `MaskedAmountDisplay`, `EyeMaskToggle`, `EyeMaskProvider`, `useEyeMask`, `DashboardMonthProvider`, `useDashboardMonth`. Las props públicas SHALL coincidir cuando es técnicamente posible.

Los componentes de composiciones anteriores NO existen en ninguna plataforma: `UpcomingFortnightSection`, `WelcomeFirstMoveCard`, `CategoryTeaser`, `MonthBalanceChart`, y —dados de baja por `redesign-dashboard-home-v2`— `HeroSection`, `AccountsCard`, `MonthBalanceSection`, `SpentThisMonthSection`, `SpendingSection`, `SpendingDonut` con sus skeletons `HeroSkeleton`, `AccountsCardSkeleton`, `MonthBalanceSkeleton` y `SpendingSkeleton`. La tira "Compartido" SÍ tiene par mobile (`SharedStrip`): el módulo `shared` nativo ya existe y el rediseño la llevó a las dos plataformas.

Cada componente mobile SHALL usar las primitivas idiomáticas de RN/Expo (`View`, `Text`, `Pressable`, `react-native-svg`, `lucide-react-native`, `useRouter` de `expo-router`, NativeWind classes) en vez de las primitivas del DOM. Los skeletons mobile SHALL componer el primitivo `SkeletonBlock` (de `apps/mobile/components/ui/`) en vez de re-implementar la animación pulse en cada caso. NO se exige que el código se comparta entre plataformas; solo el contrato semántico de naming y comportamiento.

`SectionFallback` ya NO forma parte del set de componentes espejados del **dashboard** — los containers del dashboard (web y mobile) no lo importan, ni para loading ni para error states. El archivo en sí permanece en ambas plataformas (`apps/web/components/ui/section-fallback.tsx`, `apps/mobile/components/dashboard/SectionFallback.tsx`) porque sigue siendo utility compartida por otras rutas (`accounts`, `cards`); su migración eventual a skeletons queda fuera del scope de este change.

#### Scenario: Mismo nombre de componente entre web y mobile

- **WHEN** se inspecciona la lista de componentes del dashboard web y mobile
- **THEN** los componentes exportan el mismo nombre PascalCase en ambas plataformas
- **AND** la única diferencia entre versiones es la implementación interna (primitivas, layout específico de pantalla)

#### Scenario: Los componentes nuevos del rediseño existen en mobile

- **WHEN** se inspecciona `apps/mobile/components/dashboard/`
- **THEN** existen `CommittedSection`, `CommittedSkeleton` y `SpendingOverviewContainer`
- **AND** exportan el mismo nombre PascalCase que sus pares web (donde el par existe)

#### Scenario: Componente mobile usa primitivas RN

- **WHEN** se inspecciona `apps/mobile/components/dashboard/BalanceCard.tsx`
- **THEN** el componente usa `View`/`Text`/`Pressable` y NO usa elementos del DOM como `div`, `span`, ni `<Link>` de Next
- **AND** la navegación usa `useRouter()` de `expo-router`

#### Scenario: Skeletons mobile componen el primitivo `SkeletonBlock`

- **WHEN** se inspecciona cualquiera de los skeletons mobile del dashboard
- **THEN** los bloques pulsantes se renderizan vía `<SkeletonBlock className="…"/>` importado de `apps/mobile/components/ui/SkeletonBlock`
- **AND** ningún skeleton mobile usa `Animated.View` ni `useSharedValue` directamente (la animación está encapsulada en el primitivo)

#### Scenario: Los componentes del diseño viejo no existen en ninguna plataforma

- **WHEN** se busca `UpcomingFortnightSection`, `WelcomeFirstMoveCard`, `CategoryTeaser` o `MonthBalanceChart` en `apps/web` y `apps/mobile`
- **THEN** ningún archivo los define ni los importa

### Requirement: El dashboard nativo pinta el header y la status bar con el navy de marca (mobile)

En la app nativa, el header del dashboard (que contiene el saludo y el `eye toggle`) y la status bar SHALL pintarse con el navy de marca (`--navy` / `#0B1A2B`) leído desde el mirror de tokens, sin hex hardcodeado, y la status bar SHALL usar estilo `light`. El header navy SHALL respetar el safe-area top del dispositivo.

#### Scenario: Header navy con status bar light

- **WHEN** un usuario abre el dashboard en la app nativa
- **THEN** el header del dashboard se pinta con el navy de marca
- **AND** la status bar usa estilo light (íconos/hora en claro)
- **AND** el header respeta el safe-area top

#### Scenario: El color navy no está hardcodeado

- **WHEN** un desarrollador inspecciona el componente del header nativo
- **THEN** el color proviene del mirror de tokens, no de un literal hex

---

### Requirement: La pantalla `(app)/dashboard` mobile renderiza las secciones del dashboard con tolerancia a fallas parciales

La pantalla nativa SHALL renderizar los **mismos bloques** que la web —los que fija el requisito «El dashboard es la landing universal y suma el desglose por categoría»—, en el mismo orden, en una sola columna, tomando el diseño mobile del handoff como referencia. Cada bloque SHALL tolerar la falla de su propia lectura sin tumbar la pantalla.

Los componentes nativos SHALL mantener la convención de naming espejo respecto de los de web. Los controles interactivos —las cabeceras de los grupos desplegables y la tira Compartido— SHALL tener un área táctil de al menos 44px.

#### Scenario: La app nativa muestra la misma composición

- **WHEN** el usuario abre el dashboard en la app nativa
- **THEN** ve los mismos bloques que en web, en el mismo orden, apilados
- **AND** incluye la tira Compartido cuando hay actividad

#### Scenario: Área táctil de los desplegables en mobile

- **WHEN** el usuario toca la cabecera de un grupo de compromisos en la app nativa
- **THEN** el área activa es de al menos 44px
- **AND** el grupo alterna su estado sin afectar al otro

### Requirement: Las secciones del dashboard renderizan su estado de carga como skeleton shape-matched

Cada bloque del dashboard que tiene estado de carga propio SHALL renderizar durante ese estado un **skeleton shell shape-matched**: una composición de bloques rectangulares con animación pulse que respeta la forma final del contenido —mismos radios, misma altura aproximada, misma cantidad de bloques— para que la pantalla no salte al resolverse.

Un bloque que falla SHALL degradar sin arrastrar al resto de la pantalla: el error queda contenido en su bloque.

NO SHALL usarse como visual de carga: un spinner centrado, un mensaje textual ("Cargando…"), el **estado vacío** de la sección, ni sus **montos en cero**. Los dos últimos son la falla más grave de las cuatro, porque no son placeholders neutros sino afirmaciones: mientras la lectura no resolvió, "Sin gastos este mes" y "$ 0" le dicen al usuario algo que la app todavía no sabe, y que muchas veces es falso.

**Composición.** Los bloques del dashboard resuelven su carga de tres maneras distintas, y la diferencia no es estilística. Todo bloque del dashboard SHALL estar nombrado en exactamente una de ellas; uno que se sume a la composición SHALL sumarse acá, y este requisito NO SHALL fijar cuántos bloques hay:

1. **"Saldo disponible total"** SHALL cargar con **un solo skeleton para la card completa** —zona oscura, "Dónde está" y "Resumen del mes"—, aun cuando sus zonas se alimentan de dos lecturas distintas (el saldo y el resumen mensual). Al compartir card, un skeleton por zona la haría armarse a saltos delante del usuario. Es también la excepción a la regla de encabezado del punto 2: en esta card el rótulo y el importe SON el contenido, no chrome alrededor de él.
2. **"Cuánto gastaste"**, **"Compromisos del próximo mes"** y **«¿En qué se fue?»** SHALL conservar su **encabezado real desde el primer paint** y skeletonear únicamente el cuerpo. El encabezado no depende de la lectura, y esconderlo hace que la card aparezca de la nada en vez de llenarse. Es la misma regla que el spec `route-loading-and-errors` fija para el chrome de ruta, un nivel más abajo. Qué es encabezado en cada card:
   - "Cuánto gastaste" y "Compromisos del próximo mes": título, subtítulo de mes donde exista, y el link de la card.
   - «¿En qué se fue?»: el título, la bajada y las pestañas Egresos / Ingresos, **según el modo que la card tiene elegido** —en Egresos, «En qué se fue» y «Gastos del mes» con Egresos marcado; en Ingresos, «De dónde vino» y su bajada con Ingresos marcado—. Las pestañas SHALL verse atenuadas y NO SHALL responder al toque hasta que la lectura resuelva, igual en web y en nativo: así se distinguen de las que ya funcionan. El toggle ARS | USD NO forma parte del encabezado de carga: su presencia depende de una lectura (si el usuario usa dólares), y dibujarlo antes de saberlo prometería un control que puede no existir. Dona y ranking son el cuerpo.
3. **"Compartido"** NO SHALL renderizar skeleton. Es un bloque condicional: existe solo si el usuario está en un Hogar de dos miembros con neto sin saldar, que es la minoría de los casos. Su estado de carga SHALL ser no ocupar espacio (`fallback={null}` en web, retorno `null` en nativo). Un skeleton ahí prometería un bloque que en general nunca aparece, y al resolverse en "no hay nada que mostrar" haría saltar el layout hacia arriba.

**Naming y archivos.** Cada bloque con loading state SHALL tener un componente con el sufijo `Skeleton`:

- web: `BalanceCardSkeleton`, `SpentCardSkeleton`, `CommittedSkeleton` en `apps/web/app/(app)/dashboard/_components/`, y `CategorySpendingOverviewSkeleton` junto al container de «¿En qué se fue?» en esa misma carpeta
- mobile: `BalanceCardSkeleton`, `SpentCardSkeleton`, `CommittedSkeleton`, `CategorySpendingOverviewSkeleton` en `apps/mobile/components/dashboard/`

Los skeletons de la composición anterior (`MonthBalanceSkeleton`, `SpendingSkeleton`, `AccountsCardSkeleton`, y el `HeroSkeleton` nativo que cubría solo el importe del hero) SHALL darse de baja junto con las secciones que anticipaban. NO SHALL reusarse el skeleton de un bloque como stand-in de otro: una forma equivocada es peor que ninguna, porque compromete un layout que después no se cumple.

**Tecnología por plataforma.**

- **Web** SHALL implementar los bloques con `<div className="bg-muted animate-pulse rounded-…">` inline, siguiendo el patrón ya establecido. NO SHALL introducirse un componente `<Skeleton/>` wrapper. Los bloques que se resuelven en el servidor cargan detrás de su propio `<Suspense>`; «¿En qué se fue?» se resuelve en el cliente (su modo y su moneda son estado de la card) y SHALL mostrar su skeleton mientras su lectura no resolvió. La carga de ruta (`dashboard/loading.tsx`) SHALL incluir el skeleton de cada bloque que tiene uno, en el mismo orden que la composición.
- **Mobile** SHALL componer el primitivo `SkeletonBlock` de `apps/mobile/components/ui/` (encapsula la animación pulse sobre `react-native-reanimated` y respeta `useReducedMotion()`: con `prefers-reduced-motion` el bloque mantiene una opacidad estática ~0.7 sin animación).

**Shape source.** Los tamaños y disposición de los bloques SHALL derivarse del render real de cada bloque en su estado con datos (no de design refs externos). Cada elemento visible del contenido real SHALL tener un bloque skeleton correspondiente.

**Navegación de mes.** Cuando el selector cambia de mes, los bloques mensuales SHALL volver a su skeleton de cuerpo manteniendo el encabezado (ver el requirement del selector de mes) y NO SHALL renderizar ceros ni el estado vacío mientras el nuevo fetch resuelve. Aplica también a la card de saldo, cuyas dos zonas siguen al mes seleccionado, y a «¿En qué se fue?», que además vuelve a su skeleton de cuerpo cuando la persona cambia de modo y el modo nuevo todavía no cargó.

**Accesibilidad.** El nodo raíz de cada skeleton SHALL declarar:

- web: `aria-busy="true"` y `aria-label` derivado de la key de la sección.
- mobile: `accessibilityState={{ busy: true }}` y `accessibilityLabel` derivado de la misma key.

Los bloques internos NO SHALL declarar atributos de accesibilidad (heredan al wrapper, son decorativos).

**Reuso de i18n.** Las keys SHALL ser `dashboard.hero_loading` (saldo), `dashboard.spent.loading` ("Cuánto gastaste"), `dashboard.committed.loading` (Compromisos) y `transactions.spending.loading` («¿En qué se fue?»), reusadas en ambas plataformas. NO SHALL escribirse el label a mano en el componente ni reusarse un mensaje genérico para todos los bloques. `dashboard.spending.loading` SHALL darse de baja junto con el skeleton de la dona si ningún otro módulo la consume.

**Color del bloque.** Web SHALL usar el token `bg-muted`; sobre la zona navy, bloques blancos translúcidos. Mobile SHALL usar el token semánticamente equivalente del theme mobile. NO SHALL introducirse un token de skeleton nuevo.

#### Scenario: Carga inicial del dashboard

- **WHEN** el usuario abre el dashboard y los datos todavía no resolvieron
- **THEN** cada bloque muestra un skeleton con la forma de su contenido final
- **AND** la card de saldo muestra un único skeleton para toda la card, no uno por zona
- **AND** la tira Compartido no ocupa espacio ni dibuja skeleton

#### Scenario: El encabezado de la card permanece visible mientras carga

- **WHEN** "Cuánto gastaste" o "Compromisos del próximo mes" están cargando, en web o en nativo
- **THEN** el título de la card, su subtítulo de mes cuando lo tiene y su link ("Ver detalle" / "Ver todos") se ven desde el primer paint
- **AND** el skeleton ocupa únicamente el cuerpo de la card, dentro del borde y el padding definitivos

#### Scenario: «¿En qué se fue?» muestra su encabezado mientras carga

- **WHEN** «¿En qué se fue?» está cargando, en web o en nativo
- **THEN** se ven el título «En qué se fue», la bajada «Gastos del mes» y las pestañas Egresos / Ingresos con Egresos marcado
- **AND** las pestañas se ven atenuadas y tocarlas no hace nada hasta que la lectura resuelve
- **AND** la dona y las filas del ranking son skeleton
- **AND** el toggle ARS | USD no se dibuja

#### Scenario: El encabezado de carga sigue el modo elegido

- **WHEN** la persona pasa «¿En qué se fue?» a Ingresos y los ingresos del mes todavía no cargaron
- **THEN** la card muestra «De dónde vino», su bajada y la pestaña Ingresos marcada
- **AND** la dona y el ranking vuelven a skeleton hasta que la lectura resuelve

#### Scenario: Ningún bloque usa su estado vacío como placeholder de carga

- **WHEN** la lectura que alimenta un bloque todavía no resolvió
- **THEN** el bloque muestra su skeleton
- **AND** NO muestra su copy de vacío ("Sin gastos este mes.", "No tenés nada por pagar por ahora.") ni importes en cero
- **AND** el estado vacío aparece únicamente cuando la lectura resolvió y devolvió efectivamente cero

#### Scenario: Cambiar de mes no muestra ceros

- **WHEN** el usuario navega a un mes cuyos datos no están cargados
- **THEN** los bloques mensuales vuelven a su skeleton de cuerpo con el encabezado visible
- **AND** ningún importe se muestra en cero mientras el fetch resuelve

#### Scenario: Falla la lectura de compromisos

- **WHEN** la lectura que alimenta "Compromisos del próximo mes" falla
- **THEN** esa card muestra su estado de error
- **AND** el saldo, "Cuánto gastaste", «¿En qué se fue?» y la tira Compartido siguen renderizando sus datos

#### Scenario: Web usa el skeleton como Suspense fallback

- **WHEN** se inspecciona `apps/web/app/(app)/dashboard/_components/dashboard-content.tsx`
- **THEN** cada bloque que se resuelve en el servidor y tiene loading state está envuelto en su propio `<Suspense>` con su skeleton respectivo como `fallback`
- **AND** NO se usa `<SectionFallback message=…/>` como fallback de esos `<Suspense>`

#### Scenario: La carga de ruta web incluye todos los bloques con skeleton

- **WHEN** se inspecciona `apps/web/app/(app)/dashboard/loading.tsx`
- **THEN** renderiza el skeleton de cada bloque que tiene uno —saldo, "Cuánto gastaste", Compromisos y «¿En qué se fue?»— en el orden de la composición
- **AND** no reusa el skeleton de un bloque para otro

#### Scenario: El skeleton respeta `prefers-reduced-motion` (mobile)

- **WHEN** un usuario tiene activado "Reduce Motion" en el SO y carga el dashboard mobile
- **THEN** los bloques `SkeletonBlock` se renderizan con una opacidad estática (~0.7) sin animación de pulse
- **AND** el `accessibilityState.busy` sigue declarado

#### Scenario: Cada skeleton es accesible para lectores de pantalla

- **WHEN** un usuario con lector de pantalla aterriza en el dashboard mientras un bloque está en loading
- **THEN** el lector anuncia el label localizado de ese bloque
- **AND** los bloques individuales del skeleton no son leídos uno por uno

---

### Requirement: Cada sección del dashboard rotula la pregunta que ayuda a responder
Cada bloque del dashboard SHALL llevar un título que nombre la pregunta que responde, en el lenguaje del usuario y no en el del dominio: "Saldo disponible total" y "Dónde está" para cuánto tengo y dónde, "Resumen del mes" para qué pasó este mes, "Cuánto gastaste" para cuánto gasté y cuánto debo todavía, "¿En qué se fue?" para en qué categorías se me fue, "Compromisos del próximo mes" para qué se viene, y "Compartido" para cómo estoy con el hogar.

El título de la card de compromisos SHALL depender de la posición del navegador, en tres estados y no dos. Con `lens: 'live'` SHALL seguir siendo "Compromisos del próximo mes": es un pronóstico. Con `lens: 'snapshot'` y `windowElapsed: false` SHALL **nombrar la ventana** ("Compromisos de septiembre") y NO SHALL afirmar qué sabía el usuario al corte; la bajada SHALL declarar el punto de observación ("Al cierre de agosto"), que es lo que distingue esa posición. Con `windowElapsed: true` SHALL rotular lo que hubo que pagar en esa ventana, porque ya no anticipa nada y ahí la afirmación de registro sí es la correcta.

**El título de la posición intermedia NO SHALL prometer previsión**, y la razón es estructural, no estética: una ventana bajo lente `snapshot` es un registro reconstruido, así que una regla creada DESPUÉS del corte alimenta esa lectura. Medido sobre datos reales durante la verificación de este change: en una cuenta, **el 77% del monto de gastos fijos de esa posición provenía de dos reglas nacidas el día siguiente al corte** — la card habría afirmado que el usuario tenía $2,18M por delante cuando a esa fecha conocía $9.311. El número es correcto como registro; la afirmación de conocimiento no lo es. Los títulos SHALL salir del catálogo i18n, sin string hardcodeado, y ninguna plataforma SHALL derivar el mes del rótulo de su propio reloj.

Los rótulos de los tres tiles de "Cuánto gastaste" SHALL ser verbos en pasado dirigidos al usuario (Gastaste / Pagaste / Te queda por pagar), y cada uno SHALL ir acompañado de un sub-bloque que desambigüe qué mide, porque los tres son montos de gasto y sin esa aclaración se confunden entre sí.

#### Scenario: Los tres tiles se distinguen entre sí

- **WHEN** el usuario lee la card "Cuánto gastaste"
- **THEN** cada tile aclara en su sub-bloque qué mide su monto
- **AND** queda explícito que "Te queda por pagar" es lo financiado con tarjeta

#### Scenario: El título de compromisos cambia con la posición del navegador

- **WHEN** el usuario está en el mes actual
- **THEN** la card se titula "Compromisos del próximo mes" y la bajada nombra el mes de la ventana
- **WHEN** el usuario navega al mes anterior, cuya ventana todavía transcurre
- **THEN** el título nombra la ventana ("Compromisos de septiembre")
- **AND** la bajada declara el corte ("Al cierre de agosto"), sin afirmar qué sabía el usuario ese día
- **WHEN** el usuario navega a un mes cuya ventana ya terminó
- **THEN** el título nombra lo que hubo que pagar en esa ventana

### Requirement: Los montos del dashboard se muestran por moneda y la línea USD aparece solo si el valor es distinto de cero

Toda métrica monetaria del dashboard SHALL exponer su valor en ARS y su valor en USD como **cantidades independientes**, cada una derivada de los movimientos de su propia moneda. El dashboard SHALL NOT sumar ARS con USD ni convertir entre monedas, y NO SHALL depender de ningún tipo de cambio global: el FX del sistema vive por transacción (`transactions.fx_rate_to_ars`) y no existe una cotización de cuenta.

El valor ARS SHALL renderizarse siempre como titular de la métrica. El valor USD SHALL renderizarse como línea subordinada **únicamente cuando hay actividad en dólares**; si no la hay, la línea USD NO SHALL ocupar espacio. Un usuario sin actividad en dólares SHALL ver la pantalla como monomoneda, sin líneas vacías ni ceros decorativos.

Esa decisión SHALL tomarse **por bloque de montos pares**, no monto por monto. En un bloque de montos que el usuario compara entre sí —los tres del "Resumen del mes", los tres tiles de "Cuánto gastaste"— basta con que **uno** tenga valor en dólares para que **todos** rendericen su línea USD, aunque a alguno le toque cero. Ocultarla solo donde el valor es cero deja una columna más alta que sus vecinas y rompe la comparación, que es justamente para lo que están puestas una al lado de la otra.

Los porcentajes derivados —el reparto de cuentas de "Dónde está", la barra apilada de Compromisos y el ritmo— SHALL calcularse **dentro de una misma moneda**, nunca sobre un total mezclado.

#### Scenario: Usuario sin movimientos en dólares

- **WHEN** un usuario cuyo saldo y movimientos del mes son íntegramente en ARS abre el dashboard
- **THEN** cada métrica muestra únicamente su monto en ARS
- **AND** ninguna sección renderiza una línea USD en cero

#### Scenario: Usuario con actividad en ambas monedas

- **WHEN** un usuario tiene saldo en ARS y saldo en USD
- **THEN** el saldo disponible muestra el total ARS como titular y el total USD como línea subordinada
- **AND** los dos montos son saldos reales de su moneda, no uno la conversión del otro

#### Scenario: Un bloque con dólares en un solo monto

- **WHEN** en el "Resumen del mes" solo "Tenías" tiene valor en dólares y los dos flujos están en cero
- **THEN** las tres columnas renderizan su línea USD, las dos en cero incluidas
- **AND** las tres quedan a la misma altura y se pueden comparar de un vistazo

#### Scenario: Los porcentajes no cruzan monedas

- **WHEN** el bloque "Dónde está" calcula el porcentaje de una cuenta en USD
- **THEN** el denominador es el total en USD del usuario
- **AND** el total en ARS no participa del cálculo

---

### Requirement: La tira "Compartido" muestra el neto del Hogar en web y en mobile cuando hay actividad

El dashboard SHALL renderizar al pie una tira "Compartido" —una sola línea clickeable que navega al módulo Compartido— **en ambas plataformas**. La tira SHALL mostrar el ícono, el nombre del Hogar y el saldo neto en una sola dirección: "Te deben" en verde cuando el saldo favorece al usuario, "Debés" en terracota cuando va en contra. Con lugar de sobra SHALL agregar los avatares apilados del grupo y nombrar al otro miembro en la bajada.

En pantallas angostas la tira SHALL mantenerse en **una sola fila**, y SHALL ganarse ese lugar soltando justamente esos dos agregados. El nombre del propio Hogar ya dice de quién es esa plata, y las iniciales lo dicen por tercera vez justo donde menos lugar hay para decirlo una. El bloque de identidad SHALL ser el que se achica; el monto NO SHALL ser nunca el que cede.

En el viewport angosto la dirección ("Te deben" / "Debés") NO SHALL ir delante del número sino **debajo de él**, en la bajada. "Te deben $ 225.450" en una línea se lleva más de la mitad del ancho útil de la fila y deja al bloque de identidad sin lugar ni para su propio título. En ese mismo viewport, la bajada del monto SHALL decir la dirección en lugar de "Saldo a tu favor" / "Saldo en contra": son el mismo hecho dicho dos veces, y sobrevive el que además reemplaza lo que la línea del monto soltó.

Todo nodo de texto del bloque de identidad SHALL estar truncado a una línea. Ese bloque puede achicarse por debajo de su contenido —es lo que mantiene entero al monto—, y un hijo sin truncado se derrama fuera de la caja que le tocó y **se pinta encima del monto** en lugar de ser recortado por ella.

La tira SHALL renderizarse **únicamente cuando hay actividad compartida**. Sin actividad, NO SHALL renderizarse ni dejar espacio reservado.

#### Scenario: Hogar con saldo a favor del usuario

- **WHEN** el hogar tiene actividad y el neto favorece al usuario
- **THEN** la tira muestra "Te deben" con el monto en verde
- **AND** se renderiza tanto en web como en la app nativa

#### Scenario: La tira entra en una fila en mobile sin superponer texto

- **WHEN** el usuario abre el dashboard en un viewport angosto y el hogar tiene un neto a su favor
- **THEN** la tira ocupa una sola fila: identidad a la izquierda, monto a la derecha con la dirección debajo
- **AND** el título "Compartido" y el monto no se superponen a ningún ancho: si falta lugar, el que trunca es el bloque de identidad

#### Scenario: Usuario sin actividad compartida

- **WHEN** el usuario no tiene ningún hogar con actividad
- **THEN** la tira no se renderiza en ninguna plataforma
- **AND** el dashboard no deja un hueco al pie

### Requirement: El dashboard es la landing universal y suma el desglose por categoría
El sistema SHALL renderizar la pantalla principal de la app en la ruta `/dashboard` bajo el grupo `(app)`, tanto en web como en mobile. La pantalla SHALL ser la única landing tras tres flujos: login exitoso, signup confirmado con onboarding ya completado, y completar el onboarding.

Ambas plataformas SHALL renderizar la misma composición en **cinco bloques**, en orden fijo:

1. **"Saldo disponible total"** — una sola card de dos zonas: zona oscura con el saldo disponible, la fila USD y el bloque "Dónde está"; zona clara con "Resumen del mes".
2. **"Cuánto gastaste"** — los tres tiles (Gastaste / Pagaste / Te queda por pagar) y la tira de ritmo.
3. **"Compromisos del próximo mes"** — el total comprometido con su barra apilada y los dos grupos desplegables.
4. **"¿En qué se fue?"** — el desglose de gastos del mes por categoría (dona, ranking, créditos y toggles), normado por `spending-by-category`.
5. **"Compartido"** — la tira con el neto del Hogar, condicional a que haya actividad.

El dashboard es la **superficie única** del desglose por categoría: Actividad ya no lo muestra. El dashboard NO SHALL renderizar la sección "Lo que viene" ni la card de bienvenida `WelcomeFirstMoveCard`.

La sección Tarjetas NO forma parte del dashboard en ninguna plataforma; el resumen de tarjetas vive en `/cards` (web) y se navega desde el `AppMenu` → `/cards` (nativo).

#### Scenario: Usuario aterriza en dashboard tras completar el onboarding

- **WHEN** un usuario completa el flujo de onboarding
- **THEN** el sistema lo redirige a `/dashboard`
- **AND** la pantalla renderiza los cinco bloques en orden fijo
- **AND** NO renderiza "Lo que viene" ni la card de bienvenida

#### Scenario: El desglose por categoría vive en el dashboard

- **WHEN** el usuario quiere ver en qué categorías se fue el gasto del mes
- **THEN** lo encuentra en la card "¿En qué se fue?" del dashboard, después de "Compromisos"
- **AND** Actividad no muestra esa lectura

### Requirement: El dashboard es read-only y sus atajos llevan a cada módulo con su contexto
El dashboard SHALL NOT exponer formularios, botones de creación, edición, eliminación, archivado ni confirmación de movimientos pendientes. Toda interacción que requiera modificar datos SHALL ocurrir en el módulo correspondiente (Cuentas, Tarjetas, Actividad). Los elementos visibles en el dashboard PUEDEN ser clickeables como atajos de navegación a esos módulos, pero NO ejecutan mutaciones en sí mismos.

Un atajo a **Actividad** SHALL llevar los filtros que explican lo que la persona tocó (ver el requirement de `transactions` «Actividad abre con los filtros que trae la dirección»), y siempre el **mes elegido en el selector**: llegar a Actividad parado en el mes actual cuando el dashboard mostraba otro rompería la lectura que la persona venía haciendo. El acceso «Ver movimientos» de "Cuánto gastaste" lleva el mes; una categoría de "¿En qué se fue?" lleva lo que norma `spending-by-category`.

#### Scenario: Click en el Hero navega a Cuentas (web)

- **WHEN** el usuario hace click en el importe del Hero "Para gastar"
- **THEN** el sistema navega a `/accounts`

#### Scenario: Click en "Ver todas" de "Dónde está" navega a Cuentas (web)

- **WHEN** el usuario hace click en el link "Ver todas" de la card "Dónde está"
- **THEN** el sistema navega a `/accounts`
- **AND** NO dispara ninguna mutación

#### Scenario: Click en una categoría de "¿En qué se fue?" navega a Actividad filtrada (web)

- **WHEN** el usuario, parado en octubre, hace click en «Comida» en la card "¿En qué se fue?"
- **THEN** el sistema navega a `/activity` con octubre, «Comida» y la moneda visualizada ya filtrados
- **AND** NO dispara ninguna mutación

#### Scenario: "Cuánto gastaste" lleva el mes elegido

- **WHEN** el usuario, parado en octubre, toca el acceso a los movimientos de "Cuánto gastaste"
- **THEN** Actividad abre en octubre, no en el mes actual

#### Scenario: Toque en el Hero navega a Cuentas (mobile)

- **WHEN** el usuario toca el Hero "Para gastar · hoy" en la app nativa
- **THEN** la app navega con `useRouter().push('/accounts')` a la pantalla de cuentas
- **AND** NO dispara ninguna mutación

#### Scenario: Toque en una categoría de "¿En qué se fue?" navega a Actividad filtrada (mobile)

- **WHEN** el usuario toca una categoría de "¿En qué se fue?" en la app nativa
- **THEN** la app navega a Actividad con el mes, la categoría y la moneda de la card ya filtrados
- **AND** NO dispara ninguna mutación
