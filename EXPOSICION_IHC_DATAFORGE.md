# Guía de Exposición IHC — Proyecto DATAFORGE

**Curso:** Interacción Humano-Computador (IHC) · Ciencia de la Computación — UNSA  
**Proyecto / Prototipo:** **DATAFORGE** — Diseño Guiado e Interactivo de Pipelines de Datos Distribuidos  
**Caso de Estudio Real:** Actividad académica oficial *«PIPELINE DE DATOS»* (Curso BigData 2025 · Pregrado 2025A)  
**Expositores:** Henry Aron Yanqui Vera & Anthony Olmer Aroni Jarata  

---

## Contexto Breve del Problema Real

En el curso de **Big Data**, los estudiantes reciben una consigna en texto plano (*«PIPELINE DE DATOS»*) que exige diseñar una plataforma distribuida con:
1. Diferentes productores y consumidores de datos.
2. Al menos un framework de *streaming*.
3. Almacenamiento distribuido en **HDFS**.
4. Resultados de análisis tanto en **tiempo real** como en **batch** (trabajando en equipos de máximo 5 integrantes, evaluando procesamiento distribuido, implementaciones y configuraciones).

Cuando los estudiantes intentan apoyarse en asistentes conversacionales lineales tradicionales (hilo único de chat), sufren **pérdida de contexto**, **imposibilidad de explorar alternativas sin destruir avances previos** y **alta sobrecarga cognitiva** al traducir texto plano a una arquitectura espacial con reglas técnicas estrictas. **DATAFORGE** resuelve este problema de interacción.

---

## Parte 1: Análisis de Usuarios

### 1.1. Grupo de Usuarios Objetivo y Priorización

- **Prioridad 1 — Estudiantes novatos en arquitectura de datos y Cloud:**  
  Estudiantes universitarios que cursan *Big Data* por primera vez y deben conceptualizar, estructurar y justificar *pipelines* distribuidos (Apache Kafka, HDFS, Apache Spark) para laboratorios o proyectos semestrales, sin experiencia previa en aprovisionamiento Cloud, configuración de clústeres ni herramientas especializadas de modelado de flujos de datos.

### 1.2. Caracterización Multidimensional del Perfil de Usuario

| Dimensión IHC | Caracterización del Usuario Objetivo (UNSA) | Implicancia Directa para el Diseño |
| :--- | :--- | :--- |
| **Edad, cultura y lenguaje** | Jóvenes de **19 a 25 años** residentes en Arequipa, Perú. Español nativo; lectura técnica intermedia-avanzada en inglés. | Interfaz íntegramente en **español claro**, explicando términos técnicos anglosajones (*Watermark*, *Consumer Group*) en un glosario contextual. |
| **Educación y formación** | Pregrado de últimos años de **Ciencia de la Computación (UNSA)**. Base sólida en programación, estructuras de datos, BD y sistemas operativos. | Comprenden lógica modular y grafos, por lo que un **lienzo nodal dirigido (DAG)** aprovecha su modelo mental previo. |
| **Conocimientos específicos** | Dominio heterogéneo (**nulo a intermedio**) en Apache Kafka, arquitecturas orientadas a eventos (Lambda) y particionamiento en HDFS. | Requieren **andamiaje progresivo**: analogías cotidianas, flujo *Entrada → Proceso → Salida* y validación semántica de enlaces. |
| **Limitaciones físicas y mentales** | Sin limitaciones físicas reportadas. **Alta carga mental y fatiga de contexto** al pasar de un enunciado textual a una topología distribuida bajo presión de entrega. | Evitar pantallas saturadas; mantener visibles los requisitos de la consigna y dosificar la construcción paso a paso. |
| **Experiencia tecnológica** | Alfabetismo computacional **alto** (3–5 años en IDEs y web; 1–2 años usando chats de IA generativa). | Familiaridad con paneles laterales colapsables, atajos de teclado (`+`, `-`, `0`, `Esc`), modo oscuro/claro y bloques de código copiables. |
| **Motivación y actitud** | Motivación mixta: aprobar la rúbrica del curso y entender realmente cómo se conectan los frameworks. **Frustración al no saber redactar requerimientos técnicos precisos.** | Retroalimentación formativa (*Antes vs. Descripción ideal*) que enseña a formular requerimientos sin penalizar el error. |
| **Experiencia en el dominio** | Junior (**1 semestre**), enfrentándose por primera vez a justificar capacidades de carga, latencia y replicación. | Incluir un **simulador interactivo de carga** que evidencie visualmente cuellos de botella sin exigir desplegar servidores reales. |
| **Ambiente y contexto social** | Laboratorios universitarios y trabajo remoto desde casa, en **equipos de hasta 5 personas** con múltiples ventanas abiertas. | Entregable final estructurado para **división del trabajo entre 5 integrantes** (diagrama exportable + especificación técnica común). |

