## Why

Los filtros de movimientos están escritos dos veces: una en la web y otra en la app nativa. Hoy se comportan casi igual, pero cada filtro nuevo hay que agregarlo dos veces («Compartido» y «Pagó» ya pasaron por eso). Con el tiempo, el mismo filtro termina funcionando distinto en el celular y en la web. Ya pasa en dos cosas que se ven: el panel de filtros responde distinto en cada app, y el celular no ofrece «Sin subcategoría».

## What Changes

- **Una sola versión de los filtros, compartida por las dos apps.** Las reglas pasan a vivir una sola vez en la librería compartida de movimientos, y la web y la app nativa solo las usan. Valen para Actividad y para el detalle de una cuenta. Las reglas son:
  - qué filtros hay y con qué arrancan al entrar;
  - qué se borra con cada «Limpiar»;
  - qué cuenta el número del botón «Filtros»;
  - qué chips se muestran;
  - cuándo la lista de una categoría suma lo mismo que el gráfico;
  - qué mensaje sale cuando la lista queda vacía;
  - cuándo la lista vuelve a la primera página.
- **El panel de filtros espera a «Aplicar», en las dos apps.** Elegís los filtros, tocás «Aplicar» y recién ahí cambia la lista. Si cerrás el panel sin aplicar, se descarta lo que cambiaste. Ya funciona así en el celular; cambia en la web, donde hoy cada elección se aplica al instante.
- **El celular ofrece «Sin subcategoría».** Pasa a tenerlo como la web: con una categoría elegida, deja ver solo sus movimientos que no tienen subcategoría.
- **La búsqueda ignora los espacios de más, en las dos apps.** Hoy la web los manda tal cual.
- **La lista vuelve a la primera página solo cuando cambia lo que se pide.** Si tenías la lista expandida con «Cargar más» y tocás algo que no cambia los resultados, no se te achica. Es la regla que ya sigue el celular.
- Se borra lo que ya nadie usa: las acciones de cambiar de mes que le quedaron a la web, de cuando Actividad tenía selector de mes.

Qué NO se hace:
- **El panel no se unifica.** Cada app sigue dibujando el suyo, como pide la regla de web y nativo.
- **La forma de filtrar no cambia.** Actividad sigue filtrando en la base de datos y el detalle de cuenta en la memoria del dispositivo, cada uno por su razón.

## Capabilities

### New Capabilities

(ninguna)

### Modified Capabilities

- `transactions`: el panel de filtros espera a «Aplicar» en las dos plataformas; el filtro de subcategoría (con «Sin subcategoría») vale también en nativo; y se agrega la regla de que web y nativo comparten una sola implementación de los filtros, con la búsqueda recortada y la vuelta a la primera página solo cuando cambia lo que se pide.

## Impact

- `packages/transactions`: módulo nuevo con el estado de los filtros, sus transiciones y sus lecturas derivadas, con tests.
- **Web:**
  - se reemplazan:
    - `apps/web/lib/transactions/filters-state.ts`;
    - el conteo y los chips de `lib/transactions/components/movement-filters.tsx`;
    - la lógica de drill y de estado vacío de `activity/_components/movement-list-container.tsx` y de los contenedores de `accounts/[id]`;
  - el panel pasa a trabajar con un borrador.
- **Nativo:**
  - se reemplazan `apps/mobile/lib/transactions/feed-filters.ts` y la parte compartible de `lib/accounts/movement-filters.ts`;
  - `activity/index.tsx` y el detalle de cuenta pasan a armar sus chips desde la librería;
  - `MovementFiltersSheet` suma «Sin subcategoría».
- No cambia nada en la base de datos ni en la forma de pedir los datos.
