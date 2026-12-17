## 1. Inventario

- [x] 1.1 Buscar en `apps/mobile` los contenedores con `bg-card`, `border` y `rounded-*`, incluidos los `className` de varias líneas, y separar tarjetas de controles (campos, chips, botones de ícono, opciones seleccionables), recuadros punteados y superficies de otra jerarquía (`rounded-3xl`, que replican la web).

## 2. Conversión

- [x] 2.1 Pantallas de `app/` y componentes de Inicio, Actividad, movimientos, recurrencias, Hogar y Ajustes: componen `Card`, sin clases de radio, borde, fondo ni sombra en su `className`.
- [x] 2.2 Componentes de Tarjetas, Cuentas, Categorías y Ahorro: ídem.
- [x] 2.3 Tarjetas tocables enteras: un `Pressable` envuelve al `Card`, con el mismo comportamiento y accesibilidad.
- [x] 2.4 Verificar: la búsqueda de `bg-card` junto a `border` y `rounded-` en `apps/mobile` solo devuelve controles, recuadros punteados, superficies `rounded-3xl` y las dos tarjetas con tono propio anotadas.

## 3. Cierre

- [x] 3.1 `pnpm typecheck:mobile`, lint y tests de mobile en verde.
- [x] 3.2 Recorrida visual de las pantallas tocadas: queda a cargo del usuario en la revisión del PR.
