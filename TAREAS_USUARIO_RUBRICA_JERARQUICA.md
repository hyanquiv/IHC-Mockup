# Análisis de Usuarios, Árbol HTA y Rúbrica de Tareas Jerárquicas — DataForge

**Proyecto / Prototipo:** DATAFORGE — Plataforma Didáctica para el Diseño de Pipelines de Datos  
**Curso:** Interacción Humano-Computador (IHC) · UNSA  
**Estudiantes:** Henry Aron Yanqui Vera & Anthony Olmer Aroni Jarata  
**Caso real integrado:** Consigna «PIPELINE DE DATOS» (BigData 2025 · Pregrado 2025A)  

---

## 1. Síntesis del Usuario Objetivo y Consigna Integrada en la Base de Conocimiento

### 1.1. Usuario Objetivo (Prioridad 1)
- **Grupo:** Estudiantes novatos en arquitectura de datos y Cloud (19–25 años, pregrado Ciencia de la Computación, UNSA Arequipa).
- **Contexto social:** Equipos de máximo 5 personas en laboratorio universitario o trabajo remoto.
- **Fricción cognitiva principal:** Alta carga mental al traducir requerimientos textuales de una consigna académica hacia una arquitectura espacial distribuida y al formular parámetros técnicos sin experiencia previa en Kafka, HDFS o Spark.

### 1.2. Requisitos Oficiales de «PIPELINE DE DATOS» (`HTA 1.1.2` y `1.1.3`)
1. **R1 (`1.1.2.1`):** Implementar / usar diferentes productores y consumidores (`Nodos 01, 03, 04`).
2. **R2 (`1.1.2.2`):** Utilizar por lo menos un framework para *streaming* de datos (`Nodo 02`).
3. **R3 (`1.1.2.3`):** Utilizar HDFS para almacenamiento distribuido (`Nodo 03`).
4. **R4 (`1.1.2.4`):** Mostrar resultados de análisis en tiempo real y en *batch* (`Nodos 04 y 05`).
5. **Criterios de calificación (`1.1.3`):** Procesamiento y almacenamiento distribuido, resultados verificables en tiempo real y *batch*, grupos de máximo 5 personas, e implementaciones y configuraciones calificadas de forma independiente.

---

## 2. Árbol Jerárquico de Tareas (HTA) y Planes Integrados en `mockup2/`

- **Nodo Raíz `0`:** Diseñar el pipeline de datos distribuido de la consigna «PIPELINE DE DATOS».
- **`Plan 0`:** Hacer **Tarea 1** y luego **Tarea 2** (y **Tarea 3** cuando se exploren ramas tecnológicas paralelas). Repetir Tarea 2 mientras exista una deficiencia conceptual, nueva restricción o cuello de botella de rendimiento.

### Tarea 1 (`1`): Diseñar la arquitectura conceptual del pipeline de datos distribuido
- **`Plan 1`:** Hacer `1.1 → 1.2 → 1.3 → 1.4`. Si en `1.3.4` se detecta un enlace incompatible o en `1.4.1` falta un requisito, volver a `1.2` para el componente afectado.
- **`Plan 1.2` (soportado nativamente en DataForge):** Hacer `1.2.1 (01)` → `1.2.2 (02)`; luego **`1.2.3 (03 | HDFS)` y `1.2.4 (04 | Tiempo Real)` en cualquier orden**; y cerrar con `1.2.5 (05 | Batch)`.

```text
1. Diseñar la arquitectura conceptual del pipeline de datos distribuido
 ├── 1.1 Extraer requisitos técnicos (1.1.2.1–1.1.2.4) y criterios del curso (1.1.3.1–1.1.3.4) [Barra de Consigna + Modal HTA]
 ├── 1.2 Estructurar secuencialmente cada componente (Plan 1.2: 01 → 02 → [03 ∥ 04 en cualquier orden] → 05)
 │    ├── 1.2.1 Definir ingesta con múltiples productores (01) [Formato JSON + Envío paralelo]
 │    ├── 1.2.2 Definir framework de streaming Kafka (02) [Grupos independientes + Retención temporal]
 │    ├── 1.2.3 Definir almacenamiento distribuido en HDFS (03) [Parquet columnar + Particionado por fecha]
 │    ├── 1.2.4 Definir análisis en tiempo real (04) [Watermark datos tardíos + Alertas en vivo]
 │    └── 1.2.5 Definir análisis en batch (05) [Lectura directa bloques HDFS + Reportes globales]
 ├── 1.3 Establecer y comprobar relaciones de flujo (01→02, 02→04, 02→03, 03→05; descartar 01→05 directo)
 └── 1.4 Consolidar entregables (1.4.1 Verificar 4/4 requisitos, 1.4.2 Diagrama visual, 1.4.3 Especificación para equipo ≤ 5)
```

