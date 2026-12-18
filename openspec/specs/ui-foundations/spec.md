# ui-foundations Specification

## Purpose

Define la base del design system de Grana, transversal a web y mobile: las tres capas de componentes (primitivos, compartidos de feature, compuestos de página) con su ubicación canónica por plataforma, la resolución de los custom properties de `@grana/ui-tokens` en ambos runtimes, las reglas de composición de los dos primitivos base — `Card` para superficies con shell y `Button` para acciones — que se componen en lugar de re-tipear sus clases inline, y cómo responde lo que se puede tocar y cómo se despegan las superficies del fondo: el cursor, el velo al pasar el mouse o al tocar, el gris de la página y las sombras de tarjetas y botones. Responde la pregunta "¿puedo tipear `rounded-2xl border bg-card` inline, o tengo que componer el primitivo?". No cubre los primitivos de overlay (ver `overlay-primitives`), el componente de encabezado de página (ver `page-header`) ni el carveado del repo (ver `repo-architecture`).

## Requirements

### Requirement: Capas de componentes UI y ubicación de componentes compuestos

Los componentes de UI de Grana SHALL organizarse en tres capas según su reutilización, y cada capa SHALL vivir en una ubicación canónica por plataforma:

1. **Primitivos de UI** — building blocks básicos (`Button`, `Card`, `Input`, `FormField`, `PasswordField`, `MoneyAmountInput`, `Alert`, `Spinner`, `Label`, …). SHALL vivir en `apps/web/components/ui/` y `apps/mobile/components/ui/`, una implementación nativa por plataforma, con el prop type compartido en `@grana/ui-contracts`. En web cada primitivo SHALL tener una story de Storybook; mobile no tiene Storybook y SHALL espejar los primitivos por nombre. Los primitivos de campo (`Input`, `FormField`, `PasswordField`, `MoneyAmountInput`) NO MAY incluir vertical margin propio (`mb-*`, `mt-*`, `my-*`); el ritmo vertical entre campos SHALL ser propiedad del contenedor padre (`flex-col gap-X` o equivalente).
2. **Componentes compuestos** — reutilizables entre rutas pero no lo bastante genéricos para `ui/` (sin Storybook). Se dividen en:
   - **Shells de app/route-group:** SHALL vivir en `apps/<app>/components/layout/` (`AuthShell`, `TabBar`, `AppMenu`). La ubicación coincide entre plataformas.
   - **Compartidos de feature:** compartidos entre rutas de una misma feature. En web SHALL vivir bajo el route group en `apps/web/app/(group)/_components/` (Next.js ignora los directorios con prefijo `_`). En mobile NO MAY colocarse bajo `app/` (Expo Router trata `app/` como rutas) y SHALL vivir en `apps/mobile/components/<feature>/`.
3. **Locales de ruta/pantalla** — de un solo uso, colocados junto a la ruta (`login/login-form.tsx` en web; inline en la pantalla en mobile).

La divergencia de ubicación de los compartidos de feature entre web y mobile es intencional y la fuerza el router; NO viola la política Web↔Mobile (que prohíbe compartir JSX y exige paridad de API por contratos, no rutas de carpeta idénticas).

Como regla de uso derivada: pantallas equivalentes en web y mobile SHALL usar el primitivo equivalente de su plataforma. En particular, un campo de contraseña SHALL usar el primitivo `PasswordField` (con toggle ver/ocultar) en ambas plataformas, NUNCA un input crudo con `secureTextEntry`. El nombre accesible del toggle SHALL salir del catálogo de traducciones por defecto (`common.show_password` / `common.hide_password`), en las dos plataformas: un primitivo NO SHALL traer texto de cara al usuario escrito a mano, ni en inglés ni en español. Un campo de dinero SHALL usar el primitivo `MoneyAmountInput` (sanitización de keystrokes + `inputMode="decimal"` / `keyboardType="decimal-pad"`) en ambas plataformas, NUNCA un `<input type="number">` (web) ni un `TextInput` crudo (mobile).

#### Scenario: Un primitivo nuevo vive en components/ui de ambas apps con story en web

- **WHEN** un colaborador agrega un primitivo de UI nuevo
- **THEN** crea la implementación en `apps/web/components/ui/` (con su `*.stories.tsx`) y en `apps/mobile/components/ui/`
- **AND** define el prop type compartido en `@grana/ui-contracts`

#### Scenario: Un componente compartido entre rutas de una feature se ubica según el router de la plataforma

- **WHEN** un colaborador necesita reutilizar un componente entre varias rutas de una misma feature (no genérico para `ui/`)
- **THEN** en web lo coloca en `apps/web/app/(group)/_components/`
- **AND** en mobile lo coloca en `apps/mobile/components/<feature>/`, no bajo `app/`

#### Scenario: Pantallas equivalentes usan el primitivo equivalente

- **WHEN** una pantalla de auth necesita un campo de contraseña en web y en mobile
- **THEN** ambas plataformas usan el primitivo `PasswordField` (con toggle ver/ocultar)
- **AND** ninguna usa un input crudo con `secureTextEntry`

#### Scenario: El ojito de la contraseña se lee en el idioma de la app

- **WHEN** un lector de pantalla llega al toggle de «Iniciar sesión», «Crear cuenta» o «Nueva contraseña», sin que la pantalla pase un nombre propio
- **THEN** lee «Ver contraseña» u «Ocultar contraseña» con la app en español, y «Show password» o «Hide password» con la app en inglés

#### Scenario: Un campo de dinero usa MoneyAmountInput en ambas plataformas

