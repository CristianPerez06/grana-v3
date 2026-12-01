## Why

Supabase reemplazó sus claves de acceso: la `anon` y la `service_role` (formato JWT) pasan a ser la **publishable key** (`sb_publishable_…`) y la **secret key** (`sb_secret_…`), y las viejas dejan de funcionar a principios de 2027. Grana ya usaba la publishable key en web y en mobile, y el 2026-12-01 se desactivaron las claves viejas en el proyecto. La app siguió funcionando (#207).

Lo que quedó atrás es lo escrito. `db-access-boundary` y `profiles` definen la seguridad de la base en términos de la "anon key", que ya no existe, y `SUPABASE_SETUP.md` enseña a configurar el proyecto con claves que el panel ya no ofrece. Para quien usa la app no cambia nada.

## What Changes

- `db-access-boundary` deja de nombrar la anon key: la clave pública es la publishable key, que entra con el mismo rol `anon`, así que la frontera no cambia. Suma dos reglas que hoy sólo viven en el panel de Supabase: las claves heredadas quedan desactivadas, y ninguna app carga una clave secreta ni la `service_role` (saltean RLS).
- `profiles`: el escenario del RPC sin sesión pasa a hablar de la publishable key.
- `SUPABASE_SETUP.md` explica la configuración con **Settings → API Keys** y la publishable key, y deja de pedir la `service_role`.
- `README.md` y `apps/mobile/EAS_SETUP.md` ajustan las pocas menciones sueltas a la anon key.

Fuera de alcance: renombrar las variables `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` o el parámetro `anonKey` de `@grana/supabase` (obliga a cambiarlas a la vez en Vercel y EAS), y migrar las claves de firma de JWT, que es otra migración, opcional y sin fecha.

## Capabilities

### New Capabilities

(ninguna)

### Modified Capabilities

- `db-access-boundary`: los requirements "El rol `anon` no tiene acceso a ningún dato de `public`" y "Las funciones ejecutables declaran su rol explícitamente" pasan a nombrar la publishable key; el primero suma que las claves heredadas quedan desactivadas y que las apps no cargan claves secretas. El `Purpose` se ajusta en el mismo sentido.
- `profiles`: el requirement "La lectura de profiles de convivientes expone solo las columnas del allowlist" pasa a nombrar la publishable key en su escenario sin sesión.

## Impact

- Sólo documentación: dos specs maestras, `SUPABASE_SETUP.md`, `README.md` y `apps/mobile/EAS_SETUP.md`.
- Sin cambios de código, migraciones ni configuración. La desactivación de las claves viejas ya se hizo en el panel de Supabase.
