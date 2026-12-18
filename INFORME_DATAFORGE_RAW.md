# INFORME TÉCNICO DE IHC — DATAFORGE (BASE TEXTUAL EXTRAÍDA DEL REPOSITORIO)

> Documento fuente extraído directamente del repositorio `IHC-Mockup` (`feat/clean-mockup`, ramas previas y artefactos en `expo_assets/`). Los datos no presentes en el repositorio se señalan explícitamente con `[PENDIENTE: ...]`.

---

## 0. Carátula

- **Universidad / Escuela:** Universidad Nacional de San Agustín de Arequipa (UNSA) — Ciencia de la Computación
- **Curso:** Interacción Humano-Computadora (IHC)
- **Proyecto:** DataForge (herramienta visual e interactiva para aprendizaje y diseño de pipelines de Big Data)
- **Integrantes:**
  1. Henry Aron Yanqui Vera
  2. Anthony Olmer Aroni Jarata
- **Docente:** `[PENDIENTE: nombre del docente]`
- **Semestre / Fechas registradas en el repositorio:** Año académico `2026` (`[PENDIENTE: código de semestre exacto]`; fecha en documento de análisis HTA: `19-11-26`; sesiones de eye tracking registradas: `2026-12-15`; commits de prototipo `feat/clean-mockup` y presentación: `2026-12-16` y `2026-12-17`)
- **Ramas relevantes del repositorio (`git branch -a`):**
  - `feat/clean-mockup` *(rama actual)*: interfaz rediseñada con panel izquierdo colapsable (`DATAFORGE`, `Control de flujo ev/s`, `Línea de pipeline`, `Almacén de componentes`, zona dinámica `Soltar para eliminar`), barra central de vistas (`Descubrir`, `Decidir`, `Especificar`), chat de generación de borradores por lenguaje natural y `Tablero de Promesas y Tensiones` con cables SVG.
  - `feat/ux-telemetry-eyetracking`: versión previa instrumentada con telemetría UX (`js/ux-telemetry.js`), `WebGazer.js` (calibración de 5 puntos), `heatmap.js`, `html2canvas` y exportación `.zip` (`JSZip`), utilizada en las evaluaciones empíricas almacenadas en `expo_assets/`.
  - `feat/guided-knowledge-milestones`: evolución intermedia con mapa vertical de hitos, tutor socrático, fichas técnicas, 3 fases con desglose progresivo de conocimiento y reto de redefinición a `15k ev/s`.
  - `feat/stepwise-code-ui`: versión previa de cabecera única (`54px`), fases verticales (`Etapa 01..05`) con Q&A anidado, bifurcación contextual y generación progresiva de artefacto.
  - `master`: línea base inicial (`5cab326`).

---

## 1. Análisis de Usuarios

El usuario objetivo de **DataForge** corresponde a **estudiantes universitarios de pregrado de Ciencia de la Computación (UNSA)** que cursan Big Data por primera vez y necesitan conceptualizar, estructurar, dimensionar y justificar *pipelines* de datos distribuidos (ingesta, streaming, procesamiento y almacenamiento con tecnologías como Apache Kafka, HDFS o Spark) para laboratorios o proyectos semestrales.

Aunque poseen alta alfabetización computacional (3 a 5 años programando en IDEs) y uso habitual de interfaces conversacionales de IA generativa (1 a 2 años), muestran dominio heterogéneo —de nulo a intermedio— en arquitecturas orientadas a eventos y diseño formal de *pipelines*. Al interactuar con asistentes de IA convencionales o formularios rígidos, enfrentan cuatro fricciones principales documentadas en el análisis del proyecto y corroboradas en la evaluación empírica:

1. **Piloto automático con IA y fatiga cognitiva:** al pasar requerimientos de texto plano a una arquitectura espacial bajo presión de entrega, tienden a aceptar código o respuestas generadas sin comprender los *trade-offs*, o sufren bloqueo al no saber formular requerimientos técnicos precisos.
2. **Sobrecarga textual y lectura prolongada de especificaciones:** en la evaluación empírica (`exposicion_ihc_dataforge.html` y `expo_assets/`), la subtarea `1.2 Definir un componente de la arquitectura` concentró el **69.3 % del tiempo promedio de T1** (`97.59 s` sobre `140.88 s`), impulsada por el cotejo de salidas (`1.2.2.3`: `37.67 s` promedio) y el refinamiento de instrucciones (`1.2.3.2`: `23.08 s` promedio).
3. **Dificultad para dimensionar carga (`ev/s`) y orden visual:** al conectar y organizar etapas (`1.3`), los participantes promediaron `17.58 s` frente a `4.67 s` en la línea base (`3.76×`), debido principalmente a `1.3.3.2` (*Ordenar la disposición visual de la arquitectura*: `12.99 s` prom. vs. `0.00 s` Ref.). Además, en T2 el 100 % (`6/6`) evitó la rama opcional `2.2` (*Probar el límite operativo*, `0.00 s`) prefiriendo ir directo a aislar (`2.1`, `57.5 %` de T2) y redefinir (`2.3.2`, `37.5 %` de T2).
4. **División de atención espacial:** en las sesiones con el mapa Lambda desplegado a la derecha (`Artefacto Mapa`), el seguimiento ocular evidenció saltos continuos entre la columna central de texto/código y el diagrama derecho.

| Dimensión | Caracterización real (fuente: `Análisis de Usuarios y Análisis Jerárquico de Tareas (HTA) — DATAFORGE.md`) | Implicación para el diseño de DataForge |
| :--- | :--- | :--- |
| **Grupo prioritario** | Estudiantes novatos en arquitectura de datos y Cloud (Prioridad 1) cursando Big Data por primera vez. | Priorizar aprendizaje conceptual guiado (*scaffolding*) antes de exponer configuración técnica densa. |
| **Edad, cultura y lenguaje** | Jóvenes universitarios de 19 a 25 años en Arequipa, Perú. Español nativo; lectura técnica intermedia-avanzada en inglés. | Interfaz, analogías y contratos técnicos en español claro, conservando términos técnicos clave (`ev/s`, *watermarks*, *offsets*, Avro). |
| **Educación y conocimientos previos** | Pregrado de últimos años en Ciencia de la Computación (UNSA); base sólida en programación, estructuras de datos, BD y SO; dominio nulo a intermedio en Kafka, eventos y Cloud. | Conectar la intuición programática previa con analogías visuales (`assets/descubrir/*.svg`) y simulación de flujo en vivo. |
| **Experiencia tecnológica** | 3–5 años programando en entornos académicos (IDEs, navegadores) y 1–2 años usando IA generativa conversacional. | Permitir entrada en lenguaje natural con *chips* rápidos (`Ideas rápidas`) para evitar el síndrome de la página en blanco. |
| **Limitaciones y carga cognitiva** | Sin limitaciones físicas reportadas. Alta carga mental y fatiga de contexto al traducir enunciados a arquitectura bajo plazos de entrega. | Aplicar divulgación progresiva (3 vistas: `Descubrir`, `Decidir`, `Especificar`) y alineación espacial Gestalt sin formularios largos. |
| **Metas, motivación y frustraciones** | Aprobar entregables del curso y comprender cómo funcionan los *frameworks* para justificar la arquitectura. Frustración al no saber formular *prompts* técnicos ni validar compatibilidad entre etapas. | Forzamiento cognitivo en `Decidir` (diagnóstico antes de aplicar) y detección en vivo de tensiones en `Especificar`. |
| **Contexto de uso** | Laboratorios universitarios y trabajo remoto en casa, en equipos de hasta 5 personas con múltiples herramientas abiertas. | Flujo autocontenido exportable a especificación/prompt (`Descargar (.md)` y `Copiar Prompt`) para compartir con el equipo. |

---

## 2. Análisis de Tareas (HTA Dual)

A partir del documento `Análisis de Usuarios y Análisis Jerárquico de Tareas (HTA) — DATAFORGE.md` y de la implementación real de la interfaz en `feat/clean-mockup` (`index.html`, `js/app.js`), se presentan los dos análisis jerárquicos: el modelo del dominio del usuario y el mapeo exacto sobre los controles de DataForge.

### 2.1 HTA de Usuario (Dominio Real)

Este modelo integra la tarea completa de aprendizaje y diseño arquitectónico de un *pipeline* de Big Data en el dominio real (equivalente a las tareas oficiales **T1: Estructurar una arquitectura inicial de flujo de datos** y **T2: Refinar un componente específico ante dudas o cambios de carga `ev/s`**):

