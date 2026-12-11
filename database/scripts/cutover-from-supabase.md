# El día del cambio: de Supabase a Neon

Este archivo tiene dos partes. **El día del cambio** es la lista completa, en orden, de lo que se hace después de mergear `move-to-neon`: cada paso dice cómo se comprueba. **La copia** explica en detalle el paso que mueve los datos.

## El día del cambio

Todo en una sola sesión, en el orden de la lista. Entre la copia (paso 4) y el deploy (paso 7) lo que alguien cargue en el sitio viejo va a Supabase y se pierde: por eso se avisa antes y la ventana es corta.

### Antes del día

1. **Las variables nuevas están cargadas** (tarea 9.3 del change). En Vercel, Production y Preview: `NEXT_PUBLIC_NEON_DATA_API_URL`, `NEON_AUTH_URL` y `NEON_AUTH_COOKIE_SECRET`, con las direcciones de la rama `production`. En el entorno `production` de EAS: `EXPO_PUBLIC_NEON_AUTH_URL`, `EXPO_PUBLIC_NEON_DATA_API_URL` y `EXPO_PUBLIC_WEB_ORIGIN` (el sitio real). Las de Supabase se quedan hasta el paso 11: el sitio actual todavía las usa.
   - Se comprueba: `pnpm --filter mobile exec eas env:list --environment production --format short` lista las tres de Neon; en Vercel, Settings → Environment Variables muestra las tres en los dos entornos.
2. **La dirección del sitio es de confianza en la rama `production`** de Neon (Auth → direcciones de confianza).
   - Se comprueba: en la consola de Neon, la lista de la rama la muestra.
3. **El PR de `move-to-neon` está listo**: CI en verde, change archivado, `pnpm verify` y `pnpm openspec:check` pasan en la rama. No se mergea todavía.
   - Se comprueba: los checks del PR en verde.

### El día

1. **Avisar a las personas activas** (3 de 10 en los últimos 30 días al medirlo): que durante un rato no carguen nada, y que después van a entrar una vez por «Olvidé mi contraseña».
   - Se comprueba: cada persona activa respondió que leyó el aviso.
2. **Esquema en `production`**: ya tiene las migraciones `0001`, `0002` y `0003` desde el 2026-12-09. Si `main` sumó otra en `database/migrations/` desde entonces, aplicarla ahora y refrescar la estructura de la API de datos.
   - Se comprueba: `database/validate_schema.sql` en el SQL Editor de la rama termina sin error.
3. **Vaciar las personas de `production`**: el ensayo del 2026-12-09 dejó cargada una copia vieja. Correr `database/scripts/reset-people.sql` sobre la rama.
   - Se comprueba: el script termina con «no people left».
4. **Copiar** cuentas y datos con `database/scripts/copy-from-supabase.sh` (ver «La copia», abajo).
   - Se comprueba: el script termina con las tres verificaciones idénticas (filas y huella por tabla, saldo por cuenta y moneda, personas), ninguna cuenta con contraseña y ningún trigger apagado.
5. **Comprobar cuenta por cuenta**: la consulta de «Cada cuenta tiene lo suyo», abajo, en las dos bases.
   - Se comprueba: las dos salidas son iguales línea por línea, una por cada una de las 10 cuentas, y todas con profile y al menos una cuenta de efectivo.
6. **Mergear el PR** de `move-to-neon` con «Squash and merge».
   - Se comprueba: `main` tiene el commit y CI corre en verde.
7. **Deploy web**: Vercel publica `main` solo.
   - Se comprueba: el deploy de producción figura «Ready» y en el sitio real «Olvidé mi contraseña» con tu cuenta manda el código; después de elegir la contraseña ves tus cuentas, movimientos y saldos.
8. **Build nativo**: `pnpm --filter mobile exec eas build --platform android --profile production` (y iOS cuando haya cuenta de Apple), y repartirlo a quien usa la app. **Las apps instaladas antes del cambio siguen apuntando a Supabase**: hay que reemplazarlas.
   - Se comprueba: en un teléfono con el build nuevo, entrar con tu cuenta y ver tus datos.
9. **Cada persona activa entra** por «Olvidé mi contraseña».
   - Se comprueba: cada una confirma que ve sus cuentas y sus saldos. En `production`, `SELECT count(*) FROM neon_auth.account` sube a medida que entran.