---

### Tarea 2 (`2`): Modificar la configuración de un componente previo del pipeline
- **`Plan 2`:** Hacer `2.1`. Si la decisión vigente basta, terminar. Si no, hacer `2.2 → 2.3 → 2.4`. Si en `2.4.2` el resultado es desfavorable, restablecer (`2.4.2.2`) y volver a `2.3`.

```text
2. Modificar la configuración de un componente previo del pipeline
 ├── 2.1 Examinar configuración vigente (2.1.1 Ubicar nodo, 2.1.2 Revisar parámetros/código/dudas, 2.1.3 Delimitar parámetro)
 ├── 2.2 Evaluar comportamiento ante diferentes cargas (Pestaña "2. Carga / Config")
 │    ├── 2.2.1 Variar tasa de eventos: baja/moderada (1k–3k) vs alta/crítica (11k–15k)
 │    ├── 2.2.2 Medir latencia en tiempo real (ms) y volumen de escritura replicada en HDFS (MB/min x3)
 │    └── 2.2.3 Detectar el cuello de botella específico del componente
 ├── 2.3 Reformular parámetros técnicos del componente
 │    ├── 2.3.1 Incorporar ajustes puntuales de configuración y comprobar actualización inmediata en código
 │    └── 2.3.2 Redefinir planteamiento inicial y contrastar requerimiento original vs versión optimizada (Chat Izq.)
 └── 2.4 Validar integración en el pipeline completo
      ├── 2.4.1 Comprobar cumplimiento de latencia RT y consistencia HDFS/Batch en el simulador
      ├── 2.4.2 Aprobar nueva configuración (2.4.2.1) o restablecer versión original (2.4.2.2)
      └── 2.4.3 Actualizar diagrama visual y especificación técnica del diseño
```

---

### Tarea 3 (`3`): Explorar alternativas tecnológicas con Multiramas y Poda Quirúrgica (Extensión IHC No Lineal)
- **`Plan 3`:** Hacer `3.1 → 3.2 → 3.3 → 3.4` cuando el equipo evalúa un cambio de herramienta sin destruir la arquitectura base aprobada.

```text
3. Explorar y depurar alternativas mediante Multiramas y Poda Quirúrgica
 ├── 3.1 Bifurcar una nueva rama (Rama B) desde un componente validado (límite cognitivo ≤ 5 ramas activas)
 ├── 3.2 Comparar la alternativa tecnológica frente a la Rama A (Base) usando el selector de ramas
 ├── 3.3 Podar quirúrgicamente la rama descartada hasta su bifurcación anterior (nodo padre con >= 2 conexiones)
 └── 3.4 Verificar preservación intacta del tronco principal (o usar "Deshacer" ante poda accidental)
```

---

## 3. Rúbrica de Evaluación por Tareas Jerárquicas

Cada bloque jerárquico se califica de **1 a 4 puntos** (máximo **48 puntos**).

