## ADDED Requirements

### Requirement: El encabezado de `/settings` y de sus categorías sigue visible mientras carga el contenido

`apps/web/app/(app)/settings/**` SHALL adoptar la **Variant C** del requirement *"Una ruta de apps/web puede optar por loading y error in-page para mantener su chrome visible"*: el header de cada segmento vive en su `layout.tsx` y persiste durante el loading/error del cuerpo. Esto extiende el alcance ya cubierto por `/dashboard`, `/activity`, `/accounts`, `/cards` y `/shared` a las rutas de configuración.

La distribución concreta es:

1. `apps/web/app/(app)/settings/layout.tsx` SHALL montar `<SettingsHeader />` envolviendo `{children}`. `SettingsHeader` es un Client Component que renderiza `<PageHeader title="Configuración" />` **únicamente** cuando `usePathname() === '/settings'`, y retorna `null` en cualquier sub-ruta. El pathname guard existe para evitar que el header de `/settings` se apile sobre el `CategoriesHeader` cuando el usuario navega a `/settings/categories/**`.
2. `apps/web/app/(app)/settings/categories/layout.tsx` SHALL montar `<CategoriesHeader />` envolviendo `{children}`. `CategoriesHeader` es un Client Component que renderiza el header de la lista (`/settings/categories`) y retorna `null` en su única sub-ruta, `/settings/categories/[id]/subcategories`, que declara su propio chrome en su `layout.tsx` (ver «Las rutas hijas con loading.tsx declaran su chrome en su propio layout»).
3. El header de `/settings/categories/[id]/subcategories` SHALL mostrar su título y su acción «Agregar» desde el primer paint. La acción SHALL quedar deshabilitada hasta que la categoría resuelva, en vez de ocultarse o taparse con un skeleton.
4. Las acciones de los headers de `/settings/categories` y `/settings/categories/[id]/subcategories` SHALL componerse con el primitivo `Button` del UI library y abrir el panel de alta, sin navegar; nunca como `<Link>` con clases inline de botón. Esta regla ya está specceada en `ui-foundations` y este requirement la aplica explícitamente al segmento de settings.
5. `apps/web/app/(app)/settings/loading.tsx` NO SHALL renderizar `<PageHeaderSkeleton />`: el header ya vive en el layout y no necesita placeholder. SHALL renderizar únicamente skeletons del cuerpo.
6. `apps/web/app/(app)/settings/categories/loading.tsx` SHALL renderizar un skeleton shape-matched de la lista de categorías. NO SHALL renderizar `<PageHeaderSkeleton />`.

#### Scenario: /settings mantiene el header durante el loading del contenido

- **WHEN** un usuario navega a `/settings` y el server tarda > 200ms en resolver el RSC payload (por ejemplo, mientras `getShowCents()` o `getLocale()` resuelven)
- **THEN** `<SettingsHeader />` con el título "Configuración" aparece desde el primer paint, montado por `settings/layout.tsx`
- **AND** el cuerpo de la página se reemplaza por los skeletons de `settings/loading.tsx` (sin `PageHeaderSkeleton`)
- **AND** una vez que el contenido resuelve, el cuerpo reemplaza a los skeletons sin remontar el header

#### Scenario: /settings/categories mantiene el header durante el loading del contenido

- **WHEN** un usuario navega a `/settings/categories` y el server tarda en resolver `getAllCategories(user.id)`
- **THEN** `<CategoriesHeader />` con el título "Categorías", su descripción y el botón "Agregar" (icono `<Plus />` + label, sin `+` literal) aparece desde el primer paint
- **AND** el botón es el primitivo `Button` con `variant="primary"` y `className="w-auto"` (override del `w-full` default), NO un `<Link>` con `bg-primary px-4 py-2 …` inline
- **AND** el cuerpo se reemplaza por el skeleton de la lista de categorías (`categories/loading.tsx`)
- **AND** el header permanece visible y operable durante toda la transición

#### Scenario: La sub-ruta de subcategorías muestra su propio encabezado

