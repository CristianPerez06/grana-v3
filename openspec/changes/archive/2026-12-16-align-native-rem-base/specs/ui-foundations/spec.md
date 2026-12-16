## ADDED Requirements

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
