## MODIFIED Requirements

### Requirement: RLS en user_guidance_events

El sistema SHALL habilitar Row Level Security en `user_guidance_events` para que cada usuario solo pueda SELECT/INSERT/UPDATE registros donde `user_id = public.current_user_id()`.

#### Scenario: Usuario no puede ver guidance events de otro usuario

- **WHEN** user_A intenta SELECT de `user_guidance_events` WHERE user_id = user_B.id
- **THEN** la query retorna 0 filas (RLS bloquea)

#### Scenario: Usuario puede insertar/actualizar sus propios guidance events

- **WHEN** user_A ejecuta INSERT/UPDATE en `user_guidance_events` con `user_id = public.current_user_id()`
- **THEN** la query sucede normalmente
- **AND** si intenta con `user_id != public.current_user_id()`, RLS bloquea
