# Pendientes de `move-to-neon`

Lo que falta para cerrar el change, en palabras simples. Cada punto lleva entre paréntesis el número de tarea de `tasks.md`, que tiene el detalle y cómo se verifica. Se marcan **en los dos archivos a la vez**.

Estado al 2026-12-09: la base `production` de Neon tiene el esquema y una copia de Supabase comprobada idéntica. La web de la rama corre en Vercel (Preview) contra `production`, y el APK de Android se armó en EAS apuntando ahí.

## 1. Probar (usuario)

- [x] **Web: registrarse y recuperar la contraseña.** Registro con código de 6 dígitos y recuperación hasta elegir la contraseña nueva, en la versión de Vercel. (4.6, 4.7)
- [x] **Celular: entrar, salir y cambiar de cuenta.** Con el APK de EAS: entrar, cerrar y reabrir la app, volver después de más de 15 minutos en segundo plano, cerrar sesión y entrar con otra cuenta. Nunca deben aparecer datos de la cuenta anterior. (5.4, 5.9) *Entrar, cerrar y reabrir: probado en Android con el build de desarrollo. Falta lo de 15 minutos, cambiar de cuenta y el iPhone.* *Validado el 2026-12-11.*
- [x] **Celular: las pantallas de cuenta.** Registro, código, recuperación y contraseña nueva. (5.5)
- [x] **Celular: cambiar la contraseña.** Desde Ajustes; la app sigue en la misma sesión. (5.6)
- [x] **Cuenta copiada.** Con `cristian.ap84@gmail.com`: «Olvidé mi contraseña», elegir una nueva, entrar y ver las cuentas, movimientos y saldos como en Supabase, con una sola Billetera. (7.4) *Validado el 2026-12-11.*
- [x] **El email de recuperación llega** a una dirección externa. (7.5)
- [x] **Registrarse con un email que ya tiene cuenta**, en web y en el celular: la app va a la pantalla del código con el aviso, no llega ningún email, y la cuenta sigue entrando con su contraseña. (7.6) *Validado el 2026-12-11.*

## 2. Medir

- [x] **Cuánto dura el código.** Al pedir uno, mirar en la base si siguen siendo 5 minutos; si no, corregir los textos de la app. (7.7) *Medido el 2026-12-11: 5 minutos.*

## 3. Documentación del repo

- [x] **Guía de configuración.** `SUPABASE_SETUP.md` pasa a ser `NEON_SETUP.md`, y se actualiza el `README.md`. (8.1)
- [x] **Instrucciones del repo (`AGENTS.md`).** Cómo se aplica un cambio a la base en Neon, las plantillas de email, y la regla: nunca `auth.uid()` directo, siempre `current_user_id()`. (8.2)
- [x] **Contexto de OpenSpec** (`openspec/config.yaml`): que ya no diga que la base es Supabase. (8.3)
- [x] **Instrucciones para la IA** (`.claude/skills`, `.agents/skills`): sin pasos de Supabase que ya no existen. (8.4)

## 4. Cierre antes de juntar la rama

- [x] **Pasos del día del cambio real**, agregados a `database/scripts/cutover-from-supabase.md`. (9.1)
- [x] **Esa lista, como checklist en el ticket #218.** (9.2)
- [x] **Variables definitivas en Vercel (Production y Preview) y en Expo `production`.** Cargadas en los tres entornos (2026-12-11). (9.3, usuario)
- [x] **Especificaciones:** corregir donde dicen «Supabase» y solo quieren decir «la base». (9.4)
- [x] **Comentario en el ticket #217** sobre dónde quedaron las plantillas de email y cuánto dura el código. (9.5)
- [x] **Borrar `docs/supabase-to-neon-lessons.md`.** (9.6)
- [x] **Todos los chequeos:** `pnpm verify` y `pnpm openspec:check` pasan en la rama. (9.7) *Verde el 2026-12-11.*