- **WHEN** una pantalla necesita capturar un monto de dinero (saldo, importe, límite) en web o en mobile
- **THEN** la pantalla usa el primitivo `MoneyAmountInput` de su plataforma, que sanitiza keystrokes a dígitos + un único separador decimal
- **AND** web NO usa `<input type="number">` (riesgo de spinner/wheel/arrows perdiendo centavos por aritmética float)
- **AND** mobile NO usa un `TextInput` crudo de React Native con `keyboardType="decimal-pad"` ni un primitivo de campo bespoke equivalente

#### Scenario: Un primitivo de campo no bakea margen vertical propio

- **WHEN** un colaborador agrega o modifica un primitivo de campo (`Input`, `FormField`, `PasswordField`, `MoneyAmountInput`, o un futuro primitivo equivalente)
- **THEN** el primitivo NO incluye clases `mb-*`, `mt-*`, ni `my-*` en su root
- **AND** las pantallas que componen varios campos SHALL controlar el ritmo vertical mediante un contenedor padre con `flex-col gap-X` (o equivalente nativo de la plataforma)
- **AND** las pantallas NO MAY envolver primitivos en `<View>` / `<div>` auxiliares solo para agregar margen vertical alrededor de un campo

### Requirement: `@grana/ui-tokens` sirve sus custom properties a ambas plataformas

`@grana/ui-tokens` expone dos familias de color. Los **tokens estructurales** (`page`, `card`, `navy`, `border-soft`, `text`, `text-muted`, `text-soft`, `positive`, `terracotta`, la paleta `cat-*`, la paleta `account-*`, …) tienen valores literales. Los **aliases** de estilo shadcn (`background`, `foreground`, `primary`, `secondary`, `muted`, `muted-foreground`, `input`, `ring`, `destructive`, `success`, `info`, `surface-*`, y sus `*-foreground`) tienen como valor un string `var(--…)` que apunta a un token estructural.

Los aliases SHALL resolver en **ambas** plataformas. Para eso, el bloque `:root` de custom properties declarado en `packages/ui-tokens/src/theme.css` SHALL estar disponible también para `apps/mobile`: el codegen del package (`scripts/codegen.mjs`) SHALL emitir, junto al `tokens.cjs` que ya genera, un CSS con ese mismo `:root`, y `apps/mobile/global.css` SHALL importarlo. NativeWind resuelve `var()` en runtime contra las variables declaradas en `:root`.

Sin ese `:root`, cualquier clase cuyo token sea un alias compila a `var(--…)`, la variable no existe en React Native y la superficie o el texto **no toman color** — un fallo silencioso que NO detectan `pnpm typecheck` ni `pnpm lint`.

Donde la app nativa necesita el **valor** de un color y no una clase (la prop `color` de un ícono, un `style` en línea), SHALL leerlo de `@grana/ui-tokens/tokens` — el `tokens.cjs` del codegen —, nunca copiarlo a mano: `apps/mobile/lib/colors.ts` expone esos valores con nombres en camelCase y NO SHALL contener colores literales.

`apps/mobile` MAY usar indistintamente aliases y tokens estructurales una vez declarado el `:root`. NO SHALL asumirse que el nombre de la clase revela a qué token apunta: el utility prefix se concatena con la key del color, así que `text-muted` es el prefijo `text-` sobre el alias `muted` (un color de **borde**), mientras que el token estructural `text-muted` se escribe `text-text-muted`. Ante la duda, la resolución SHALL verificarse compilando la config de Tailwind, no leyendo el nombre.

#### Scenario: Un alias resuelve en mobile

- **WHEN** un componente de `apps/mobile` aplica una clase cuyo token es un alias (por ejemplo `bg-background` o `bg-muted`)
- **THEN** la superficie renderiza con el color del token estructural al que apunta el alias
- **AND** no queda sin color ni deja ver el window background nativo

#### Scenario: El codegen emite el CSS de variables para mobile

- **WHEN** un colaborador corre el codegen de `@grana/ui-tokens` tras editar `theme.css`
- **THEN** se regeneran tanto `tokens.cjs` como el CSS con el bloque `:root`
- **AND** ambos quedan derivados de la misma fuente, sin listas de colores mantenidas a mano

#### Scenario: Un color cambiado en `theme.css` llega al ícono nativo

- **WHEN** un colaborador cambia el valor de `--text-soft` en `theme.css` y corre el codegen
- **THEN** los íconos nativos que usan `colors.textSoft` toman el valor nuevo sin tocar `apps/mobile/lib/colors.ts`
- **AND** una prueba falla si `colors.ts` vuelve a escribir un color literal

#### Scenario: El nombre de la clase no revela el token

- **WHEN** un colaborador necesita el color de texto secundario en `apps/mobile`
- **THEN** sabe que `text-muted` apunta al alias `muted` (`var(--border-soft)`, un color de borde) y que el token de texto es `text-text-muted`
- **AND** elige la clase compilando la config o consultando `tokens.cjs`, no por el nombre

#### Scenario: Un aviso o un estado usa los tonos de la paleta

- **WHEN** una pantalla de cualquiera de las dos apps pinta un aviso (tarjeta archivada, saldo que queda negativo, fechas de un resumen) o un estado (los de un resumen, una ocurrencia pendiente)
- **THEN** usa los tokens de la paleta: `warning-*` para lo que pide atención, `terracotta` para lo vencido, `emerald-*` para lo pagado o confirmado, `slate-*` para lo que está en curso
- **AND** NO usa las familias propias de Tailwind que la paleta no define (`amber-700`, `red-50`, `green-600`, `blue-50`, …); una prueba falla si vuelven

