## Context

La detección (`detectRecurrenceSuggestions`, `@grana/money-logic`) es pura y la consume `getTopRecurrenceSuggestion` (`@grana/recurrences`), que es la misma lectura en web y en la app nativa. Hoy agrupa por `tipo|cuenta|categoría-o-destino|moneda`, exige 3 movimientos y 2 intervalos en rango, propone la mediana como monto y la descripción del último movimiento como nombre. La huella de descarte es `tipo|cuenta|cat:<id>|moneda|frecuencia` y se guarda en `recurrence_suggestion_dismissals.fingerprint` (texto libre, sin restricción de formato).

## Goals / Non-Goals

**Goals:** que la detección cumpla la spec modificada sin tocar pantallas ni la base.

**Non-Goals:** reconocer el mismo comercio escrito de formas distintas; cambiar la ventana de 6 meses; cambiar la lectura de la base más allá de pedir `description` y `amount` de las reglas.

## Decisions

**1. Descripción normalizada como parte de la clave del patrón.** Normalizar = `trim`, minúsculas, sacar tildes (`NFD` + quitar marcas diacríticas), colapsar espacios internos. Menos de 2 caracteres → el movimiento se descarta como evidencia. Vive como helper propio de la detección en `recurrences.ts`; no se reusa `normalizeDescription` de la sugerencia de categoría porque esa no saca tildes ni colapsa espacios, y cambiarla tocaría otro comportamiento.

**2. Montos: filtro por mediana, después el conteo.** Por patrón: mediana de los montos → se quedan los movimientos con `|monto − mediana| ≤ 20 % de la mediana` → con esos se cuentan las apariciones y los intervalos. El monto propuesto es la mediana de los que quedaron. Cálculo con números simples porque es un umbral de similitud, no aritmética contable que se guarde; el monto propuesto sigue redondeado a centavos como hoy.

**3. Períodos distintos.** Sobre los movimientos ordenados por fecha, se recorre la lista y se descarta cualquier movimiento a menos de `min` días (el mínimo del rango de la frecuencia candidata) del último aceptado. Se evalúa cada frecuencia en el orden de prioridad actual (mensual, quincenal, semanal, anual); la primera que deje ≥3 apariciones y ≥2 intervalos dentro de su rango gana. Esto reemplaza al `detectFrequency` actual, que contaba intervalos sueltos sin mirar si había dos apariciones en el mismo período.

**4. Huella nueva sin frecuencia; huellas viejas leídas como «toda la categoría».**
- Nueva: `v2|tipo|cuenta|cat:<id>-o-dest:<id>|moneda|desc:<normalizada>`. Sin frecuencia, así descartar vale para cualquiera.
- Al leer descartes: una huella que empieza con `v2|` silencia el patrón exacto; cualquier otra (formato viejo de 5 partes) se reduce a sus 4 primeras partes y silencia todo patrón cuya clave de categoría coincida, sin importar descripción ni frecuencia.
- No hay migración: la columna es texto libre y las filas viejas se interpretan al leer. Alternativa descartada: reescribir las filas con una migración. No se puede, porque la huella vieja no tiene la descripción.

**5. Reglas existentes.** `getTopRecurrenceSuggestion` agrega `description` y `amount` al select de `recurrences`. La detección silencia un patrón si alguna regla coincide en `tipo|cuenta|cat-o-dest|moneda` y además (descripción normalizada igual) o (monto de la regla a ≤20 % de la mediana del patrón).

## Risks / Trade-offs

- [Pagos fijos con descripciones que cambian cada mes (ej. «Luz 03/26»)] → dejan de sugerirse. Aceptable: preferimos perder una sugerencia antes que mostrar una falsa. Lo anotamos como posible mejora, no se hace acá.
- [Inflación mayor al 20 % en la ventana de 6 meses] → los pagos más viejos quedan fuera; con tres recientes alcanza.
- [Descartes viejos silencian de más] → es el comportamiento que la persona ya tenía. Elegimos no insistir con algo ya rechazado.

## Migration Plan

Sin cambios de base. El despliegue es solo código; volver atrás es revertir el commit. Los descartes nuevos (`v2|…`) que se guarden mientras tanto no los reconocería la versión anterior, pero solo harían reaparecer una sugerencia, sin tocar datos.