- **WHEN** un usuario navega de `/settings/categories` a `/settings/categories/<id>/subcategories`
- **THEN** el segmento `settings/categories/layout.tsx` NO se remonta, y `<CategoriesHeader />` retorna `null`
- **AND** el back-link a la lista, el título y la acción «Agregar» los pinta el `layout.tsx` de la sub-ruta
- **AND** `<SettingsHeader />` del segmento padre retorna `null` durante toda la sesión bajo `/settings/categories/**` (el guard `pathname === '/settings'` lo apaga)

#### Scenario: La acción «Agregar» de subcategorías espera a la categoría

- **WHEN** un usuario navega a `/settings/categories/<id>/subcategories` y la categoría todavía no resolvió
- **THEN** el header muestra el título «Subcategorías» desde el primer paint
- **AND** la acción «Agregar» se ve en su lugar, deshabilitada
- **AND** cuando la categoría resuelve, «Agregar» se habilita y abre el panel de alta

#### Scenario: Las acciones del header de categorías usan el primitivo Button

- **WHEN** un desarrollador inspecciona el DOM del header en `/settings/categories` o `/settings/categories/<id>/subcategories`
- **THEN** el botón "Agregar" es el primitivo `Button` (`className="w-auto"`), abre el panel de alta sin navegar y no es un `<Link>`, con `<Plus />` como única fuente del "+" visual (los strings i18n `settings.categories.actions.add` y `.add_subcategory` ya NO incluyen el `+` literal)
- **AND** las clases del botón provienen del primitivo `Button` (variant `primary` por default, equivalente al verde emerald del UI library), no de `className="bg-primary px-4 py-2 …"` re-tipeado inline
- **AND** el estilo es visualmente idéntico al botón "Crear cuenta" de `/accounts` (mismo override `w-auto`, mismo icono + label sin `+` literal)

### Requirement: Las rutas hijas con loading.tsx declaran su chrome en su propio layout

Cualquier ruta hija bajo `apps/web/app/(app)/<section>/**` que actualmente renderice su `PageHeader` (o equivalente) dentro de `page.tsx` y dependa de un `loading.tsx` (propio o heredado de un segmento padre) como fallback durante el `await` server-side, SHALL adoptar Variant C:

1. La ruta SHALL definir un `<ruta>/layout.tsx` (server component) que renderice el chrome persistente del segmento. El layout SHALL ser **efectivamente sync**: los únicos `await` permitidos son operaciones rápidas in-memory (`await params`, `await getTranslations()`). El layout NO SHALL hacer fetches a DB / red / cualquier I/O lento antes de renderizar el chrome, porque Next bloquea el output del layout hasta que todos sus awaits resuelven — durante ese tiempo, lo que el usuario ve es el `loading.tsx` del segmento padre, no el chrome del layout. El chrome SHALL incluir como mínimo el back-link al parent inmediato, usando el estilo canónico `← {label}` (clases `text-sm text-muted-foreground hover:text-foreground transition-colors`). El chrome MAY incluir título textual, descripción y action slot según el shape de la ruta. Si el chrome necesita data dinámica (nombre del recurso, descripción), las opciones son: (a) usar label/título estático de translation-key y mover la info dinámica al cuerpo del page como sub-header; (b) usar `<Suspense>` con un async child component que fetchea y se streamea (requiere que la prop del consumer acepte ReactNode). Opción (a) es la default.

2. La ruta SHALL definir un `<ruta>/loading.tsx` que renderice **solo skeletons del cuerpo** del segmento (filas, cards, secciones), encapsulados en los mismos containers de layout (max-w, gap) que el `page.tsx`. El `loading.tsx` SHALL NO usar `PageHeaderSkeleton` ni ningún otro skeleton que tape el back-link, el título o el action slot del chrome.

3. Si el chrome incluye acciones que dependen de data asincrónica para habilitarse (botones que abren drawers, navegación gateada), el slot de acciones SHALL renderizar el botón en su posición final con `disabled={true}` mientras la data no esté lista. NO SHALL ocultarse, reemplazarse por skeleton, ni renderizar `null`.

