## MODIFIED Requirements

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

### Requirement: El selector de mes del dashboard gobierna las secciones mensuales

El dashboard SHALL exponer un selector de mes cuyo estado vive en un context client-side compartido (`DashboardMonthProvider` en web; su espejo nativo en mobile), inicializado en el mes actual derivado de `getTodayAR()`. Su **superficie es la línea de la fecha del header**, idéntica en las dos plataformas: la línea nombra el mes seleccionado y, al activarse, abre la hoja de meses (ver el requirement de la hoja). El dashboard NO SHALL renderizar el pill `‹ Mes Año ›` (`MonthNavigator`) en su header; ese componente sigue existiendo y en uso en la ruta Movimientos, que no cambia.

El selector NO SHALL ocupar alto propio: ni una fila full-width —que costaba ~44px de la pantalla donde el alto es el recurso escaso, y que la app nativa ya tuvo y descartó— ni un pill al lado de la fecha, que le robaba el ancho a una línea que necesita todo el suyo.

Cambiar el mes seleccionado SHALL actualizar **en simultáneo la card de saldo completa** —el saldo, el desglose "Dónde está" y "Resumen del mes"—, la card **"Cuánto gastaste"** y la card **"Compromisos del próximo mes"**. El saldo deja de ser "de hoy": se corta al último día del mes seleccionado. Es lo que permite que los tres montos del resumen cierren contra él; dejar el saldo de hoy encima de los flujos de otro mes rompía la única verificación que la card ofrece al usuario.

La card de compromisos SHALL seguir al selector con un **desfasaje de un mes**: parado en el mes M, muestra los compromisos del mes **M+1** (ver el requirement de la card "Comprometido"). Ese desfasaje NO es una inconsistencia sino la condición para que los dos montos de la pantalla sean comparables: el saldo corta el último día de M y la ventana de compromisos abre el 1º de M+1, de modo que en **toda** posición del selector las dos lecturas son **disjuntas y contiguas** —sin solape y sin hueco—. Una ventana que cubriera el mismo mes M contaría compromisos cuyo pago ya salió del saldo que la card de arriba muestra.

La tira "Compartido" NO SHALL seguir al selector: muestra el neto vigente del hogar.

La navegación de mes NO SHALL modificar la URL/ruta ni provocar una navegación; el mes seleccionado NO se persiste (al re-montar, abre en el mes actual; en nativo, salir del tab y volver resetea al mes actual vía remount de su propio provider — el eye toggle ya NO comparte ese mecanismo, porque su estado persiste). El rango alcanzable SHALL ser **hasta 12 meses hacia atrás y ninguno hacia el futuro** — en consecuencia la ventana de compromisos nunca se proyecta más allá de "mes actual + 1", que es el mismo horizonte que la card ya tenía. Cada sección mensual SHALL obtener los datos del mes no-actual client-side (web: TanStack sobre el cliente del browser; nativo: su hook TanStack existente) mostrando su propio estado de carga in-card; en web el mes actual llega server-rendered como initial data.

#### Scenario: Cambiar el mes mueve la card de saldo entera

- **WHEN** el usuario en agosto 2026 elige julio 2026 desde la hoja de meses
- **THEN** el saldo, "Dónde está", "Resumen del mes" y "Cuánto gastaste" muestran julio 2026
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
---
