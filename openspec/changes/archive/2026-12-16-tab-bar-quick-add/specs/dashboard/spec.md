## MODIFIED Requirements

### Requirement: El header del dashboard saluda al usuario y muestra la fecha de hoy

El header del dashboard SHALL mostrar un saludo `Hola, {name}` usando el nombre del perfil (key `dashboard.welcome`), con fallback a `dashboard.welcome_anon` ("Hola") cuando el perfil no tiene nombre. El saludo NO SHALL llevar punto final: lo que cierra la frase es el nombre de la persona, y un punto detrás lo hacía leer como un dato pegado desde el perfil en vez de como el saludo que es. El header SHALL mostrar la fecha del día calculada desde la zona horaria financiera del usuario vía `getTodayAR()`; NO SHALL usar `new Date()` directo del navegador/servidor. El botón "Nuevo movimiento" vive en este header **solo en desktop-web** (viewport `≥sm`) — en mobile-web el acceso primario para registrar es el «+» de la barra inferior (spec `movement-form`) y NO se renderiza en el header. En desktop el saludo es el título grande del header; en la app nativa el saludo se pinta dentro del header navy.

El header SHALL llevar el **botón «Por revisar»** (spec `recurring-occurrences`) —en desktop-web a la izquierda de "Nuevo movimiento", en mobile a la derecha del saludo— sin depender de la query del perfil; el contenido NO SHALL anunciar lo pendiente.

El header SHALL contener **exactamente dos piezas de contenido**: el saludo y la línea de la fecha, una por fila. NO SHALL alojar el `eye toggle` ni el navegador mensual, que viven en la card de saldo y en la propia línea de la fecha respectivamente (ver sus requirements). El header es identidad de página —quién sos y qué día es—; un control de alcance metido ahí competía por ancho con el nombre de la persona y prometía gobernar cosas que no gobierna.

**La línea de la fecha ES el selector de mes**, no un rótulo pasivo al lado de uno. SHALL ser activable (tap/click, con rol y foco accesibles) y SHALL abrir la hoja de meses. SHALL llevar un indicador visual permanente de que es un control —un caret junto al texto— porque sin él nada distingue una fecha tocable de una fecha impresa. La línea SHALL estar habilitada desde el primer paint: NO SHALL depender de la query del nombre del perfil, que es la única razón por la que los controles del header se renderizaban disabled.

El texto de la línea SHALL reflejar **desde dónde está mirado el dashboard**:

- Parado en el **mes corriente**, SHALL decir la fecha de hoy completa (`Miércoles, 2 de septiembre`), porque el saldo es el de hoy.
- Parado en **cualquier otro mes**, SHALL decir ese mes y su año (`Agosto 2026`), porque el saldo se corta al último día de ese mes.
- Parado fuera del mes corriente, SHALL ofrecer junto a la línea una acción **"Volver a hoy"** que devuelve la selección al mes corriente. NO SHALL renderizarse en el mes corriente.

La línea NO SHALL decir "al cierre de". Eso ya lo dice el rótulo de la card de saldo (ver "El Hero muestra el disponible total bimoneda"), pegado al número que califica; decirlo también acá es el mismo hecho dos veces y, medido, no entra: a 320px la fila queda con 2px de margen, que no es margen.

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

- **WHEN** un usuario web en viewport `≥sm` navega a `/dashboard` y la query del nombre del perfil todavía no resolvió
- **THEN** el header ya está montado con el saludo "Hola" (fallback `dashboard.welcome_anon`)
- **AND** el botón "Nuevo movimiento" está visible pero disabled

#### Scenario: El header se ve antes de que resuelva la query del perfil (mobile-web)

- **WHEN** un usuario web en viewport `<sm` navega a `/dashboard` y la query del nombre del perfil todavía no resolvió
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

### Requirement: El header del dashboard ofrece un acceso primario para registrar un movimiento (web)

En web **desktop** (viewport `≥sm`), el header del dashboard SHALL incluir un botón primario "Nuevo movimiento" (estilo `positive`/emerald) que, al activarse, **abre el drawer de creación de movimiento** sobre el dashboard (invoca `useMovementDrawer().openCreate()`), sin navegación a otra ruta. El label del botón SHALL leerse del catálogo i18n (no hardcodeado). En web **mobile** (viewport `<sm`), el botón NO SHALL renderizarse en el header: el acceso primario en ese viewport es el «+» de la barra inferior definido en la spec `movement-form`. En la app nativa este acceso NO es parte del header del dashboard; el acceso primario es el mismo «+» de la barra inferior.

Mientras el header esté en su estado de carga (ver requirement del saludo) **o el `MovementDrawerProvider` aún no esté disponible** (queries `accounts/categories/household` cargadas por `MovementDrawerLoader` aún pendientes), el botón "Nuevo movimiento" — cuando se renderice en el viewport activo — SHALL renderizarse en estado **disabled**: SHALL aparecer con su tipografía e ícono completos pero sin handler de click activo (sin envolver un `<Link>` ni equivalente navegable) y SHALL no responder a clicks. Cuando el header sale del estado de carga **y** el provider está listo, el botón SHALL pasar a su rendering normal: un `<Button>` que al click invoca `useMovementDrawer().openCreate()`.

#### Scenario: El botón abre el drawer de creación de movimiento (desktop-web)

- **WHEN** un usuario web en viewport `≥sm` toca "Nuevo movimiento" en el header del dashboard una vez habilitado
- **THEN** se abre el drawer de creación de movimiento sobre el dashboard sin navegación
- **AND** el dashboard permanece visible detrás del scrim

#### Scenario: El label del botón es traducible

- **WHEN** un desarrollador inspecciona el botón "Nuevo movimiento"
- **THEN** su label se obtiene del catálogo i18n, sin string hardcodeado

#### Scenario: El botón se renderiza disabled mientras el header carga (desktop-web)

- **WHEN** el header del dashboard está en su estado de carga en viewport `≥sm` (query del nombre sin resolver)
- **THEN** "Nuevo movimiento" se muestra con su label e ícono pero deshabilitado
- **AND** no responde a clicks
- **AND** NO envuelve a un `<Link>` ni invoca el drawer (no es accionable mientras está disabled)

#### Scenario: El botón se renderiza disabled mientras el drawer no está listo (desktop-web)

- **WHEN** el header del dashboard ya cargó su saludo pero el `MovementDrawerProvider` aún no está disponible en viewport `≥sm`
- **THEN** "Nuevo movimiento" se muestra con su label e ícono pero deshabilitado (estado disabled estándar del componente `Button`)
- **AND** no responde a clicks (no abre el drawer ni navega a ninguna URL)
- **AND** cuando el provider resuelve, el botón pasa a habilitado

#### Scenario: El botón no se renderiza en mobile-web

- **WHEN** un usuario web en viewport `<sm` abre `/dashboard`
- **THEN** el header NO contiene el botón "Nuevo movimiento" en ningún estado (loading o habilitado)
- **AND** el acceso primario para registrar un movimiento en ese viewport es el «+» de la barra inferior definido en la spec `movement-form`