### Requirement: Las superficies tipo tarjeta componen el primitivo `Card`, no recrean su shell

Cuando una superficie de UI necesita la apariencia de tarjeta (un contenedor con borde, fondo, radio y sombra), SHALL **componer el primitivo `Card`** (y sus sub-partes `CardHeader`/`CardContent`/`CardFooter` cuando aplique) en lugar de re-tipear las clases del shell (`rounded-* border bg-card shadow-sm …`) inline en una `section`/`div`. El shell canónico —radio, borde, fondo y sombra— SHALL vivir en una sola fuente: el primitivo `Card` en `apps/web/components/ui/card.tsx` (y su contraparte mobile en `apps/mobile/components/ui/Card.tsx`).

El `Card` SHALL seguir el **modelo composable**: el shell NO lleva padding propio; el padding interno proviene de `CardHeader`/`CardContent`/`CardFooter`. Una superficie sin header SHALL reponer el padding superior vía `CardContent` con `pt-6`. Cada superficie SHALL conservar su layout propio (`min-h-*`, dirección flex, `overflow`) vía `className` sobre `Card` o sus hijos, sin re-declarar el shell.

El `Card` web y el `Card` nativo SHALL usar `rounded-2xl` (token `--radius-2xl`, 18px) como radio canónico de tarjeta, de modo que la misma tarjeta tenga las mismas esquinas en la web y en la app nativa. Una superficie que compone `Card` NO SHALL pasarle otro radio por `className` para compensar una diferencia entre plataformas. Una tarjeta más redondeada que la canónica, como la del detalle de un movimiento o la de una cuenta, SÍ SHALL componer `Card` y pasarle su radio por `className`, el mismo en las dos plataformas: es una tarjeta, y lleva la sombra de todas. El `Card` SHALL exponer variantes de superficie vía una prop `variant`: `default` (`border-border bg-card`) y `emerald` (`border-emerald/30 bg-emerald/5`) para superficies de énfasis/promoción. La prop `variant` PUEDE vivir como extensión web-local (intersection sobre `CardProps`) mientras mobile no la necesite; cuando mobile requiera la misma variante, `variant` SHALL promoverse al contrato `@grana/ui-contracts` e implementarse en ambas plataformas.

Cuando una superficie tipo tarjeta es **clickeable** (toda la tarjeta navega o dispara una acción — p. ej. una card del wallet que es un `<Link>`, o la card "En curso" que es un `<button>`), SHALL componer `Card` con la prop **`asChild`** (`<Card asChild><Link …>…</Link></Card>` / `<Card asChild><button …>…</button></Card>`), de modo que el elemento interactivo BE el shell de tarjeta sin re-tipear `rounded-* border bg-card shadow-sm` inline. `asChild` (sobre Radix `Slot`) es extensión web-local sobre `CardProps`, igual que `variant`; se promueve al contrato cuando mobile lo requiera. Es el gemelo, para superficies, del `asChild` de `Button`.

Las cinco superficies tipo tarjeta del dashboard web (Hero, "Lo que viene", "Balance del mes", la tarjeta de bienvenida y el teaser "En qué se fue") SHALL componer `Card`; ninguna SHALL retener el shell duplicado inline.

En la app nativa la regla rige igual: ninguna pantalla SHALL armar el recuadro de tarjeta con un `View` (o un `Pressable`) y las clases del shell. El `className` que una pantalla nativa le pasa a `Card` SHALL limitarse a layout y espaciado (padding, `gap`, dirección flex, `overflow`, márgenes, posición) y NO SHALL incluir clases de borde, fondo ni sombra: NativeWind resuelve dos clases que chocan por el orden de su hoja de estilos, no por el orden en el `className`, así que la clase de la pantalla puede ganarle o perder contra la del `Card` sin que el código lo muestre. Por eso, en la app nativa el padding de una tarjeta PUEDE ir en el `className` del propio `Card`. La única clase de forma que PUEDE ir es el radio de una tarjeta más redondeada que la canónica: cuando el `className` trae un radio, el `Card` nativo SHALL sacar el suyo, así que no quedan dos radios compitiendo. Una superficie que necesita otro tono de borde o de fondo necesita una variante del contrato `@grana/ui-contracts`, no una clase suelta. Una tarjeta nativa tocable entera SHALL envolver el `Card` en un `Pressable` que lleva el toque, la accesibilidad y el tamaño exterior; `asChild` sigue siendo web-local.

No son tarjetas, y quedan fuera de esta regla en las dos plataformas: los controles (campos, selects, buscadores, chips, botones de ícono, opciones seleccionables), incluidas las superficies cuyo borde cambia para marcar el estado de un campo; los recuadros punteados que marcan un lugar vacío; los bloques de esqueleto (`SkeletonBlock`); y las superficies de otra jerarquía que no son una tarjeta blanca con borde, aunque lleven un radio grande (por ejemplo, el héroe de Ahorro, azul oscuro y con `rounded-3xl` en las dos plataformas). Un esqueleto de carga que dibuja el marco de una tarjeta SÍ compone `Card`, para que cambie junto con la tarjeta que reemplaza.

#### Scenario: Una nueva superficie tipo tarjeta compone `Card`

- **WHEN** un colaborador necesita una superficie con apariencia de tarjeta en web
- **THEN** compone `<Card>` (con `CardHeader`/`CardContent`/`CardFooter` según corresponda)
- **AND** NO re-tipea `rounded-* border bg-card shadow-sm` inline en una `section`/`div`
- **AND** pasa su layout propio (`min-h-*`, flex, `overflow`) vía `className`

#### Scenario: La tarjeta de énfasis usa la variante `emerald`