4. Si el chrome incluye un título dinámico (depende de data del recurso: nombre de cuenta, de tarjeta, label de período, descripción de recurrencia), el componente SHALL renderizar un placeholder no-breaking-space (`' '`) o equivalente que reserve la altura del título sin mostrar texto, hasta que la data resuelva. El back-link y el slot de acciones SHALL renderizarse siempre, independientemente de si el título dinámico resolvió.

5. Para rutas cuyo título visual primario es un widget compuesto de detalle (ej. `AccountDetailHeader`, `CardDetailHeader`, header interno de `GlobalTransactionDetail` — los exceptuados en el requirement "Las pages no declaran títulos top-level por fuera de PageHeader" del spec `page-header`), el `layout.tsx` SHALL montar **solo el back-link** (no un `PageHeader` con título). El widget compuesto sigue siendo responsabilidad del `page.tsx` y aparece como sub-sección del cuerpo, con su propio skeleton acotado en `loading.tsx`.

Rutas explícitamente cubiertas por este requirement (cada una SHALL tener su `layout.tsx` y `loading.tsx` propios):

- `/activity/recurring`
- `/activity/recurring/[id]`
- `/activity/[txId]`
- `/accounts/[id]`
- `/cards/[id]`
- `/cards/[id]/periods`
- `/cards/[id]/periods/[periodId]`
- `/cards/[id]/periods/[periodId]/pay`
- `/settings/categories/[id]/subcategories`

Componentes que conmutan chrome por pathname desde el cliente (como el viejo `CategoriesHeader` que decidía entre 5 variantes via `usePathname` + `useParams`) SHALL ser reemplazados por per-route layouts server-side. El switch client-side introduce ventanas de render donde el chrome puede aparecer vacío (caída al fallback `return null` cuando `usePathname` y `useParams` no se actualizan en el mismo tick). Per-route layouts evitan esta clase de race entirely al delegar la decisión al filesystem routing de Next.

#### Scenario: /activity/recurring mantiene el chrome durante el loading

- **WHEN** un usuario navega a `/activity/recurring` y el `page.tsx` está en flight (fetcheando `getRecurrences`, `getPendingRecurrenceInstances`, etc.)
- **THEN** `transactions/recurring/layout.tsx` ya pinta el `PageHeader` con título "Recurrencias", back-link `← Actividad` y el botón `CreateRecurrenceButton` en su slot de acciones
- **AND** el botón `CreateRecurrenceButton` aparece con `disabled={true}` hasta que sus dependencias (`accounts`, `categories`) resuelvan via `useQueries`
- **AND** `transactions/recurring/loading.tsx` renderiza solo skeletons de las tabs y de las filas de la lista, NO incluye `PageHeaderSkeleton`
- **AND** una vez que el page resuelve, las secciones internas pintan inline sin reflow del chrome

#### Scenario: /cards/[id]/periods mantiene chrome durante el loading sin fetches en el layout

- **WHEN** un usuario navega a `/cards/[id]/periods` y el `page.tsx` está en flight
- **THEN** `cards/[id]/periods/layout.tsx` (server async, fetchea el nombre de la tarjeta) pinta el `PageHeader` con back-link `← {cardName}` y título "Resúmenes" desde el first paint
- **AND** si el fetch del layout falla o devuelve null, el back-link cae a `← {placeholder}` (`' '`) pero la flecha y el link al parent siguen siendo navegables
- **AND** `cards/[id]/periods/loading.tsx` renderiza solo skeletons de las filas de períodos, NO un `PageHeaderSkeleton`

#### Scenario: Layouts introducidos por este change no bloquean chrome con fetches a DB

- **WHEN** se inspeccionan los `layout.tsx` introducidos o modificados por este change (las rutas hijas listadas arriba)
- **THEN** ninguno awaitea operaciones de I/O (DB / red / API de datos / etc.) — solo se permiten `await params` y `await getTranslations(...)`
- **AND** cualquier fetch a DB / red para data del chrome SHALL vivir o en el `page.tsx` (que tiene su propio `loading.tsx` para skeletonear el cuerpo) o en un client component que carga via TanStack Query con skeleton acotado
- **AND** los layouts pre-existentes en `/dashboard`, `/shared/(home)`, `/shared/settings`, `/shared/settle`, `/shared/setup` quedan fuera del scope de este scenario: su fetch de chrome data es legacy y podrá ser auditado en un change futuro

