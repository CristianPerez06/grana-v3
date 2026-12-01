# Guía de setup de Supabase — grana-v3

Pasos punta a punta para integrar Supabase en este proyecto Next.js 16 App Router, tanto para **autenticación** como para **acceso a base de datos**, usando el paquete `@supabase/ssr` (que tiene buen soporte para SSR).

> **Un único proyecto Supabase para web y mobile.** Tanto `apps/web` como `apps/mobile` (Expo) consumen el mismo proyecto: misma base de datos, mismas migraciones, mismos templates de email, mismos usuarios. Cambian sólo los wrappers del cliente: web usa `@supabase/ssr` (cookies de Next) y mobile usa `@supabase/supabase-js` y guarda la sesión con `expo-secure-store`, que la cifra en el almacenamiento seguro del teléfono (`apps/mobile/lib/supabase.ts`). La configuración de provider, URLs de redirect y templates descripta abajo aplica a ambas plataformas — usá la misma `Project URL` y **publishable key** en los `.env` de cada app. Agregá la(s) URL(s) de redirect de mobile (por ejemplo `grana://auth/callback` o el deeplink que use tu build de Expo) además de las de web.

---

## 1. Crear el proyecto en Supabase

1. Andá a [supabase.com](https://supabase.com) e iniciá sesión.
2. **New project** → elegí una organización, ponele un nombre (por ejemplo `grana-v3`), elegí un password fuerte para la base y la región más cercana.
3. Esperá ~2 minutos a que se aprovisione.
4. Copiá los dos valores que usa la app:
   - **Project URL** (Project Settings → Data API) → `NEXT_PUBLIC_SUPABASE_URL`
   - **Publishable key** (Project Settings → API Keys, empieza con `sb_publishable_`) → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

   La variable conserva el nombre `..._ANON_KEY` por historia, pero el valor es la publishable key: entra a la base con el rol `anon` cuando no hay sesión, igual que la anon key que reemplazó.

   No uses las claves de la pestaña **Legacy API Keys** (`anon` y `service_role`, que empiezan con `eyJ…`): en este proyecto están desactivadas. Tampoco cargues una **Secret key** (`sb_secret_…`) en ninguna app: saltea RLS, y ni web ni mobile la necesitan (spec `db-access-boundary`).

---

## 2. Instalar paquetes

Desde la raíz del proyecto:

```bash
pnpm add @supabase/supabase-js @supabase/ssr
```

No instales la CLI de Supabase: este proyecto no la usa (ver § 8). El acceso tipado a la base
sale de `packages/supabase/src/types.ts`, que se mantiene a mano.

---

## 3. Variables de entorno

Cada app tiene su propio `.env`, dentro de su carpeta: Next.js y Expo lo cargan desde la carpeta de la app, no desde la raíz del repo. Copiá los ejemplos versionados y completalos:

```bash
cp apps/web/.env.example apps/web/.env
cp apps/mobile/.env.example apps/mobile/.env
```

```bash
# apps/web/.env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_<...>

# apps/mobile/.env
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_<...>
```

Los dos `.env` están en `.gitignore`; los `.env.example` sí se versionan. Si agregás una variable, sumala también al `.env.example` de esa app.

---

## 4. Crear los clientes de Supabase

App Router corre código en tres contextos distintos (browser, server components/actions y middleware). Cada uno necesita su propio cliente.

### 4.1 Cliente de browser — `lib/supabase/client.ts`

```ts
import { createBrowserClient } from '@supabase/ssr'

export const createClient = () =>
  createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  )
```

### 4.2 Cliente de server — `lib/supabase/server.ts`

```ts
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export const createClient = async () => {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            )
          } catch {
            // Called from a Server Component — middleware will refresh the session.
          }
        },
      },
    },
  )
}
```

### 4.3 Helper para el middleware — `lib/supabase/middleware.ts`

```ts
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export const updateSession = async (request: NextRequest) => {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          )
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          )
        },
      },
    },
  )

  // IMPORTANT: do not run any other code between createServerClient and getUser.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Redirect unauthenticated users away from protected routes.
  const protectedPrefixes = ['/dashboard', '/account']
  const isProtected = protectedPrefixes.some((p) =>
    request.nextUrl.pathname.startsWith(p),
  )
  if (!user && isProtected) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  return response
}
```

---

## 5. Agregar el middleware raíz — `middleware.ts`

Creá este archivo en la **raíz del proyecto** (al mismo nivel que `app/`):

```ts
import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

export const middleware = (request: NextRequest) => updateSession(request)

export const config = {
  matcher: [
    // Run on every request except static files and images.
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
```

Esto refresca las cookies de sesión en cada navegación — es necesario para que los Server Components puedan ver un usuario logueado.

---

## 6. Autenticación

### 6.1 Habilitar providers

En el dashboard de Supabase → **Authentication → Providers**:

- **Email** viene habilitado por default. Decidí si querés requerir confirmación de email (en grana-v3 sí, está activado).
- Para OAuth (Google, GitHub, etc.), habilitá el provider y agregá el client ID/secret. La redirect URL que Supabase te muestra hay que registrarla en el provider OAuth correspondiente.

### 6.2 Páginas de auth — `app/(auth)/`

El flujo de auth vive bajo el route group `(auth)` y comparte un layout tipo card centrada. Las páginas son: `login`, `signup`, `forgot-password`, `reset-password`. Cada page renderiza un `<Card>` + un Client Component de formulario que integra `react-hook-form` con los schemas de Yup en `lib/validation/auth.ts`.

Ver `app/(auth)/*/page.tsx` y `*-form.tsx` para los patrones canónicos.

### 6.3 Server actions — `ActionResult` tipado

Usamos un shape de retorno tipado para que los forms puedan renderizar errores localmente (sin querystrings `?error=...`).

```ts
// app/_actions/types.ts
export type ActionResult<T> =
  | { ok: true }
  | {
      ok: false
      fieldErrors?: Partial<Record<keyof T, string>>
      formError?: string
    }
```

Cada action valida con un schema Yup compartido (`lib/validation/`) y retorna este shape. El form levanta `fieldErrors` (por campo) y `formError` (global) vía `react-hook-form.setError` + un estado local. Los paths de éxito sí pueden hacer `redirect()` directamente (p. ej. `loginAction` → `/dashboard`).

Para detalles de implementación ver:

- `lib/validation/auth.ts` — schemas + tipos
- `lib/validation/validate-action-input.ts` — helper de validación del lado server
- `app/_actions/*.ts` — `loginAction`, `signupAction`, `logoutAction`, `requestPasswordResetAction`, `resetPasswordAction`
- `app/auth/callback/route.ts` — maneja tanto confirmación de signup (OTP) como password recovery (PKCE)

### 6.4 Leer el usuario actual

En un Server Component:

```ts
import { createClient } from '@/lib/supabase/server'

export default async function Dashboard() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return <p>Hello {user?.email}</p>
}
```

Siempre usá `supabase.auth.getUser()` en el server (verifica el JWT). Para autorización en el server, no confíes en `getSession()`.

> **Nota**: los OAuth providers (Google, GitHub, etc.) están intencionalmente fuera de alcance para el setup inicial de grana-v3. La ruta `/auth/callback` hoy maneja confirmación de signup (OTP) y password recovery (PKCE); un OAuth callback la extendería.

---

## 7. Base de datos

### 7.1 Crear tablas

En el dashboard → **Table Editor** o **SQL Editor**. Ejemplo:

```sql
create table public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  title text not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);
```

### 7.2 Habilitar Row Level Security (RLS)

**Crítico.** Sin RLS, cualquiera con la publishable key (que es pública: va en el bundle) puede leer y escribir todo lo que el rol `anon` tenga permitido.

```sql
alter table public.todos enable row level security;

create policy "users read own todos"
  on public.todos for select
  using (auth.uid() = user_id);

create policy "users insert own todos"
  on public.todos for insert
  with check (auth.uid() = user_id);

create policy "users update own todos"
  on public.todos for update
  using (auth.uid() = user_id);

create policy "users delete own todos"
  on public.todos for delete
  using (auth.uid() = user_id);
```

### 7.3 Hacer un query desde un Server Component

```ts
import { createClient } from '@/lib/supabase/server'

export default async function TodosPage() {
  const supabase = await createClient()
  const { data: todos, error } = await supabase.from('todos').select('*').order('created_at', { ascending: false })
  if (error) throw error
  return <ul>{todos.map((t) => <li key={t.id}>{t.title}</li>)}</ul>
}
```

### 7.4 Mutar vía un Server Action

```ts
'use server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export const addTodo = async (formData: FormData) => {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')
  await supabase.from('todos').insert({ title: formData.get('title') as string, user_id: user.id })
  revalidatePath('/todos')
}
```

---

## 8. Los tipos de TypeScript, a mano

**Este proyecto no usa la CLI de Supabase.** No hay `supabase login`, ni `supabase link`, ni
`supabase gen types`. Los tipos del esquema viven en `packages/supabase/src/types.ts` y se
**editan a mano**: cuando una migración cambia el contrato público —una tabla, una columna, la
firma de un RPC o la forma de lo que devuelve— se escribe la entrada copiando lo que dice el SQL
que se aplicó, se compara contra él, y se corren `pnpm typecheck` y `pnpm typecheck:mobile`.

Conviene saber qué cubre eso y qué no: el typecheck demuestra que el código coincide con el
archivo, nunca que el archivo coincida con la base. Nada compara el esquema entero solo, así que
la comparación se hace migración por migración, mientras el SQL todavía está a la vista.

Y después tipá los clientes:

```ts
import type { Database } from '@/lib/supabase/database.types'
createBrowserClient<Database>(...)
createServerClient<Database>(...)
```

Regenerá los tipos cada vez que cambie el schema (vale la pena agregar un script `pnpm run types:db`).

---

## 9. Verificar

1. `pnpm dev`
2. Visitar `/login`, registrarse con un email de prueba y confirmar desde el email si está activada la confirmación.
3. Visitar una ruta protegida (por ejemplo `/dashboard`) — debería cargar cuando hay sesión y redirigir a `/login` cuando no.
4. Insertar una fila desde la UI, refrescar y confirmar que persiste.
5. Hacer logout y confirmar que la ruta protegida vuelve a redirigir.

---

## 10. Migración 0007 — módulo de cuentas (accounts)

### 10.1 Aplicar la migración

La migración vive en `supabase/migrations/0007_accounts.sql`. Para aplicarla:

1. Abrí el **SQL Editor** en el dashboard de Supabase de este proyecto.
2. Pegá el contenido completo de `supabase/migrations/0007_accounts.sql`.
3. Ejecutá. Al final deberías ver una fila de resumen con todos los flags en `true`:
   - `accounts_table_exists`: `true`
   - `account_currencies_table_exists`: `true`
   - `accounts_rls_enabled`: `true`
   - `account_currencies_rls_enabled`: `true`
   - `policy_count`: `8`
   - `trigger_installed`: `true`
   - `function_installed`: `true`
   - `default_accounts_count`: (número de usuarios existentes — ≥ 0)

Si algún flag es `false` o el bloque `DO $$ ... $$` de self-check lanzó una excepción, revisá la consola de errores del SQL Editor.

### 10.2 Actualizar los tipos TypeScript

Después de aplicar la migración, actualizá a mano `packages/supabase/src/types.ts` (ver § 8: la
CLI no se usa). Para esta migración eso significa agregar las tablas `accounts` y
`account_currencies` y el enum `account_type`, copiando nombres, tipos y nulabilidad del SQL que
acabás de pegar.

Después corré `pnpm typecheck` y `pnpm typecheck:mobile`. Verde ahí quiere decir que el código
coincide con el archivo; que el archivo coincida con la base lo sostiene la comparación que
acabás de hacer contra el SQL.

### 10.3 Verificar el trigger (test manual)

Para confirmar que el trigger `on_auth_user_created_default_account` funciona:

1. Creá un nuevo usuario de prueba desde `/signup` en la app.
2. En el dashboard de Supabase → **Table Editor → accounts**, verificá que se creó una fila con:
   - `name`: `Billetera` (renombrado en la migración 0012 — antes era `Efectivo`)
   - `type`: `cash`
   - `institution_id`: `null`
3. En **Table Editor → account_currencies**, verificá que hay dos filas para ese account: una en `ARS` y otra en `USD`, ambas con `initial_balance = 0`.

---

## 11. Migración 0008 — módulo de transacciones (transactions)

### 11.1 Aplicar la migración

La migración vive en `supabase/migrations/0008_transactions.sql`. Para aplicarla:

1. Abrí el **SQL Editor** en el dashboard de Supabase de este proyecto.
2. Pegá el contenido completo de `supabase/migrations/0008_transactions.sql`.
3. Ejecutá. Al final deberías ver una fila de resumen con todos los flags en `true`:
   - `transactions_table_exists`: `true`
   - `transaction_type_enum_exists`: `true`
   - `rls_enabled`: `true`
   - `policy_count`: `4`
   - `idx_account_currency_exists`: `true`
   - `idx_user_date_exists`: `true`
   - `idx_account_date_exists`: `true`

Si algún flag es `false` o el bloque `DO $$ ... $$` de self-check lanzó una excepción, revisá la consola de errores del SQL Editor.

### 11.2 Actualizar los tipos TypeScript

Después de aplicar la migración, editá a mano `packages/supabase/src/types.ts` con lo que la
migración agregó o cambió, copiándolo del SQL que acabás de pegar (ver § 8). Después corré
`pnpm typecheck` y `pnpm typecheck:mobile`.

Verificá que `packages/supabase/src/types.ts` incluye ahora la tabla `transactions` y el enum `transaction_type`.

---

## 12. Migración 0009 — transferencias y ajustes (add-transactions-transfer-and-adjustment)

### 12.1 Aplicar la migración

La migración vive en `supabase/migrations/0009_transactions_transfer_adjustment.sql`. Para aplicarla:

1. Abrí el **SQL Editor** en el dashboard de Supabase de este proyecto.
2. Pegá el contenido completo de `supabase/migrations/0009_transactions_transfer_adjustment.sql`.
3. Ejecutá. Al final deberías ver una fila de resumen con todos los flags en `true`:
   - `enum_transfer_ok`: `true`
   - `enum_adjustment_ok`: `true`
   - `column_dest_ok`: `true`
   - `chk_non_adj_ok`: `true`
   - `chk_nonzero_ok`: `true`
   - `chk_has_dest_ok`: `true`
   - `chk_diff_accts_ok`: `true`
   - `chk_no_dest_ok`: `true`
   - `idx_dest_ok`: `true`

Si algún flag es `false` o el bloque `DO $$ ... $$` de self-check lanzó una excepción, revisá la consola de errores del SQL Editor.

### 12.2 Actualizar los tipos TypeScript

Después de aplicar la migración, editá a mano `packages/supabase/src/types.ts` con lo que la
migración agregó o cambió, copiándolo del SQL que acabás de pegar (ver § 8). Después corré
`pnpm typecheck` y `pnpm typecheck:mobile`.

Verificá que `packages/supabase/src/types.ts` incluye ahora:
- La columna `transfer_destination_account_id` en `transactions`.
- El enum `transaction_type` con los valores `'income' | 'expense' | 'transfer' | 'adjustment'`.

---

## 12.5 Migración 0012 — onboarding + rename de cuenta default (add-onboarding-post-signup)

### 12.5.1 Aplicar la migración

La migración vive en `supabase/migrations/0012_profiles_onboarding_and_default_account.sql`. Hace tres cosas en un solo archivo:

1. `ALTER TABLE profiles` agrega `mode` (`'novato'` | `'experto'`, default `'novato'`), `financial_timezone` (text, default `'America/Argentina/Buenos_Aires'`) y `onboarding_completed_at` (timestamptz, nullable).
2. `CREATE OR REPLACE FUNCTION public.handle_new_user_default_account()` reemplaza el trigger para que las nuevas cuentas default se llamen `Billetera` en vez de `Efectivo`.
3. `UPDATE public.accounts SET name='Billetera' WHERE name='Efectivo' AND type='cash'` renombra las cuentas ya existentes para que coincidan con el nuevo nombre.

Además, marca el onboarding del owner como completado para que no le aparezca el wizard:

```sql
UPDATE public.profiles SET onboarding_completed_at = now() WHERE email = '<owner>';
```

Para aplicarla:

1. Abrí el **SQL Editor** en el dashboard de Supabase.
2. Pegá el contenido completo de `supabase/migrations/0012_profiles_onboarding_and_default_account.sql`.
3. Ejecutá. La última query devuelve un resumen con `new_profile_columns=3`, `leftover_efectivo_accounts=0`, `billetera_accounts>=1` y `owner_onboarding_completed_at` con un timestamp.

Si el self-check falla con `% account(s) named Efectivo still exist`, alguien creó manualmente una cuenta `Efectivo` que no es del trigger — revisarlo antes de continuar.

### 12.5.2 Actualizar los tipos TypeScript

A mano, con lo que esta migración cambió, copiándolo del SQL aplicado (ver § 8). Después,
`pnpm typecheck` y `pnpm typecheck:mobile`.

`packages/supabase/src/types.ts` debe incluir ahora `mode`, `financial_timezone` y `onboarding_completed_at` en `profiles` (Row / Insert / Update).

---

## 12.9 Migración 0061 — patas de pago multimoneda (add-multicurrency-statement-payment)

### 12.9.1 Por qué esta migración necesita coordinación

A diferencia de las anteriores, **`0061` no es compatible hacia atrás con el código
desplegado**, y en las dos direcciones:

| Estado | Qué pasa con "pagar un resumen" |
|---|---|
| Código VIEJO + esquema nuevo | **Roto.** `period_payments` pierde sus policies de escritura, y el `payCardPeriod` viejo inserta directo |
| Código NUEVO + esquema viejo | **Roto.** Los RPC `pay_card_period_legs` y `confirm_running_cycle` todavía no existen |

No hay orden que evite una ventana: **cualquier secuencia deja el pago de resumen caído
entre la migración y el deploy**. Lo que sí se puede es hacerla corta y elegida. El resto
de la app no se ve afectado — solo el flujo de pago de resumen.

Esto NO es un defecto de la migración: es la consecuencia de mover la garantía contable a
la base, que es exactamente lo que la change buscaba. Pero hay que ejecutarlo sabiéndolo.

### 12.9.2 Antes de producción (validación, sin apuro)

El repo **no documenta un entorno de staging**, así que no lo demos por disponible: o se
crea un proyecto Supabase vacío y se le aplican las migraciones en orden, o se acepta
explícitamente que no hay validación previa real. Las dos son decisiones válidas; lo que
no vale es suponer que existe algo que no está.

1. **Aplicar `0061`** en ese proyecto, pegando el archivo completo en el **SQL Editor**.
   Al final se ve `✓ 0061 card payment legs applied`.
2. **Comparar los tipos contra el SQL aplicado.** Las columnas de pata, `isOneToOne: false` en
   `period_payments.period_id` y las cuatro funciones se escribieron a mano mientras la
   migración no estaba aplicada — como todo en ese archivo, porque el proyecto no usa la CLI
   de Supabase (§ 8). Así que la comparación es a ojo, entrada por entrada, contra las
   declaraciones de la migración: nombres, tipos, nulabilidad, y la firma y el retorno de
   cada función.

   Una diferencia acá **no es cosmética**: significa que la base no quedó como el código la
   asume, y ningún typecheck lo va a decir, porque compara el código con el archivo y no el
   archivo con la base. Este paso va ACÁ y no en la ventana de producción: si aparece una
   diferencia, se arregla con calma, no con el pago de resúmenes caído.
3. **QA de los cuatro recorridos**: resumen solo ARS, mixto pagando USD en USD, mixto
   pesificado en ARS, y sin cuenta USD activa. Más la **reversión** de los dos mixtos, en
   web (mobile no tiene ese flujo — ver la brecha anotada en la change).

### 12.9.3 La ventana de producción, en orden

Cuanto más corta, mejor: entre el paso 2 y el 3 **el pago de resúmenes no funciona**.

1. **Avisar** que el pago de resúmenes puede estar indisponible unos minutos.
2. **Aplicar `0061`** en el SQL Editor de producción. Corre entera en una transacción: si
   el `do $check$` falla, no queda nada aplicado y la ventana se cierra sin cambios.
3. **Deployar el código nuevo inmediatamente.** No es un paso independiente: es la otra
   mitad de la misma operación.
4. **Smoke test** de un pago real, y de los cuatro recorridos si el tiempo lo permite.

### 12.9.4 No hay rollback funcional

La migración es transaccional: **si falla, no deja nada**. Eso es rollback de la
*aplicación de la migración*, y no hay que confundirlo con poder volver al modelo viejo
después.

Una vez que un usuario registró un pago con patas, **volver atrás no es trivial**: esas
filas tienen imputaciones que el esquema viejo no sabe representar, y el código viejo
insertaba directo en una tabla que ya no acepta escrituras. Si algo sale mal después del
release, el camino es arreglar hacia adelante, no revertir.

**La reversión de pago NO es un rollback.** Devuelve el dinero —los débitos, las patas,
el barrido de consumos— pero **nunca el calendario**: las fechas confirmadas del ciclo en
curso, el período estimado creado y las reasignaciones de consumos quedan como están. Son
hechos leídos del resumen de papel y valen aunque el pago se haya cargado mal. Usarla
esperando que "deshaga el release" deja el calendario adelantado y el dinero atrás.

---

## 13. Checklist de producción

- [ ] Agregar `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` al host (Vercel u otro).
- [ ] Agregar la callback URL de producción en **Authentication → URL Configuration → Redirect URLs**.
- [ ] Setear el **Site URL** al dominio de producción.
- [ ] RLS habilitado en toda tabla que guarde datos de usuario.
- [ ] La service-role key nunca se importa desde código de cliente ni desde archivos en `app/` que puedan terminar en el bundle.
- [ ] Templates de email customizados en **Authentication → Email Templates**.

---

## 14. Resumen de archivos

La estructura del repo (dónde viven los clientes de Supabase, las rutas de auth y los `.env` de cada app) está en la sección **Estructura del proyecto** del [`README.md`](README.md#estructura-del-proyecto), que se mantiene al día con el monorepo. Esta guía no la repite para no tener dos copias que se desincronicen.
