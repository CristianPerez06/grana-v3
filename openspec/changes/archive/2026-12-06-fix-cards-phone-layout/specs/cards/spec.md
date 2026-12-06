## MODIFIED Requirements

### Requirement: El listado de tarjetas se muestra como wallet con hero de pago mensual

El sistema SHALL renderizar el listado de tarjetas de crédito (`/cards`) como una **vista compacta agrupada por banco** (NO como wallet de cards grandes), conservando el hero unificado, con esta estructura de arriba hacia abajo:

1. **Header**: título "Tarjetas" + subtítulo ("N tarjetas de crédito · resumen de <mes>"). Acción primaria "Agregar tarjeta" (primitivo `Button`). En ambas plataformas el CTA SHALL abrir el flujo de alta de tarjeta: en web navega a `/cards/new` (o abre el drawer de alta); en mobile navega a la ruta `/cards/new` nativa. El CTA NO SHALL renderizarse como placeholder permanentemente disabled. La carga de catálogos (instituciones / redes) puede gatear el submit/CTA mientras resuelve (web deshabilita el CTA; mobile defiere la carga a la ruta `/cards/new`, que muestra un loading state propio).
2. **Hero del mes (card navy, dos columnas)**: el hero SHALL renderizarse como una card oscura navy (mismo patrón de superficie que el hero del dashboard). A la **izquierda**, **dos cifras** mostradas juntas, cada una en **Bimoneda** (ARS primario y USD subordinado, **NUNCA sumados ni convertidos**):
   - **A pagar (ahora)** (`summary.toPayARS` / `toPayUSD`): la suma del total a pagar de **todas** las tarjetas activas que ya tienen un resumen **cerrado e impago** (deuda firme, vence ~este mes). Cuando la cifra es cero, el hero SHALL mostrar **`$ 0`** — NO un texto de empty-state.
   - **En curso** (`summary.inProgressARS` / `inProgressUSD`): la suma de los resúmenes **abiertos (aún no cerraron) con saldo > 0** de **todas** las tarjetas activas. Es el **acumulado real** de los consumos del ciclo abierto (no una proyección): un piso que sigue creciendo hasta el cierre. SHALL llevar el caption **"se sigue sumando hasta el cierre"**. Cuando es cero, SHALL mostrar `$ 0`.
   A la **derecha**, **"Próximos cierres"**: una lista de **una tarjeta por fila** (`fecha de cierre · nombre`, **sin monto** — el monto por tarjeta vive en el detalle de cada tarjeta del listado), ordenada por **fecha de cierre** (NO de vencimiento) ascendente y **capada en `NEXT_CLOSES_CAP` (6)** (`summary.nextCloses`). En viewports angostos las dos zonas se apilan.
3. **Controles de vista**: exponen el modo de vista (`Por banco` agrupado, default; o plano) y los predicados `Todas`, `En uso`, `Vencen pronto`, `Con saldo`. Los controles NO SHALL alterar la semántica contable, solo el agrupado, el orden y el subconjunto visible.

   **Dos ejes, un estado (vinculante, ambas plataformas).** El modo de vista y el predicado son ejes **independientes** y SHALL modelarse como dos piezas de estado separadas, no como opciones excluyentes de un mismo valor. `Por banco` decide cómo se muestra la lista; los cuatro predicados deciden qué tarjetas entran. En consecuencia: elegir un predicado NO SHALL sacar al usuario del modo agrupado como efecto colateral, y pasar por `Por banco` NO SHALL borrar el predicado elegido — la selección SHALL sobrevivir al ida y vuelta. Cuando el modo es `Por banco`, la vista agrupada muestra **todas** las tarjetas: el predicado queda vivo en el estado pero sin aplicar.

   **Fallback por conteo vacío (vinculante, ambas plataformas).** Cuando un refetch deja el predicado activo en 0 resultados, la vista SHALL caer a `Todas` en lugar de dejar al usuario en una lista vacía.

   **Conteos.** Los conteos por predicado SHALL derivarse de `countByFilter` de `@grana/cards`, construido sobre la misma `applyFilter` que arma la lista, de modo que un conteo no pueda divergir de lo que seleccionar ese filtro muestra. Ninguna superficie SHALL recontar por su cuenta.

   La **composición** de los controles se resuelve por **ancho disponible**, no por plataforma:
   - **Mobile nativo, y web bajo el breakpoint `md`**: **dos** controles separados, porque cinco opciones no entran legibles en el ancho de un teléfono. (a) un control segmentado de **dos** opciones — `Por banco` (default) y `Lista` (plano); (b) una fila de **chips de filtro** que SHALL renderizarse **solo en modo `Lista`**, con los cuatro predicados (`Todas` default, `En uso`, `Vencen pronto`, `Con saldo`), cada chip acompañado de **su conteo de resultados**. Un chip cuyo conteo es 0 SHALL renderizarse deshabilitado (no seleccionable). Los chips SHALL dimensionarse por contenido y desplazarse horizontalmente si no entran, NUNCA repartirse el ancho a la fuerza.
   - **Web en `md` y hacia arriba**: un único control segmentado de cinco opciones (`Por banco` / `Todas` / `En uso` / `Vencen pronto` / `Con saldo`) en una sola fila, donde el ancho alcanza para las cinco etiquetas. Ese control SHALL ser una **proyección del mismo estado**, no un estado propio: la opción activa es `Por banco` cuando el modo es agrupado, y el predicado vigente cuando es plano; seleccionar un predicado implica el modo plano. Una opción de predicado cuyo conteo es 0 SHALL renderizarse deshabilitada, igual que su chip equivalente.

   Como las dos composiciones proyectan el mismo estado, cruzar el breakpoint (rotar el dispositivo, redimensionar la ventana) SHALL conservar el modo y el predicado vigentes.