#### Scenario: /accounts/[id] mantiene solo back-link durante el loading

- **WHEN** un usuario navega a `/accounts/[id]` y el `page.tsx` está en flight
- **THEN** `accounts/[id]/layout.tsx` (server sync) ya pinta el back-link `← Cuentas` desde el first paint
- **AND** el layout NO pinta un `PageHeader` con título — el título visual es responsabilidad de `AccountDetailHeader`, que vive en el cuerpo del page
- **AND** `accounts/[id]/loading.tsx` renderiza skeletons de `AccountDetailHeader` + secciones del cuerpo, debajo del back-link

#### Scenario: Una ruta hija nueva sigue el patrón

- **WHEN** se introduce una page nueva bajo `apps/web/app/(app)/<section>/<child>/page.tsx` que awaitea data server-side y necesita fallback de loading
- **THEN** la ruta SHALL definir `<child>/layout.tsx` con el chrome persistente Y `<child>/loading.tsx` con skeletons solo del cuerpo
- **AND** ningún `loading.tsx` nuevo SHALL usar `PageHeaderSkeleton` excepto en casos excepcionales documentados (no hay hoy)
- **AND** las acciones del chrome con dependencia asincrónica SHALL aparecer disabled hasta que la data resuelva

#### Scenario: Las sub-rutas de categorías no comparten un componente que conmuta el chrome

- **WHEN** se inspecciona `apps/web/app/(app)/settings/categories/_components/categories-header.tsx`
- **THEN** el componente solo renderiza el chrome del root (`/settings/categories`) y retorna `null` para cualquier otra pathname
- **AND** la sub-ruta `/[id]/subcategories` declara su chrome en su propio `layout.tsx` server-side, con su `loading.tsx` de skeletons de lista de filas
- **AND** ninguna sub-ruta depende de un client-side pathname switch ni del fallback del padre para mostrar su chrome

## MODIFIED Requirements

### Requirement: Cuentas, Tarjetas y Configuración cargan con skeleton shells en mobile

Las tres secciones alcanzables desde el botón "…" del tab bar SHALL cubrir su estado de carga con skeletons shape-matched, sin `<Spinner>` de pantalla ni cajas de texto "Cargando…". Superficies cubiertas:

- **Cuentas**: la lista (`accounts/index.tsx`), el detalle (`accounts/[id]/index.tsx`) y los dos formularios (`new`, `[id]/edit`).
- **Tarjetas**: los tres bloques de la raíz (`cards/index.tsx`: hero del mes, billetera y archivadas), el detalle (`cards/[id]/index.tsx`), la lista de resúmenes (`cards/[id]/periods/index.tsx`), el detalle de resumen (`.../[periodId]/index.tsx`), el pago (`.../[periodId]/pay.tsx`) y los formularios de alta y edición.
- **Configuración**: la lista de categorías, la edición de categoría y la lista de subcategorías bajo `settings/categories/**`.

Cada skeleton SHALL vivir junto al componente cuya forma espeja (`components/accounts/`, `components/cards/`, `components/cards/detail/`, `components/categories/`) y nombrarse `<Componente>Skeleton`, siguiendo la convención de naming espejo que ya usan los skeletons del dashboard y de movimientos.

Cada skeleton SHALL escribirse **con la forma de esa pantalla concreta**. NO SHALL introducirse un shell genérico parametrizado (del tipo `<FormSkeleton rows={n} />`) que sirva a varias pantallas: un select, un input de monto y una fila de chips tienen formas distintas, y un shell genérico las aplana, que es justamente lo que la regla shape-matched evita. Web sigue el mismo criterio: cada `loading.tsx` compone el suyo.

Excepciones, escritas para que no se "completen" por error:

- La **raíz de Configuración** (`settings/index.tsx`) NO SHALL tener skeleton: no monta ninguna query, lee `showCents` y el locale de contexto y renderiza sincrónico.
- La **tira de archivadas** de la raíz de Tarjetas (y su equivalente en Cuentas) SHALL seguir sin dibujar nada mientras carga: es un bloque condicional —existe sólo si hay elementos archivados— y un skeleton prometería contenido que en la mayoría de las cuentas no aparece. Es la misma decisión que la tira "Compartido" del dashboard.

La regla general (skeleton por defecto, `Spinner` sólo como indicador de acción) rige para toda la app nativa, no sólo para estas tres secciones: al momento de este change la única pantalla fuera de ellas que usaba `<Spinner>` como estado de pantalla es `/activity/recurring/new`, que también SHALL migrar.

El skeleton NO SHALL mostrar copy visible. Su nodo raíz SHALL declarar `accessibilityState={{ busy: true }}` y un `accessibilityLabel` derivado de la key de esa superficie; los bloques internos NO SHALL declarar atributos de accesibilidad (son decorativos). Es la misma regla de accesibilidad que ya rige para los skeletons del dashboard.

Las keys de carga existentes (`accounts.route.active_loading`, `accounts.route.archived_loading`, `cards.route.hero_loading`, `cards.route.wallet_loading`, `cards.route.archived_loading`) SHALL reusarse como ese label en vez de darse de baja: dejan de pintarse como texto y pasan a anunciarse. Una superficie sin key propia SHALL recibir una key específica en `es.json` y `en.json`; NO SHALL reusarse un mensaje genérico (`common.loading`) para varias superficies distintas.

#### Scenario: La raíz de Tarjetas carga con los tres bloques en skeleton

- **WHEN** un usuario abre `/cards` con las queries del hero y de la billetera en `pending`
- **THEN** el hero del mes y la billetera muestran skeletons con su forma final (card del hero, filas de tarjeta de la billetera)
- **AND** ninguno muestra una caja de borde punteado con texto de carga
- **AND** la tira de archivadas no ocupa espacio hasta que su query resuelve con contenido

#### Scenario: Un formulario que espera catálogo muestra la forma de sus campos

- **WHEN** un usuario abre `/cards/new` y el catálogo de instituciones y redes todavía carga
- **THEN** el cuerpo muestra el skeleton propio de ese formulario, con un bloque por campo real y el botón de submit
- **AND** el `FormScreen` (título y back-link) está visible desde el primer paint

#### Scenario: La raíz de Configuración no tiene estado de carga

- **WHEN** un usuario abre `/settings`
- **THEN** la pantalla renderiza sus secciones directamente, sin skeleton ni spinner intermedios

#### Scenario: Ninguna pantalla de las tres secciones usa Spinner como estado de pantalla

- **WHEN** se inspeccionan las pantallas bajo `app/(app)/accounts/**`, `app/(app)/cards/**` y `app/(app)/settings/**`
- **THEN** ninguna renderiza `<Spinner>` como estado de carga de contenido
- **AND** los `<Spinner>` que quedan están dentro de controles que esperan una acción del usuario

## REMOVED Requirements

### Requirement: Las rutas bajo `/settings` adoptan Variant C de in-page chrome

**Reason**: nombraba las rutas `/settings/categories/new`, `/[id]/edit` y `/[id]/subcategories/new`, que se borran, y describía un `CategoriesHeader` que conmuta entre cinco rutas y una línea de descripción con placeholder que el código ya no tiene: el chrome de cada sub-ruta vive en su propio layout.

**Migration**: el requirement «El encabezado de `/settings` y de sus categorías sigue visible mientras carga el contenido» describe el chrome tal como queda, con los mismos escenarios de `/settings` y `/settings/categories`.

### Requirement: Variant C aplica también a rutas hijas con loading.tsx

**Reason**: su lista de rutas y uno de sus escenarios nombran rutas de crear y editar que se borran (spec `web-app-shell`).

**Migration**: el requirement «Las rutas hijas con loading.tsx declaran su chrome en su propio layout» conserva la regla y la lista sin esas rutas.
