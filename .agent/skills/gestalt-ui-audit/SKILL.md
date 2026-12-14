---
name: gestalt-ui-audit
description: Audita y guía el diseño de interfaces digitales aplicando exhaustivamente los 8 Principios de Gestalt (Proximidad, Similitud, Continuidad, Cierre, Simetría, Figura y Fondo, Destino Común y Región Común) junto con WCAG 2.1 AA.
---

# Skill: Auditoría de los 8 Principios de Diseño de Gestalt (`gestalt-ui-audit`)

Guía vinculante de diseño y verificación cuantitativa para interfaces conversacionales, paneles de artefacto visual y herramientas educativas bajo los **8 principios de percepción visual de la Gestalt** (*Designing with the Mind in Mind*, Jeff Johnson, Caps. 1–2, y `reglas/checklist_auditoria_ux.md`).

---

## 1. Los 8 Principios de Gestalt y Criterios Verificables

### 1.1. Proximidad (*Proximity*)
Los elementos funcionalmente relacionados deben estar significativamente más cerca entre sí que de elementos de otro grupo, evitando recuadros o divisores redundantes donde el espacio en blanco ya define el grupo.
- **Métrica cuantitativa:**
  - Espaciado interno cohesivo dentro de cada grupo funcional: **`8 px – 14 px`** (`gap-2` a `gap-3.5`).
  - Separación clara entre bloques o secciones de fase distintas: **`20 px – 32 px`** (`space-y-6`).
  - Relación obligatoria: `espaciado_entre_grupos >= 1.8 × espaciado_interno`.
  - Cada etiqueta (`<label>` o encabezado de parámetro) debe estar visualmente pegada a su control (`<= 8 px`) y al menos `2×` más lejos del control contiguo.
- **Red flags:** Cajas con borde alrededor de un solo control; etiquetas equidistantes entre dos campos; secciones de fase pegadas sin respiro visual.

### 1.2. Similitud (*Similarity*)
Elementos con el mismo rol, categoría o estado comparten forma, tamaño, radio de borde, peso tipográfico y codificación cromática semántica (siempre reforzada con símbolo geométrico/icono/texto para daltonismo).
- **Métrica cuantitativa:**
  - Todos los chips de asunciones y botones equivalentes comparten idéntico `border-radius`, altura mínima, tipografía (`>= 12 px`) y tratamiento de estado activo vs. inactivo.
  - Todas las tarjetas de respuesta Stepwise mantienen el mismo orden estructural (Cabecera/Síntesis → Asunciones Editables → Código Reactivo + Verificación → Consultas anidadas) y la misma escala de radios (`12 px` / `16 px`).
  - Cada etapa del pipeline (`01`–`05`) conserva exactamente el mismo acento cromático y símbolo geométrico (`● 01`, `■ 02`, `◆ 03`, `▲ 04`, `★ 05`) tanto en las tarjetas del chat como en el panel lateral del artefacto SVG.
- **Red flags:** Botones equivalentes que cambian de estilo o posición entre pasos; controles no relacionados que lucen idénticos sugiriendo un vínculo falso.

### 1.3. Continuidad (*Continuity*)
El ojo sigue líneas, ejes rectos y trayectorias suaves de forma natural. El hilo conversacional debe mantener alineación vertical estricta sobre una sola grilla izquierda, y el diagrama arquitectónico debe conducir la lectura de izquierda a derecha.
- **Métrica cuantitativa:**
  - Desviación máxima del eje izquierdo entre tarjetas Stepwise sucesivas en el chat: **`<= 2 px`**.
  - Línea guía vertical izquierda (`phase-rail-line`) conectando las secciones de fase generadas sin quiebres ni saltos de columna.
  - En el mapa visual del artefacto, las conexiones siguen curvas Bézier suaves de izquierda a derecha (`x_01 < x_02 < x_03 == x_04 < x_05`) con trazo continuo para Tiempo Real y trazo segmentado para HDFS → Batch.
- **Red flags:** Párrafos multilínea centrados que rompen los saltos oculares (*saccades*); flechas cruzadas o tarjetas desalineadas horizontalmente.

### 1.4. Cierre (*Closure*)
El sistema visual completa formas y estructuras parciales cuando existen pistas sutiles y limpias, evitando sobrecargar la pantalla con esqueletos completos innecesarios.
- **Métrica cuantitativa:**
  - En el chat inicial (`0/5`), no pre-renderizar tarjetas vacías ni esqueletos de etapas futuras `02–05`; el hilo crece orgánicamente tras cada *prompt* del estudiante.
  - En el panel lateral de Artefacto SVG, los nodos aún no creados se representan con silueta punteada (`stroke-dasharray`) limpia que permite anticipar la arquitectura Lambda completa de 5 etapas sin competir visualmente con los nodos activos.
  - Tarjetas verificadas colapsadas mantienen un cierre visual reconocible (borde izquierdo de color + badge + resumen compacto de parámetros).
- **Red flags:** Esqueletos de fases futuras ocupando el hilo del chat antes de tiempo; contenedores truncados sin borde o sin cierre claro.

### 1.5. Simetría (*Symmetry & Prägnanz*)
La interfaz privilegia disposiciones simples, equilibradas y simétricas que reducen la carga cognitiva y muestran el conjunto con orden inmediato.
- **Métrica cuantitativa:**
  - Barra superior única compacta de **`54 px ± 2 px`** sin segundas barras horizontales redundantes en vista de estudiante.
  - Equilibrio visual horizontal entre el hilo conversacional y el panel lateral del artefacto cuando está desplegado (cada región entre **`34%` y `66%`** del ancho en escritorio `>= 1280 px`).
  - Grillas simétricas para métricas de ejecución (`grid-cols-2 sm:grid-cols-4` en chat y `grid-cols-3` en artefacto) con etiqueta estrictamente encima del valor.