- **WHEN** una superficie de tarjeta necesita el tratamiento de énfasis verde (p. ej. la tarjeta de bienvenida del dashboard)
- **THEN** usa `<Card variant="emerald">`
- **AND** NO re-tipea `border-emerald/30 bg-emerald/5` inline

#### Scenario: Una superficie tipo tarjeta clickeable usa `asChild`

- **WHEN** toda una superficie de tarjeta navega o dispara una acción (p. ej. una card del wallet `<Link>` o la card "En curso" `<button>`)
- **THEN** compone `<Card asChild>` envolviendo el elemento interactivo
- **AND** NO re-tipea `rounded-* border bg-card shadow-sm` inline en el `<Link>`/`<button>`

#### Scenario: El teaser del dashboard se ve como tarjeta par

- **WHEN** se renderiza el teaser "En qué se fue" en el dashboard web
- **THEN** compone `<Card>` (variante `default`) y obtiene `bg-card` y `rounded-2xl` del primitivo
- **AND** NO muestra el fondo gris de página (`--page`) por carecer de `bg-card`

#### Scenario: Agregar `variant` web-local no rompe mobile

- **WHEN** se agrega la prop `variant` al `Card` web como extensión web-local (intersection sobre `CardProps`)
- **THEN** el contrato `@grana/ui-contracts` NO cambia
- **AND** `pnpm --filter mobile typecheck` sigue verde sin que mobile implemente `variant`

#### Scenario: La tarjeta nativa tiene las mismas esquinas que la web

- **WHEN** se renderiza una misma tarjeta (por ejemplo, un día de Actividad) en la app nativa y en la web a ancho de teléfono
- **THEN** las dos usan el radio canónico de 18px que define `--radius-2xl`
- **AND** la pantalla nativa NO le pasa un radio propio a `Card` para igualarla

#### Scenario: Una pantalla nativa no arma el recuadro de tarjeta a mano

- **WHEN** una pantalla nativa necesita una superficie con apariencia de tarjeta
- **THEN** compone `<Card>` de `apps/mobile/components/ui/Card.tsx`
- **AND** el `className` que le pasa solo lleva layout y espaciado, sin clases de borde, fondo ni sombra, y sin radio salvo el de una tarjeta más redondeada que la canónica

#### Scenario: Una tarjeta nativa tocable envuelve el `Card`

- **WHEN** toda una tarjeta nativa responde al toque (por ejemplo, la franja de Compartido de Inicio)
- **THEN** un `Pressable` con el toque y la accesibilidad envuelve al `Card`
- **AND** el recuadro de la tarjeta sale del `Card`, no de clases puestas en el `Pressable`

#### Scenario: Cambiar la tarjeta nativa cambia todas las pantallas

- **WHEN** un colaborador cambia el radio, el borde, el fondo o la sombra en `apps/mobile/components/ui/Card.tsx`
- **THEN** el cambio llega a todas las tarjetas de la app nativa, y a los esqueletos de carga que dibujan su marco
- **AND** ninguna pantalla nativa queda con el recuadro anterior por tenerlo escrito a mano

#### Scenario: Una tarjeta más redondeada compone `Card` con su radio

- **WHEN** una pantalla muestra una tarjeta blanca con borde y una esquina más grande que la canónica, como la del detalle de un movimiento
- **THEN** compone `Card` y le pasa su radio por `className`, el mismo en la web y en la app nativa
- **AND** la tarjeta lleva la misma sombra que las demás
- **AND** en la app nativa la tarjeta tiene solo ese radio, no el canónico

#### Scenario: Una tarjeta armada a mano no vuelve

- **WHEN** un colaborador dibuja un elemento con fondo `bg-card`, borde y una esquina de tarjeta (`rounded-2xl` o mayor, o un radio de 18px o más escrito a mano) sin componer `Card`, en la web o en la app nativa
- **THEN** la prueba que recorre el código de esa app falla y nombra el archivo y la línea
- **AND** no falla con un recuadro punteado, ni con las superficies que figuran, con su motivo, en la lista de excepciones de la prueba

#### Scenario: Una excepción que ya no existe sale de la lista

- **WHEN** una superficie de la lista de excepciones de la prueba pasa a `Card` o desaparece
- **THEN** la prueba falla hasta que se la saca de la lista
- **AND** así la lista solo puede achicarse

### Requirement: Las acciones tipo botón componen el primitivo `Button`, no recrean su estilo

Cuando una superficie de UI necesita una **acción tipo botón** —un CTA primario, secundario, ghost, destructivo o un link estilizado como botón— SHALL **componer el primitivo `Button`** (`apps/web/components/ui/button.tsx`, contraparte mobile en `apps/mobile/components/ui/Button.tsx`) en lugar de re-tipear las clases de un botón (`bg-primary`/`bg-emerald`/`rounded-* px-* py-* text-… font-…`) inline en un `<button>` o un `<Link>`/`<a>`.

El estilo canónico de las acciones —color por variante, alto, padding, radio, estado de foco/disabled/loading— SHALL vivir en una sola fuente: el primitivo `Button` y sus `variant`/`size` (`primary | secondary | ghost | destructive | link` × `2xs | xs | sm | md | lg | icon`, los mismos de `ButtonSize` en `@grana/ui-contracts`). `xs` es la acción compacta que vive dentro de una fila densa y `2xs` la que convive con una píldora de estado, a su misma altura; las dos son más bajas que el área de toque de 44px y cada plataforma la recupera a su manera (`::after` en la web, `hitSlop` en la app nativa). Las pantallas equivalentes en web y mobile SHALL usar el primitivo `Button` de su plataforma, nunca un control estilizado a mano (misma regla de uso que ya rige para `PasswordField` y `MoneyAmountInput`).

