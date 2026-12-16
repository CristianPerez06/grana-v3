## ADDED Requirements

### Requirement: El detalle de tarjeta muestra el resumen actual, el próximo y sus acciones

El sistema SHALL renderizar el detalle de una tarjeta (`/cards/[id]`) organizado alrededor del **ciclo de vida del resumen**, derivado con `classifyPeriodsLifecycle(periods, today)` en `{ apagar?, curso, prox }`. NO mezcla los resúmenes: el "a pagar" (cerró y no venció), el "en curso" (abierto) y el "próximo" se muestran como entidades distintas. La estructura, de arriba hacia abajo:

1. **Back link** "‹ Tarjetas".
2. **Header de identidad**: avatar de marca (acento de la tarjeta), nombre y subtítulo banco/emisor. El header NO SHALL mostrar un pill de estado en ningún ancho ni plataforma: el paso resaltado del timeline y la card del resumen que sigue ya dicen en qué estado está la tarjeta. En web `md+` las acciones (Registrar consumo, editar, archivar/eliminar) van a la derecha del header. En **celular** (web bajo `md`) el nombre y el banco SHALL usar todo el ancho que deja el avatar; los íconos de editar y archivar/eliminar SHALL ir a la derecha de la línea del back link, y «Registrar consumo» NO SHALL estar en el header (en ese ancho es el «+» de la barra inferior, ver spec `movement-form`). Ningún texto del header SHALL partirse letra por letra ni quedar tapado por una acción. En la **app nativa** el header es el `PageHeader` navy con el nombre como título y el banco como subtítulo; NO SHALL mostrar la palabra «Editar»: editar se ofrece como un **ícono de lápiz** en el slot de acciones del header (con etiqueta accesible «Editar»), el mismo ícono que usa la web.
3. **Timeline de ciclo de vida** horizontal: pasos `[A pagar] → En curso → Próximo`, cada uno con dot de color (terracota=a pagar, acento=en curso, gris=próximo), label y fecha ("vence DD/MM" / "cierra DD/MM"). El paso "A pagar" SHALL aparecer solo si existe ese resumen. NO SHALL haber un paso "Pagado": no tenía fecha ni se podía tocar, y solo le quitaba ancho a los pasos que importan; los resúmenes pagados se consultan en "Ver todos los resúmenes". Todos los pasos SHALL ser clickeables y seleccionar el período que se muestra abajo. En **celular** (app nativa y web bajo `md`) el timeline SHALL ser también horizontal y **compacto**: una sola franja con los pasos repartidos en el ancho, sin scroll lateral, cada paso con su dot, label y fecha (y la marca de fecha estimada cuando corresponde), y el paso seleccionado resaltado. NO SHALL volver a la lista vertical de un paso por fila: el objetivo es que la card del resumen a pagar (o la de en curso, si no hay a pagar) empiece dentro de la primera pantalla de un teléfono.
4. **Zona de resúmenes**, con la jerarquía puesta en lo que hay que pagar:
   - **Si hay "a pagar"**: una card hero terracota con eyebrow "RESUMEN A PAGAR", monto grande (ARS + USD aparte, nunca sumados), **una sola línea** "Cerró el X · vence el Y · en N días" (o "· vencido hace N días" si ya venció; "vence hoy" el día del vencimiento), con la cuenta regresiva en terracota y en negrita —no un número grande aparte—, y un CTA "Registrar pago" que navega a `/cards/[id]/periods/[periodId]/pay`. Debajo, la card "En curso" subordinada.
   - **Si NO hay "a pagar"**: la card "En curso" pasa a ser el hero (con ring de acento).
   - **Card "En curso"**: eyebrow "RESUMEN EN CURSO" + badge "Sumando consumos" (dot verde con pulso), monto acumulado hasta hoy (incluye las cuotas que caen en ese ciclo), el monto **en cuotas del ciclo** solo cuando lo hay, y **una sola línea** con el cierre: «Cierra DD/MM · en N días» (con «~» y «(estimado)» cuando la fecha es estimada, y «en N días» en negrita). Los textos de esta card (eyebrow y cuenta regresiva) SHALL ir en **colores neutros**, no en el color de la tarjeta: con un banco rojo se leían como una alarma, y en la app el rojo/terracota significa «hay que pagar». El color de la tarjeta queda para el borde de selección y el punto del timeline. La card NO SHALL mostrar la cantidad de movimientos (la lista del período, más abajo, ya la muestra en su título) ni un panel de ciclo con aro o barra de progreso y «día X de N»: se leía como un acertijo, y lo que la persona necesita —cuándo cierra y cuánto falta— ya está en esa línea.
   - **Mini "Próximo"**: fila con borde punteado "PRÓXIMO · cierra X · ya comprometido en cuotas" + monto + chevron, clickeable. Solo en web `md+`: en **celular** (web bajo `md` y app nativa) NO SHALL renderizarse, porque el paso "Próximo" del timeline compacto, a la vista justo arriba, ya da la fecha de cierre y lleva a ese resumen con un toque.