4. **Vista compacta de tarjetas activas**. El componente público SHALL llamarse `Wallet` en ambas plataformas (mismo nombre que el actual), con presentación compacta agrupada por banco:
   - **Grupos por banco desplegables (collapsible).** Cada grupo tiene un encabezado con: chevron de colapso, dot del color del banco, nombre del banco, "N tarjetas · M en uso", total a pagar del banco (si > 0) y un **badge de urgencia** con el próximo vencimiento del grupo (color heredado del peor estado del grupo: rojo > ámbar > neutro). Tap/click en el encabezado expande/colapsa el cuerpo. La **disposición** de ese contenido se resuelve por **ancho disponible**, no por plataforma — «celular» es la app nativa **y** la web bajo el breakpoint `md`:
     - **Web en `md` y hacia arriba**: una sola línea, con el nombre truncado y el resto de los elementos sin encogerse.
     - **Celular**: **dos líneas** — línea 1 = dot + nombre del banco (una sola línea, truncado) + total a pagar alineado a la derecha; línea 2 = "N tarjetas · M en uso" + badge de urgencia alineado a la derecha. El chevron queda alineado al centro vertical de las dos líneas. El nombre del banco SHALL truncar antes que empujar el monto fuera del ancho visible.
     - **Badge en estado neutro**: en web `md+` el badge se renderiza siempre (mostrando "Al día" cuando el grupo no tiene urgencia); en **celular** el badge SHALL renderizarse **solo cuando el grupo tiene urgencia** (peor tono ≠ neutro), porque el ancho es escaso y el estado "al día" ya se lee de la ausencia de deuda y del indicador por fila.
   - **Auto-colapso inicial.** Un grupo SHALL arrancar **colapsado solo si todas sus tarjetas están al día y en $0** (sin deuda, sin saldo en ninguna moneda, sin alert de vencimiento). Cualquier grupo con al menos una tarjeta vencida, por vencer, o con saldo > 0 SHALL arrancar **expandido**.
   - **2 filas por tarjeta.** Cada tarjeta se renderiza en dos filas: **fila 1** = monograma de red + nombre | monto del resumen vigente | indicador de estado; **fila 2** = tres etiquetas micro apiladas **Cierre**, **Vence** y **Uso** (label en mayúscula + valor debajo). El valor de Uso es el **porcentaje del resumen vigente** sobre el límite (o el texto **"Sin límite"** cuando no hay límite).
   - **Web `md+`**: filas dentro de los grupos desplegables (no una tabla rígida de una sola fila por tarjeta), con el indicador de estado como **pill con texto** ("A pagar", "Sin consumos", …).
   - **Celular (nativo y web bajo `md`)**: lista densa equivalente (filas de ~2 líneas) agrupada por banco, sin tabla horizontal. La fila NO SHALL llevar el monograma de red (el cuadrado con la inicial): dentro de un grupo el banco ya está en el encabezado y la red suele estar en el nombre, y ese ancho lo necesitan el nombre y el monto. En su lugar, a la izquierda va el indicador de estado como **punto de color** del tono (no un pill con texto), de modo que la columna izquierda se lea de un vistazo como «qué tarjeta urge». Las fechas van debajo del nombre y el monto a la derecha. En un teléfono de 360px la fila SHALL tener lugar para un monto ARS de **hasta 7 cifras enteras** (p. ej. `$ 1.181.538,83`), con el USD subordinado debajo cuando existe, sin que el monto se superponga al nombre ni lo deje reducido a una o dos letras; el nombre SHALL truncar con «…» solo cuando de verdad no entra.