---

## Parte 2: Análisis Jerárquico de Tareas (HTA)

El HTA modela **qué debe lograr cognitiva y conceptualmente el estudiante** frente a la problemática real (independiente de la interfaz), organizando las operaciones mediante **Planes** de control (secuencias, órdenes paralelos libres, condicionales y bucles iterativos).

### 2.1. Estructura Global del Árbol HTA (Niveles 0 a 5)

```mermaid
flowchart TD
    N0["0. Diseñar el pipeline de datos distribuido de la consigna «PIPELINE DE DATOS»"]
    T1["1. Diseñar la arquitectura conceptual del pipeline de datos distribuido"]
    T2["2. Modificar la configuración de un componente previo del pipeline"]

    N0 -->|"Plan 0: Hacer 1 → 2 (Repetir 2 si hay deficiencias o cuellos de botella)"| T1
    N0 --> T2

    T1 --> T11["1.1 Extraer requisitos (4 obligatorios) y criterios del curso"]
    T1 --> T12["1.2 Estructurar cada componente (Plan 1.2: 01 → 02 → [03 ∥ 04 libre] → 05)"]
    T1 --> T13["1.3 Establecer y comprobar relaciones de flujo (descartar 01 → 05 directo)"]
    T1 --> T14["1.4 Consolidar entregables (verificar consigna, diagrama y guía grupal)"]

    T2 --> T21["2.1 Examinar configuración vigente, código y dudas técnicas"]
    T2 --> T22["2.2 Evaluar cargas (baja a crítica) y detectar cuello de botella"]
    T2 --> T23["2.3 Reformular parámetros puntuales (2.3.1) o planteamiento inicial (2.3.2)"]
    T2 --> T24["2.4 Validar integración en rutas RT/HDFS (aprobar o restablecer original)"]
```

### 2.2. Síntesis de las Tareas Principales y sus Planes Críticos

#### Tarea 1: Diseñar la arquitectura conceptual del pipeline de datos distribuido
- **Objetivo:** Definir las etapas obligatorias y el recorrido lógico de datos con múltiples productores/consumidores, *streaming*, HDFS y análisis en tiempo real y en *batch*.
- **Frecuencia y tiempo estimado:** Inicio del laboratorio/proyecto (1–2 veces por entrega; 25 a 45 minutos).
- **Planes clave del HTA:**
  - **`Plan 1`:** Hacer `1.1 → 1.2 → 1.3 → 1.4`. Si en `1.3.4` hay un enlace incompatible o en `1.4.1` falta cubrir un requisito, retornar a `1.2` en el componente afectado.
  - **`Plan 1.1`:** Leer primero el enunciado completo (`1.1.1`); luego extraer en cualquier orden los 4 requisitos técnicos (`1.1.2.1` productores/consumidores, `1.1.2.2` *streaming*, `1.1.2.3` HDFS, `1.1.2.4` RT y *batch*) y los 4 criterios de evaluación (`1.1.3`).
  - **`Plan 1.2` (Bifurcación conceptual clave):** Definir primero `1.2.1` (*Ingesta multi-productor*) y `1.2.2` (*Framework de streaming*); **después definir `1.2.3` (*HDFS*) y `1.2.4` (*Tiempo Real*) en cualquier orden** porque son rutas consumidoras paralelas e independientes; y finalmente cerrar con `1.2.5` (*Análisis en Batch*), ya que depende del histórico persistido en HDFS.
  - **`Plan 1.3`:** Vincular `01 → 02`, dividir hacia `04` y `03`, conectar `03 → 05` y comprobar coherencia (`1.3.4`: descartar conexión directa entre productores y *batch*).
