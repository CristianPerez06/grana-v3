## Why

Desde la mudanza a Neon (#241), la web le pide a Neon un pase nuevo (el permiso de corta duración que dice quién sos) para cada lectura de datos, en el navegador y en el servidor. Navegando un rato, Neon empieza a rechazar esos pedidos por exceso, y secciones enteras aparecen con error o vacías hasta que pasa un minuto (issue #242).

## What Changes

- **Navegador:** todas las lecturas de la sesión comparten un solo pase, sin importar desde qué pantalla se piden, hasta poco antes de que venza. Al salir de la cuenta el pase se descarta. Es lo que la especificación ya pedía y el código no cumplía: cada lectura armaba su propio cliente y con él un pase nuevo.
- **Servidor:** reusa el pase mientras la sesión sea la misma, en lugar de pedirlo en cada consulta. Si una acción cambia de sesión a mitad de un pedido, el pase viejo no se usa.
- **El celular no cambia:** ya tiene un solo cliente y conserva su pase.

No se toca el modo en que el sitio valida la sesión en cada página.

## Capabilities

### New Capabilities

### Modified Capabilities
- `web-data-access`: el pase del navegador se comparte entre todas las lecturas de la sesión, y el servidor reusa el suyo mientras la sesión sea la misma.

## Impact

`apps/web/lib/backend/client.ts`, `apps/web/lib/backend/server.ts`, `apps/web/app/(app)/_components/app-query-provider.tsx` y sus tests. Sin cambios en la base ni en la app nativa.
