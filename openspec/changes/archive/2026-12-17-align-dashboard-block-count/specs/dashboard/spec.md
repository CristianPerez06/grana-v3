## MODIFIED Requirements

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
