---
name: gestalt-ui-audit
description: Audita y guía el diseño de interfaces digitales aplicando rigurosamente los Principios de Gestalt (Proximidad, Similitud, Región Común/Encierro, Continuidad, Figura/Fondo y Simetría/Cierre/Prägnanz) junto con Jeff Johnson (Designing with the Mind in Mind, Caps. 1–2) y WCAG 2.1 AA.
---

# Skill: Auditoría de Principios de Diseño de Gestalt (`gestalt-ui-audit`)

Guía vinculante de diseño y verificación cuantitativa para construir y auditar interfaces conversacionales, paneles de artefacto visual y herramientas educativas bajo los principios de percepción visual de la Gestalt (*Designing with the Mind in Mind*, Jeff Johnson, Caps. 1–2, y `reglas/checklist_auditoria_ux.md`).

---

## 1. Principios y Criterios Verificables

### 1.1. Proximidad (*Proximity*)
Los elementos funcionalmente relacionados deben estar significativamente más cerca entre sí que de elementos de otro grupo, evitando bordes o recuadros redundantes donde el espacio en blanco ya define el grupo.
- **Métrica cuantitativa:**
  - Espaciado interno cohesivo dentro de cada grupo funcional: **`8 px – 12 px`** (`gap-2` a `gap-3`).
  - Separación clara entre bloques o turnos distintos: **`24 px – 32 px`** (`space-y-6` a `space-y-8`, o separación neta `>= 20 px`).
  - Relación obligatoria: `espaciado_entre_grupos >= 2 × espaciado_interno`.
  - Cada etiqueta (`<label>`) debe estar visualmente pegada a su control (`4 px – 6 px`) y al menos `2×` más lejos del control contiguo.
- **Red flags:** Cajas con borde alrededor de un solo control cuando el espacio basta; etiquetas equidistantes entre dos campos o controles.

### 1.2. Similitud (*Similarity*)
Elementos con el mismo rol, categoría o estado comparten forma, tamaño, radio de borde, peso tipográfico y codificación cromática semántica (siempre reforzada con forma/icono/texto para daltonismo).
- **Métrica cuantitativa:**
  - Todos los chips de asunciones comparten idéntico `border-radius`, altura mínima, tipografía (`>= 12 px`) y tratamiento de estado activo vs. inactivo.
  - Todas las tarjetas de respuesta Stepwise mantienen exactamente el mismo orden estructural (Cabecera/Síntesis → Asunciones Editables → Código Reactivo + Verificación) y la misma escala de radios (`12 px` / `16 px`).
  - Cada etapa del pipeline (`01`–`05`) conserva exactamente el mismo acento cromático y símbolo geométrico (`● 01`, `■ 02`, `◆ 03`, `▲ 04`, `★ 05`) tanto en las tarjetas del chat como en el panel lateral del artefacto visual.
- **Red flags:** Botones equivalentes que cambian de estilo o posición entre pasos; controles no relacionados que lucen idénticos sugiriendo un vínculo falso.

### 1.3. Región Común y Encierro (*Common Region & Enclosure*)
Cuando varios controles heterogéneos forman una unidad lógica (como un turno conversacional de IA o el panel lateral de artefacto), se agrupan mediante superficies diferenciadas (`surface-1` vs. `surface-2`) y contención limpia sin anidar marcos excesivos.
- **Métrica cuantitativa:**
  - Diferenciación observable de luminancia/fondo entre el fondo general (`--app-bg`), la región del hilo conversacional (`--chat-bg`), cada tarjeta de respuesta (`--surface-1`), sus sub-bloques internos (`--surface-2`) y el panel lateral del artefacto (`--artifact-bg`).
  - Máximo 2 niveles de contención con borde visible por tarjeta (tarjeta principal + sub-regiones limpias separadas por espacio o divisor sutil).
- **Red flags:** Bloques de código, asunciones y verificación flotando sin pertenencia clara a su turno; 4 o más bordes anidados provocando ruido visual.

### 1.4. Continuidad (*Continuity*)
El ojo sigue líneas y ejes rectos de forma natural. El hilo conversacional debe mantener alineación vertical estricta sobre una sola grilla izquierda, y el diagrama arquitectónico debe conducir la lectura con trazos fluidos de izquierda a derecha.
- **Métrica cuantitativa:**
  - Desviación máxima de eje izquierdo entre tarjetas Stepwise sucesivas en el chat: **`<= 2 px`**.
  - En el mapa visual del artefacto, las conexiones siguen trayectorias Bézier suaves de izquierda a derecha (`01 → 02 → [04 RT superior continuo ∥ 03 HDFS → 05 Batch inferior discontinuo]`) sin cruces ni ángulos bruscos.
