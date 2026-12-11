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