| Tarea | Sub-tarea HTA Evaluada | Excelente (4 pts) | Satisfactorio (3 pts) | En Proceso (2 pts) | Deficiente (1 pt) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T1** | **1.1 Extracción de Consigna y Criterios** | Identifica los 4 requisitos obligatorios en la barra superior y consulta el Árbol HTA sin asistencia. | Identifica los requisitos obligatorios con mínima exploración inicial. | Omite revisar algún requisito hasta el cierre del ejercicio. | No identifica los requisitos ni criterios de la consigna. |
| **T1** | **1.2 Estructuración Secuencial y Paralela (`Plan 1.2`)** | Estructura `01 → 02`, elige libremente el orden entre `03` y `04`, revisa las comprobaciones HTA y cierra con `05`. | Completa los 5 componentes en orden válido con una duda menor. | Intenta saltar etapas sin validar el componente previo. | No logra estructurar ni validar los 5 componentes. |
| **T1** | **1.3 Coherencia de Relaciones de Flujo** | Distingue la ruta Tiempo Real (sólida) de HDFS+Batch (discontinua) y descarta enlaces inválidos (`01 → 05`). | Reconoce ambas rutas correctamente apoyándose en la regla de conexión. | Intenta conectar un enlace inválido antes de corregirlo con el mensaje de error. | Confunde el recorrido de datos entre Tiempo Real y Batch. |
| **T1** | **1.4 Consolidación de Entregables (`4/4`)** | Verifica `4/4` requisitos en verde, descarga el diagrama SVG/PNG y copia la especificación grupal (`≤ 5`). | Exporta el diagrama y copia la especificación con los 5 nodos validados. | Abre Salida Final con validaciones pendientes antes de completarlas. | No logra consolidar ni exportar los entregables. |
| **T2** | **2.1 Examen de Parámetros y Dudas** | Ubica el nodo, revisa sus parámetros/código en `2. Carga / Config` y aclara dudas en `3. Redefinir` si lo requiere. | Inspecciona los parámetros y código vigente sin dificultad. | Le cuesta localizar dónde están las reglas vigentes del componente. | Confunde los parámetros de un componente con los de otro. |
| **T2** | **2.2 Evaluación de Carga y Cuello de Botella** | Prueba cargas baja (`1k`) a crítica (`11k–15k`), mide latencia RT / volumen HDFS e identifica el cuello de botella (`2.2.3`). | Usa el simulador en carga alta e identifica que se supera el límite de latencia. | Mueve el control de carga pero no interpreta el diagnóstico del cuello de botella. | No utiliza el simulador para evaluar límites de rendimiento. |
| **T2** | **2.3 Reformulación Puntual y Contraste (`2.3.1–2.3.2`)** | Aplica la mejora de parámetro y/o redefine el nodo, asimilando la comparación *Antes vs. Descripción ideal* en el panel izquierdo. | Aplica el ajuste técnico y verifica el cambio en el código de referencia. | Aplica un cambio pero no revisa la actualización del código ni la corrección del prompt. | Plantea parámetros insuficientes o no logra modificar el nodo. |
| **T2** | **2.4 Validación de Integración o Restablecimiento** | Comprueba en el simulador que la latencia ya cumple el límite (`2.4.1`) o restablece la versión original (`2.4.2.2`) con criterio. | Verifica que el estado vuelve a saludable tras aplicar el ajuste. | Aprueba el cambio sin volver a comprobar su efecto en la latencia/HDFS. | Deja el componente en estado degradado sin corregirlo ni restablecerlo. |
| **T3** | **3.1 Bifurcación No Destructiva** | Crea una nueva rama alternativa desde un nodo validado en ≤ 3 clics respetando el límite cognitivo (`≤ 5`). | Crea la rama alternativa explorando las sugerencias contextuales del modal. | Duda entre redefinir en la misma rama o bifurcar una nueva rama. | No logra crear una bifurcación alternativa. |
| **T3** | **3.2 Comparación entre Ramas** | Alterna con fluidez entre `Rama B` y `Rama A (Base)` comprobando que la arquitectura base sigue intacta. | Alterna entre ramas correctamente desde la cinta inferior. | Cambia de rama pero requiere verificar en qué rama se encuentra. | No logra alternar entre ramas creadas. |
| **T3** | **3.3 Poda Quirúrgica hasta Bifurcación** | Poda la rama descartada verificando que se detiene exactamente en el nodo padre con $\ge 2$ conexiones sin afectar la base. | Ejecuta la poda quirúrgica limpiando los nodos divergentes correctamente. | Ejecuta la poda pero requiere apoyo para interpretar el punto de corte. | Intenta podar el nodo raíz `01` o reinicia todo el pipeline por error. |
| **T3** | **3.4 Reversibilidad y Control Espacial** | Usa `Deshacer` poda o `Auto-ordenar / Deshacer orden` y alterna tema Claro/Oscuro manteniendo control total. | Usa las utilidades de ordenamiento y recuperación sin pérdida de trabajo. | Conoce algunas opciones de recuperación pero no prueba el deshacer. | Pierde su distribución o avance por no usar controles reversibles. |