Cuando la acción navega (es un link), SHALL componerse como `<Button asChild><Link href=…>…</Link></Button>` en web, de modo que el `Link` reciba el estilo del primitivo sin duplicar clases. Esta regla es el gemelo, para acciones, de la regla de superficies tipo tarjeta (que compone `Card`).

En la app nativa la regla rige igual: una acción con relleno SHALL componer el `Button` nativo, nunca un `Pressable` con las clases de un botón. El `Button` nativo acepta un ícono al lado del texto. El `className` que una pantalla le pasa PUEDE ajustar el ancho, el alto, el radio, los márgenes y el tamaño y el peso del texto, y NO SHALL traer colores, que salen de la variante. Como NativeWind no combina dos clases que chocan, el primitivo SHALL sacar su propia clase de ancho, radio, tamaño o peso cuando le llega una del mismo tipo, y SHALL mandar las clases de texto al texto y las demás a la caja del botón.

En las dos plataformas, mientras un botón carga, SHALL mostrar la ruedita al lado de su texto y SHALL quedar deshabilitado.

Excepciones acotadas y legítimas (NO requieren `Button`): los links de navegación inline tratados como texto (breadcrumbs, "Ver todos →", links del footer admin) que NO pretenden la apariencia de un botón; los controles internos de un primitivo que ya encapsula su propia interacción (`Segmented`, `Switch`, `Tabs`); los chips de un filtro, como los filtros rápidos de Actividad, que son opciones y no acciones, y quedan planos, sin sombra; y las acciones que el `Button` todavía no sabe dibujar —un botón de ícono redondo o de 42px, una acción sobre un fondo oscuro, o un azul oscuro en la app nativa—, que figuran con su motivo en la lista de excepciones de la prueba.

#### Scenario: Un CTA nuevo compone `Button`

- **WHEN** un colaborador agrega un CTA (p. ej. "Agregar tarjeta", "Registrar pago") en una pantalla web
- **THEN** compone `<Button variant=…>` (o `<Button asChild><Link…></Button>` si navega)
- **AND** NO re-tipea `bg-primary`/`bg-emerald rounded-* px-* py-* text-sm font-medium` inline en un `<button>` o `<Link>`

#### Scenario: Un link estilizado como botón usa `asChild`

- **WHEN** una acción que navega necesita la apariencia de botón primario
- **THEN** usa `<Button asChild><Link href=…>…</Link></Button>`
- **AND** el `Link` hereda el estilo del primitivo sin duplicar las clases del botón

#### Scenario: Un link de navegación inline no requiere `Button`

- **WHEN** una pantalla muestra un link de navegación tratado como texto (breadcrumb, "Ver todos los resúmenes →", link del footer admin)
- **THEN** PUEDE renderizarse como `<Link>` con estilo de texto (`text-… hover:…`)
- **AND** NO se exige componer `Button`, porque no pretende la apariencia de un botón

#### Scenario: Un botón con relleno armado a mano no vuelve

- **WHEN** un colaborador le da un relleno de color de acción fijo a un `<button>`, un `<a>` o un `Link` en la web, o a un `Pressable` en la app nativa, en vez de componer `Button`
- **THEN** la prueba que recorre el código de esa app falla y nombra el archivo y la línea
- **AND** no falla con un relleno que depende de una condición, como el de un chip elegido, ni con las acciones que figuran, con su motivo, en la lista de excepciones de la prueba

#### Scenario: Un botón nativo con ícono o con otro alto usa el primitivo

- **WHEN** una pantalla nativa necesita un botón verde con un ícono al lado del texto, o uno más alto y con otro radio, como el «Guardar» de un formulario
- **THEN** compone el `Button` nativo, con el ícono como hijo y el alto, el radio y el texto en el `className`
- **AND** el botón conserva la sombra, la respuesta al tocar y el estado deshabilitado del primitivo

#### Scenario: Las acciones principales son verdes en las dos apps

- **WHEN** la persona ve «Confirmar recepción» de un reintegro o «Crear regla» de una sugerencia de recurrencia, en la web o en la app nativa
- **THEN** el botón es el `Button` primario, verde, en las dos plataformas
- **AND** ninguna de las dos apps lo arma a mano en azul oscuro

#### Scenario: Mientras guarda, el botón muestra la ruedita y el texto

- **WHEN** la persona toca «Guardar» en un formulario, en la web o en la app nativa
- **THEN** mientras se guarda, el botón muestra la ruedita al lado del texto
- **AND** no se puede volver a tocar hasta que termina

#### Scenario: Los filtros rápidos quedan planos

- **WHEN** se ven los filtros rápidos de Actividad, los chips redondos de arriba de la lista
- **THEN** no tienen sombra, ni elegidos ni sin elegir
- **AND** no componen `Button`, porque son opciones de un filtro y no acciones

### Requirement: Los radios de `@grana/ui-tokens` miden lo mismo en las dos plataformas

Los radios con nombre (`sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full`) SHALL tener una sola fuente: los tokens `--radius-*` declarados en `packages/ui-tokens/src/theme.css`. La web los toma de ahí, y `apps/mobile` SHALL tomarlos de la misma fuente, igual que ya toma los colores: el codegen del package SHALL emitirlos junto a los colores, y la configuración de Tailwind de la app nativa SHALL leerlos de ese archivo generado, sin listas de radios mantenidas a mano.

