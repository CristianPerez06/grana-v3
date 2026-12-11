# Pruebas pendientes

Lo que se mergeó **sin correr la prueba que le correspondía**, con el motivo escrito. Es una
lista corta y temporal: no reemplaza a [`plan-de-pruebas.md`](./plan-de-pruebas.md), que es la
suite completa y se mantiene aparte.

Existe porque hay pruebas que no se pueden correr desde la máquina de desarrollo —las de la app
nativa en un teléfono real son el caso típico— y frenar un merge por una de ellas no siempre se
justifica. Cuando no se justifica, la prueba se anota acá en vez de desaparecer.

## Cómo se usa

- Una entrada se **borra** cuando la prueba se corrió y pasó.
- Si la prueba **falla**, deja de ser una prueba pendiente: el defecto se abre en
  `plan-de-pruebas.md` y la entrada de acá se borra igual.
- Cada entrada dice **qué se juega si está mal**. Eso es lo que decide si puede seguir
  esperando o hay que correrla ya.

---

## El ojo del Inicio en la app nativa

- **Anotado:** 2026-12-11
- **Origen:** rama `feat/remember-the-eye`; change archivado
  `openspec/changes/archive/2026-12-11-persist-eye-mask-preference/` (tarea 5, destildada)
- **Plataforma:** solo app nativa. En web no hubo cambio de comportamiento, y lo que ya hacía
  quedó verificado en el código

**Por qué se mergeó sin esto.** El cambio es de presentación. No escribe en la base de datos, no
toca ningún número y no modifica ninguna cuenta: lo único que se guarda es un sí/no en el
dispositivo sobre si los importes se muestran tapados. Frenar el merge por una prueba de teléfono
no se justificaba.

**Qué se juega si está mal.**

- Lo más probable: el ojo se vuelve a olvidar, como antes. Molesto, no grave — se aprieta de nuevo.
- Lo que sí importa: **el selector de mes**. El olvido del ojo estaba enganchado al mismo
  mecanismo que devuelve el Inicio al mes actual cuando salís del tab, y este cambio los separó.
  Si algo se rompió, es ahí.
- Menos probable: un destello de los importes reales antes de que el teléfono devuelva la
  preferencia guardada. Está cubierto por diseño —mientras no se sabe, se tapa— pero eso sólo se
  confirma mirándolo.

**Qué hay que probar** (en un teléfono, con la app instalada):

1. Tapar los importes en Inicio, pasar a otro tab y volver → siguen tapados.
2. Cerrar la app por completo y reabrirla → siguen tapados, y sin un instante de importes reales.
3. En ese mismo recorrido, confirmar que el **selector de mes sí** volvió al mes actual.
4. Entrar a Tarjetas con el ojo activado → los importes de Tarjetas se ven normales. El ojo es
   del Inicio.

---

## Saldar abre con la deuda cargada en la app nativa

- **Anotado:** 2026-12-11
- **Origen:** rama `bugfix/prefill-settle-amount-native`; change archivado
  `openspec/changes/archive/2026-12-11-prefill-settle-amount/` (tarea 6, destildada)
- **Plataforma:** solo app nativa. Web ya se comportaba así y no se tocó

**Por qué se mergeó sin esto.** El cambio sólo decide con qué número abre el campo de monto. No
escribe en la base y no registra nada por su cuenta: la persona sigue teniendo que tocar «Pagar».
La lógica de cuándo cargar el campo está cubierta por tests; lo que falta es verlo en el teléfono.

**Qué se juega si está mal.**

- Lo más probable: el campo sigue abriendo vacío. Molesto, no grave — está el botón Total.
- Lo que sí importa: que abra con **la deuda de la otra moneda**, o con un `0` en pesos a alguien
  que sólo debe dólares. Ahí se podría pagar un número equivocado sin darse cuenta.

**Qué hay que probar** (en un teléfono, con la app instalada, desde Hogar → Saldar):

1. Debiendo sólo en pesos → no hay selector de moneda y el monto abre con la deuda en pesos.
2. Debiendo sólo en dólares → no hay selector y el monto abre con la deuda en dólares, no con un
   `0` ni en pesos.
3. Debiendo en las dos → aparece el selector ARS/USD y el monto abre con la deuda en pesos.
   Tocar USD → el monto pasa a la deuda en dólares. Tocar ARS → vuelve a la deuda en pesos.
   Nunca queda vacío ni con el número de la otra moneda.
4. Escribir un monto a mano y esperar unos segundos en la pantalla → el número escrito no se
   reemplaza solo.

---

## Saldar entra en una pantalla en la app nativa

- **Anotado:** 2026-12-11
- **Origen:** rama `feature/compact-settle-form`; change archivado
  `openspec/changes/archive/2026-12-11-compact-settle-form/` (tarea 9, destildada)
- **Plataforma:** solo app nativa. Web se midió en escritorio y en el teléfono, sin scroll

**Por qué se mergeó sin esto.** Es un cambio de distribución: no escribe en la base ni cambia
ningún número. El comportamiento de la pantalla (precarga, Hoy / Ayer, avisos) está probado; lo
único que no se puede medir fuera del aparato es la altura real.

**Qué se juega si está mal.** Que en algún teléfono chico todavía haya que scrollear un poco para
llegar al botón Pagar. Molesto, no grave.

**Qué hay que probar** (en un teléfono, desde Hogar → Saldar, debiendo en las dos monedas):

1. Con una cuenta elegida, se ve todo hasta el botón Pagar sin scrollear.
2. Pagar desde y Fecha están en la misma línea que su título; Hoy y Ayer cambian la fecha.
3. Total / Mitad ocupan una línea; con Total no aparece el aviso de abajo, con un monto menor sí.