10. **Esperar unos días de uso normal** antes de soltar Supabase: es la ventana para volver atrás.
11. **Quitar las variables de Supabase**: en Vercel (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) y en EAS (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`).
    - Se comprueba: `eas env:list` y la página de variables de Vercel ya no las muestran, y el sitio sigue andando después de un redeploy.
12. **Pausar el proyecto de Supabase**, y **borrarlo una semana después** si nadie lo necesitó.
    - Se comprueba: el panel de Supabase lo muestra pausado; una semana más tarde, ya no figura.
13. **Borrar el proyecto descartable de Neon** `grana-test`, el de las pruebas del change.
    - Se comprueba: la consola de Neon solo lista el proyecto «Grana».

### Cómo volver atrás

Hasta el paso 12, Supabase sigue intacto con todos los datos hasta el momento de la copia.

1. Revertir el commit de `move-to-neon` en `main` con un PR de revert, y dejar que Vercel publique.
2. Si ya se quitaron, volver a cargar las variables de Supabase en Vercel y EAS.
3. Repartir un build nativo hecho desde el `main` revertido.
4. Avisar a las personas activas: **lo que cargaron en Neon después de la copia no vuelve** y hay que cargarlo de nuevo. Para saber qué fue, comparar `verify-copy.sql` en las dos bases.

Cuanto más tarde se vuelve atrás, más se pierde: por eso el paso 10 espera antes de soltar Supabase.

### Cada cuenta tiene lo suyo

La misma pregunta en las dos bases: por cada persona, si tiene profile, cuántas cuentas de efectivo y cuántos movimientos. Se corre con `psql -At` y se comparan las salidas con `diff`.

En Supabase:

```sql
SELECT u.email,
       EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id) AS profile,
       (SELECT count(*) FROM public.accounts a WHERE a.user_id = u.id AND a.type = 'cash') AS efectivo,
       (SELECT count(*) FROM public.transactions t WHERE t.user_id = u.id) AS movimientos
FROM auth.users u
ORDER BY u.email;
```

En Neon, la misma consulta cambiando `auth.users` por `neon_auth."user"`.

## La copia

Procedimiento para llevar a una rama de Neon todas las cuentas de Grana y todo lo que cada persona cargó, y comprobar que llegó igual. Se puede seguir sin contexto previo y se puede repetir: si algo sale mal, se limpia la rama y se vuelve a empezar.

### Qué hace falta

- `psql` 17 o más nuevo. En macOS: `brew install libpq`, y queda en `/opt/homebrew/opt/libpq/bin/psql`.
- La cadena de conexión de **Supabase**, la del *session pooler* (Supabase → Connect → Session pooler). La conexión directa (`db.<proyecto>.supabase.co`) solo funciona por IPv6, y muchas redes no lo tienen.
- La cadena de conexión de la **rama de Neon** de destino (Neon → la rama → Connect), conexión directa, sin *pooling*.

Las cadenas llevan contraseña: se pasan como variables de entorno en la terminal y **nunca se escriben en un archivo del repo**.

### Antes de copiar

1. **La rama de destino tiene el esquema y el catálogo.** Si es nueva, aplicar en orden las migraciones de `database/migrations/` (0001, 0002, 0003…) con `psql -v ON_ERROR_STOP=1 -f <archivo>`. Después, en la consola de Neon, página de la Data API de esa rama: «Refresh schema cache».
2. **La rama de destino no tiene personas.** Si alguien se registró para probar, correr `database/scripts/reset-people.sql` sobre ella. Borra a todas las personas y sus datos y deja el catálogo. No tiene vuelta atrás.
3. **Supabase y Neon tienen las mismas tablas y columnas.** El script lo comprueba y se niega a seguir si no. Si falla acá, falta aplicar una migración de un lado: la base de Supabase puede ir adelantada respecto de `main`.

### Copiar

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

### Las tres verificaciones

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

### Después de copiar

- Cada persona entra **una vez** por «Olvidé mi contraseña»: le llega un código de 6 dígitos y elige una contraseña nueva. Desde ahí entra normalmente y ve sus cuentas, movimientos y saldos.
- Al entrar, la app llama a `ensure_user_bootstrap()`. Para una cuenta copiada no crea nada, porque su perfil y su Billetera ya llegaron con la copia.

### Si algo sale mal

- **El script se detuvo antes de cargar**: no tocó Neon. Corregir lo que dice y volver a correrlo.
- **Falló la carga**: la transacción se deshizo y Neon quedó como estaba. Volver a correrlo.
- **Las verificaciones no coinciden**: los datos quedaron cargados. Mirar la diferencia que muestra el script; para empezar de nuevo, correr `reset-people.sql` y repetir la copia.