Así, una misma clase de radio (por ejemplo `rounded-xl`) SHALL medir lo mismo en la web y en la app nativa. Los valores por defecto de Tailwind para esos nombres NO SHALL regir en ninguna de las dos plataformas, porque miden distinto que los tokens y hacen que la app nativa se vea más cuadrada que la web con las mismas clases.

#### Scenario: La misma clase de radio mide lo mismo en las dos plataformas

- **WHEN** un componente usa `rounded-xl` en la web y su contraparte nativa usa `rounded-xl`
- **THEN** las dos esquinas miden lo que define `--radius-xl` (16px)
- **AND** la app nativa NO aplica el valor por defecto de Tailwind para ese nombre

#### Scenario: Cambiar un radio en los tokens cambia las dos plataformas

- **WHEN** un colaborador cambia un `--radius-*` en `theme.css` y corre el codegen de `@grana/ui-tokens`
- **THEN** el nuevo valor llega a la web y a la app nativa
- **AND** no hace falta editar a mano ninguna configuración de la app nativa

### Requirement: La unidad base de tamaño mide lo mismo en las dos plataformas

La unidad `rem` SHALL medir 16px en la web y en la app nativa. La web la toma de la raíz del navegador. `apps/mobile` SHALL configurar NativeWind para convertir `rem` con 16px, en lugar de su valor por defecto de 14px.

Así, toda clase cuyo valor sale de `rem` SHALL medir lo mismo en las dos plataformas: tamaños de texto (`text-sm`, `text-base`, …), espacios y márgenes (`p-*`, `m-*`, `gap-*`) y medidas (`h-*`, `w-*`). Lo que ya está fijo en píxeles (`text-[12px]`, los radios de `@grana/ui-tokens`) no depende de esta unidad.

#### Scenario: Una misma clase de texto mide lo mismo en las dos plataformas

- **WHEN** un texto usa `text-sm` en la web y su contraparte nativa usa `text-sm`
- **THEN** los dos miden 14px
- **AND** la app nativa NO lo convierte con una raíz de 14px (12,25px)

#### Scenario: Un mismo espacio mide lo mismo en las dos plataformas

- **WHEN** una superficie usa `p-4` en la web y su contraparte nativa usa `p-4`
- **THEN** los dos dejan 16px de espacio interno

### Requirement: Lo que se puede tocar muestra la manito, y lo deshabilitado la flecha

En la web, todo elemento que responde a un click SHALL mostrar la manito (cursor `pointer`) al pasar el mouse. Eso incluye botones, enlaces, desplegables, casillas y opciones redondas, ítems de menú y de listas de opciones, pestañas, interruptores, chips, y filas o tarjetas que navegan o abren algo. Todo elemento deshabilitado SHALL mostrar la flecha normal (cursor `default`). Ningún elemento de la web SHALL usar el cursor de «prohibido» (`not-allowed`).

La regla SHALL definirse una sola vez, en la hoja de estilos global de la web. SHALL alcanzar a cada control por lo que es: un botón, un desplegable, una casilla o un elemento con rol de control. NO SHALL depender de una clase de cursor escrita en cada pantalla. Solo un elemento clickeable que no es un control ni declara un rol de control SHALL llevar la manito de forma explícita.

Algunos elementos reaccionan a un click y aun así quedan con la flecha:

- Los fondos oscuros que cierran un panel o una ventana. No son un botón: son la forma de salir. Es la convención de Material, de Apple y de la librería de ventanas que usa la app.
- La etiqueta de texto de un campo, por ejemplo «Fecha» arriba de un selector. La manito va en el control, no en su nombre.

La etiqueta que envuelve una casilla o una opción redonda SÍ muestra la manito, porque es parte del área que se toca.

En la app nativa no hay cursor y esta regla no aplica.

#### Scenario: Un botón nuevo muestra la manito sin agregar nada

- **WHEN** un colaborador agrega a una pantalla web un botón habilitado, armado con el primitivo `Button` o con un `<button>`
- **THEN** el mouse muestra la manito al pasar sobre él
- **AND** el colaborador no tuvo que escribir ninguna clase de cursor

#### Scenario: Lo deshabilitado muestra la flecha

- **WHEN** el mouse pasa sobre un elemento deshabilitado: un botón, una opción de un control segmentado, un interruptor, un chip o un ítem de menú
- **THEN** el cursor es la flecha normal
- **AND** nunca es el de «prohibido»

#### Scenario: El fondo oscuro de un panel muestra la flecha

- **WHEN** un panel o una ventana está abierta y el mouse pasa sobre el fondo oscuro de atrás
- **THEN** el cursor es la flecha
- **AND** tocar ese fondo sigue cerrando el panel como hasta ahora

#### Scenario: La etiqueta de una casilla muestra la manito, la de un campo no

- **WHEN** el mouse pasa sobre el texto que acompaña a una casilla y sobre la etiqueta «Fecha» arriba de un selector de fecha
- **THEN** sobre el texto de la casilla aparece la manito
- **AND** sobre la etiqueta del campo aparece la flecha, y la manito aparece recién sobre el selector

#### Scenario: El «prohibido» no vuelve

- **WHEN** un colaborador escribe el cursor de «prohibido» en el código de la web
- **THEN** la prueba que recorre el código de la web falla y nombra el archivo

### Requirement: Un control deshabilitado se ve deshabilitado

En las dos plataformas, un control que no se puede usar en ese momento —un botón, un chip, una opción— SHALL verse atenuado (opacidad reducida), y NO SHALL verse igual que cuando se puede usar. En particular, el chip de moneda de un monto (formulario de movimiento, «Nueva recurrencia», Ahorro) cuando hay una sola moneda posible SHALL verse atenuado: tocarlo no cambia nada. NO SHALL anularse la atenuación con una clase que la deje en opacidad plena (`disabled:opacity-100`).