- **Excepciones previstas (qué puede salir mal):** Omitir una de las dos ramas analíticas (RT o *batch*), conectar directamente la ingesta al *batch* saltándose HDFS, o cerrar el diseño con requisitos pendientes.

#### Tarea 2: Modificar la configuración de un componente previo del pipeline
- **Objetivo:** Reevaluar y ajustar parámetros o decisiones técnicas de una etapa ya definida ante deficiencias conceptuales o límites de rendimiento, asegurando coherencia global.
- **Frecuencia y tiempo estimado:** Iterativa durante el refinamiento (3–6 veces por sesión; 5 a 15 minutos por ajuste).
- **Planes clave del HTA:**
  - **`Plan 2`:** Hacer `2.1` (Examinar configuración vigente). Si es suficiente, terminar; si presenta limitaciones, ejecutar `2.2` (Evaluar bajo distintas cargas y detectar cuello de botella) → `2.3` (Reformular) → `2.4` (Validar integración).
  - **`Plan 2.1.2`:** Inspeccionar reglas vigentes (`2.1.2.1`) y configuración de referencia (`2.1.2.2`) en cualquier orden; ejecutar `2.1.2.3` (*Aclarar conceptos dudosos*) **solo de manera condicional si surgen dudas**.
  - **`Plan 2.3`:** Ejecutar `2.3.1` si basta un ajuste puntual de parámetro (ej. subir de 3 a 6 particiones), `2.3.2` si debe redefinirse el planteamiento inicial contrastando el error conceptual frente a la versión optimizada (o explorando una rama alternativa), o ambos.
  - **`Plan 2.4.2`:** Alternativa excluyente tras volver a medir latencia y HDFS (`2.4.1`): aprobar la nueva configuración (`2.4.2.1`) o **restablecer la versión original** (`2.4.2.2`) si el cambio resultó desfavorable.
- **Excepciones previstas:** Configurar una sola partición en *streaming*, omitir replicación en HDFS, o introducir un cambio que degrade la etapa contigua obligando a revertir al estado previo.

---

## Parte 3: Diseño de la Interfaz y Justificación IHC

### 3.1. Organización Espacial del Espacio de Trabajo

Para responder directamente al perfil del estudiante novato de la UNSA, **DATAFORGE** divide la pantalla en **4 zonas coordinadas con responsabilidad única**:

1. **Barra Superior + Franja Permanente de Consigna (`HTA 1.1`):** Muestra en vivo los 4 requisitos obligatorios de *«PIPELINE DE DATOS»*, el límite `Equipo ≤ 5`, el acceso al **Árbol HTA**, el selector de tema **Claro / Oscuro**, el cambio **Modo Guiado ↔ Modo Libre** y el botón **Salida Final**.
2. **Panel Izquierdo — Chat de Requerimientos y Contraste Pedagógico (`HTA 1.2` y `2.3.2`):** Permite construir el pipeline paso a paso y muestra tarjetas comparativas (*Antes vs. Descripción ideal*) cuando el estudiante corrige un planteamiento deficiente.
3. **Lienzo Central + Cinta de Control y Minimapa (`HTA 1.3` y Multiramas):** Grafo interactivo izquierda→derecha con topología Lambda, validación de conexiones en puertos, selector de multiramas, poda quirúrgica hasta bifurcación y reordenamiento reversible.
4. **Panel Derecho — Inspector Contextual en 3 Pestañas (`HTA 1.2` y `Tarea 2`):** Teñido dinámicamente con la identidad cromática del nodo seleccionado y dividido según el flujo mental: **`1. Guía`**, **`2. Carga / Config`** y **`3. Redefinir`**.

---

### 3.2. Justificación: ¿Cómo se ejecutan las tareas HTA en la interfaz?