5. **Sección "Archivadas"** colapsable debajo, cerrada por defecto, solo cuando existe ≥1 tarjeta archivada, con encabezado "Archivadas (N)" y enlace al detalle de cada una. Web usa `<details>` nativo; mobile usa `Pressable` + `useState`.

**Estado por fila (vinculante).** Cada fila SHALL exponer SIEMPRE un indicador de estado (pill en web `md+`, punto en celular) derivado de `pillTone(activePeriod.alert, activePeriod.variant)` (a pagar / por vencer / al día / sin consumos). El indicador SHALL permanecer visible en cualquier orden o agrupado, de modo que una deuda no quede escondida; combinado con el badge de urgencia del encabezado y la regla de auto-colapso, un grupo con deuda nunca queda oculto sin señal. "Visible" es literal: los cuatro tonos SHALL pintarse con **tokens existentes del design system de la plataforma**. Una clase de color que el sistema de estilos no resuelve (p. ej. un color inexistente en `@grana/ui-tokens`) deja el indicador transparente y viola este requirement, aunque el elemento esté en el árbol.

**Bimoneda en el monto (vinculante).** La zona de monto del resumen SHALL respetar Bimoneda: si solo una moneda tiene saldo, ese monto; si ambas tienen saldo, ARS primario arriba y USD subordinado debajo, **nunca sumados ni convertidos**. Los montos de dinero usan los tonos editoriales (`text-income`/`text-expense`), no tokens crudos.

**"A pagar" vs "En curso" (vinculante).** Las dos cifras del hero son conceptos distintos y NO SHALL solaparse ni sumarse entre sí:
- **A pagar (ahora)** = resúmenes ya **cerrados e impagos** (`(end_date < hoy || due_date < hoy) && tx_count > 0 && !has_payment`). Es la deuda firme.
- **En curso** = el resumen **abierto** (no cerrado, sin pago) **con saldo > 0** de cada tarjeta activa. La cifra SHALL considerar el resumen abierto de **cada** tarjeta — incluidas las tarjetas que **además** tienen un resumen "a pagar", que tienen **dos resúmenes vivos** a la vez (el cerrado a pagar y el siguiente devengándose). Por lo tanto NO se deriva únicamente del `activePeriod` por tarjeta.

**Uso del resumen (vinculante).** El stat **Uso** de la fila 2 SHALL mostrar el porcentaje de uso del **resumen vigente**, calculado `min(100, round(pendingARS_del_resumen_vigente / credit_limit * 100))`, del resumen vigente, NO el cupo disponible. Cuando `credit_limit` es null, el stat Uso SHALL mostrar el texto **"Sin límite"**. Se renderiza como un stat apilado compacto junto a Cierre/Vence (no una barra ni pegado al monto de la derecha). Mismo tratamiento en web y mobile (paridad).

**Agrupación por banco (vinculante).** El agrupado usa el nombre de la institución (`institution.name`). Las tarjetas con `institution_id` null SHALL agruparse en un grupo fallback **"Sin banco"**, siempre último, nunca mezclado con otro banco.

**Tono "Sin consumos" (vinculante).** Cuando la tarjeta no tiene un resumen a pagar y su resumen vigente no tiene ninguna transacción imputada (`tx_count = 0`), el indicador SHALL mostrar **"Sin consumos"** en tono neutro (gris), con prioridad sobre "por vencer" y "al día": un resumen vacío no tiene nada que vencer. El tono "Sin consumos" NO SHALL contar para el predicado `Vencen pronto` ni para el badge de urgencia del grupo. El badge del encabezado de un grupo cuyas tarjetas están todas "Sin consumos" SHALL decir "Sin consumos" en web (y, como cualquier estado sin urgencia, no se renderiza en mobile).

