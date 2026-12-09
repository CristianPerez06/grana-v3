# Copiar las personas y sus datos de Supabase a Neon

Procedimiento para llevar a una rama de Neon todas las cuentas de Grana y todo lo que cada persona cargó, y comprobar que llegó igual. Se puede seguir sin contexto previo y se puede repetir: si algo sale mal, se limpia la rama y se vuelve a empezar.

## Qué hace falta

- `psql` 17 o más nuevo. En macOS: `brew install libpq`, y queda en `/opt/homebrew/opt/libpq/bin/psql`.
- La cadena de conexión de **Supabase**, la del *session pooler* (Supabase → Connect → Session pooler). La conexión directa (`db.<proyecto>.supabase.co`) solo funciona por IPv6, y muchas redes no lo tienen.
- La cadena de conexión de la **rama de Neon** de destino (Neon → la rama → Connect), conexión directa, sin *pooling*.

Las cadenas llevan contraseña: se pasan como variables de entorno en la terminal y **nunca se escriben en un archivo del repo**.

## Antes de copiar

1. **La rama de destino tiene el esquema y el catálogo.** Si es nueva, aplicar en orden las migraciones de `database/migrations/` (0001, 0002, 0003…) con `psql -v ON_ERROR_STOP=1 -f <archivo>`. Después, en la consola de Neon, página de la Data API de esa rama: «Refresh schema cache».
2. **La rama de destino no tiene personas.** Si alguien se registró para probar, correr `database/scripts/reset-people.sql` sobre ella. Borra a todas las personas y sus datos y deja el catálogo. No tiene vuelta atrás.
3. **Supabase y Neon tienen las mismas tablas y columnas.** El script lo comprueba y se niega a seguir si no. Si falla acá, falta aplicar una migración de un lado: la base de Supabase puede ir adelantada respecto de `main`.

## Copiar

Desde la raíz del repo:

```bash
SOURCE_DB_URL='<cadena de Supabase>' \
TARGET_DB_URL='<cadena de la rama de Neon>' \
PSQL=/opt/homebrew/opt/libpq/bin/psql \
database/scripts/copy-from-supabase.sh
```

El script:

1. Comprueba que el destino está vacío de personas, que las tablas y columnas coinciden, y que conoce todas las tablas de `public` (una tabla nueva que no figura en su lista lo detiene).
2. Lee de Supabase a una carpeta temporal privada, que borra al terminar:
   - **Las personas**, desde `auth.users`: el mismo `id`, el email, el nombre y si el email está confirmado. **Sin contraseña**: la huella de Supabase rompe el inicio de sesión de Neon.
   - **Sus datos**, tabla por tabla. Del catálogo (monedas, redes, bancos, categorías y subcategorías) copia solo las filas que creó una persona o un hogar: las del sistema ya las trae `0002_seed_catalog.sql` con los mismos ids.
3. Carga todo en Neon **en una sola transacción**, con los triggers de Grana apagados mientras tanto: los datos ya son válidos, y algunos triggers reescribirían filas. Las claves foráneas sí se controlan. Si algo falla, no queda nada cargado.
4. Corre `database/scripts/verify-copy.sql` en las dos bases y compara la salida línea por línea.

## Las tres verificaciones

El script termina bien solo si todas pasan. Debe decir:

```
Identical: 26 tables, <N> balances, <N> people.
neon-only|accounts with a password|0
neon-only|disabled triggers in public|0
```

- **Filas y huella por tabla**: cada tabla de `public`, catálogo incluido, tiene la misma cantidad de filas y el mismo contenido (md5 de cada fila). Si el catálogo de Supabase cambió después de escribir `0002_seed_catalog.sql`, aparece acá.
- **Saldo por cuenta y moneda**: el número que ve la persona (saldo inicial más movimientos, cortado a hoy en Argentina), calculado con la misma función que usa la app.
- **Las personas**: mismo `id` y email en los dos lados.

Y dos controles solo de Neon: ninguna cuenta copiada tiene contraseña todavía, y ningún trigger quedó apagado.

`verify-copy.sql` también se puede correr suelto, en cualquiera de las dos bases, para mirar el estado.

## Después de copiar

- Cada persona entra **una vez** por «Olvidé mi contraseña»: le llega un código de 6 dígitos y elige una contraseña nueva. Desde ahí entra normalmente y ve sus cuentas, movimientos y saldos.
- Al entrar, la app llama a `ensure_user_bootstrap()`. Para una cuenta copiada no crea nada, porque su perfil y su Billetera ya llegaron con la copia.

## Si algo sale mal

- **El script se detuvo antes de cargar**: no tocó Neon. Corregir lo que dice y volver a correrlo.
- **Falló la carga**: la transacción se deshizo y Neon quedó como estaba. Volver a correrlo.
- **Las verificaciones no coinciden**: los datos quedaron cargados. Mirar la diferencia que muestra el script; para empezar de nuevo, correr `reset-people.sql` y repetir la copia.