| Sub-tarea del Árbol HTA | Mecanismo Concreto en la Interfaz de DATAFORGE | Por qué facilita la decisión del estudiante novato |
| :--- | :--- | :--- |
| **`1.1` Extraer requisitos y criterios de la consigna** | **Franja superior permanente de Consigna** con 4 indicadores interactivos (`○ → ◐ → ✓`) + ventana desplegable de criterios + modal **Árbol HTA**. | Elimina la carga de memorizar el PDF de Classroom; el estudiante ve en todo momento qué requisito ya cubrió y cuál le falta. |
| **`1.2` Estructurar componentes (`Plan 1.2`: `03` y `04` en cualquier orden)** | Tras validar `01 | Productores` y `02 | Kafka`, el **Chat Izquierdo** habilita dos botones gemelos (**`◆ 03 | HDFS`** y **`▲ 04 | Tiempo Real`**) elegibles en cualquier orden antes de `05 | Spark Batch`. | Respeta fielmente la libertad cognitiva del `Plan 1.2`, enseñando visualmente que ambas rutas consumen de Kafka en paralelo. |
| **`1.2.x.2` y `1.2.x.3` Revisar operación y confirmar validez** | Pestaña **`1. Guía`**: síntesis breve, analogía cotidiana, bloques *1. Entrada → 2. Proceso → 3. Salida*, lista de **comprobaciones HTA** y botón **`Validar Paso >>`**. | Traduce jerga abstracta (ej. *offsets*, bloques de 128 MB) a un esquema digerible en segundos antes de aprobar el paso. |
| **`1.3` Enlazar componentes y descartar `01 → 05` directo** | Puertos de entrada/salida con **validación semántica inmediata** (`validateConnection`): si el alumno intenta unir `01 → 05`, bloquea el enlace y explica por qué debe pasar por Kafka y HDFS. | Prevención activa de las excepciones documentadas en el HTA mediante restricciones físicas y retroalimentación explicativa. |
| **`1.4` Consolidar entregables grupales (`≤ 5` personas)** | Modal **`Salida Final: Diagrama + Guía`**: verifica los `4/4` criterios, permite descargar el diagrama en **SVG / PNG** y copiar el **Prompt Maestro** con roles para los 5 integrantes. | Resuelve el cierre del trabajo colaborativo entregando tanto la figura para el informe como la guía técnica repartida por integrante. |
| **`2.1` Examinar parámetros, código y aclarar dudas (`2.1.2.3`)** | Pestaña **`2. Carga / Config`** (lista limpia de parámetros + código de referencia) y botón **`Solo Explicar`** / consultas con `Enter` en **`3. Redefinir`**. | Separa la lectura/consulta segura de la modificación, cumpliendo la condicionalidad de `2.1.2.3` sin riesgo de alterar el nodo por accidente. |
| **`2.2` Variar cargas (`1k` a `15k`) y detectar cuello de botella (`2.2.3`)** | **Simulador de Carga** con deslizador, 5 niveles predefinidos (`1k` a `15k Crítico`), métricas de **Latencia RT** y **Volumen HDFS (x3)**, y tarjeta automática **`Diagnóstico de cuello de botella`**. | Hace visible lo invisible: al subir a `11k ev/s`, el estudiante observa cuándo se rompe el límite en tiempo real y qué parámetro exacto lo causa. |
| **`2.3` Ajustar parámetros (`2.3.1`), redefinir (`2.3.2`) o bifurcar** | Botón de **mejora recomendada en 1 clic** / formulario de parámetros (`2.3.1`), chips de **redefinición con contraste Antes vs. Ideal** (`2.3.2`) y botón **`Bifurcar`** (hasta 5 ramas con **Poda Quirúrgica**). | Permite corregir errores conceptuales aprendiendo a redactar mejores requerimientos, o comparar otra tecnología sin perder la rama base. |
| **`2.4` Comprobar coherencia, aprobar o restablecer (`2.4.2.2`)** | Re-evaluación inmediata en el simulador (la latencia baja a estado saludable) o botón **`Restablecer este nodo`** con confirmación literal (*"Sí, restablecer nodo"*). | Cierra el ciclo de evaluación: el usuario comprueba empíricamente que su ajuste resolvió el cuello de botella o revierte sin miedo. |

---

### 3.3. Reglas y Guías de Diseño de IHC Aplicadas