En la web, un control deshabilitado NO SHALL reaccionar al mouse: no cambia de fondo, de color de texto, de subrayado ni de borde al pasar por encima. En las clases de Tailwind, la reacción al mouse de un control que se puede deshabilitar va detrás de `enabled:` (`enabled:hover:…`); en el calendario, un día fuera del rango permitido no se resalta.

#### Scenario: El chip de moneda con una sola moneda se ve atenuado

- **WHEN** el formulario ofrece una sola moneda para el monto
- **THEN** el chip de moneda se ve atenuado y sin flecha, en la web y en la app nativa
- **AND** con dos monedas se ve con opacidad plena y con la flecha

#### Scenario: Un botón deshabilitado no cambia al pasar el mouse

- **WHEN** la persona pasa el mouse sobre «Sí, revertir» mientras se está guardando, sobre un propósito sugerido mientras se crea otro, o sobre un día del calendario fuera del rango
- **THEN** el control se ve atenuado y no cambia de color, de fondo ni de subrayado
- **AND** una prueba falla si una lista de clases con `disabled:` vuelve a tener un `hover:` sin `enabled:`

### Requirement: Al pasar el mouse o al tocar, lo que no tiene relleno propio se cubre con un velo translúcido

`@grana/ui-tokens` SHALL definir dos tokens de estado translúcidos, hechos con el navy de la marca:

- `--state-hover`, de alrededor del 5 % de opacidad, para cuando el mouse está encima.
- `--state-pressed`, de alrededor del 7,5 %, para el momento del click o del toque.

En el tema oscuro el velo SHALL ser blanco.

Algunos elementos clickeables no tienen relleno propio: filas, ítems de menú y de listas de opciones, ítems de la barra lateral, botones sin relleno, chips sin relleno y botones de ícono. Esos elementos SHALL usar el velo como hover en la web, y como estado de toque en la web y en la app nativa. Como es translúcido, el velo se suma al color de lo que está debajo. Por eso se nota igual sobre una tarjeta blanca que sobre el fondo gris de la página.

NO SHALL usarse como hover ni como estado de toque un gris opaco de la paleta: `page`, `border-soft`, `border`, `muted` ni `surface-sunken`. Tampoco un gris escrito como valor literal. Esos grises son casi el color del fondo de la página, y el elemento parece un hueco en vez de reaccionar.

Un control que SÍ tiene relleno propio (una tecla de la calculadora, los − y + de las cuotas, un disparador gris) SHALL poner el velo POR ENCIMA de su relleno (`hover:veil-hover`, `active:veil-pressed`), nunca como fondo: el fondo reemplazaría su gris, y si el relleno está puesto en línea (`style`), el fondo de hover ni siquiera se ve.

Un enlace o una acción de texto que se subraya al pasar el mouse SHALL subrayarse al pasar el mouse, no perder el subrayado: el gesto es el mismo en toda la web (`hover:underline`, como la variante `link` de `Button`). NO SHALL usarse `hover:no-underline`.

Dos cosas quedan como están:

- Los hovers de color: el verde, el rojo y los tonos claros sobre fondos oscuros.
- Los estados de selección, como el ítem activo de la barra lateral o la opción elegida de un control segmentado.

#### Scenario: El hover se nota sobre blanco y sobre gris

- **WHEN** el mouse pasa sobre una fila dentro de una tarjeta blanca y, después, sobre un ítem que está directo sobre el fondo de la página
- **THEN** los dos se oscurecen apenas, con el mismo velo
- **AND** ninguno toma el color del fondo de la página

#### Scenario: Al tocar en el celular se ve el velo

- **WHEN** la persona toca en la app nativa una fila, un ítem de una lista o un botón sin relleno
- **THEN** mientras lo mantiene tocado se ve el velo
- **AND** no un gris opaco de la paleta

#### Scenario: Los − y + de las cuotas responden al mouse

- **WHEN** el mouse pasa sobre el − o el + de las cuotas, en el formulario de un movimiento con tarjeta
- **THEN** el botón se oscurece apenas con el velo, encima de su gris
- **AND** una prueba falla si un elemento con relleno en línea vuelve a usar un fondo de hover

#### Scenario: «Reactivar» se subraya al pasar el mouse

- **WHEN** el mouse pasa sobre «Reactivar» en el aviso de una tarjeta archivada
- **THEN** el texto se subraya, como cualquier otro enlace de texto
- **AND** sin el mouse encima no lleva subrayado

#### Scenario: Un hover de color no cambia

- **WHEN** el mouse pasa sobre «Cerrar sesión» en la barra lateral
- **THEN** sigue apareciendo su fondo rojo suave, como antes

#### Scenario: Un gris de la paleta como hover no vuelve

- **WHEN** un colaborador usa un gris opaco de la paleta como hover en la web o como estado de toque en la app nativa
- **THEN** la prueba que recorre el código de esa plataforma falla y nombra el archivo

### Requirement: El fondo de la página es gris y las tarjetas se despegan con una sombra suave, igual en las dos plataformas

El fondo de las pantallas (`--page`) SHALL ser `#F1F3F6`, en la web y en la app nativa. Es un gris frío claro, un poco más marcado que el blanco de las tarjetas. La barra lateral de la web SHALL seguir siendo blanca.

Toda tarjeta SHALL llevar la misma sombra suave: el token `--shadow-sm` de `@grana/ui-tokens`. Es una sombra de dos capas, teñidas del navy de la marca.

