## 1. Documentación de configuración

- [x] 1.1 `SUPABASE_SETUP.md`: las instrucciones de claves (línea 5, pasos de **Settings → API**, ejemplo de `.env`) pasan a **Settings → API Keys** y a la **Publishable key** (`sb_publishable_…`); se saca `SUPABASE_SERVICE_ROLE_KEY`, y la advertencia de RLS aclara que la publishable key entra con el rol `anon`. Verificar con `grep -nE "anon public|service_role|SERVICE_ROLE|<anon-public-key>" SUPABASE_SETUP.md`, que no devuelve instrucciones del método viejo
- [x] 1.2 `README.md` (ruta **Settings → API Keys**) y `apps/mobile/EAS_SETUP.md` (descripción de la variable, valor de ejemplo `<tu publishable key>`, nota de rotación): sin menciones a la anon key como clave vigente. Verificar con `grep -n "anon key" README.md apps/mobile/EAS_SETUP.md`

## 2. Specs

- [x] 2.1 Ajustar el `Purpose` de `openspec/specs/db-access-boundary/spec.md` para que nombre la publishable key en lugar de la anon key; verificar con `grep -n "anon key" openspec/specs/db-access-boundary/spec.md` después del archive
- [x] 2.2 `npx @fission-ai/openspec@1.13.0 validate adopt-supabase-publishable-keys --strict` pasa

## 3. Archive (en la branch, antes del merge)

- [x] 3.1 Archivar la change y verificar que `openspec/specs/db-access-boundary/spec.md` y `openspec/specs/profiles/spec.md` no dicen "anon key" (`grep -rn "anon key" openspec/specs/`)
- [x] 3.2 Sin secciones de delta residuales ni placeholders `TBD` en `openspec/specs/`, y `openspec validate --specs --strict` pasa (`pnpm openspec:check` completo puede fallar en local sólo por la carpeta sin commitear `openspec/changes/delete-confirmed-recurrence-movement/`; CI corre el check completo)
