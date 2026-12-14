---
name: johnson-ux-audit
description: Audita interfaces digitales aplicando rigurosamente los principios cognitivos y perceptuales de Jeff Johnson (Designing with the Mind in Mind, Caps. 1–8) y reglas/checklist_auditoria_ux.md.
---

# Skill: Auditoría de Reglas Cognitivas de Jeff Johnson (`johnson-ux-audit`)

Guía vinculante de verificación perceptual y cognitiva basada en *Designing with the Mind in Mind* (Jeff Johnson, Caps. 1–8) y en `reglas/checklist_auditoria_ux.md`. Complementa a `.agent/skills/gestalt-ui-audit/SKILL.md` (que cubre el detalle de los 8 principios de Gestalt del Cap. 2).

---

## 1. Capítulos y Criterios Verificables

### Cap. 1 — Percepción Visual, Sesgos y Ceguera al Cambio (*Change Blindness*)
La percepción humana está guiada por expectativas (*frames* perceptuales), contexto y objetivos activos; cualquier cambio silencioso fuera del foco visual pasa desapercibido.
- **Criterios verificables:**
  - **Anclas visuales en el punto de cambio:** Todo cambio relevante provocado por el usuario tiene señal visual localizada (golpe de yunque + martillo sobre el prompt inicial al refinar, flash verde `~450 ms` en líneas exactas de código modificadas, pulso breve en el nodo actualizado del Artefacto SVG).
  - **Ubicación y apariencia consistentes:** Acciones equivalentes (`Refinar prompt`, `Preguntar`, `Bifurcar etapa`, `Verificar y Ejecutar`) conservan posición, estilo y vocabulario idénticos en las 5 fases.
  - **Sin habituación a alertas:** Los avisos restrictivos o de límite no se apilan ni quedan fijos en el chat; usan un único contenedor efímero auto-desaparecible (`<= 4 s`).
- **Red flags:** Actualizaciones silenciosas de código o del mapa lateral sin resaltado; botones que cambian de sitio o nombre entre fases; alertas permanentes repetitivas.

### Cap. 3 — Color y Visión (Correspondencia con Cap. 4 de Johnson + WCAG 2.1 AA)
La visión humana del color tiene resolución limitada y ~8% de hombres presenta daltonismo rojo-verde; nunca debe codificarse significado solo con color.
- **Criterios verificables:**
  - **Contraste WCAG 2.1 AA:** Relación de contraste **`>= 4.5:1`** en todo texto visible (primario, secundario, badges, código, etiquetas SVG y pies) y **`>= 3.0:1`** en bordes/controles interactivos, tanto en **Modo Oscuro** como en **Modo Claro**.
  - **Doble / triple codificación semántica:** Cada etapa y estado combina **color + símbolo/icono (`● ■ ◆ ▲ ★`, `✓`, `✕`, `▲`, `↻`) + etiqueta textual**, y en el mapa SVG la bifurcación se distingue por **trazo continuo (Tiempo Real)** frente a **trazo segmentado (HDFS → Batch)**.
  - **Sin vibración cromática ni pares problemáticos:** Evitar rojo/verde saturados superpuestos y tonos oscuros sobre fondos oscuros.
- **Red flags:** Estados diferenciados únicamente por un punto de color; texto gris tenue `< 4.5:1`; rojo decorativo compitiendo con alertas de error.

### Cap. 4 — Lectura y Tipografía (Correspondencia con Cap. 6 de Johnson)
Leer no es natural: requiere reconocimiento rápido en la fóvea mediante *saccades* estables sobre tipografía clara y bloques escaneables.
- **Criterios verificables:**
  - **Tamaño mínimo absoluto `>= 12 px`:** Todo texto renderizado (cuerpo, badges, ayudas de asunciones, líneas y números de código, etiquetas `<text>` en SVG y pies de lámina) mide **`>= 12 px`** computados.
  - **Escaneabilidad y brevedad:** Síntesis de 1 línea por etapa, cero muros de prosa, cero frases en `ALL CAPS`, alineación izquierda consistente en párrafos multilínea y lenguaje natural sin jerga académica/interna en `index.html`.
  - **Fondos limpios:** Ningún texto aparece sobre patrones, tramas o fondos semitransparentes ruidosos.
