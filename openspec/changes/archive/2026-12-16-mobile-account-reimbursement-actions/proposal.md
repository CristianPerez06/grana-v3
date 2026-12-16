## Why

En la app nativa, el bloque «Reintegros a confirmar» del detalle de una cuenta es de solo lectura:
quien mira la cuenta ve un reintegro esperado y tiene que irse a «Por revisar» para confirmarlo o
cancelarlo. En la web lo resuelve ahí mismo. Quedó así a propósito en
`mobile-reimbursement-confirm-cancel` como un pendiente que nunca se retomó (issue #256).

## What Changes

- En la app nativa, el bloque del detalle de cuenta pasa a tener las mismas filas que «Por revisar»:
  monto real y fecha editables desde el primer momento, **Confirmar** y **Cancelar** (con
  confirmación destructiva).
- El bloque se comporta **igual que en la web**:
  - Tiene encabezado con ícono, título, conteo de pendientes y una flecha para plegarlo.
  - Arranca **abierto si hay un reintegro y plegado si hay varios**, y la persona puede abrirlo o
    cerrarlo tocando el encabezado.
  - Al confirmar o cancelar muestra un aviso de éxito que queda hasta que la persona lo cierra.
  - Cuando se resuelve el **último** reintegro de la cuenta, el bloque **desaparece entero**,
    aviso incluido, igual que hoy en la web. Es una decisión tomada: no se corrige en ningún lado.
- Confirmar o cancelar refresca el saldo de la cuenta, el bloque y el botón «Por revisar».
- La web no cambia.

Fuera de alcance: cambiar el comportamiento web del bloque, cambiar la pantalla «Por revisar» o
agregar el bloque a otras pantallas.

## Capabilities

### New Capabilities

_(ninguna)_

### Modified Capabilities

- `reimbursements`: se agrega un requirement que fija cómo se comporta el bloque del detalle de
  cuenta en web y en la app nativa (filas accionables, pliegue, aviso, desaparición al quedar
  vacío). Hoy ninguna spec lo describe.

## Impact

- `apps/mobile`: el detalle de cuenta (`app/(app)/(tabs)/accounts/[id]/index.tsx`) reemplaza
  `components/accounts/PendingReimbursementsCard.tsx` por un bloque plegable que reutiliza las filas
  de `components/transactions/PendingReimbursementsList.tsx`.
- Sin cambios en la base, en los paquetes compartidos ni en el catálogo de textos: las claves
  (`…pending.title`, `.count`, `.confirmed_success`, `.cancelled_success`, `.close_notice`) ya
  existen.
