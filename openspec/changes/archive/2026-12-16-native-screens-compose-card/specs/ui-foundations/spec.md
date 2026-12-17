## MODIFIED Requirements

### Requirement: Las superficies tipo tarjeta componen el primitivo `Card`, no recrean su shell

Cuando una superficie de UI necesita la apariencia de tarjeta (un contenedor con borde, fondo, radio y sombra), SHALL **componer el primitivo `Card`** (y sus sub-partes `CardHeader`/`CardContent`/`CardFooter` cuando aplique) en lugar de re-tipear las clases del shell (`rounded-* border bg-card shadow-sm …`) inline en una `section`/`div`. El shell canónico —radio, borde, fondo y sombra— SHALL vivir en una sola fuente: el primitivo `Card` en `apps/web/components/ui/card.tsx` (y su contraparte mobile en `apps/mobile/components/ui/Card.tsx`).

El `Card` SHALL seguir el **modelo composable**: el shell NO lleva padding propio; el padding interno proviene de `CardHeader`/`CardContent`/`CardFooter`. Una superficie sin header SHALL reponer el padding superior vía `CardContent` con `pt-6`. Cada superficie SHALL conservar su layout propio (`min-h-*`, dirección flex, `overflow`) vía `className` sobre `Card` o sus hijos, sin re-declarar el shell.

El `Card` web y el `Card` nativo SHALL usar `rounded-2xl` (token `--radius-2xl`, 18px) como radio canónico de tarjeta, de modo que la misma tarjeta tenga las mismas esquinas en la web y en la app nativa. Una superficie que compone `Card` NO SHALL pasarle otro radio por `className` para compensar una diferencia entre plataformas. El `Card` SHALL exponer variantes de superficie vía una prop `variant`: `default` (`border-border bg-card`) y `emerald` (`border-emerald/30 bg-emerald/5`) para superficies de énfasis/promoción. La prop `variant` PUEDE vivir como extensión web-local (intersection sobre `CardProps`) mientras mobile no la necesite; cuando mobile requiera la misma variante, `variant` SHALL promoverse al contrato `@grana/ui-contracts` e implementarse en ambas plataformas.

Cuando una superficie tipo tarjeta es **clickeable** (toda la tarjeta navega o dispara una acción — p. ej. una card del wallet que es un `<Link>`, o la card "En curso" que es un `<button>`), SHALL componer `Card` con la prop **`asChild`** (`<Card asChild><Link …>…</Link></Card>` / `<Card asChild><button …>…</button></Card>`), de modo que el elemento interactivo BE el shell de tarjeta sin re-tipear `rounded-* border bg-card shadow-sm` inline. `asChild` (sobre Radix `Slot`) es extensión web-local sobre `CardProps`, igual que `variant`; se promueve al contrato cuando mobile lo requiera. Es el gemelo, para superficies, del `asChild` de `Button`.

Las cinco superficies tipo tarjeta del dashboard web (Hero, "Lo que viene", "Balance del mes", la tarjeta de bienvenida y el teaser "En qué se fue") SHALL componer `Card`; ninguna SHALL retener el shell duplicado inline.

En la app nativa la regla rige igual: ninguna pantalla SHALL armar el recuadro de tarjeta con un `View` (o un `Pressable`) y las clases del shell. El `className` que una pantalla nativa le pasa a `Card` SHALL limitarse a layout y espaciado (padding, `gap`, dirección flex, `overflow`, márgenes, posición) y NO SHALL incluir clases de radio, borde, fondo ni sombra: NativeWind resuelve dos clases que chocan por el orden de su hoja de estilos, no por el orden en el `className`, así que la clase de la pantalla puede ganarle o perder contra la del `Card` sin que el código lo muestre. Por eso, en la app nativa el padding de una tarjeta PUEDE ir en el `className` del propio `Card`. Una superficie que necesita otro tono de borde o de fondo necesita una variante del contrato `@grana/ui-contracts`, no una clase suelta. Una tarjeta nativa tocable entera SHALL envolver el `Card` en un `Pressable` que lleva el toque, la accesibilidad y el tamaño exterior; `asChild` sigue siendo web-local.

No son tarjetas, y quedan fuera de esta regla en las dos plataformas: los controles (campos, selects, buscadores, chips, botones de ícono, opciones seleccionables), incluidas las superficies cuyo borde cambia para marcar el estado de un campo; los recuadros punteados que marcan un lugar vacío; los bloques de esqueleto (`SkeletonBlock`); y las superficies de otra jerarquía que llevan su propio radio, igual en la web y en la app nativa (por ejemplo, el héroe de Ahorro, con `rounded-3xl` en las dos plataformas). Un esqueleto de carga que dibuja el marco de una tarjeta SÍ compone `Card`, para que cambie junto con la tarjeta que reemplaza.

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
- **AND** el `className` que le pasa solo lleva layout y espaciado, sin clases de radio, borde, fondo ni sombra

#### Scenario: Una tarjeta nativa tocable envuelve el `Card`

- **WHEN** toda una tarjeta nativa responde al toque (por ejemplo, la franja de Compartido de Inicio)
- **THEN** un `Pressable` con el toque y la accesibilidad envuelve al `Card`
- **AND** el recuadro de la tarjeta sale del `Card`, no de clases puestas en el `Pressable`

#### Scenario: Cambiar la tarjeta nativa cambia todas las pantallas

- **WHEN** un colaborador cambia el radio, el borde, el fondo o la sombra en `apps/mobile/components/ui/Card.tsx`
- **THEN** el cambio llega a todas las tarjetas de la app nativa, y a los esqueletos de carga que dibujan su marco
- **AND** ninguna pantalla nativa queda con el recuadro anterior por tenerlo escrito a mano