5. **Panel de límite (opcional)**:
   - Si `credit_limit` está cargado: "Límite usado $X de $Y" + "%" + barra (teñida con acento) + "Disponible $Z". El cálculo es ARS-only (Bimoneda + `I-CRED-9`).
   - Si `credit_limit` es `null`: un CTA "Cargá el límite para ver cuánto te queda disponible." + botón "Cargar límite" → `/cards/[id]/edit`.

El **período por defecto** al entrar SHALL ser "A pagar" si existe; si no, "En curso" (consistente con el requirement de priorización de deuda). El termómetro de tres columnas de la versión anterior se reemplaza por esta organización por ciclo de vida.

El caso `tarjeta_nueva` (sin movimientos ni pagos en ningún período) NO renderiza timeline ni zona de resúmenes: muestra un estado vacío con CTA "Registrar primer consumo". En ese caso el CTA grande sigue siendo el acceso principal al alta.

**Registrar consumo en celular.** En el detalle de una tarjeta **activa**, en celular (web bajo `md` y app nativa), registrar un consumo SHALL ofrecerse desde el «+» de la barra inferior, que abre el alta **sin ninguna cuenta elegida**, igual que en cualquier otra pantalla; la persona elige la tarjeta en el formulario (ver spec `movement-form`). La pantalla NO SHALL renderizar un botón flotante. En web `md+` el acceso sigue siendo el botón «Registrar consumo» del header.

El sistema SHALL mantener un único link "Ver todos los resúmenes →" hacia `/cards/[id]/periods` (sin links duplicados). El footer admin (Detalles, Editar, Archivar/Eliminar/Reactivar) se mantiene al pie.

#### Scenario: Detalle con resumen "a pagar" muestra hero terracota y countdown

- **WHEN** la tarjeta tiene un período `closed` sin pago con `$340.000` ARS, que cerró el `28/05` y vence el `10/06`, y `today='2026-06-01'`
- **THEN** se renderiza una card hero terracota "RESUMEN A PAGAR" con `$340.000`
- **AND** muestra en una sola línea "Cerró el 28/05 · vence el 10/06 · en 9 días", con "en 9 días" en terracota
- **AND** el CTA "Registrar pago" navega a `/cards/[id]/periods/[periodId]/pay`
- **AND** debajo aparece la card "En curso" subordinada

#### Scenario: Detalle sin resumen "a pagar" usa "En curso" como hero

- **WHEN** la tarjeta no tiene ningún período `closed`/`overdue` sin pago (todo al día), con un período `open` en curso
- **THEN** la card "En curso" se renderiza como hero (ring de acento), sin card de pago terracota
- **AND** el timeline no muestra el paso "A pagar"

#### Scenario: La card "En curso" muestra el panel de ciclo

- **WHEN** el período en curso cierra el `28/06`, faltan 12 días, y va por el día 18 de un ciclo de 30
- **THEN** la card "En curso" muestra una sola línea «Cierra 28/06 · en 12 días»
- **AND** no muestra aro ni barra de progreso del ciclo, ni «Día 18 de 30"
- **AND** el badge "Sumando consumos" tiene un dot verde con pulso

#### Scenario: ARS y USD se muestran separados en el detalle

- **WHEN** el resumen a pagar tiene `$340.000` ARS y `US$ 150`
- **THEN** el monto ARS se muestra como primario grande y `US$ 150` subordinado y por separado
- **AND** no se muestra ningún total que sume o convierta ARS y USD

#### Scenario: Panel de límite sin límite cargado muestra CTA "Cargar límite"

- **WHEN** la tarjeta tiene `credit_limit=null`
- **THEN** el panel de límite muestra "Cargá el límite para ver cuánto te queda disponible." con un botón "Cargar límite" hacia `/cards/[id]/edit`
- **AND** no se renderiza barra de uso ni "Disponible $Z"

