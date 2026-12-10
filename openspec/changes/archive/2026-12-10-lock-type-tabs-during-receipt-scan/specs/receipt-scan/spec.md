## MODIFIED Requirements

### Requirement: Mientras lee, el formulario muestra la espera y no se puede usar a medias

Mientras espera la respuesta, la app SHALL mostrar «Leyendo el ticket…» y MUST NOT permitir guardar el gasto, lanzar otro escaneo ni cambiar el tipo de movimiento: las demás pestañas quedan deshabilitadas hasta que la lectura termina, en la web y en la app nativa. La app SHALL esperar hasta 100 segundos; pasado ese tiempo la lectura cuenta como fallida.

#### Scenario: Espera visible

- **WHEN** la persona eligió una foto y el servicio todavía no respondió
- **THEN** ve «Leyendo el ticket…»
- **AND** no puede tocar Guardar ni volver a escanear hasta que termine

#### Scenario: No se puede cambiar de pestaña mientras lee

- **WHEN** la persona eligió una foto y, mientras dice «Leyendo el ticket…», toca Ingreso u otra pestaña
- **THEN** la pestaña no cambia y sigue en Gasto
- **AND** al terminar la lectura el borrador se carga en Gasto y las pestañas vuelven a funcionar

#### Scenario: La espera se corta a los 100 segundos

- **WHEN** el servicio no responde en 100 segundos
- **THEN** la lectura cuenta como fallida y se ve el aviso de fallo