- **Red flags:** Etiquetas de `10 px` o `11 px`; bloques de texto largos sin jerarquía; términos técnicos de evaluación (`HTA`, `Plan 1.2`, `demo`) filtrados en vista de estudiante.

### Cap. 5 — Atención, Visión Periférica y *Attentional Blink*
La visión periférica detecta movimiento y *pop-out*, pero si dos cambios llamativos compiten en menos de `~300–450 ms` el cerebro pierde el segundo (*attentional blink*).
- **Criterios verificables:**
  - **Escalonamiento temporal (`>= 260–300 ms`):** Al construir una fase o refinar un prompt, las regiones se revelan y actualizan de forma progresiva (izquierda: prompt → síntesis → asunciones → código → derecha: artefacto SVG) evitando ráfagas simultáneas confusas.
  - **Cero distractores infinitos:** `0` elementos con animación en bucle infinito (`animation-iteration-count: infinite`). Toda señal de atención dura `<= 500 ms` y se ejecuta una sola vez.
  - **Avisos dentro de la zona fóveal:** Los avisos efímeros aparecen justo sobre el compositor donde el usuario está mirando, con icono reconocible.
- **Red flags:** Animaciones perpetuas (pulsos infinitos, spinners bloqueantes); actualizaciones simultáneas en 4 esquinas de la pantalla; errores mostrados lejos de la acción.

### Cap. 6 — Reconocimiento frente a Recuerdo (*Recognition Rather Than Recall*)
La memoria humana reconoce información visible con mucho menor esfuerzo que recordarla de cero.
- **Criterios verificables:**
  - **Sugerencias contextuales visibles:** Encima del compositor inferior siempre aparece el siguiente paso válido (o ambas opciones paralelas `03 HDFS` ∥ `04 Tiempo Real` tras verificar `02`) una vez que la etapa previa termina su secuencia.
  - **Comparativa visible al refinar:** Al forjar un requerimiento se conservan simultáneamente `Prompt inicial` (atenuado) y `Cómo debió formularse (Prompt ideal)`, eliminando la necesidad de recordar qué se pidió originalmente.
  - **Etiquetas literales y ayudas inline:** Botones con verbos explícitos (`Verificar y Ejecutar`, `Bifurcar etapa`, `Adoptar como principal`, `Eliminar rama`) y subtítulos `help` visibles junto a cada asunción.
- **Red flags:** Botones ambiguos ("OK / Cancelar"); desaparición del prompt original al editar; obligar al usuario a recordar sintaxis o nombres de etapas.

### Cap. 7 — Límites de Memoria de Trabajo (`4 ± 1`) y Prevención de Errores de Modo
La memoria de trabajo retiene solo `~4 ± 1` elementos activos simultáneamente, y los modos ocultos provocan errores frecuentes (*mode errors*).
- **Criterios verificables:**
  - **Divulgación progresiva (`2–3` troncales):** Cada tarjeta muestra por defecto solo `2–3` asunciones troncales (dentro del límite `4 ± 1`) y agrupa las secundarias bajo `Más parámetros (N)`, expandiéndolas automáticamente si un refinamiento o fix las modifica.
  - **Indicador persistente e inequívoco de modo en el compositor:** Cuando el compositor inferior entra en modo **`Refinando Etapa XX`** o **`Preguntando en Fase XX`**, debe resaltarse visualmente (borde/superficie diferenciada del contenedor del compositor + pill persistente de estado + placeholder específico + botón claro de `Cancelar` y soporte tecla `Esc`).
  - **Reversión automática de modo (*closure slips*):** Al enviar el refinamiento o la pregunta, el compositor sale automáticamente del modo especial y vuelve al modo normal.
