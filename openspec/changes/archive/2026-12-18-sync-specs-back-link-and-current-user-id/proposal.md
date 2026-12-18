## Why

Las reglas quedaron atrasadas respecto de la app en dos puntos (issue #308). No cambia nada para quien usa Grana; el costo es para quien lee las reglas para trabajar, persona o IA, que sigue instrucciones que ya no valen:

1. El «Volver» de las pantallas hijas de la web: el requirement de `page-header` nombra componentes que ya no existen y describe un estilo que hoy solo usa una parte de las pantallas; `movement-detail` pide además un «Volver» de ícono solo, que la ficha ya no muestra, y un menú de acciones que fue reemplazado por dos íconos.
2. `auth.uid()` en siete specs: desde la mudanza a Neon, la base lee la identidad de quien llama solo con `public.current_user_id()` (spec `db-access-boundary`).

## What Changes

- `page-header`: el requirement del «Volver» de las rutas hijas pasa a describir lo que ve la persona —un link con flecha y el nombre del destino, que va siempre al padre y no depende del historial— y las tres formas que existen hoy (la de `PageHeader`, la línea en negrita sobre la ficha de una cuenta o tarjeta, y la barra superior del detalle de un movimiento o de una regla), sin nombres de componentes ni rutas de archivos.
- `movement-detail`: se elimina el requirement del «Volver» de ícono solo; la topbar del requirement principal describe el chevron con label y las dos acciones en íconos (Eliminar, Editar), sin menú; el escenario del origen cubre los tres destinos.
- `accounts`, `categories`, `guidance`, `schema-base`, `profiles`, `transactions`, `cards`: `auth.uid()` pasa a `public.current_user_id()`. El escenario del alta de la cuenta inicial en `accounts` deja de nombrar un trigger de signup que ya no existe y describe `ensure_user_bootstrap()`.

Qué no se hace: tocar código, ni unificar las tres formas del «Volver» en una sola (sería un cambio visual, con su propio change).

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `page-header`, `movement-detail`, `accounts`, `categories`, `guidance`, `schema-base`, `profiles`, `transactions`, `cards`.

## Impact

Solo documentación (`openspec/specs/`). `db-access-boundary` nombra `auth.uid()` a propósito, para prohibirlo, y queda como está.
