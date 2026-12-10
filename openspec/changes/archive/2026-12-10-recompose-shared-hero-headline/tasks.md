# Tareas

## 1. Textos

- [x] 1.1 Agregar `shared.dashboard.trend_vs` ("que en {month}") y
      `shared.dashboard.trend_same_label` ("Igual") en `es.json` y `en.json`,
      para los dos renglones del bloque de comparación
- [x] 1.2 Conservar `trend_more`, `trend_less`, `trend_same` y `trend_no_prior`:
      dejan de dibujarse, pero son el **texto accesible** del bloque (la frase
      completa que lee un lector de pantalla cuando ve una flecha)

## 2. Web (`apps/web`)

- [x] 2.1 `hero-section.tsx`: sacar el título a su propia fila, sin cifras
- [x] 2.2 `hero-section.tsx`: agrupar las dos cifras a la izquierda — el neto en
      pesos y, debajo, el neto en USD con la presentación de la card de Inicio
      (pill + monto), solo cuando el mes tuvo actividad en dólares, y sin la
      palabra "neto" al lado
- [x] 2.3 `hero-section.tsx`: llevar la comparación al costado del titular, en
      dos renglones (flecha + porcentaje; el mes con el que compara), con la
      frase completa como texto accesible y sin flecha cuando no hay con qué
      comparar
- [x] 2.4 `hero-section.tsx`: dejar el bruto y los reintegros debajo de la
      comparación, del mismo lado
- [x] 2.5 `hero-skeleton.tsx`: seguir la cabecera nueva, para que nada salte
      cuando llega la lectura

## 3. Nativo (`apps/mobile`)

- [x] 3.1 `SharedHero.tsx`: misma recomposición — título solo, las dos cifras a
      la izquierda con la presentación de la card de Inicio nativa, la
      comparación al costado
- [x] 3.2 `SharedHero.tsx`: `accessibilityLabel` con la frase completa en el
      bloque de comparación
- [x] 3.3 `HogarSkeleton.tsx`: seguir la cabecera nueva

## 4. Validación

- [x] 4.1 `pnpm typecheck` y `pnpm typecheck:mobile`
- [x] 4.2 `pnpm lint` y `pnpm lint:mobile`
- [x] 4.3 `pnpm --filter web build`
- [x] 4.4 Las dos traducciones alineadas (mismas claves, mismas variables)
- [x] 4.5 `pnpm openspec:validate` y los dos greps de placeholder
- [x] 4.6 QA del usuario: web a ancho de teléfono (Galaxy A55) y escritorio, y
      nativo en device; un mes con dólares y uno sin, un mes que gastó más y
      uno que gastó menos, y el primer mes del hogar (sin mes anterior)