**Conteo "en uso" (vinculante).** El contador "M en uso" del encabezado de grupo y el filtro `En uso` SHALL derivar del flag `inUse` por tarjeta (`activePeriod.tx_count > 0 || activeInstallmentsCount > 0`).

**Orden.** Los grupos se ordenan por su próximo vencimiento más urgente; dentro de cada grupo, las filas se ordenan por vencimiento ascendente. En modo "Todas" (plano), el orden SHALL ser por próximo vencimiento ascendente, con las tarjetas sin ciclo configurado al final.

La navegación de una fila (click web / tap mobile) SHALL ir a `/cards/[id]`. La vista incluye únicamente tarjetas activas (`is_active=true`).

#### Scenario: El hero muestra "A pagar ahora" y "En curso" en Bimoneda

- **WHEN** el usuario tiene una tarjeta con un resumen cerrado e impago de `$120.000` ARS, y dos tarjetas con resúmenes abiertos con saldo (`$80.000` ARS + `US$ 200` una, `$50.000` ARS la otra)
- **THEN** el hero, en una card navy, muestra **"A pagar"** = `$120.000` ARS
- **AND** muestra **"En curso"** = `$130.000` ARS primario y `US$ 200` USD subordinado, con el caption "se sigue sumando hasta el cierre"
- **AND** ninguna de las dos cifras suma ni convierte ARS y USD entre sí, ni suma "A pagar" con "En curso"

#### Scenario: Sin resúmenes cerrados, "A pagar" muestra $0 y "En curso" el acumulado del ciclo

- **WHEN** el usuario no tiene ningún resumen cerrado e impago, pero tiene resúmenes en curso con saldo por `$90.000` ARS
- **THEN** "A pagar" muestra **`$ 0`** (no un texto de empty-state)
- **AND** "En curso" muestra `$90.000` ARS

#### Scenario: "En curso" incluye el resumen abierto de una tarjeta que también tiene un "a pagar"

- **WHEN** una tarjeta tiene un resumen **cerrado e impago** de `$100.000` (cuenta en "A pagar") y, a la vez, su resumen **siguiente abierto** ya devengó `$30.000`
- **THEN** "A pagar" incluye los `$100.000` de esa tarjeta
- **AND** "En curso" incluye los `$30.000` del resumen abierto de esa misma tarjeta

#### Scenario: Próximos cierres lista una fila por tarjeta con período en curso, sin monto

- **WHEN** hay cuatro tarjetas con resúmenes en curso que cierran en distintas fechas
- **THEN** "Próximos cierres" muestra una fila por tarjeta (`fecha de cierre · nombre`, sin monto), ordenadas por fecha de cierre ascendente
- **AND** la lista incluye la tarjeta cuyo resumen "a pagar" está cerrado pero cuyo resumen siguiente sigue abierto (no se pierde su próximo cierre)
- **AND** la lista se capa en `NEXT_CLOSES_CAP` (6)

#### Scenario: El CTA "Agregar tarjeta" abre el flujo de alta nativo en mobile

- **WHEN** el usuario está en `/cards` mobile con las queries de catálogo ya cargadas y toca "Agregar tarjeta"
- **THEN** la app navega a la ruta de alta de tarjeta nativa (`/cards/new`)
- **AND** el CTA NO se renderiza como placeholder permanentemente disabled

#### Scenario: El encabezado de grupo se muestra en dos líneas (mobile)

- **WHEN** el usuario abre `/cards` en la app nativa, o en web en un viewport de 360px, y un grupo de banco tiene nombre largo ("Banco Patagonia"), 3 tarjetas, 2 en uso, `$284.500` a pagar y vencimiento el 25/06
- **THEN** la línea 1 del encabezado muestra el dot del banco, el nombre en una sola línea y el total a pagar alineado a la derecha
- **AND** la línea 2 muestra "3 tarjetas · 2 en uso" y el badge "vence 25/06" alineado a la derecha
- **AND** el nombre del banco se trunca si no entra, sin desplazar el total a pagar fuera del ancho visible ni cortar el badge

#### Scenario: El badge de urgencia no se renderiza en un grupo al día (mobile)

