## Why

Las specs no se ponen de acuerdo sobre qué muestra la pantalla de inicio. La spec `dashboard` fija cinco bloques: Saldo, Cuánto gastaste, Compromisos, ¿En qué se fue? y Compartido. Pero otros textos dicen «cuatro», y un escenario de `mobile-app-shell` todavía nombra la composición vieja (Hero, Lo que viene, Balance del mes, Tarjetas), que hoy está prohibida. Quien usa la app no lo nota; quien lee las specs no sabe qué tiene que mostrar la pantalla (issue #273).

## What Changes

Solo cambia el texto de las specs. La app ya muestra los cinco bloques en la web y en el celular.

- **`mobile-app-shell`:** el requisito del arranque deja de contar secciones y remite al requisito de `dashboard` que fija la composición. Su escenario deja de nombrar los bloques viejos.
- **`dashboard`:** el requisito de la pantalla nativa deja de decir «cuatro bloques» y remite a ese mismo requisito.
- **`dashboard`:** la regla de nombres de componentes suma los de ¿En qué se fue?. Además se corrigen dos escenarios de esa regla que nombraban componentes que ya no existen (`SpentThisMonthSection`, `HeroSection`).

Queda afuera el requisito de los esqueletos de carga, que también dice «cuatro bloques» pero no dice cómo carga ¿En qué se fue?. Arreglarlo bien obliga a revisar la app y no es solo texto; va a `findings.md`.

## Capabilities

### New Capabilities

(ninguna)

### Modified Capabilities

- `mobile-app-shell`: «La app mobile arranca correctamente» remite a `dashboard` en vez de contar bloques.
- `dashboard`: «Los componentes del dashboard mobile siguen la convención de naming espejo del web» y «La pantalla `(app)/dashboard` mobile renderiza las secciones del dashboard con tolerancia a fallas parciales» dejan de contar bloques.

## Impact

Solo `openspec/specs/mobile-app-shell` y `openspec/specs/dashboard`. Sin código, sin migraciones y sin cambios visibles.
