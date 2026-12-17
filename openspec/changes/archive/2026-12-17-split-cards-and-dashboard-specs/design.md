## Context

Ver `proposal.md` para el motivo. Es el mismo trabajo que `archive/2026-12-12-split-transactions-spec/`, sobre dos specs en vez de una, y hereda su método: un mapa decide a dónde va cada requisito y un script genera los deltas copiando byte por byte. Lo que este change agrega:

- Hay dos specs de origen, no una. El script del corte anterior tenía la fuente fija.
- Al quedar `cards` y `dashboard` por debajo de 120 KB, la lista de excepciones del chequeo de tamaño queda vacía.
- OpenSpec no permite que un requisito `MODIFIED` pierda un escenario que la spec maestra todavía tiene. Esto importa para la regla del techo, que hoy tiene un escenario sobre las excepciones.

## Goals / Non-Goals

**Goals:**

- Que ningún requisito cambie una letra ni se pierda al mudarse, comprobable con un comando.
- Que después del change ninguna spec necesite un techo propio.

**Non-Goals:**

- Mejorar, fusionar o corregir requisitos al pasar. Lo que se vea mal va a `findings.md`.
- La tabla de módulos de `AGENTS.md` (segunda parte del issue #249).

## Decisions

### 1. El mapa es la decisión; los deltas se generan

`split-map.tsv` tiene una línea por destino: spec de origen, spec de destino y los números de orden de los requisitos que van ahí. La línea cuyo destino es igual al origen lista lo que se queda. `build-deltas.mjs` es el script del corte anterior, adaptado para leer varias fuentes. `node build-deltas.mjs --check` falla si los deltas en disco no coinciden con las specs maestras y el mapa, o si los totales no dan 52/252 en `cards` y 25/144 en `dashboard`.

El único delta escrito a mano es `specs/project-conventions/spec.md`.

### 2. Cómo se reparte

Cada spec nueva corresponde a una superficie que la persona ve: una pantalla o una tarjeta del dashboard. Los requisitos que valen para varias pantallas se quedan en la spec de origen:

- **`cards` se queda con lo que no es una pantalla**: el modelo de períodos y sus fechas, el período siempre abierto por delante, la sugerencia de fechas, la asignación a un período, las reglas fuera del libro (madre/hija, cuotas en pesos), el alta, la edición, el archivo y la reactivación, y las mutaciones compartidas. También la **mora visible**, porque define cómo se ve un vencido en tres pantallas a la vez, y la **edición nativa**, que es la misma operación que la web y no una pantalla de detalle.
- **`card-payment`** recibe todo lo que pasa al pagar y al deshacer un pago, incluidas la cuenta sugerida, los impuestos y la pantalla de pago nativa.
- **`card-wallet`** es la pantalla `/cards`: wallet, carga por secciones y estilo visual.
- **`card-detail`** es la ficha de una tarjeta y de sus resúmenes en web y nativo, incluida la **señal de fechas estimadas**, que solo aparece en el detalle y en su edición.
- **`dashboard` se queda con el marco de la pantalla**: encabezado, selector y hoja de meses, layout, carga y fallas, rótulos, el ojo, cómo se muestran los montos por moneda, la tira Compartido, la landing y los atajos. El ojo y los montos por moneda valen para todas las cards. La tira Compartido es chica y no justifica una spec propia.
- **`dashboard-balance`**, **`dashboard-spending`** y **`dashboard-commitments`**: una por cada card grande.

Los nombres siguen el patrón que ya existe en `account-detail` y `movement-detail`: superficie en singular y un prefijo que dice de qué parte de la app es.

### 3. La lista de excepciones se elimina, no se vacía

Al quedar vacía, la lista sería un mecanismo sin uso. Su única función restante sería invitar a agregar una entrada, que es justo lo que la regla prohíbe. Se borra del script, de su test y de la spec. El chequeo queda con un solo techo.

En la spec, el requisito del techo pierde el escenario «Una spec exceptuada no puede crecer». OpenSpec rechaza un `MODIFIED` que omite un escenario, así que el requisito se da de baja (`REMOVED`) y vuelve a entrar (`ADDED`) con el título apenas distinto («…techo de tamaño único…»). El resto del texto queda igual, salvo la frase de las excepciones y sus dos escenarios.

### 4. Los `Purpose` de `cards` y `dashboard` se reescriben al archivar

Hoy describen todo el módulo. Al archivar se reescriben para describir solo lo que se queda y nombrar las specs nuevas, igual que se hizo con `transactions`. Es el único texto de las specs de origen que cambia.

## Risks / Trade-offs

- **`cards` o `dashboard` cambian antes de aplicar** → los números del mapa dejan de corresponder. `--check` lo detecta; se corrige el mapa y se regenera. No hay ningún otro change activo hoy.
- **Otras specs, comentarios y docs citan requisitos mudados** (unos 10 archivos encontrados por nombre de spec) → se actualiza la cita, no la regla. La búsqueda también tiene que cubrir citas que nombran el requisito sin decir «spec», como «de `cards`».
- **El orden de los requisitos en `project-conventions` cambia**, porque el requisito que vuelve a entrar queda al final de la spec → es cosmético y no afecta a ninguna regla.

## Migration Plan

Todo ocurre en la rama `chore/249-split-cards-and-dashboard-specs` y entra a `main` en un commit. No hay nada que desplegar ni base que tocar. Volver atrás es revertir ese commit.
