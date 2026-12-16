## MODIFIED Requirements

### Requirement: Cada sección de /activity fetchea independientemente y entrega su propio loading/error

`apps/web` SHALL renderizar las secciones de `/activity` (el botón «Por revisar» del encabezado, `MovementFilters`, `MovementList`) como componentes client que fetchean independientemente vía TanStack Query. Cada sección SHALL exhibir su propio estado de loading y su propio estado de error, sin bloquear el render de las demás. El botón «Por revisar» no muestra skeleton: mientras lee no aparece, y si su lectura falla tampoco aparece, como define la spec `recurring-occurrences`.

NO SHALL haber un fetch monolítico server-side que awaitee múltiples queries antes del primer render. Cada `useQuery` se ejecuta tan pronto el componente se monta y muestra resultado en cuanto resuelve.

#### Scenario: Una sección lenta no bloquea las rápidas

- **WHEN** la página de movimientos (sección de la lista) tarda 2s mientras la lectura de lo pendiente resuelve en 100ms
- **THEN** el botón «Por revisar» aparece en el encabezado a los 100ms
- **AND** la lista muestra su skeleton hasta los 2s
- **AND** ambos son visibles simultáneamente en la pantalla

#### Scenario: Una sección que falla no derrumba el resto

- **WHEN** la lista de movimientos falla con error
- **THEN** la lista muestra su mensaje de error con un botón "Reintentar"
- **AND** el encabezado, con su botón «Por revisar», sigue visible y operativo

#### Scenario: El "Reintentar" de una sección refetcha solo esa query

- **WHEN** el usuario clickea "Reintentar" en una sección que falló
- **THEN** TanStack refetcha solo la query asociada a esa sección
- **AND** las otras secciones no se reconsultan