- **WHEN** un grupo de banco tiene todas sus tarjetas al día (peor tono neutro)
- **THEN** el encabezado del grupo en la app nativa y en web bajo `md` NO renderiza badge de urgencia
- **AND** el mismo grupo en web `md+` SÍ renderiza el badge con el texto "Al día"

#### Scenario: El modo de vista y el filtro son controles separados

- **WHEN** el usuario abre `/cards` en la app nativa, o en web en un viewport de 390px
- **THEN** ve un control segmentado de dos opciones, `Por banco` (seleccionada por default) y `Lista`
- **AND** los chips de filtro NO se muestran mientras el modo es `Por banco`
- **WHEN** el usuario selecciona `Lista`
- **THEN** aparece la fila de chips `Todas` (seleccionado), `En uso`, `Vencen pronto` y `Con saldo`, cada uno con su conteo de resultados
- **AND** la lista se muestra plana, ordenada por próximo vencimiento ascendente
- **AND** ninguna etiqueta de chip se corta ni se aplasta: los chips se dimensionan por su contenido y la fila desplaza horizontalmente si no entran

#### Scenario: Un filtro sin resultados no es seleccionable

- **WHEN** el usuario está en modo `Lista` y ninguna tarjeta cumple el predicado `Con saldo`
- **THEN** el chip `Con saldo` muestra conteo 0 y se renderiza deshabilitado
- **AND** tocarlo no cambia el filtro aplicado
- **AND** en web `md+`, donde el mismo predicado se ofrece como segmento del control de cinco opciones, ese segmento también se renderiza deshabilitado

#### Scenario: La elección de filtro sobrevive al ida y vuelta al agrupado

- **WHEN** el usuario selecciona el filtro `En uso`, vuelve a `Por banco` y luego vuelve a `Lista`
- **THEN** el filtro aplicado sigue siendo `En uso`
- **AND** mientras estuvo en `Por banco` la vista mostró todos los grupos con todas sus tarjetas

#### Scenario: Un refetch que vacía el filtro activo cae a `Todas`

- **WHEN** el usuario tiene el predicado `Con saldo` seleccionado y un refetch deja ese predicado en 0 resultados
- **THEN** la vista pasa a `Todas` y muestra la lista completa
- **AND** el usuario no queda en una lista vacía

#### Scenario: En `md` y hacia arriba web conserva el segmentado de cinco opciones (web)

- **WHEN** el usuario abre `/cards` en web en un viewport ≥ 768px
- **THEN** ve un único control segmentado con `Por banco` (seleccionada por default), `Todas`, `En uso`, `Vencen pronto` y `Con saldo` en una sola fila
- **AND** NO se renderiza una fila de chips separada
- **WHEN** el usuario selecciona `Vencen pronto` y luego achica la ventana por debajo de `md`
- **THEN** el control de dos opciones aparece con `Lista` seleccionada y el chip `Vencen pronto` activo
- **AND** el subconjunto de tarjetas mostrado no cambió al cruzar el breakpoint

#### Scenario: El indicador del tono "por vencer" se pinta con un token existente (mobile)

- **WHEN** una tarjeta tiene su resumen próximo a vencer (tono ámbar) en la app nativa
- **THEN** el dot de estado de su fila y el badge de urgencia de su grupo se pintan con el token `warning` del design system
- **AND** ninguna de las dos superficies usa una clase de color que `@grana/ui-tokens` no define

#### Scenario: Una tarjeta sin uso muestra "Sin consumos" y el ciclo en curso

- **WHEN** una tarjeta activa no tiene consumos desde su alta (último cierre cargado `2026-06-25`) y el usuario abre `/cards` con `today='2026-10-06'`
- **THEN** la fila muestra `$ 0` y el indicador "Sin consumos" en tono neutro
- **AND** las etiquetas Cierre y Vence muestran las fechas estimadas del ciclo que contiene `2026-10-06`
- **AND** la tarjeta no suma en "A pagar" ni aparece en el predicado `Vencen pronto`
- **AND** el badge de su grupo no muestra un vencimiento pasado en rojo

#### Scenario: Nombres de banco y de tarjeta legibles en un teléfono (web)