#### Scenario: Panel de límite cargado muestra usado, % y disponible

- **WHEN** la tarjeta tiene `credit_limit=$1.000.000` y `$650.000` comprometidos en ARS
- **THEN** el panel muestra "Límite usado $650.000 de $1.000.000", "65%", barra teñida con el acento, y "Disponible $350.000"

#### Scenario: Período por defecto al entrar es "A pagar" si existe

- **WHEN** el usuario abre el detalle de una tarjeta que tiene resumen "a pagar"
- **THEN** el período seleccionado por defecto es "A pagar" y la pestaña activa es "Movimientos del período"

#### Scenario: Tarjeta nueva muestra estado vacío sin timeline

- **WHEN** el usuario abre el detalle de una tarjeta sin movimientos ni pagos en ningún período
- **THEN** la pantalla NO renderiza timeline ni zona de resúmenes
- **AND** muestra un estado vacío con CTA "Registrar primer consumo"

#### Scenario: El header del detalle se lee completo en un teléfono (web)

- **WHEN** el usuario abre en web, en un viewport de 360px, el detalle de la tarjeta "Visa Comafi" del banco "Comafi" con un resumen a pagar
- **THEN** "Visa Comafi" y "Comafi" se leen completos y en horizontal, sin pill de estado en el header
- **AND** los íconos de editar y archivar están a la derecha de "← Tarjetas"
- **AND** el header NO muestra el botón «Registrar consumo»; el alta se ofrece desde el «+» de la barra inferior

#### Scenario: El «+» de la barra abre el alta como en cualquier pantalla

- **WHEN** el usuario, en el celular (web o app), está en el detalle de la tarjeta activa "Visa Comafi", toca el «+» de la barra inferior y elige Escribir
- **THEN** se abre el alta de movimiento sin ninguna cuenta elegida, y puede elegir "Visa Comafi" en el formulario
- **AND** la pantalla no muestra ningún botón flotante

#### Scenario: El ciclo del resumen ocupa una sola franja en el celular

- **WHEN** el usuario abre en un teléfono (web a 360px o app nativa) el detalle de una tarjeta con un resumen ya pagado y los pasos A pagar (vence 09/12), En curso (cierra ~08/12, estimado) y Próximo (cierra ~31/12, estimado)
- **THEN** los tres pasos, sin un paso "Pagado", se ven en una sola franja horizontal, sin scroll lateral, con su fecha y la marca de estimado
- **AND** tocar "En curso" selecciona ese resumen y lo resalta
- **AND** la card "RESUMEN A PAGAR" empieza dentro de la primera pantalla, sin scrollear

#### Scenario: El header nativo del detalle muestra solo nombre, banco y lápiz

- **WHEN** el usuario abre en la app nativa el detalle de "Visa Comafi" con un resumen a pagar
- **THEN** el header navy muestra "Visa Comafi", "Comafi" y un ícono de lápiz
- **AND** NO muestra el pill "A pagar" ni el texto «Editar»
- **AND** tocar el lápiz abre la edición de la tarjeta

#### Scenario: El header del detalle no muestra pill de estado en computadora (web)

- **WHEN** el usuario abre en web, en un viewport de 1280px, el detalle de "Visa Comafi" con un resumen a pagar
- **THEN** el header muestra avatar, "Visa Comafi", "Comafi" y las acciones, sin el pill "A pagar"
- **AND** el estado se lee en el paso "A pagar" resaltado del timeline y en la card "RESUMEN A PAGAR"

#### Scenario: El mini "Próximo" no se repite en el celular

- **WHEN** el usuario abre el detalle de una tarjeta en un teléfono (web a 360px o app nativa)
- **THEN** no se renderiza la fila punteada "PRÓXIMO · cierra X"
- **AND** tocar el paso "Próximo" del timeline muestra ese resumen
- **AND** en web `md+` la fila punteada sigue apareciendo

## REMOVED Requirements

### Requirement: El detalle de tarjeta muestra el resumen actual, próximo, y acciones primarias

**Reason**: Se reescribe sin el botón flotante: registrar un consumo en el celular pasa al «+» de la barra inferior.
**Migration**: Ver «El detalle de tarjeta muestra el resumen actual, el próximo y sus acciones»; el resto del detalle no cambia.