- **Red flags:** Párrafos multilínea centrados que rompen los saltos oculares (*saccades*); flechas cruzadas o nodos desalineados en el diagrama.

### 1.5. Figura y Fondo (*Figure-Ground*)
La separación entre el contenido focal (figura) y el entorno contextual (fondo) debe ser inmediata en Modo Oscuro y Modo Claro.
- **Métrica cuantitativa:**
  - Contraste de texto WCAG 2.1 AA **`>= 4.5:1`** en todo texto informativo, secundario, badges y tokens de sintaxis de código (Modo Oscuro y Modo Claro).
  - El compositor de chat anclado abajo, las tarjetas activas y el panel lateral del artefacto se distinguen claramente del fondo mediante elevación/borde/superficie limpia sin texturas ni patrones detrás de texto.
  - Los modales y vistas ampliadas superponen una capa semitransparente (`backdrop`) que conserva el contexto detrás sin borrar la vista.
- **Red flags:** Texto sobre fondos estampados o rejillas con ruido; compositor inferior confundido con el fondo del hilo.

### 1.6. Simetría, Cierre y Orden (*Symmetry, Closure & Prägnanz*)
La interfaz privilegia disposiciones simples, equilibradas y simétricas que reducen la carga cognitiva y muestran el conjunto con claridad.
- **Métrica cuantitativa:**
  - Equilibrio visual entre el hilo conversacional y el panel lateral del artefacto (p. ej., `58% / 42%` en escritorio al estar desplegado, con barra superior única compacta de `54 px`).
  - Grillas simétricas para métricas de ejecución (etiqueta estrictamente encima del valor) y estados de cierre reconocibles (nodos bloqueados/pendientes representados con silueta punteada que sugiere la arquitectura completa de 5 etapas sin abrumar).
  - Cero fuentes `< 12 px`, cero bloques en `ALL CAPS`, y animaciones de atención breves (`<= 480 ms`, 1 sola ejecución, respetando `prefers-reduced-motion`).
- **Red flags:** Barras superiores duplicadas o saturadas en vista de estudiante; animaciones en bucle infinito; métricas desalineadas.

---

## 2. Procedimiento de Auditoría Automatizada (DOM + Visual)

Al auditar una interfaz con esta skill, ejecuta en navegador headless (en **Modo Oscuro** y **Modo Claro**) las siguientes comprobaciones:

1. **Proximidad:** Medir `gap` interno de grupos de chips/controles (`8–14 px`) vs. separación vertical entre tarjetas de turno (`>= 20 px`). Confirmar que toda etiqueta `<label>` está a menor distancia de su control asociado que de cualquier otro control.
2. **Similitud:** Confirmar que los chips de asunciones comparten idéntico `borderRadius` y `fontSize >= 12 px`, y que los 5 colores/símbolos de etapa coinciden entre las tarjetas del chat y los nodos del artefacto SVG.
3. **Región Común:** Verificar que `getComputedStyle` distingue `--app-bg`, `--surface-1` (tarjeta IA), `--surface-2` (sub-bloque interno) y `--artifact-bg` (panel lateral de artefacto).
4. **Continuidad:** Verificar alineación del eje izquierdo (`Math.abs(rectA.left - rectB.left) <= 2`) entre todas las tarjetas Stepwise del hilo conversacional y orientación izquierda → derecha (`x_01 < x_02 < x_03 == x_04 < x_05`) en el artefacto SVG.
5. **Figura y Fondo + WCAG 2.1 AA:** Calcular relación de contraste real sobre fondo efectivo compuesto para todos los elementos visibles con texto (`>= 4.5:1` texto normal, `>= 3.0:1` texto grande) y verificar `fontSize >= 12 px` y `0` animaciones infinitas.
6. **Simetría y Cierre:** Verificar altura de barra superior (`54 px ± 2 px`), balance horizontal chat/artefacto cuando el panel está abierto (cada región entre `34%` y `66%` del ancho en desktop `1440 px`), y visibilidad de los 5 espacios del pipeline (activos + siluetas pendientes) en el artefacto.

---

## 3. Formato de Reporte de Auditoría

Reporta siempre los resultados en tabla estructurada por principio:
- Principio de Gestalt
- Regla / Métrica verificada
- Resultado cuantitativo (Modo Oscuro y Modo Claro)
- Estado (`Pasa` / `Corregido` / `Falla`)