- **0. Diseñar, validar y especificar una arquitectura de pipeline de Big Data**
  - **Plan 0:** Ejecutar `1 → 2 → 3 → 4 → 5 → 6` en secuencia para construir la arquitectura inicial. Si en `4` (evaluación bajo carga `ev/s`) o `5` (verificación de coherencia/riesgos) se detecta un cuello de botella, incompatibilidad o tensión de contrato, regresar únicamente a `3` (si falta comprensión conceptual) o a `4` (para reconfigurar el componente afectado) sin rehacer todo el *pipeline*.
  - **1. Comprender el problema y los requerimientos del proyecto**
    - **Plan 1:** Ejecutar `1.1 → 1.2 → 1.3` en orden.
    - **1.1.** Leer el enunciado completo y los criterios de evaluación del proyecto.
    - **1.2.** Extraer las necesidades funcionales del flujo de datos:
      - **1.2.1.** Identificar las fuentes de datos de origen (sensores IoT, APIs, registros).
      - **1.2.2.** Distinguir los tipos de procesamiento requeridos (respuesta inmediata en *streaming* vs. procesamiento histórico/*batch*).
      - **1.2.3.** Determinar las necesidades de almacenamiento persistente y resultados finales esperados.
    - **1.3.** Agrupar restricciones técnicas, de recursos (CPU/RAM) y volumen de carga esperado (`ev/s`).
  - **2. Identificar y estructurar las etapas del pipeline**
    - **Plan 2 (Bucle acotado):** Repetir `2.1 → 2.2` por cada necesidad detectada en `1.2`; luego ejecutar `2.3`.
    - **2.1.** Definir cada etapa requerida según su rol (`Ingesta`, `Streaming`, `Procesamiento`, `Almacenamiento`).
    - **2.2.** Incorporar la etapa al flujo lógico (o aparcarla como alternativa reutilizable si aún no aplica).
    - **2.3.** Ordenar la secuencia del flujo y definir bifurcaciones paralelas cuando coexistan ramas de igual nivel.
  - **3. Comprender los conceptos clave de la etapa seleccionada**
    - **Plan 3:** Ejecutar `3.1`; ejecutar `3.2` solo cuando aparezcan términos técnicos desconocidos o dudas de diseño.
    - **3.1.** Revisar la función principal, analogía operativa y mecanismos de la etapa (serialización, contrapresión, particiones, *watermarks*, compactación).
    - **3.2.** Explorar conceptos relacionados en profundidad y descartar o archivar conceptos ya comprendidos para despejar el foco mental.
  - **4. Decidir la arquitectura interna y sus trade-offs ante la carga (`ev/s`)**
    - **Plan 4 (Bucle de dimensionamiento):** Ejecutar `4.1 → 4.2 → 4.3`. Si en `4.3` el diagnóstico no coincide con el comportamiento observado o existe sobrecarga, ajustar decisiones en `4.2` y repetir `4.3`.
    - **4.1.** Fijar el volumen de demanda objetivo (`ev/s`) moderado o crítico para el escenario.
    - **4.2.** Seleccionar alternativas técnicas en las decisiones internas del componente evaluando capacidad efectiva frente a consumo de recursos (CPU/RAM).
    - **4.3.** Diagnosticar el comportamiento resultante (flujo estable, cuello de botella por saturación o alto consumo CPU/RAM) y aprobar la configuración solo tras comprender el *trade-off*.
  - **5. Verificar coherencia, promesas operativas y riesgos/tensiones del contrato**
    - **Plan 5:** Ejecutar `5.1 → 5.2`; si surgen contradicciones o choques en `5.2`, ejecutar `5.3` y volver a `4` o ajustar las promesas hasta eliminar tensiones.
    - **5.1.** Declarar las promesas operativas del componente en ritmo, integridad y resiliencia frente a la carga objetivo.
    - **5.2.** Auditar la compatibilidad entre las decisiones técnicas elegidas, la carga `ev/s` y las promesas declaradas para detectar tensiones o promesas incumplibles.
    - **5.3.** Inspeccionar el concepto causante de la tensión o recalibrar la arquitectura interna del componente.
  - **6. Consolidar y obtener la especificación / prompt técnico final**
    - **Plan 6:** Ejecutar `6.1 → 6.2` en orden.
    - **6.1.** Cotejar el *pipeline* completo contra las necesidades iniciales (`1.2`) mediante prueba de estrés integral.
    - **6.2.** Generar, revisar y exportar la especificación técnica consolidada (contrato / *prompt* maestro) para el equipo o implementación.

---

### 2.2 HTA de la Interfaz (DataForge — `feat/clean-mockup`)

Mapeo exacto paso a paso sobre los controles reales de `index.html` y `js/app.js`:

![Vista general del flujo en DataForge](capturas/01_vista_general_flujo.png)

- **0. Construir, validar y exportar un pipeline en DataForge**
  - **Plan 0:** Ejecutar `1 → 2 → 3 → 4 → 5 → 6` en el espacio de trabajo dual (panel izquierdo oscuro `DATAFORGE` + barra vertical central `Descubrir` / `Decidir` / `Especificar` + panel derecho iluminado con `--panel-accent`). En cualquier momento, usar el botón `Colapsar panel izquierdo` (cabecera `DATAFORGE`) para ganar ancho mediante la pestaña flotante `DATAFORGE` y el botón de `Chat general / definición`, o alternar al modo chat desde la cabecera.
  - **1. Definir e incorporar etapas mediante lenguaje natural o almacén persistente**
    - **Plan 1:** Elegir `1.1` para crear etapas nuevas desde lenguaje natural o `1.2` para reutilizar componentes existentes del `Almacén de componentes`; luego organizar con `1.3`.
    - **1.1.** Crear borradores por lenguaje natural (`Chat de definición`):
      - **Plan 1.1:** Ejecutar `1.1.1 → 1.1.2 → 1.1.3`.
      - **1.1.1.** Hacer clic en el botón `+ Añadir etapa` (o `Añadir primera etapa`) integrado directamente en el eje vertical de `Línea de pipeline`, o en el botón `Chat general / definición` en la cabecera `DATAFORGE` (al entrar en chat se ocultan automáticamente los 3 botones de vista de `.center-divider` y aparece `← Volver al flujo`).
      - **1.1.2.** Escribir la necesidad en el campo `#chat-input` (*"Describe la etapa que necesitas..."*) o pulsar uno de los 4 *chips* de `Ideas rápidas` (`Capturar lecturas de sensores IoT`, `Amortiguar picos de mensajes en cola`, `Filtrar anomalías en tiempo real`, `Guardar datos para consulta posterior`) y enviar.
      - **1.1.3.** Revisar la tarjeta generada (`Borrador base · sin calibrar`) con su fase inferida (`Ingesta`, `Streaming`, `Procesamiento`, `Almacenamiento`) y pulsar `Añadir al pipeline` (o `Guardar en almacén`), usando opcionalmente `Explorar en Descubrir →` o `Ir a Decidir →`. *(Nota: ante entradas ambiguas, seleccionar uno de los chips de clarificación por fase).*
    - **1.2.** Reutilizar componentes del `Almacén de componentes`:
      - **1.2.1.** Arrastrar (`interact.js`) cualquiera de las tarjetas persistentes (`Ingesta Básica`, `Cola Kafka`, `Procesador Stream`, `Almacenamiento Batch` o guardadas) desde `#warehouse-list` hacia `#pipeline-list` para clonar una instancia, o hacer clic para añadirla al final.
    - **1.3.** Reordenar, aparcar o eliminar etapas en `Línea de pipeline`:
      - **Plan 1.3:** Ejecutar `1.3.1` para reordenar/alinear, `1.3.2` para aparcar en almacén o `1.3.3` para eliminar.
      - **1.3.1.** Arrastrar una etapa dentro de `#pipeline-list`; los nodos consecutivos del mismo `phaseType` se agrupan automáticamente en alineación paralela horizontal (`Nivel X · <Fase> (mismo nivel) · N en paralelo`).
      - **1.3.2.** Arrastrar una etapa del pipeline hacia `#warehouse-zone` para aparcarla temporalmente (o reordenar dentro del almacén).
      - **1.3.3.** Arrastrar una etapa hacia el costado izquierdo para revelar la zona dinámica `Soltar para eliminar` (`#delete-zone`), soltar y confirmar en el cuadro `Confirmar` / `Cancelar`.

![Chat de lenguaje natural y borradores](capturas/02_chat_lenguaje_natural.png)
![Zona dinámica de eliminación al arrastrar](capturas/04_zona_eliminar_dinamica.png)
![Panel izquierdo colapsado con pestaña flotante](capturas/05_panel_colapsado.png)

  - **2. Ejecutar prueba de estrés `ev/s` en la línea de pipeline**
    - **Plan 2:** Ejecutar `2.1 → 2.2 → 2.3`.
    - **2.1.** Ajustar el deslizador `Control de flujo ev/s` (`#load-slider`, rango `1,000 ev/s` a `20,000 ev/s`, paso `500`, valor inicial `10,000 ev/s`).
    - **2.2.** Pulsar `Ejecutar prueba de estrés` (`#run-stress-btn`) para lanzar la animación secuencial de paquetes (`.pipeline-flow-packet` y partículas `.wb-packet` en conectores y ramales paralelos).
    - **2.3.** Inspeccionar el resultado por nodo (`✓ Soporta` vs. `✕ Sobrecarga` con barra de congestión), las recomendaciones por nivel (p. ej. paralelizar o recalibrar en `Decidir`) y el resumen en `#stress-summary`.

![Pipeline con niveles paralelos y prueba de estrés](capturas/03_pipeline_estres_paralelo.png)

  - **3. Explorar conceptos clave en la vista `Descubrir`**
    - **Plan 3:** Seleccionar una etapa del pipeline izquierdo (el panel derecho se ilumina con el color `--panel-accent` de esa tarjeta) y activar el botón `Descubrir` (`#nav-discover-btn`). Ejecutar `3.1 → 3.2 → 3.3` según necesidad.
    - **3.1.** Revisar la cabecera de fase (`Ingesta`, `Streaming`, `Procesamiento` o `Almacenamiento`, con estado compartido entre etapas del mismo tipo) y las tarjetas iniciales en `Lienzo conceptual libre` (`#discover-canvas`), con ilustración SVG (`assets/descubrir/*.svg`) y analogía cotidiana.
    - **3.2.** Hacer clic en las palabras clave resaltadas dentro de cada tarjeta para desplegar automáticamente la tarjeta conceptual enlazada en el lienzo.
    - **3.3.** Arrastrar tarjetas libremente en `(x, y)` con `interact.js` dentro del lienzo, o soltarlas en `Zona de almacenaje` (`#discover-storage-zone`) para comprimirlas a solo título (clic o arrastre de vuelta para expandir).

![Vista Descubrir iluminada por el color de la tarjeta](capturas/06_descubrir_iluminado.png)

  - **4. Ensamblar arquitectura interna y superar forzamiento cognitivo en `Decidir`**
    - **Plan 4:** Activar `Decidir` (`#nav-decisions-btn`) en la barra vertical central y ejecutar `4.1 → 4.2 → 4.3 → 4.4`.
    - **4.1.** Revisar en la cabecera la capacidad actual en flujo izquierdo, consumo `CPU/RAM`, `Carga objetivo` (`ev/s`) y la franja superior de medidores en vivo (`Capacidad efectiva estimada` con marcador de objetivo y `Consumo de recursos (CPU/RAM)`).
    - **4.2.** Arrastrar una ficha técnica desde cada una de las 3 columnas alineadas (`Fichas técnicas por columna`, guiadas verticalmente hacia arriba `↑`) hasta su ranura correspondiente en `Flujo interno del componente (Ranuras 1 → 2 → 3)`; usar `? Ver concepto` si se requiere saltar a la tarjeta correspondiente en `Descubrir` (regresando con `← Volver a Decidir`).
    - **4.3.** Observar la animación en tiempo real de paquetes sobre las 3 ranuras y leer la barra de síntomas (`#decide-symptom-bar`: flujo fluido, cuello de botella o alto consumo).
    - **4.4.** Superar el forzamiento cognitivo en `Diagnóstico del flujo: ¿qué está ocurriendo en tu diagrama?` seleccionando la respuesta correcta entre las 3 opciones (`Flujo estable y bajo consumo`, `Cuello de botella / saturación en el flujo`, `Soporta la carga pero con alto consumo CPU/RAM` — con retroalimentación socrática y botón `Consultar analogía en Descubrir` si hay error) y pulsar `Aplicar arquitectura al componente` para actualizar capacidad y costo en el flujo izquierdo.

![Vista Decidir con 3 columnas alineadas y simulación de flujo](capturas/07_decidir_columnas_flujo.png)

  - **5. Resolver tensiones y exportar contrato en `Especificar` (`Tablero de Promesas y Tensiones`)**
    - **Plan 5:** Activar `Especificar` (`#nav-code-btn`). Si la etapa aún no fue validada en `Decidir`, pulsar `← Ir a Decidir`. Con la arquitectura ya aplicada, ejecutar `5.1 → 5.2 → 5.3`.
    - **5.1.** Arrastrar 1 ficha magnética desde cada una de las 3 columnas alineadas (`Fichas magnéticas de promesa por columna`) hacia sus 3 muescas superiores (`1 · Ritmo`, `2 · Integridad`, `3 · Resiliencia`), guiadas verticalmente hacia arriba `↑`.
    - **5.2.** Observar los cables SVG en vivo (`#spec-cables-svg`) que conectan cada muesca con la ficha responsable de `Decidir` o con el ancla `Objetivo: X ev/s`; si aparece algún cable rojo de tensión y etiqueta de choque en `#spec-tension-callouts`, hacer clic en la ficha o enlace conceptual para revisarla en `Descubrir` (regresando con `← Volver a Especificar`), cambiar la promesa en conflicto o reajustar la arquitectura en `Decidir` hasta lograr `3/3 promesas` sin tensiones.
    - **5.3.** Cuando el tablero esté equilibrado (`0` tensiones), pulsar `Ver contrato / Prompt` (`#spec-flip-btn`) para voltear la tarjeta al reverso `Contrato Técnico / Prompt Maestro`, y usar `Copiar Prompt` (`#copy-spec-btn`) o `Descargar (.md)` (`#download-spec-btn`).

![Vista Especificar frente con cables de tensión SVG](capturas/08_especificar_tension.png)
![Vista Especificar reverso con contrato técnico y descarga Markdown](capturas/09_especificar_contrato.png)

---

## 3. Evaluación de Usuarios con Eye Tracking

### 3.0 Protocolo, instrumentación y alcance de los datos en el repositorio

En la rama `feat/ux-telemetry-eyetracking` (`js/ux-telemetry.js`, `index.html`), el proyecto implementa un módulo completo de evaluación empírica de usabilidad y *eye tracking* basado en librerías locales (`js/vendor/`):
- **`WebGazer.js` (brownhci/WebGazer):** estimación de mirada vía webcam con calibración previa de **5 puntos** (`tl`, `tr`, `c`, `bl`, `br`, con `CALIB_CLICKS_REQUIRED = 2` clics por punto).
- **Compuerta de inicio explícito (`?eval=1` o `Alt+E`):** bloquea el renderizado y el chat antes de pulsar `Empezar`, garantizando `0.0 s`, `0` acciones, `0` puntos y `0` muestras antes de iniciar.
- **HUD vertical derecho (`#ux-telemetry-hud`):** temporizador por tarea HTA (`T1` y `T2`), marcador de `Artefacto Mapa` y exportación automática en `.zip` mediante **`JSZip`** y **`html2canvas`** (`heatmap.js` para mapas de calor).
- **Parámetros de consolidación de fijaciones y *scanpath* (verificados en `05_puntos_fijacion_por_tarea.json`):** `radio_max_px = 110`, `duracion_min_ms = 650`, `max_puntos_por_tarea = 16`, `repulsion_min_px = 38`. El muestreo de mirada opera cada `55 ms` y el de cursor cada `75 ms`.

**Hallazgo clave sobre el alcance:** los 6 conjuntos de sesiones almacenados en `expo_assets/` (todos ejecutados el `2026-12-15` vía `webcam` con **100 % de completitud en T1 y T2**, **0 abandonos** y **0 reversiones**) evalúan el prototipo previo (`feat/ux-telemetry-eyetracking` con etapas `Etapa 01..05`, `Asunciones`, `Código`, `Compositor Chat`, `Imagen Consigna`, `Control Carga`, `Bifurcar` y `Artefacto Mapa` Lambda) comparando a **5 estudiantes participantes** frente a la **línea base `Henry-Control`**.
- **Nota sobre conteo crudo de muestras oculares:** `exposicion_ihc_dataforge.html` reporta el rango agregado de muestras oculares por tarea (`1,349–2,652` muestras en T1 y `431–727` muestras en T2), mientras que `expo_assets/*/05_puntos_fijacion_por_tarea.json` almacena únicamente los puntos consolidados (`máx. 16` por tarea). Por tanto, los desgloses individuales de muestras crudas por usuario no constan en los JSON del repo y se indican como `[PENDIENTE]` cuando corresponda; además, queda `[PENDIENTE: ejecutar sesiones de eye tracking post-rediseño sobre feat/clean-mockup si se requiere evaluación comparativa final]`.

#### Tabla comparativa global de tiempos y subtareas HTA (`n = 5` vs. `Henry-Control`)
*Fuente directa: `expo_assets/*/03_tiempos_resumen_tareas.csv` y `03b_tiempos_arbol_hta_completo.csv`.*

| Participante | Modo | T1 (s) | 1.1 (s) | 1.2 (s) | 1.3 (s) | 1.4 (s) | T2 (s) | 2.1 (s) | 2.2 (s) | 2.3 (s) | 2.4 (s) | Total (s) | Dif. vs. Ref. | Acciones | Fijaciones (T1 / T2) |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- | ---: | :--- |
| **Henry-Control (Ref.)** | webcam | 135.17 | 11.18 | 104.51 | 4.67 | 14.81 | 26.00 | 16.13 | 0.00 | 9.15 | 0.71 | **161.17** | Línea base (`1.00×`) | 78 | 16 / 15 (31) |
| **Jamal_Ll (Yamal Llampi)** | webcam | 90.89 | 6.56 | 59.03 | 12.81 | 12.48 | 40.43 | 30.93 | 0.00 | 8.79 | 0.72 | **131.32** | −29.85 s (`0.81×`) | 52 | 16 / 15 (31) |
| **Luis_Angel_B (Luis Angel B.)** | webcam | 135.38 | 19.16 | 97.32 | 5.08 | 13.83 | 37.31 | 21.50 | 0.00 | 14.36 | 1.45 | **172.69** | +11.52 s (`1.07×`) | 50 | 16 / 8 (24) |
| **Michael_C (Jayan Caceres Cuba)** | webcam | 158.43 | 17.88 | 100.35 | 31.75 | 8.45 | 17.70 | 6.94 | 0.00 | 10.03 | 0.73 | **176.13** | +14.96 s (`1.09×`) | 76 | 16 / 14 (30) |
| **Rodrigo_S (Rodrigo S.)** | webcam | 135.52 | 3.77 | 105.17 | 17.01 | 9.58 | 43.01 | 17.72 | 0.00 | 20.88 | 4.41 | **178.53** | +17.36 s (`1.11×`) | 73 | 16 / 13 (29) |
| **Santiago_V (Santiago V.)** | webcam | 184.20 | 21.12 | 126.09 | 21.24 | 15.75 | 33.08 | 21.58 | 0.00 | 10.22 | 1.27 | **217.28** | +56.11 s (`1.35×`) | 130 | 16 / 4 (20) |
| **Promedio grupo (`n = 5`)** | webcam | **140.88** | **13.70** | **97.59** | **17.58** | **12.02** | **34.31** | **19.73** | **0.00** | **12.86** | **1.72** | **175.19** | **+14.02 s (`1.09×`)** | — | — |

---

### 3.1 Usuario: Henry-Control (`Henry_Control` — Línea Base / Referencia)

- **Fecha y modo de rastreo:** `2026-12-15 14:58:56` · `webcam` · Viewport `1358 × 654`.
- **Completitud y tiempos:** `T1` completada (`135.17 s`), `T2` completada (`26.00 s`), **Total `161.17 s`**. Etapa modificada en T2: `02` (cierre en `02`).
- **Desglose HTA (seg):** `1.1 = 11.18`, `1.2 = 104.51`, `1.3 = 4.67` (`1.3.3.2 = 0.00`), `1.4 = 14.81` | `2.1 = 16.13`, `2.2 = 0.00`, `2.3 = 9.15`, `2.4 = 0.71`.
- **Eventos de interacción (`04_evolucion_temporal_acciones.json`, `78` acciones):** `clic_ui = 39`, `asuncion_editada = 20`, `etapa_verificada = 6`, `etapa_desbloqueada = 5`, `pregunta_etapa = 3`, `sesion_iniciada = 1`, `cambio_tarea_auto = 1`, `intencion_refinada = 1`, `tarea_T2_completada = 1`, `sesion_finalizada = 1`.
- **Puntos de fijación consolidados (`05_puntos_fijacion_por_tarea.json`, `31` puntos totales):**
  - **T1 (`16` puntos; `106.8 s` acumulados en fijaciones; `6` mirada, `7` fijación+clic, `3` clic):** foco principal en `Etapa 01 - Asunciones` (`22,080 ms`), `Etapa 02 - Asunciones` (`19,476 ms`) y `Etapa 05 - Asunciones` (`13,505 ms`). Secuencia relevante: `1:Imagen Consigna (6.2s) → 2:Compositor Chat (4.7s) → 3..5:Etapa 01 → 6:Compositor Chat → 7..10:Etapa 02 → 11:Etapa 04 - Código (9.0s) → 12:Compositor Chat → 13:Etapa 03 - Asunciones (10.1s) → 14..16:Etapa 05`.
  - **T2 (`15` puntos; `19.2 s` acumulados; `9` mirada, `2` fijación+clic, `4` clic):** mayor peso en `Interfaz General` (`3,099 ms`), `Compositor Chat` (`3,054 ms`) y `Etapa 05 - Código` (`2,409 ms`), con 4 retornos sobre `Etapa 02 - Cabecera`.
  - **Muestras oculares crudas individuales:** `[PENDIENTE: conteo individual no desglosado en los archivos exportados de expo_assets/Henry-Control]`.

![Mapa de calor de Henry-Control](capturas/et_u1_calor.png)
*Fuente en repo: [01_mapa_calor_total.png](expo_assets/Henry-Control/01_mapa_calor_total.png), [01a_mapa_calor_T1.png](expo_assets/Henry-Control/01a_mapa_calor_T1.png), [01b_mapa_calor_T2.png](expo_assets/Henry-Control/01b_mapa_calor_T2.png).*

![Mapa de tiempo y recorrido de puntos de Henry-Control](capturas/et_u1_tiempo.png)
*Fuente en repo: [02a_recorrido_puntos_T1.png](expo_assets/Henry-Control/02a_recorrido_puntos_T1.png), [02b_recorrido_puntos_T2.png](expo_assets/Henry-Control/02b_recorrido_puntos_T2.png).*

- **Análisis técnico:** La línea base concentra casi todo su calor en la columna central —particularmente en la lectura y edición de `Asunciones` (20 ediciones y 3 preguntas)— sin desviar la vista hacia el panel derecho (`0` fijaciones en `Artefacto Mapa` en T1 y solo `1` breve de `1.7 s` en T2). En T2 aísla rápido la `Etapa 02`, aunque alterna reiteradamente entre `Etapa 02 - Cabecera` y `Compositor Chat` para refinarla.

---

### 3.2 Usuario: Jamal_Ll (`Yamal Llampi`)

- **Fecha y modo de rastreo:** `2026-12-15 15:04:06` · `webcam` · Viewport `1920 × 922`.
- **Completitud y tiempos:** `T1` completada (`90.89 s`), `T2` completada (`40.43 s`), **Total `131.32 s`** (`−29.85 s`, `0.81×` vs. Ref.). Etapa modificada en T2: `05` (cierre en `05`).
- **Desglose HTA (seg):** `1.1 = 6.56`, `1.2 = 59.03`, `1.3 = 12.81` (`1.3.3.2 = 9.29`), `1.4 = 12.48` | `2.1 = 30.93`, `2.2 = 0.00`, `2.3 = 8.79`, `2.4 = 0.72`.
- **Eventos de interacción (`04_evolucion_temporal_acciones.json`, `52` acciones):** `clic_ui = 27`, `etapa_verificada = 6`, `etapa_desbloqueada = 5`, `asuncion_editada = 4`, `etapa_enfocada = 2`, `validacion_flujo_aviso = 2`, `optimizacion_carga_aplicada = 1`, `sesion_iniciada = 1`, `cambio_tarea_auto = 1`, `intencion_refinada = 1`, `tarea_T2_completada = 1`, `sesion_finalizada = 1`.
- **Puntos de fijación consolidados (`05_puntos_fijacion_por_tarea.json`, `31` puntos totales):**
  - **T1 (`16` puntos; `71.7 s` acumulados; `13` mirada, `1` fijación+clic, `2` clic):** fijaciones más largas en `Etapa 03 - Código` (`13,047 ms`), `Etapa 02 - Asunciones` (`10,355 ms`) y `Artefacto Mapa` (`9,163 ms`). Secuencia: inicia en `Hilo de Conversación (6.6s)`, visita `Artefacto Mapa` dos veces (`9.2s` y `2.5s`), recorre `Etapa 01..04` enfocándose sobre todo en bloques de `Código` y cierra en `Etapa 05 - Verificar`.
  - **T2 (`15` puntos; `42.2 s` acumulados; `13` mirada, `1` fijación+clic, `1` clic):** **6 fijaciones en `Artefacto Mapa`** (pico de `5,307 ms`) y 4 en `Etapa 05 - Código`, con el máximo de duración en `Etapa 04 - Asunciones` (`7,832 ms`) antes de redefinir `Etapa 05` (`4,638 ms`).
  - **Muestras oculares crudas individuales:** `[PENDIENTE: conteo individual no desglosado en los archivos exportados de expo_assets/Jamal_Ll]`.

![Mapa de calor de Jamal_Ll](capturas/et_u2_calor.png)
*Fuente en repo: [01_mapa_calor_total.png](expo_assets/Jamal_Ll/01_mapa_calor_total.png), [01a_mapa_calor_T1.png](expo_assets/Jamal_Ll/01a_mapa_calor_T1.png), [01b_mapa_calor_T2.png](expo_assets/Jamal_Ll/01b_mapa_calor_T2.png).*

![Mapa de tiempo y recorrido de puntos de Jamal_Ll](capturas/et_u2_tiempo.png)
*Fuente en repo: [02a_recorrido_puntos_T1.png](expo_assets/Jamal_Ll/02a_recorrido_puntos_T1.png), [02b_recorrido_puntos_T2.png](expo_assets/Jamal_Ll/02b_recorrido_puntos_T2.png).*

- **Análisis técnico:** Fue el participante más rápido en T1 (`90.89 s`), apoyándose en la vista visual del código y en la lectura mínima de asunciones (`4` ediciones). Sin embargo, al mantener abierto el panel derecho `Artefacto Mapa`, su recorrido en T2 muestra un claro patrón de **doble foco** (alternando repetidamente entre `Etapa 05 - Código` y `Artefacto Mapa`), lo que explica que `2.1 Aislar el componente bajo revisión` subiera a `30.93 s` (el más alto del grupo en `2.1`).

---

### 3.3 Usuario: Luis_Angel_B (`Luis Angel B.`)

- **Fecha y modo de rastreo:** `2026-12-15 15:09:58` · `webcam` · Viewport `1358 × 654`.
- **Completitud y tiempos:** `T1` completada (`135.38 s`), `T2` completada (`37.31 s`), **Total `172.69 s`** (`+11.52 s`, `1.07×` vs. Ref.). Etapa modificada en T2: `01` (cierre en `01`).
- **Desglose HTA (seg):** `1.1 = 19.16`, `1.2 = 97.32` (pico en `1.2.2.3 = 65.57 s`), `1.3 = 5.08` (`1.3.3.2 = 0.00`), `1.4 = 13.83` | `2.1 = 21.50` (`2.1.2.2 = 15.95 s`, `2.1.3 = 2.61 s`), `2.2 = 0.00`, `2.3 = 14.36` (`2.3.2.3 = 9.87 s`), `2.4 = 1.45`.
- **Eventos de interacción (`04_evolucion_temporal_acciones.json`, `50` acciones):** `clic_ui = 25`, `asuncion_editada = 7`, `etapa_verificada = 6`, `etapa_desbloqueada = 5`, `pregunta_etapa = 2`, `sesion_iniciada = 1`, `cambio_tarea_auto = 1`, `intencion_refinada = 1`, `tarea_T2_completada = 1`, `sesion_finalizada = 1`.
- **Puntos de fijación consolidados (`05_puntos_fijacion_por_tarea.json`, `24` puntos totales):**
  - **T1 (`16` puntos; `101.4 s` acumulados; `10` mirada, `4` fijación+clic, `2` clic):** lectura prolongada inicial en `Imagen Consigna` (`24,372 ms`), seguida de `Etapa 01 - Asunciones` (`22,298 ms`) y `Etapa 01 - Código` (`12,850 ms`). Solo `1` fijación breve en `Artefacto Mapa` (`2.4 s`).
  - **T2 (`8` puntos; `26.0 s` acumulados; `4` mirada, `3` fijación+clic, `1` clic):** secuencia focalizada en `Etapa 01` y `Compositor Chat`: `Etapa 05 - Código (1.6s) → Compositor Chat (4.3s) → Etapa 01 - Cabecera (9.7s) → Etapa 01 - Asunciones (1.7s) → Compositor Chat (1.9s) → Etapa 01 - Cabecera (4.3s) → Etapa 01 - Verificar (1.1s) → Interfaz General (1.2s)`.
  - **Muestras oculares crudas individuales:** `[PENDIENTE: conteo individual no desglosado en los archivos exportados de expo_assets/Luis_Angel_B]`.

![Mapa de calor de Luis_Angel_B](capturas/et_u3_calor.png)
*Fuente en repo: [01_mapa_calor_total.png](expo_assets/Luis_Angel_B/01_mapa_calor_total.png), [01a_mapa_calor_T1.png](expo_assets/Luis_Angel_B/01a_mapa_calor_T1.png), [01b_mapa_calor_T2.png](expo_assets/Luis_Angel_B/01b_mapa_calor_T2.png).*

![Mapa de tiempo y recorrido de puntos de Luis_Angel_B](capturas/et_u3_tiempo.png)
*Fuente en repo: [02a_recorrido_puntos_T1.png](expo_assets/Luis_Angel_B/02a_recorrido_puntos_T1.png), [02b_recorrido_puntos_T2.png](expo_assets/Luis_Angel_B/02b_recorrido_puntos_T2.png).*

- **Análisis técnico:** Presenta un patrón de **foco central dominante** casi idéntico al de `Henry-Control`, sin dispersión hacia el mapa derecho y con tiempo en `1.3` prácticamente igual a la referencia (`5.08 s` vs. `4.67 s`). Su principal cuello de botella cognitivo ocurrió al validar la primera etapa (`1.2.2.3`: `65.57 s`, el máximo del grupo) y leer el código de referencia en T2 (`2.1.2.2`: `15.95 s`), siendo además el único participante que usó `2.1.3` (*Consultar parámetros desconocidos*: `2.61 s`).

---

### 3.4 Usuario: Michael_C (`Jayan Caceres Cuba`)

- **Fecha y modo de rastreo:** `2026-12-15 15:12:27` · `webcam` · Viewport `1707 × 820`.
- **Completitud y tiempos:** `T1` completada (`158.43 s`), `T2` completada (`17.70 s` — el más rápido en T2), **Total `176.13 s`** (`+14.96 s`, `1.09×` vs. Ref.). Etapa modificada en T2: `02` (cierre en `02`).
- **Desglose HTA (seg):** `1.1 = 17.88`, `1.2 = 100.35`, `1.3 = 31.75` (el mayor tiempo en `1.3`, con `1.3.3.2 = 27.74 s`), `1.4 = 8.45` | `2.1 = 6.94`, `2.2 = 0.00`, `2.3 = 10.03`, `2.4 = 0.73`.
- **Eventos de interacción (`04_evolucion_temporal_acciones.json`, `76` acciones):** `clic_ui = 43`, `asuncion_editada = 9`, `etapa_verificada = 6`, `etapa_desbloqueada = 5`, `etapa_enfocada = 5`, `pregunta_etapa = 1`, `optimizacion_carga_aplicada = 1`, `validacion_flujo_aviso = 1`, `sesion_iniciada = 1`, `cambio_tarea_auto = 1`, `intencion_refinada = 1`, `tarea_T2_completada = 1`, `sesion_finalizada = 1`.
- **Puntos de fijación consolidados (`05_puntos_fijacion_por_tarea.json`, `30` puntos totales):**
  - **T1 (`16` puntos; `130.7 s` acumulados; `8` mirada, `5` fijación+clic, `3` clic):** mayores fijaciones en `Etapa 02 - Asunciones` (`21,839 ms`), `Artefacto Mapa` (`18,047 ms`, más otra previa de `11,700 ms`) y `Etapa 01 - Asunciones` (`14,617 ms`).
  - **T2 (`14` puntos; `21.5 s` acumulados; `10` mirada, `1` fijación+clic, `3` clic):** secuencia rápida entre `Control Carga`, `Etapa 02` (Asunciones, Cabecera, Carga, Código, Verificar) y cierre observando `Artefacto Mapa` (`7,973 ms`).
  - **Muestras oculares crudas individuales:** `[PENDIENTE: conteo individual no desglosado en los archivos exportados de expo_assets/Michael_C]`.

![Mapa de calor de Michael_C](capturas/et_u4_calor.png)
*Fuente en repo: [01_mapa_calor_total.png](expo_assets/Michael_C/01_mapa_calor_total.png), [01a_mapa_calor_T1.png](expo_assets/Michael_C/01a_mapa_calor_T1.png), [01b_mapa_calor_T2.png](expo_assets/Michael_C/01b_mapa_calor_T2.png).*

![Mapa de tiempo y recorrido de puntos de Michael_C](capturas/et_u4_tiempo.png)
*Fuente en repo: [02a_recorrido_puntos_T1.png](expo_assets/Michael_C/02a_recorrido_puntos_T1.png), [02b_recorrido_puntos_T2.png](expo_assets/Michael_C/02b_recorrido_puntos_T2.png).*

- **Análisis técnico:** Muestra un marcado **doble foco** entre el código/asunciones centrales y `Artefacto Mapa` (`3` fijaciones largas en T1 que suman `~33.5 s`, más `2` en T2), correlacionado con `5` eventos `etapa_enfocada` y el pico grupal en `1.3.3.2` (*Ordenar la disposición visual*: `27.74 s`). Una vez comprendida la topología en T1, resolvió T2 en apenas `17.70 s`.

---

### 3.5 Usuario: Rodrigo_S (`Rodrigo S.`)

- **Fecha y modo de rastreo:** `2026-12-15 15:15:38` · `webcam` · Viewport `1366 × 768`.
- **Completitud y tiempos:** `T1` completada (`135.52 s`), `T2` completada (`43.01 s` — el mayor en T2), **Total `178.53 s`** (`+17.36 s`, `1.11×` vs. Ref.). Etapa modificada en T2: `02` (cierre en `02`).
- **Desglose HTA (seg):** `1.1 = 3.77`, `1.2 = 105.17` (`1.2.2.1 = 39.87 s`), `1.3 = 17.01` (`1.3.3.2 = 10.59 s`), `1.4 = 9.58` | `2.1 = 17.72`, `2.2 = 0.00`, `2.3 = 20.88` (`2.3.2.1 = 20.84 s`), `2.4 = 4.41` (`2.4.2.1 = 4.41 s`).
- **Eventos de interacción (`04_evolucion_temporal_acciones.json`, `73` acciones):** `clic_ui = 39`, `asuncion_editada = 11`, `etapa_verificada = 6`, `etapa_desbloqueada = 5`, `carga_global_cambiada = 3`, `optimizacion_carga_aplicada = 2`, `tema_cambiado = 1`, `hipotesis_creada = 1`, `hipotesis_adoptada = 1`, `sesion_iniciada = 1`, `cambio_tarea_auto = 1`, `tarea_T2_completada = 1`, `sesion_finalizada = 1`.
- **Puntos de fijación consolidados (`05_puntos_fijacion_por_tarea.json`, `29` puntos totales):**
  - **T1 (`16` puntos; `72.1 s` acumulados; `9` mirada, `6` fijación+clic, `1` clic):** fijaciones principales en `Etapa 02 - Asunciones` (`9,881 ms`), `Etapa 03 - Asunciones` (`9,099 ms`) e `Imagen Consigna` (`7,148 ms`), con 3 consultas al `Artefacto Mapa` (`4.1 s`, `2.5 s`, `3.1 s`).
  - **T2 (`13` puntos; `16.4 s` acumulados; `9` mirada, `2` fijación+clic, `2` clic):** único usuario con fijaciones registradas en **`Bifurcar`** (`1,930 ms` y `600 ms`), **`Etapa 02 - Hipótesis`** (`800 ms` y `700 ms`) y **`Etapa 02 - Hipótesis Código`** (`1,500 ms`), además de `Etapa 05 - Código` (`1,977 ms`).
  - **Muestras oculares crudas individuales:** `[PENDIENTE: conteo individual no desglosado en los archivos exportados de expo_assets/Rodrigo_S]`.

![Mapa de calor de Rodrigo_S](capturas/et_u5_calor.png)
*Fuente en repo: [01_mapa_calor_total.png](expo_assets/Rodrigo_S/01_mapa_calor_total.png), [01a_mapa_calor_T1.png](expo_assets/Rodrigo_S/01a_mapa_calor_T1.png), [01b_mapa_calor_T2.png](expo_assets/Rodrigo_S/01b_mapa_calor_T2.png).*

![Mapa de tiempo y recorrido de puntos de Rodrigo_S](capturas/et_u5_tiempo.png)
*Fuente en repo: [02a_recorrido_puntos_T1.png](expo_assets/Rodrigo_S/02a_recorrido_puntos_T1.png), [02b_recorrido_puntos_T2.png](expo_assets/Rodrigo_S/02b_recorrido_puntos_T2.png).*

- **Análisis técnico:** Aunque igualó el tiempo T1 de la referencia (`135.52 s` vs. `135.17 s`), Rodrigo_S exploró activamente la comparación de alternativas en T2 (`Bifurcar` → `hipotesis_creada` → `hipotesis_adoptada`), lo que elevó su subtarea `2.3.2.1` a `20.84 s` (frente a `6.90 s` promedio). Este comportamiento demuestra utilidad real de la bifurcación comparativa, pero también sugiere que comparar bloques de código completos en un card generaba carga cognitiva alta, motivando en el rediseño actual (`feat/clean-mockup`) el banco visual de fichas de `Decidir`.

---

### 3.6 Usuario: Santiago_V (`Santiago V.`)

- **Fecha y modo de rastreo:** `2026-12-15 15:20:50` · `webcam` · Viewport `1366 × 768`.
- **Completitud y tiempos:** `T1` completada (`184.20 s`), `T2` completada (`33.08 s`), **Total `217.28 s`** (`+56.11 s`, `1.35×` vs. Ref.). Etapa modificada en T2: `04` (cierre en `04`).
- **Desglose HTA (seg):** `1.1 = 21.12`, `1.2 = 126.09` (`1.2.3.2 = 56.37 s`), `1.3 = 21.24` (`1.3.3.2 = 17.35 s`), `1.4 = 15.75` | `2.1 = 21.58`, `2.2 = 0.00`, `2.3 = 10.22`, `2.4 = 1.27`.
- **Eventos de interacción (`04_evolucion_temporal_acciones.json`, `130` acciones — máximo del grupo):** `clic_ui = 71`, `asuncion_editada = 27`, `etapa_verificada = 7`, `etapa_desbloqueada = 5`, `optimizacion_carga_aplicada = 5`, `carga_global_cambiada = 4`, `etapa_enfocada = 2`, `tema_cambiado = 1`, `validacion_flujo_aviso = 1`, `pregunta_etapa = 1`, `etapa_restablecida = 1`, `sesion_iniciada = 1`, `cambio_tarea_auto = 1`, `intencion_refinada = 1`, `tarea_T2_completada = 1`, `sesion_finalizada = 1`.
- **Puntos de fijación consolidados (`05_puntos_fijacion_por_tarea.json`, `20` puntos totales):**
  - **T1 (`16` puntos; `156.4 s` acumulados; `4` mirada, `7` fijación+clic, `5` clic):** las fijaciones más largas de todo el estudio: `Etapa 03 - Asunciones` (`32,794 ms`), `Etapa 01 - Asunciones` (`32,655 ms`) e `Imagen Consigna` (`28,792 ms`), además de `2` visitas a `Artefacto Mapa` (`4.2 s` y `4.9 s`) y `1` a `Control Carga` (`2.3 s`).
  - **T2 (`4` puntos; `15.2 s` acumulados; `2` clic, `2` fijación+clic):** secuencia mínima y directa: `1:Artefacto Mapa (9.2s) → 2:Etapa 04 - Cabecera (0.3s) → 3:Compositor Chat (2.9s) → 4:Etapa 04 - Asunciones (2.9s)`.
  - **Muestras oculares crudas individuales:** `[PENDIENTE: conteo individual no desglosado en los archivos exportados de expo_assets/Santiago_V]`.

![Mapa de calor de Santiago_V](capturas/et_u6_calor.png)
*Fuente en repo: [01_mapa_calor_total.png](expo_assets/Santiago_V/01_mapa_calor_total.png), [01a_mapa_calor_T1.png](expo_assets/Santiago_V/01a_mapa_calor_T1.png), [01b_mapa_calor_T2.png](expo_assets/Santiago_V/01b_mapa_calor_T2.png).*

![Mapa de tiempo y recorrido de puntos de Santiago_V](capturas/et_u6_tiempo.png)
*Fuente en repo: [02a_recorrido_puntos_T1.png](expo_assets/Santiago_V/02a_recorrido_puntos_T1.png), [02b_recorrido_puntos_T2.png](expo_assets/Santiago_V/02b_recorrido_puntos_T2.png).*

- **Análisis técnico:** Presentó la mayor exploración iterativa en T1 (`130` acciones, `27` ediciones de asunciones, `4` cambios de carga global y `5` optimizaciones de carga), acumulando `56.37 s` en `1.2.3.2` (*Precisar la instrucción actual con el requisito pendiente*) y fijaciones superiores a `32 s` en bloques de texto de asunciones. En T2, sin embargo, localizó la `Etapa 04` directamente desde el `Artefacto Mapa` (`9.2 s`) y resolvió el ajuste en solo `4` puntos de fijación (`33.08 s`).

---

## 4. Tabla de Modificación de la Interfaz

Cruce directo entre el estado previo/control (`master`, `feat/stepwise-code-ui`, `feat/ux-telemetry-eyetracking` y primeros commits de `feat/clean-mockup`) y el estado actual consolidado en `feat/clean-mockup` (`a50051a`).

![Referencia de la interfaz previa / control](capturas/10_antes_control.png)

| N.° | Vista / Elemento | Problema detectado (antes / evidencia) | Modificación aplicada | Principio / Sustento (Gestalt, Jeff Johnson o Paper) | Evidencia / Archivo |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | **Creación de componentes (`Chat de definición` y botón `+`)** | El formulario estático *"Nuevo componente"* obligaba al usuario a rellenar campos técnicos (`capacidad ev/s`, `CPU/RAM`, tipo) antes de comprender el dominio, causando bloqueo o estimación arbitraria (fricción `1.2`: 69.3 % de T1 en evaluación previa). | Reemplazo total del formulario por generación de borradores semilla (`Borrador base · sin calibrar`) en lenguaje natural con detección de cláusulas (`NL_PHASE_RULES`), chips `Ideas rápidas` y desambiguación guiada. | **Jeff Johnson** (Reconocimiento sobre recuerdo; evitar sobrecarga de memoria de trabajo). **Kazemitabaar et al. (CHI 2024)**: descomposición guiada desde intención en lenguaje natural hacia artefactos editables sin saltar directo a código rígido. | `fa72039`, `index.html#L534-L568`, `js/app.js#L4703-L5295` |
| **2** | **Cabecera `DATAFORGE`, barra lateral y botón `+` en pipeline** | Una barra vertical estrecha en el extremo izquierdo y controles repartidos en el divisor central fragmentaban el acceso a `Chat` y `Colapsar`, además de exigir buscar un botón lejano para añadir etapas. | Se eliminó la barra extrema izquierda; `Chat` y `Colapsar` se reubicaron en la cabecera `.brand-header` junto a `DATAFORGE` (con dock flotante al colapsar), y el botón `+ Añadir etapa` se integró al final del eje vertical de `Línea de pipeline`. | **Gestalt: Proximidad y Continuidad** (los controles globales del panel pertenecen a su cabecera y el botón `+` continúa el flujo vertical donde ocurre la inserción). **Jeff Johnson / Ley de Fitts**: reducción de distancia de desplazamiento al añadir etapas. | `effdf6d`, `4e9ec82`, `index.html#L48-L84`, `js/app.js#L1290-L1322` |
| **3** | **Barra central de vistas (`Descubrir`, `Decidir`, `Especificar`)** | En versiones previas (`c65b778`–`5820919`), la barra mezclaba controles de ambos paneles y sus botones medían `34×34 px` (iconos `18×18 px`), permaneciendo visibles incluso dentro del modo Chat donde no aplicaban. | Se dejó una barra exclusiva de `62 px` centrada verticalmente con botones ampliados a **`46×46 px`** (iconos `22×22 px`) e indicador lateral activo; además, se **oculta automáticamente en modo Chat** (`center-divider.is-chat-mode { display: none; }`) dejando el botón `← Volver al flujo`. | **Ley de Fitts** (objetivos más grandes reducen tiempo y errores de puntería). **Gestalt: Figura-Fondo** y **Jeff Johnson** (ocultamiento contextual de controles no aplicables evita ruido visual y errores de modo). | `e38ee8d`, `effdf6d`, `css/styles.css#L271-L347`, `js/app.js#L1755-L1763` |
| **4** | **Iluminación del panel derecho por tarjeta (`--card-accent` / `--panel-accent`)** | Al seleccionar distintas etapas en la línea izquierda, el panel derecho mantenía una apariencia neutra uniforme, debilitando el vínculo entre la etapa activa y su espacio de trabajo. | Cada componente recibe un color único de `CARD_ACCENT_PALETTE` (`--card-accent`), que se propaga al seleccionar la etapa hacia `--panel-accent`, iluminando el borde superior/lateral, el fondo degradado y el punto de título del panel derecho (`is-accent-illuminated`). | **Gestalt: Similitud y Región Común** (el código cromático compartido vincula instantáneamente la tarjeta origen del pipeline con la vista activa en el panel derecho). | `e38ee8d`, `js/app.js#L23-L56`, `js/app.js#L1711-L1736`, `css/styles.css#L377-L380` |
| **5** | **Zona dinámica de eliminación (`Soltar para eliminar`)** | Mantener una papelera permanente en reposo ocupaba espacio vertical valioso en el panel izquierdo y añadía ruido visual constante. | La zona `#delete-zone` (`.delete-zone-dynamic`) permanece oculta en reposo y aparece superpuesta en el costado izquierdo únicamente al iniciar el arrastre desde el pipeline, exigiendo confirmación explícita (`Confirmar` / `Cancelar`). | **Jeff Johnson** (divulgación contextual y prevención de errores irreversibles mediante confirmación explícita). **Gestalt: Figura-Fondo** (superficie despejada hasta iniciar la acción de arrastre). | `5820919`, `index.html#L130-L152`, `css/styles.css#L1533-L1540` |
| **6** | **Prueba de estrés `ev/s` y agrupación paralela en `Línea de pipeline`** | En la evaluación previa (`expo_assets/`), la subtarea `1.3` mostró una brecha de **`3.76×`** (`17.58 s` vs. `4.67 s`), principalmente por `1.3.3.2` (*ordenar disposición visual*: `12.99 s` prom.), y no se probaba el límite operativo (`2.2` en `0.00 s` en `6/6` usuarios). | Agrupación automática en paralelo para etapas consecutivas del mismo `phaseType` (`Nivel X · N en paralelo`) y reutilización de la animación de flujo `.wb-packet` / `.pipeline-flow-packet` en la prueba de estrés `ev/s` con badges `✓ Soporta` / `✕ Sobrecarga` y recomendaciones de nivel. | **Gestalt: Destino Común y Proximidad** (partículas moviéndose juntas comunican flujo y saturación física sin leer párrafos). **Buçinca et al. (CSCW 2021)**: hacer visibles las consecuencias de la carga antes de cerrar el diseño. | `3bdec48`, `f47988b`, `js/app.js#L1340-L1370`, `js/app.js#L4470-L4650` |
| **7** | **Vista `Descubrir`: analogías SVG, palabras clave y `Zona de almacenaje`** | En `feat/ux-telemetry-eyetracking`, los usuarios dedicaron fijaciones superiores a `22–32 s` leyendo bloques densos de `Asunciones` (`Rodrigo_S`, `Santiago_V`, `Luis_Angel_B`). | Lienzo conceptual libre (`interact.js`) con tarjetas ilustradas (`assets/descubrir/*.svg`), analogía cotidiana, salto por palabras clave clicables desde cualquier vista (`Descubrir`, `Decidir`, `Especificar`) y `Zona de almacenaje` que comprime tarjetas a solo título. | **Jeff Johnson** (escaneo visual rápido, uso de imágenes/analogías para reducir carga de lectura y control espacial del usuario sobre la memoria externa). | `04f4287`, `512554c`, `b6f7b45`, `js/app.js#L69-L458`, `js/app.js#L3614-L3746` |
| **8** | **Vista `Decidir`: columnas Gestalt + simulación + forzamiento cognitivo** | En la evaluación previa (`expo_assets/`), los usuarios aceptaban o editaban código sin simular carga (`2.2 = 0.00 s` en `6/6`) y en `Rodrigo_S` comparar bloques de código elevó `2.3.2.1` a `20.84 s`. | Mesa gráfica de 3 columnas alineadas verticalmente con guías `↑` hacia `Ranuras 1 → 2 → 3`, medidores de `Capacidad efectiva estimada` vs. `CPU/RAM`, simulación animada y **forzamiento cognitivo obligatorio** (`Diagnóstico del flujo` con retroalimentación socrática antes de `Aplicar arquitectura`). | **Buçinca, Malaya y Gajos (CSCW 2021)** (*cognitive forcing functions*: exigir diagnóstico reflexivo antes de aplicar reduce la dependencia ciega y mejora comprensión). **Gestalt: Región Común, Proximidad y Continuidad** (`3` columnas alineadas `.gestalt-columns-grid`). | `476d9c4`, `c64d3f7`, `index.html#L363-L412`, `js/app.js#L1853-L2355` |
| **9** | **Vista `Especificar`: `Tablero de Promesas y Tensiones` con cables SVG y reverso de contrato** | Los formularios de configuración o edición manual de código en etapas (`Etapa 01..05 - Código`) generaban lectura prolongada y dificultaban detectar contradicciones entre requisitos no funcionales y carga `ev/s`. | Tablero espacial en 3 columnas alineadas (`1 · Ritmo`, `2 · Integridad`, `3 · Resiliencia`), cables SVG en vivo (`#spec-cables-svg`) hacia fichas de `Decidir` u `Objetivo ev/s` que marcan tensiones en rojo con enlace directo a `Descubrir`, y tarjeta volteable cuyo reverso genera el `Contrato Técnico / Prompt Maestro` (`Copiar Prompt` / `Descargar (.md)`). | **Kazemitabaar et al. (CHI 2024)** (validación estructurada de restricciones/promesas previa a la generación del *prompt*/especificación final). **Buçinca et al. (CSCW 2021)** (resolución explícita de conflictos antes de desbloquear el artefacto). **Gestalt: Conexión Uniforme y Región Común**. | `da7d5ad`, `0360db3`, `c64d3f7`, `index.html#L438-L532`, `js/app.js#L2717-L3347` |
| **10** | **Instrumentación de Eye Tracking y flujo de evaluación (`feat/ux-telemetry-eyetracking`)** | Al iniciar pruebas iniciales, la renderización previa y los *scanpaths* con decenas de puntos desordenados dificultaban comparar sesiones por tarea HTA. | Compuerta temprana previa a `"Empezar"` (`0` muestras previas), HUD vertical derecho fijo, consolidación de *scanpath* a máximo `16` puntos clave por tarea con flechas direccionales, y cierre automático de T2 al reconfirmar la fase modificada exportando el árbol HTA completo en `.csv`/`.json`/`.zip`. | Protocolo de validez interna en evaluación UX y mapeo directo de telemetría ocular/interacción contra subtareas HTA (`T1` y `T2`). | `fd62498`, `2c2a17e`, `a52ad62`, `6ef77d0`, `expo_assets/*` |