El diseño de **DATAFORGE** se fundamenta rigurosamente en las guías cognitivas de **Jeff Johnson (*Designing with the Mind in Mind*, Caps. 1–8)**, la **Teoría de la Carga Cognitiva de Sweller**, las **Heurísticas de Jakob Nielsen** y el paradigma **Stepwise Subgoal Chains (Kazemitabaar et al.)**:

#### 1. Percepción, Estructura Visual y Leyes de la Gestalt (Johnson, Caps. 1 y 2)
- **Proximidad y cierre sin ruido visual:** Las configuraciones de cada nodo se agrupan en un único contenedor con divisores sutiles (`ins-divide`) en lugar de encerrar cada ítem en cajas pesadas; cada etiqueta está pegada directamente a su control.
- **Similitud visual consistente:** Los 5 botones de niveles de carga comparten exactamente la misma familia visual secundaria, diferenciándose de las acciones primarias de validación y destructivas de reinicio.
- **Destino común y continuidad:** Al arrastrar cualquier nodo en el lienzo, su tarjeta, puertos, curvas Bézier de conexión y posición en el minimapa se actualizan de manera sincronizada a 60 fps.
- **Convención espacial izquierda → derecha:** El grafo respeta el orden natural de lectura del flujo de datos (`Ingesta → Streaming → Consumo Paralelo → Batch`).

#### 2. Visión del Color, Accesibilidad Dual y Codificación Redundante (Johnson, Cap. 4 · WCAG 2.1 AA)
- **Contraste verificado en Modo Oscuro y Modo Claro:** Toda la tipografía y paneles cumplen relaciones de contraste **WCAG 2.1 AA $\ge 5.02:1$** tanto en tema oscuro como en tema claro.
- **Independencia cromática (Daltonismo y Escala de Grises):** La paleta de los 5 componentes (`Celeste`, `Naranja`, `Turquesa`, `Azul`, `Amarillo` + `Esmeralda` para ramas) fue verificada con diferencia de luminancia **BT.709 $\Delta Y \ge 18.0$** y matrices de simulación de **Machado et al. (2009)** para deuteranopía y protanopía.
- **Cero dependencia exclusiva del color:**
  - Cada componente combina **color + símbolo geométrico único** (`● 01`, `■ 02`, `◆ 03`, `▲ 04`, `★ 05`, `⑂ Bifurcación`).
  - Las dos rutas de la arquitectura Lambda se distinguen por estilo de trazo: **línea continua** para *Tiempo Real* (`02 → 04`) y **línea discontinua** para *HDFS + Batch* (`02 → 03 → 05`).
  - Los estados combinan borde punteado + insignia `⏳ En revisión` frente a borde sólido + `✓ Validado`, y candado explícito en pasos bloqueados (sin opacidades ilegibles).

#### 3. Visión Periférica y Señalización de Alertas (Johnson, Cap. 5)
- **Avisos en la zona de fijación visual (Toasts fóveales):** Las notificaciones emergen cerca del lugar donde el usuario acaba de actuar (esquina derecha al validar un nodo, centro inferior al ordenar el lienzo, superior central en acciones globales) y **nunca tapan botones interactivos**.
- **Reserva semántica estricta del color rojo:** El rojo se emplea **únicamente** para errores de validación en formularios, cuellos de botella críticos de latencia y acciones destructivas (*Reiniciar pipeline* / *Eliminar rama*), jamás como color decorativo de un nodo.
- **Animaciones de ejecución única:** Los resaltados de actualización ocurren una sola vez por evento, evitando parpadeos perpetuos en la periferia visual que distraen la lectura.

#### 4. Lectura, Tipografía y Vocabulario Orientado al Usuario (Johnson, Cap. 6)
- **Tamaño mínimo legible ($\ge 12\text{ px}$):** Ningún texto de la interfaz ni de los diagramas SVG/Canvas desciende de `12px`, se evitan bloques en mayúsculas sostenidas y todos los párrafos mantienen alineación uniforme a la izquierda.
- **Cero recortes ambiguos y vocabulario en español:** Las tarjetas del lienzo muestran resúmenes completos sin puntos suspensivos truncados y las flechas usan nombres comprensibles (*Ruta Tiempo Real*, *Ruta HDFS*), dejando los identificadores técnicos detallados para el bloque de código y el glosario.

