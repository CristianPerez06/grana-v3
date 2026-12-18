## MODIFIED Requirements

### Requirement: Componente GuideCard para sugerencias contextuales

El sistema SHALL exponer un componente web `<GuideCard>` que renderiza una sugerencia educativa (ej: "Creá tus cuentas reales"). El card debe tener dos CTAs: acción principal y "No ahora".

```tsx
<GuideCard
  guidanceId="accounts.discovery"
  title="¿Dónde está tu plata?"
  description="Si además de CUÁNTA plata tenés, querés saber DÓNDE está..."
  primaryCta={{ label: "+ Crear cuenta", onClick: () => navigate('/accounts?nuevaCuenta=1') }}
  secondaryCta={{ label: "No ahora", onClick: () => mark('accounts.discovery', 'dismissed') }}
/>
```

(Nota: `guidance_id` usa catálogo: `first_movement.*`, `accounts.*`, `cards.*`, `shared.*`, etc.)

#### Scenario: Renderizar GuideCard

- **WHEN** una página renderiza `<GuideCard guidanceId="X">`
- **THEN** se muestra una card con background subtil, título, descripción, y dos CTAs
- **AND** hacer clic en primary CTA ejecuta el callback + marca guidance como `'completed'`
- **AND** hacer clic en secondary ("No ahora") marca guidance como `'dismissed'`

#### Scenario: No mostrar si ya fue completado

- **WHEN** un usuario hizo clic en el CTA principal de un GuideCard
- **THEN** la próxima vez que visita esa página, el card NO aparece (porque `status='completed'`)