El valor de cada sombra de la app SHALL vivir una sola vez en `@grana/ui-tokens`, tanto la de las tarjetas como las de los botones y las de lo que flota sobre la página: `--shadow-popover` (menús, listas que se abren bajo un campo, la calculadora, el calendario), `--shadow-dialog` (una confirmación), `--shadow-sheet` (un panel que sube desde abajo) y `--shadow-sheet-side` (un panel que entra por la derecha). Todas SHALL estar teñidas del navy de la marca, también `--shadow-md`, `--shadow-lg` y `--shadow-xl`. Un overlay NO SHALL escribir su sombra a mano. El codegen del package SHALL entregarlo también a la app nativa, igual que ya entrega los colores y los radios.

La app nativa SHALL dibujar esas sombras con el mismo valor que la web, con sus dos capas y su brillo interno. NO SHALL usar las clases de sombra de su librería de estilos: esas clases conservan solo la primera capa de una sombra y no leen el token.

#### Scenario: La misma tarjeta, la misma sombra

- **WHEN** se ve una tarjeta de un día de Actividad en la web a ancho de teléfono y en la app nativa
- **THEN** las dos se apoyan sobre el mismo gris de fondo
- **AND** las dos tienen la misma sombra suave

#### Scenario: Lo que flota tiene la sombra de la paleta

- **WHEN** se abre un menú, el calendario, una confirmación o un panel lateral
- **THEN** su sombra sale del token que le corresponde, en el navy de la marca
- **AND** una prueba falla si un overlay vuelve a escribir su sombra a mano o si una sombra vuelve al negro cálido de la paleta anterior

#### Scenario: Cambiar una sombra cambia las dos apps

- **WHEN** un colaborador cambia el valor de una sombra en `theme.css` y corre el codegen
- **THEN** el cambio llega a la web y a la app nativa
- **AND** ninguna pantalla tenía ese valor escrito a mano

#### Scenario: La barra lateral sigue blanca

- **WHEN** se ve la app en una pantalla de escritorio
- **THEN** la barra lateral es blanca y se despega del fondo gris de las pantallas

### Requirement: Los botones con relleno se despegan del fondo; el que no tiene relleno y el destructivo quedan planos

El primitivo `Button` SHALL verse así en cada variante, en la web y en la app nativa:

- **Principal (verde):** lleva una sombra mínima y un brillo interno en el borde de arriba. En la web, al pasar el mouse, el verde se oscurece y la sombra crece, teñida de verde.
- **Secundario:** es blanco, con borde y una sombra suave. Antes era de relleno gris, que sobre el fondo gris nuevo se perdería. En la web, al pasar el mouse, el blanco se agrisa apenas y la sombra crece.
- **Sin relleno (`ghost`):** no tiene relleno ni sombra. Al pasar el mouse o al tocar se cubre con el velo de estado, y el texto pasa del gris al color de texto principal.
- **Destructivo:** el rojo suave de siempre, sin sombra. Al pasar el mouse el rojo se intensifica un poco.
- **Deshabilitado, en cualquier variante:** se ve atenuado, sin sombra y sin reacción al mouse. En la web muestra la flecha.

La app nativa no tiene hover, así que la respuesta llega al tocar:

- el principal pasa al verde oscuro;
- el secundario y el de sin relleno muestran el velo;
- el destructivo intensifica su rojo.

Todas las variantes de un mismo tamaño SHALL medir lo mismo de alto. El borde del secundario no lo hace más alto que un principal puesto al lado.

#### Scenario: El secundario se ve igual sobre gris y sobre blanco

- **WHEN** se ve un botón secundario directo sobre el fondo de una pantalla y otro dentro de una tarjeta
- **THEN** los dos son blancos, con borde y sombra suave
- **AND** ninguno se confunde con el fondo

#### Scenario: Un botón deshabilitado no tiene sombra

- **WHEN** un botón principal está deshabilitado
- **THEN** se ve atenuado y sin sombra
- **AND** en la web el mouse muestra la flecha, y el botón no cambia de color al pasar por encima

#### Scenario: Dos variantes lado a lado miden lo mismo

- **WHEN** un botón secundario y uno principal del mismo tamaño están uno al lado del otro
- **THEN** los dos tienen el mismo alto

#### Scenario: Tocar un botón en el celular da respuesta

- **WHEN** la persona toca un botón principal en la app nativa
- **THEN** mientras lo mantiene tocado el verde se oscurece

### Requirement: Los esqueletos de carga y los rellenos neutros se ven sobre cualquier fondo

Los esqueletos de carga son los bloques que ocupan el lugar del contenido mientras carga. Los rellenos neutros son, por ejemplo, el de un chip de estado apagado o el fondo de un ícono sin color. Unos y otros SHALL usar el token `--fill-muted` de `@grana/ui-tokens`, un relleno translúcido hecho con el navy de la marca. NO SHALL usar un gris opaco de la paleta. Así se distinguen igual dentro de una tarjeta blanca y directo sobre el fondo gris de la página.

En la web, el alias `muted` SHALL apuntar a ese token, de modo que todo lo que ya usa ese alias lo toma sin cambios. En la app nativa, el bloque de esqueleto SHALL usarlo.

#### Scenario: Un esqueleto directo sobre la página se ve

- **WHEN** una pantalla carga y dibuja un esqueleto directo sobre el fondo gris, sin tarjeta debajo
- **THEN** el esqueleto se distingue del fondo

#### Scenario: Un esqueleto dentro de una tarjeta se ve como antes

- **WHEN** una tarjeta carga y muestra sus esqueletos
- **THEN** se ven grises claros sobre el blanco, como antes del cambio
