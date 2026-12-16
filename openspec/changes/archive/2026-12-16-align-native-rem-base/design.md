## Context

`apps/mobile/metro.config.js` llama a `withNativeWind(config, { input: './global.css' })` sin `inlineRem`. NativeWind toma entonces 14px como raíz y convierte cada `rem` a un número fijo al compilar los estilos. La web usa la raíz del navegador, 16px.

## Goals / Non-Goals

**Goals:**
- Que `1rem` mida 16px en la app nativa, como en la web.

**Non-Goals:**
- Reajustar a mano pantallas nativas calibradas a ojo con la raíz de 14px.

## Decisions

**Pasar `inlineRem: 16` a `withNativeWind`.** Es el único lugar donde NativeWind decide la raíz, y la aplica a todas las clases a la vez. No hay que tocar ninguna pantalla.

Los radios siguen emitiéndose en píxeles desde el codegen (`align-native-radii`). Con la raíz en 16 daría lo mismo emitirlos en `rem`, pero los píxeles no dependen de esta configuración. Solo se actualiza el comentario que justificaba los píxeles con la raíz de 14px.

## Risks / Trade-offs

- **Todo lo que sale de `rem` crece alrededor de un 14% en la app nativa** (unas 470 clases de texto y unas 2.500 de espacios y medidas). En un teléfono angosto, una fila o una barra con poco margen puede desbordarse o cortar texto. Mitigación: recorrida visual que incluya un teléfono de 360px de ancho. Lo que se vea mal se anota en `findings.md`.
- NativeWind convierte la raíz al compilar, así que hace falta arrancar Metro limpiando la caché para ver el cambio.