- **Red flags:** Mostrar 6+ parámetros técnicos de golpe en cada tarjeta; compositor en modo refinamiento/pregunta que luce idéntico al modo normal; modo especial que permanece pegado tras enviar.

### Cap. 8 — Capacidad de Respuesta y Constantes de Tiempo (`< 100 ms`, `~1 s`)
Según Card, Moran, Newell y Johnson, el usuario percibe respuesta instantánea por debajo de `0.1 s` (`100 ms`) y mantiene el flujo continuo de pensamiento dentro de `~1 s`.
- **Criterios verificables:**
  - **Feedback inmediato `< 100 ms`:** Al enviar un prompt o pulsar un botón, la burbuja del usuario y el indicador compacto de síntesis (`"Analizando requerimiento y estructurando etapa..."`) aparecen en `< 100 ms`.
  - **Coreografía ágil y no bloqueante (`~1.05–1.2 s` total, `<= 500 ms` por paso):** Los bloques se despliegan en pasos breves (`260 ms` de transición) sin congelar el scroll ni los controles.
  - **Cancelación limpia + `prefers-reduced-motion`:** Cambiar de rama, reiniciar o usar `Validar las 5 Etapas` cancela de inmediato cualquier secuencia pendiente sin estados corruptos; bajo `prefers-reduced-motion: reduce`, toda la secuencia se renderiza en `0 ms`.
- **Red flags:** Retraso perceptible sin feedback tras pulsar Enviar; temporizadores huérfanos que sobreescriben el DOM tras cambiar de rama; bloqueos que impiden interactuar durante animaciones.

---

## 2. Procedimiento de Auditoría Automatizada (DOM + E2E)

Ejecutar en navegador headless sobre **`index.html`** y **`designer.html`** en **Modo Oscuro** y **Modo Claro**:

1. **Cap. 1 (Percepción y ceguera al cambio):** Verificar presencia de anclas visuales (yunque/martillo, `.code-line-flash`, `.artifact-node-pulse`) y consistencia de botones entre fases.
2. **Cap. 3 (Color y WCAG AA):** Calcular contraste real compuesto de todos los nodos de texto visibles (`>= 4.5:1`) y comprobar símbolos redundantes + trazos continuo/discontinuo en SVG.
3. **Cap. 4 (Lectura y tipografía):** Verificar `fontSize >= 12` en todos los nodos de texto HTML y `<text>` SVG, ausencia de bloques `ALL CAPS` y `0` términos internos en `index.html`.
4. **Cap. 5 (Atención y *Attentional Blink*):** Medir el escalonamiento temporal de la secuencia de generación y refinamiento, comprobar `0` animaciones infinitas y posición fóveal del banner efímero.
5. **Cap. 6 (Reconocimiento vs. Recuerdo):** Verificar visibilidad de sugerencias tras completar la secuencia, coexistencia de `Prompt inicial` + `Prompt ideal` y etiquetas `.assumption-help`.
6. **Cap. 7 (Memoria de trabajo y Modos):** Confirmar `<= 3` asunciones core visibles inicialmente por fase, cambio visual inequívoco del compositor en modos `refine` y `ask` (`data-composer-mode`), botón `Cancelar` + tecla `Escape` y auto-salida tras enviar.
7. **Cap. 8 (Capacidad de respuesta):** Medir latencia de feedback inicial (`< 100 ms`), cancelación segura al cambiar de rama o ejecutar `Validar las 5 Etapas`, y render inmediato (`0 ms`) con `prefers-reduced-motion: reduce`.

---

## 3. Formato de Reporte de Auditoría

Reporta siempre los resultados en tabla estructurada por capítulo:
- Capítulo de Jeff Johnson
- Criterio cognitivo / Métrica verificada
- Resultado cuantitativo (Modo Oscuro y Modo Claro)
- Estado (`Pasa` / `Corregido` / `Falla`)
