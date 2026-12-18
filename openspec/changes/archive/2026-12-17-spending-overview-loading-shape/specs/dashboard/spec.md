## MODIFIED Requirements

### Requirement: Las secciones del dashboard renderizan su estado de carga como skeleton shape-matched

Cada bloque del dashboard que tiene estado de carga propio SHALL renderizar durante ese estado un **skeleton shell shape-matched**: una composición de bloques rectangulares con animación pulse que respeta la forma final del contenido —mismos radios, misma altura aproximada, misma cantidad de bloques— para que la pantalla no salte al resolverse.

Un bloque que falla SHALL degradar sin arrastrar al resto de la pantalla: el error queda contenido en su bloque.

NO SHALL usarse como visual de carga: un spinner centrado, un mensaje textual ("Cargando…"), el **estado vacío** de la sección, ni sus **montos en cero**. Los dos últimos son la falla más grave de las cuatro, porque no son placeholders neutros sino afirmaciones: mientras la lectura no resolvió, "Sin gastos este mes" y "$ 0" le dicen al usuario algo que la app todavía no sabe, y que muchas veces es falso.

**Composición.** Los bloques del dashboard resuelven su carga de tres maneras distintas, y la diferencia no es estilística. Todo bloque del dashboard SHALL estar nombrado en exactamente una de ellas; uno que se sume a la composición SHALL sumarse acá, y este requisito NO SHALL fijar cuántos bloques hay:

1. **"Saldo disponible total"** SHALL cargar con **un solo skeleton para la card completa** —zona oscura, "Dónde está" y "Resumen del mes"—, aun cuando sus zonas se alimentan de dos lecturas distintas (el saldo y el resumen mensual). Al compartir card, un skeleton por zona la haría armarse a saltos delante del usuario. Es también la excepción a la regla de encabezado del punto 2: en esta card el rótulo y el importe SON el contenido, no chrome alrededor de él.
2. **"Cuánto gastaste"**, **"Compromisos del próximo mes"** y **«¿En qué se fue?»** SHALL conservar su **encabezado real desde el primer paint** y skeletonear únicamente el cuerpo. El encabezado no depende de la lectura, y esconderlo hace que la card aparezca de la nada en vez de llenarse. Es la misma regla que el spec `route-loading-and-errors` fija para el chrome de ruta, un nivel más abajo. Qué es encabezado en cada card:
   - "Cuánto gastaste" y "Compromisos del próximo mes": título, subtítulo de mes donde exista, y el link de la card.
   - «¿En qué se fue?»: el título, la bajada y las pestañas Egresos / Ingresos, **según el modo que la card tiene elegido** —en Egresos, «En qué se fue» y «Gastos del mes» con Egresos marcado; en Ingresos, «De dónde vino» y su bajada con Ingresos marcado—. Las pestañas SHALL verse pero NO SHALL responder al toque hasta que la lectura resuelva. El toggle ARS | USD NO forma parte del encabezado de carga: su presencia depende de una lectura (si el usuario usa dólares), y dibujarlo antes de saberlo prometería un control que puede no existir. Dona y ranking son el cuerpo.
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
- **AND** tocar una pestaña no hace nada hasta que la lectura resuelve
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