- **WHEN** el usuario abre `/cards` en web en un viewport de 360px, con el grupo "Santander" ($112.825,80 a pagar, vence 04/12) que contiene "Visa Santander" (A pagar) y "Amex Santander" (Sin consumos)
- **THEN** el encabezado del grupo muestra "Santander" completo en la primera línea, con el total a la derecha
- **AND** cada fila muestra a la izquierda un punto de color en lugar del monograma y del pill "A pagar" / "Sin consumos", el nombre de la tarjeta completo y el monto a la derecha
- **AND** al ensanchar la ventana a `md` o más, el encabezado vuelve a una línea y la fila vuelve a mostrar el monograma y el pill con texto

#### Scenario: Un monto de 7 cifras entra sin pisar el nombre en el celular

- **WHEN** la tarjeta "Mastercard Comafi" tiene `$ 1.181.538,83` y `US$ 120,00` a pagar y el usuario abre `/cards` en un teléfono de 360px (web o app nativa)
- **THEN** la fila muestra "Mastercard Comafi" completo y, a la derecha, `$ 1.181.538,83` con `US$ 120,00` debajo
- **AND** ningún texto se superpone a otro

### Requirement: El detalle de tarjeta muestra el resumen actual, próximo, y acciones primarias

El sistema SHALL renderizar el detalle de una tarjeta (`/cards/[id]`) organizado alrededor del **ciclo de vida del resumen**, derivado con `classifyPeriodsLifecycle(periods, today)` en `{ apagar?, curso, prox }`. NO mezcla los resúmenes: el "a pagar" (cerró y no venció), el "en curso" (abierto) y el "próximo" se muestran como entidades distintas. La estructura, de arriba hacia abajo:

1. **Back link** "‹ Tarjetas".
2. **Header de identidad**: avatar de marca (acento de la tarjeta), nombre y subtítulo banco/emisor. El header NO SHALL mostrar un pill de estado en ningún ancho ni plataforma: el paso resaltado del timeline y la card del resumen que sigue ya dicen en qué estado está la tarjeta. En web `md+` las acciones (Registrar consumo, editar, archivar/eliminar) van a la derecha del header. En **celular** (web bajo `md`) el nombre y el banco SHALL usar todo el ancho que deja el avatar; los íconos de editar y archivar/eliminar SHALL ir a la derecha de la línea del back link, y «Registrar consumo» NO SHALL estar en el header (en ese ancho es el «+» flotante, ver spec `transactions`). Ningún texto del header SHALL partirse letra por letra ni quedar tapado por una acción. En la **app nativa** el header es el `PageHeader` navy con el nombre como título y el banco como subtítulo; NO SHALL mostrar la palabra «Editar»: editar se ofrece como un **ícono de lápiz** en el slot de acciones del header (con etiqueta accesible «Editar»), el mismo ícono que usa la web.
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

El caso `tarjeta_nueva` (sin movimientos ni pagos en ningún período) NO renderiza timeline ni zona de resúmenes: muestra un estado vacío con CTA "Registrar primer consumo". En ese caso, y en una tarjeta archivada, NO SHALL haber «+» flotante: el CTA grande ya cubre el alta, y una tarjeta archivada no recibe consumos desde su detalle.

**Registrar consumo en celular.** En el detalle de una tarjeta **activa con historial**, en celular (web bajo `md` y app nativa), registrar un consumo SHALL ofrecerse como el «+» flotante, que abre el alta de movimiento con **esa tarjeta preseleccionada**, y el contenido SHALL dejar espacio al final para que el botón no tape la última fila. En web `md+` el acceso sigue siendo el botón «Registrar consumo» del header y el «+» NO se renderiza.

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
- **AND** el header NO muestra el botón «Registrar consumo»; en su lugar está el «+» flotante abajo a la derecha

#### Scenario: El «+» flotante del detalle registra un consumo en esa tarjeta

- **WHEN** el usuario, en el celular (web o app), toca el «+» flotante en el detalle de "Visa Comafi"
- **THEN** se abre el alta de movimiento con "Visa Comafi" ya elegida
- **AND** al scrollear hasta el final, la última fila del detalle no queda tapada por el botón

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

### Requirement: El detalle de tarjeta muestra movimientos del período y cuotas en curso en pestañas

El sistema SHALL ofrecer en el detalle de tarjeta (`/cards/[id]`) dos pestañas: **"Movimientos del período"** y **"Cuotas en curso · N"** (donde N es la cantidad de compras en cuotas activas de la tarjeta).