- **Red flags:** Barras superiores duplicadas; paneles desbalanceados; grillas de métricas con alturas o alineaciones dispares.

### 1.6. Figura y Fondo (*Figure-Ground*)
La separación entre el contenido focal (figura) y el entorno contextual (fondo) debe ser inequívoca tanto en Modo Oscuro como en Modo Claro.
- **Métrica cuantitativa:**
  - Contraste de texto WCAG 2.1 AA **`>= 4.5:1`** en todo texto informativo, secundario, badges y tokens de sintaxis de código, y **`>= 3.0:1`** en bordes/controles interactivos.
  - Diferenciación clara entre lienzo base (`--chat-bg`), tarjetas activas (`--surface-1`), compositor inferior anclado (`--composer-bg`) y overlays/modales/popovers (con `backdrop` o elevación opaca que conserva contexto).
  - La fase activa desplegada destaca con foco visual sobre fases verificadas colapsadas.
- **Red flags:** Texto sobre fondos estampados o rejillas con ruido; popovers semitransparentes ilegibles; compositor inferior confundido con el fondo del chat.

### 1.7. Destino Común (*Common Fate*)
Los elementos que se mueven, aparecen o cambian en sincronía se perciben como funcionalmente vinculados. Las transiciones secuenciales deben reforzar causa y efecto sin distraer ni confundir.
- **Métrica cuantitativa:**
  - Aparición secuencial progresiva al enviar un *prompt* (Indicador de síntesis → Cabecera → Asunciones → Código → Pulso sincronizado en Artefacto SVG), con entradas suaves y consistentes (`opacity 0→1`, `translateY 8px→0`, `260 ms` por paso).
  - Al refinar un *prompt*, la cadena causal se encadena en dirección clara: golpe de yunque/martillo sobre el prompt inicial → revelación del `Prompt ideal` → resalte en asunciones modificadas → flash verde (`450 ms`) en líneas exactas de código → pulso en el nodo afectado del Artefacto SVG.
  - Todas las animaciones son finitas (`1` ejecución, `<= 500 ms` por paso), cancelables y desactivables mediante `@media (prefers-reduced-motion: reduce)`.
- **Red flags:** Aparición simultánea y brusca de bloques desconectados; animaciones en bucle infinito (`animation-iteration-count: infinite`); cambios en el mapa lateral sin relación temporal con la acción del usuario.

### 1.8. Región Común (*Common Region & Enclosure*)
Cuando controles heterogéneos forman una unidad lógica (una fase del pipeline, su sub-hilo de preguntas anidadas, el compositor o el panel de artefacto), se agrupan mediante superficies diferenciadas (`surface-1` vs. `surface-2`) y contención limpia.
- **Métrica cuantitativa:**
  - Diferenciación observable en `getComputedStyle` entre `--app-bg`, `--chat-bg`, `--surface-1` (tarjeta de fase), `--surface-2` (sub-bloque de asunciones y sub-hilo de preguntas anidadas) y `--artifact-bg` (panel lateral).
  - Las preguntas y explicaciones de una etapa viven estrictamente dentro de su propia `phase-qa-subregion` en la misma Sección de Fase.
  - Máximo 2 niveles de contención con borde visible por tarjeta para evitar ruido visual.
- **Red flags:** Preguntas de una etapa sueltas al final del chat global; 4 o más bordes anidados; sub-bloques flotando sin pertenencia clara.

---

## 2. Procedimiento de Auditoría Automatizada (DOM + Visual)

Ejecutar en navegador headless sobre **`index.html`** y **`designer.html`** en **Modo Oscuro** y **Modo Claro**:

1. **Proximidad:** Medir `gap` interno de chips/controles (`8–14 px`) vs. separación vertical entre secciones de fase (`>= 20 px`). Comprobar que cada `<label>` está más cerca de su control que del siguiente.
2. **Similitud:** Confirmar `borderRadius` idéntico en chips `.assumption-chip`, fuentes `>= 12 px` y concordancia de colores/símbolos (`● ■ ◆ ▲ ★`) entre chat y SVG.
3. **Continuidad:** Verificar `Math.abs(rectA.left - rectB.left) <= 2` entre tarjetas Stepwise visibles y orden `x_01 < x_02 < x_03 == x_04 < x_05` en el SVG.
4. **Cierre:** Confirmar arranque `0/5` sin secciones futuras `02–05` pre-renderizadas en el chat, y presencia de siluetas punteadas de cierre en el Artefacto SVG.
5. **Simetría:** Verificar altura de cabecera (`54 px ± 2 px`), ausencia de barras duplicadas en `index.html`, balance chat/artefacto (`34%–66%`) y grillas de métricas alineadas.
6. **Figura y Fondo:** Calcular contraste compuesto real de todos los textos visibles (`>= 4.5:1`), opacidad de popovers/modales y distinción entre `--chat-bg`, `--surface-1` y `--composer-bg`.
7. **Destino Común:** Comprobar progresión secuencial al enviar/refinar, `0` animaciones con `animationIterationCount === 'infinite'`, duración por paso `<= 500 ms` y respuesta instantánea bajo `prefers-reduced-motion: reduce`.
8. **Región Común:** Verificar superficies diferenciadas (`--surface-1` vs `--surface-2` vs `--artifact-bg`) y que toda consulta de etapa se anida en `[data-phase-qa-container="XX"]`.

---

## 3. Formato de Reporte de Auditoría

Reporta siempre los resultados en tabla estructurada por los 8 principios:
- Principio de Gestalt
- Regla / Métrica verificada
- Resultado cuantitativo (Modo Oscuro y Modo Claro)
- Estado (`Pasa` / `Corregido` / `Falla`)