---

## 5. Índice de Capturas Referenciadas

Listado completo de los *placeholders* de imagen incluidos en este documento y su correspondencia dentro del repositorio:

1. `capturas/01_vista_general_flujo.png` — Vista general de DataForge (`index.html`, panel izquierdo `DATAFORGE`, barra central y panel derecho `Descubrir`).
2. `capturas/02_chat_lenguaje_natural.png` — Modo `Chat de definición` en lenguaje natural, chips `Ideas rápidas` y tarjetas `Borrador base · sin calibrar`.
3. `capturas/03_pipeline_estres_paralelo.png` — `Línea de pipeline` con niveles paralelos, control `ev/s` y animación/resultados de `Ejecutar prueba de estrés`.
4. `capturas/04_zona_eliminar_dinamica.png` — Aparición dinámica de `#delete-zone` (`Soltar para eliminar`) al arrastrar una etapa del pipeline.
5. `capturas/05_panel_colapsado.png` — Panel izquierdo colapsado mostrando la pestaña flotante `#collapsed-left-dock` (`DATAFORGE` + botón de chat).
6. `capturas/06_descubrir_iluminado.png` — Vista `Descubrir` iluminada con `--panel-accent`, tarjetas ilustradas (`assets/descubrir/*.svg`), palabras clave y `Zona de almacenaje`.
7. `capturas/07_decidir_columnas_flujo.png` — Vista `Decidir` con 3 columnas alineadas Gestalt, medidores `ev/s` vs. `CPU/RAM`, animación de flujo y `Diagnóstico del flujo`.
8. `capturas/08_especificar_tension.png` — Cara frontal de `Especificar` (`Tablero de Promesas y Tensiones`) mostrando cables SVG de tensión entre muescas y decisiones.
9. `capturas/09_especificar_contrato.png` — Reverso de `Especificar` (`Contrato Técnico / Prompt Maestro`) con acciones `Copiar Prompt` y `Descargar (.md)`.
10. `capturas/10_antes_control.png` — Captura de referencia del estado previo/control (`master` / `feat/ux-telemetry-eyetracking`) para la tabla comparativa de modificaciones.
11. `capturas/et_u1_calor.png` — Mapa de calor de `Henry-Control` (fuente: [01_mapa_calor_total.png](expo_assets/Henry-Control/01_mapa_calor_total.png) / T1 / T2).
12. `capturas/et_u1_tiempo.png` — Recorrido temporal de fijaciones de `Henry-Control` (fuente: [02a_recorrido_puntos_T1.png](expo_assets/Henry-Control/02a_recorrido_puntos_T1.png) / T2).
13. `capturas/et_u2_calor.png` — Mapa de calor de `Jamal_Ll` (fuente: [01_mapa_calor_total.png](expo_assets/Jamal_Ll/01_mapa_calor_total.png) / T1 / T2).
14. `capturas/et_u2_tiempo.png` — Recorrido temporal de fijaciones de `Jamal_Ll` (fuente: [02a_recorrido_puntos_T1.png](expo_assets/Jamal_Ll/02a_recorrido_puntos_T1.png) / T2).
15. `capturas/et_u3_calor.png` — Mapa de calor de `Luis_Angel_B` (fuente: [01_mapa_calor_total.png](expo_assets/Luis_Angel_B/01_mapa_calor_total.png) / T1 / T2).
16. `capturas/et_u3_tiempo.png` — Recorrido temporal de fijaciones de `Luis_Angel_B` (fuente: [02a_recorrido_puntos_T1.png](expo_assets/Luis_Angel_B/02a_recorrido_puntos_T1.png) / T2).
17. `capturas/et_u4_calor.png` — Mapa de calor de `Michael_C` (fuente: [01_mapa_calor_total.png](expo_assets/Michael_C/01_mapa_calor_total.png) / T1 / T2).
18. `capturas/et_u4_tiempo.png` — Recorrido temporal de fijaciones de `Michael_C` (fuente: [02a_recorrido_puntos_T1.png](expo_assets/Michael_C/02a_recorrido_puntos_T1.png) / T2).
19. `capturas/et_u5_calor.png` — Mapa de calor de `Rodrigo_S` (fuente: [01_mapa_calor_total.png](expo_assets/Rodrigo_S/01_mapa_calor_total.png) / T1 / T2).
20. `capturas/et_u5_tiempo.png` — Recorrido temporal de fijaciones de `Rodrigo_S` (fuente: [02a_recorrido_puntos_T1.png](expo_assets/Rodrigo_S/02a_recorrido_puntos_T1.png) / T2).
21. `capturas/et_u6_calor.png` — Mapa de calor de `Santiago_V` (fuente: [01_mapa_calor_total.png](expo_assets/Santiago_V/01_mapa_calor_total.png) / T1 / T2).
22. `capturas/et_u6_tiempo.png` — Recorrido temporal de fijaciones de `Santiago_V` (fuente: [02a_recorrido_puntos_T1.png](expo_assets/Santiago_V/02a_recorrido_puntos_T1.png) / T2).
