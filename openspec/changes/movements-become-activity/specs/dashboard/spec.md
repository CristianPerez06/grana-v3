## ADDED Requirements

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

## MODIFIED Requirements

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

### Requirement: El selector de mes del dashboard gobierna las secciones mensuales
El dashboard SHALL exponer un selector de mes cuyo estado vive en un context client-side compartido (`DashboardMonthProvider` en web; su espejo nativo en mobile), inicializado en el mes actual derivado de `getTodayAR()`. Su **superficie es la línea de la fecha del header**, idéntica en las dos plataformas: la línea nombra el mes seleccionado y, al activarse, abre la hoja de meses (ver el requirement de la hoja). El dashboard NO SHALL renderizar el pill `‹ Mes Año ›` (`MonthNavigator`) en su header; ese componente sigue existiendo y en uso en Actividad, arriba de su lista.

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

## REMOVED Requirements

### Requirement: La pantalla dashboard es la landing universal post-login y post-onboarding

**Reason**: El desglose por categoría se muda al dashboard: el escenario que prohibía duplicarlo ahí deja de valer.
**Migration**: Ver «El dashboard es la landing universal y suma el desglose por categoría».

### Requirement: La pantalla dashboard es read-only

**Reason**: Los atajos a Movimientos pasan a llevar a Actividad con filtros, en vez de a la lista en blanco.
**Migration**: Ver «El dashboard es read-only y sus atajos llevan a cada módulo con su contexto».