#### 5. Atención, Memoria de Trabajo y Carga Cognitiva (Johnson, Cap. 7 · Sweller · Kazemitabaar)
- **Mitigación del *Attentional Blink* (`480 ms`):** Al validar o redefinir un componente en el panel derecho, el sistema actualiza primero el nodo local ($t = 0\text{ ms}$) y espera **$480\text{ ms}$** antes de expandir y resaltar el panel izquierdo, respetando la ventana refractaria de atención humana.
- **Externalización de la memoria (*Reconocimiento antes que recuerdo — Nielsen*):** La barra superior conserva visibles los 4 requisitos de la consigna, el panel derecho colorea su fondo según el nodo activo para evitar errores de modo, y el chat izquierdo preserva el contraste *Antes vs. Descripción ideal*.
- **Control de sobrecarga en Multiramas (Sweller):** Se impone un límite preventivo de **`MAX_ACTIVE_BRANCHES = 5`** ramas activas simultáneas y se provee **Poda Quirúrgica** (elimina únicamente los nodos divergentes hasta detenerse en el nodo padre de bifurcación con $\ge 2$ conexiones, dejando intacto el tronco principal).

#### 6. Metas, Ciclo de Acción de Norman y Control del Usuario (Johnson, Cap. 8 · Nielsen)
- **Puente sobre el Golfo de Ejecución:** Un único botón primario destaca la acción principal de cada momento; todos los diálogos de confirmación usan **verbos literales** (*"Sí, restablecer nodo"*, *"Sí, reiniciar diseño"*, *"Sí, eliminar rama"*) en lugar de etiquetas ambiguas como *"Aceptar"*.
- **Puente sobre el Golfo de Evaluación y Reversibilidad Total:** Toda acción relevante ofrece marcha atrás inmediata y segura: alternancia **Modo Guiado ↔ Modo Libre** sin perder el progreso previo, botón **`Deshacer`** tras *Auto-ordenar*, **`Deshacer`** tras podar una rama, **`Reabrir validación`** y aviso preventivo si se abre *Salida Final* faltando etapas por aprobar.

---

## Guion Sugerido de Demostración en Vivo (5 Minutos)

1. **Minuto 1 — Consigna y Tarea 1 (Inicio Guiado):** Mostrar la barra superior con los 4 requisitos de *«PIPELINE DE DATOS»*, abrir brevemente el botón **`Árbol HTA`**, validar `01 | Productores` y enviar el requerimiento de `02 | Apache Kafka`.
2. **Minuto 2 — `Plan HTA 1.2` y Prevención de Errores (`1.3`):** Validar `02 | Kafka` y mostrar cómo el panel izquierdo ofrece elegir **`03 | HDFS` o `04 | Tiempo Real` en cualquier orden**. Completar los 5 nodos (`4/4` requisitos en verde) y mostrar en Modo Claro la legibilidad y distinción de línea continua vs. discontinua.
3. **Minuto 3 — Tarea 2 (Simulación de Carga y Cuello de Botella):** Seleccionar `02 | Apache Kafka`, ir a **`2. Carga / Config`**, pulsar **`⚡ 11k (Estrés)`** para evidenciar el cuello de botella en rojo (`HTA 2.2.3`) y pulsar **`Aplicar mejora`** (`6 particiones`) viendo cómo la latencia cae de inmediato a estado saludable (`HTA 2.4.1`).
4. **Minuto 4 — Redefinición Pedagógica, Multiramas y Poda:** En **`3. Redefinir`**, aplicar un chip para mostrar el contraste *Antes vs. Descripción ideal* en el chat izquierdo; luego crear una rama con **`Bifurcar`** y limpiarla con **`Podar`** mostrando que el tronco principal permanece intacto.
5. **Minuto 5 — Cierre de Entregables (`1.4`):** Abrir **`Salida Final: Diagrama + Guía`**, mostrar los `4/4` criterios marcados, el diagrama listo en SVG/PNG y la guía repartida para los 5 integrantes del grupo.