**Selección de período.** El click en un paso del timeline, en la card "a pagar", en la card "en curso" o en la mini fila "próximo" SHALL cambiar el período mostrado en "Movimientos del período" y volver a esa pestaña. El elemento activo recibe un ring con el acento de la tarjeta. La transición NO usa `scrollIntoView` ni animación de entrada del pane.

**Pane "Movimientos del período".** SHALL listar los movimientos imputados al período seleccionado, agrupados por fecha, reutilizando el componente de fila de movimiento del módulo de transacciones. Cada fila muestra ícono de categoría con tint, comercio/descripción, caption "Categoría › Subcategoría", chips ("Cuota X de Y" y/o "Recurrente"), y el monto (ARS gasto en terracota; USD con su símbolo `US$` delante del número, nunca convertido, sin una etiqueta "USD" extra debajo, que repetía lo que el símbolo ya dice). Cuando el período no tiene consumos, SHALL mostrar el estado vacío "Sin movimientos". El pane SHALL titularse con el **nombre del resumen seleccionado y la cantidad de movimientos entre paréntesis** — «Resumen a pagar (6)», «Resumen en curso (0)», «Próximo resumen (2)» —, sin repetir la palabra «Movimientos», que ya está en la pestaña, ni una segunda línea «N movimientos».

**Pane "Cuotas en curso".** SHALL mostrar una card intro con la cantidad de compras en cuotas y el total restante, y luego una card por compra con: ícono, nombre, sub ("Comprado el X · Categoría"), "cuota actual / total", una fila de dots de progreso (pagadas en acento, próxima en acento atenuado, futuras en gris), y un footer (Por cuota / Restante / Próxima cae). Cuando no hay compras en cuotas activas, SHALL mostrar el estado vacío "Sin compras en cuotas". Las cuotas son ARS-only (`I-CRED-9`).

#### Scenario: Cambiar de período actualiza los movimientos mostrados

- **WHEN** el usuario está viendo los movimientos del resumen "a pagar" y hace click en el paso "En curso" del timeline
- **THEN** el pane "Movimientos del período" pasa a mostrar los movimientos del período en curso
- **AND** la pestaña activa vuelve a ser "Movimientos del período"
- **AND** el paso "En curso" recibe el ring de acento

#### Scenario: Movimiento en cuotas muestra el chip "Cuota X de Y"

- **WHEN** el período seleccionado contiene la cuota 2 de 6 de una compra
- **THEN** la fila del movimiento muestra el chip "Cuota 2 de 6"

#### Scenario: Período sin movimientos muestra el estado vacío

- **WHEN** el período seleccionado no tiene consumos imputados
- **THEN** el pane muestra "Sin movimientos"

#### Scenario: La pestaña de cuotas muestra el contador y el total restante

- **WHEN** la tarjeta tiene 2 compras en cuotas activas con un total restante de `$1.160.000`
- **THEN** la pestaña se titula "Cuotas en curso · 2"
- **AND** el pane muestra una card intro con el total restante `$1.160.000`

#### Scenario: Card de cuota muestra los dots de progreso

- **WHEN** una compra va por la cuota 1 de 3
- **THEN** su card muestra 3 dots: el primero en acento (pagada/actual), el segundo en acento atenuado (próxima), el tercero en gris (futura)
- **AND** el footer muestra "Por cuota", "Restante" y "Próxima cae"

#### Scenario: Tarjeta sin cuotas muestra el estado vacío

- **WHEN** la tarjeta no tiene compras en cuotas activas
- **THEN** la pestaña se titula "Cuotas en curso · 0" y el pane muestra "Sin compras en cuotas"

#### Scenario: El título del pane dice qué resumen es y cuántos movimientos tiene

- **WHEN** el resumen a pagar tiene 6 movimientos y está seleccionado en el timeline
- **THEN** el pane se titula «Resumen a pagar (6)», sin el texto «Movimientos ·» ni «6 movimientos» aparte
- **WHEN** el usuario toca el paso «En curso», que no tiene movimientos
- **THEN** el título pasa a «Resumen en curso (0)» y se muestra el estado vacío

#### Scenario: La card "En curso" no usa el color de la tarjeta en sus textos

- **WHEN** el usuario abre el detalle de una tarjeta Santander (color de marca rojo) cuyo resumen en curso cierra en 2 días
- **THEN** «RESUMEN EN CURSO» y «en 2 días» se muestran en colores neutros, no en rojo
- **AND** el rojo/terracota del detalle queda solo para el resumen a pagar
