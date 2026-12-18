## INTERACCIÓN HUMANO-COMPUTADOR · ETAPA DE ANÁLISIS

## Análisis de Usuarios y Análisis de Tareas (HTA)

Caracterización del usuario objetivo y descomposición jerárquica de tareas orientada al usuario para el diseño de pipelines de datos.

## Datos generales del documento

Proyecto / Prototipo: DATAFORGE

Fecha: 19-11-26

## Estudiantes:

Henry Aron Yanqui Vera

Anthony Olmer Aroni Jarata

## 1. Análisis de Usuarios

## 1.1. Grupo de usuarios objetivo y priorización

Estudiantes novatos en arquitectura de datos y Cloud (Prioridad 1): Estudiantes que cursan Big Data por primera vez y deben diseñar pipelines distribuidos (con herramientas como Apache Kafka, HDFS, Spark o servicios Cloud) para laboratorios o proyectos finales, pero carecen de experiencia previa en servicios en la nube, configuración de permisos o herramientas dedicadas de modelado de flujos.

## 1.2. Definición resumida de características del usuario objetivo

|   | Dimensión Perfil del usuario objetivo Edad, cultura y lenguaje Jóvenes universitarios de 19 a 25 años residentes en Arequipa, Perú. Idioma nativo español, con lectura técnica intermedia-avanzada en inglés para documentación de software. |   |
| --- | --- | --- |
|   | Educación y formación Pregrado de los últimos años de Ciencia de la Computación (UNSA). Han cursado programación, estructuras de datos, bases de datos y sistemas operativos; cursan o acaban de cursar Big Data. |   |
|   | Conocimientos Sólida base algorítmica y de programación, pero dominio heterogéneo (nulo |   |
|   | específicos a intermedio) en Apache Kafka, arquitecturas orientadas a eventos, aprovisionamiento Cloud y diseño formal de pipelines. |   |
|   | Limitaciones físicas y Sin limitaciones físicas reportadas. A nivel cognitivo presentan alta carga mentales mental y fatiga de contexto al pasar requerimientos de texto plano a una arquitectura espacial bajo presión de plazos de entrega. Experiencia tecnológica Alfabetismo computacional alto (3 a 5 años programando en entornos académicos). Uso habitual de IDEs, navegadores web e interfaces conversacionales de IA generativa (1 a 2 años). |   |


| Dimensión | Perfil del usuario objetivo |
| --- | --- |
| Motivación y actitud | Motivación mixta: aprobar los entregables del curso y comprender |
|   | realmente cómo funcionan los frameworks para adaptar el diseño a la |
|   | consigna. Sienten frustración cuando no saben formular requerimientos |
|   | técnicos. |
| Experiencia en el | Estudiantes e investigadores junior con experiencia reciente (1 semestre) |
| dominio | diseñando pipelines en proyectos semestrales donde deben conceptualizar, |
|   | estructurar y justificar la arquitectura completa. |
| Ambiente de trabajo y | Trabajan en laboratorios de cómputo universitarios y de forma remota desde |
| contexto social | casa, generalmente en equipos de hasta 5 personas dentro de un contexto |
|   | académico con múltiples herramientas simultáneas. |

## 2. Análisis de Tareas — HTA (Niveles 1 a 4)

El siguiente análisis jerárquico descompone, de forma general e independiente de una tecnología particular, dos tareas clave del proceso de diseño de un flujo de datos: estructurar una arquitectura inicial y refinar un componente específico de un borrador previo, integrando planes con bucles acotados para reducir los ciclos de formulación necesarios hasta converger en una solución válida. En el Anexo se incluye una consigna real únicamente como caso de ejemplo ilustrativo.

## 2.1. Desglose HTA — Tarea 1: Estructurar una arquitectura inicial de flujo de datos

| Ficha de la Tarea 1 |   |
| --- | --- |
| Objetivo | Definir los componentes, las relaciones lógicas y la especificación final de un |
|   | flujo de datos a partir de un enunciado, minimizando las iteraciones de |
|   | formulación necesarias para converger en un diseño válido. |
| Pre-condiciones | Contar con el enunciado del problema y los criterios de evaluación del proyecto. |
| Frecuencia de uso | Al inicio de un nuevo proyecto o laboratorio de diseño (1 a 2 veces por entrega). |
| Restricciones de | 20 a 35 minutos de diseño conceptual estructurado. |
| tiempo |   |
| Plan 0 (Flujo general) | Ejecutar 1 → 2 → 3 → 4 en secuencia. Ante cualquier omisión detectada en 3 o |
|   | 4, volver únicamente a 2 para la necesidad pendiente. |

## Sub-tareas (Niveles 1 a 4):

## 1. Descomponer el problema inicial.

Plan 1: Ejecutar 1.1 → 1.2 → 1.3 en orden.


## 1.1. Leer el enunciado completo del proyecto.

## 1.2. Extraer las necesidades funcionales del enunciado.

- 1.2.1. Subrayar las fuentes de datos de origen.

- 1.2.2. Listar los tipos de procesamiento sobre los datos.

- 1.2.2.1. Anotar las necesidades de respuesta inmediata.

- 1.2.2.2. Anotar las necesidades de procesamiento histórico.

- 1.2.3. Anotar las necesidades de almacenamiento persistente.

- 1.2.4. Listar los resultados finales del sistema.

## 1.3. Agrupar las restricciones del proyecto.

- 1.3.1. Anotar los límites técnicos y de recursos.

- 1.3.2. Listar los criterios obligatorios de evaluación.

## 2. Definir un componente de la arquitectura.(Tarea repetitiva)

Plan 2 (Bucle acotado): Ejecutar 2.1 → 2.2 → 2.3 por cada necesidad de 1.2. Si cumple, aprobar (2.3.1) y avanzar a la siguiente necesidad; si falta precisión, ejecutar 2.3.2 reutilizando el contexto previo sin reformular desde cero. Repetir hasta cubrir la lista de 1.2.

## 2.1. Redactar una instrucción precisa para la etapa actual.

- 2.1.1. Elegir una necesidad pendiente de la lista de 1.2.

- 2.1.2. Sintetizar en una frase el propósito del componente.

- 2.1.3. Incluir las restricciones de 1.3 en la misma instrucción.

## 2.2. Revisar la propuesta conceptual del componente.

- 2.2.1. Leer la función principal del componente.

- 2.2.2. Cotejar sus datos de entrada frente a la etapa anterior.

- 2.2.3. Cotejar sus datos de salida frente a la necesidad de 2.1.1.

- 2.2.4. Consultar definiciones de términos técnicos desconocidos.

## 2.3. Decidir la incorporación del componente.

Plan 2.3: Elegir 2.3.1 si cumple los requisitos; elegir 2.3.2 únicamente ante discrepancias técnicas.

- 2.3.1. Aprobar la inclusión del componente en la arquitectura.

- 2.3.2. Precisar la instrucción actual con el requisito pendiente.

## 3. Conectar los componentes de la arquitectura.

Plan 3 (Bucle de enlace): Repetir 3.1 → 3.2 por cada par de componentes consecutivos; al terminar los enlaces, ejecutar 3.3.

## 3.1. Trazar el flujo de datos entre dos componentes.

- 3.1.1. Emparejar la salida de un componente con la entrada del siguiente.

- 3.1.2. Bifurcar el recorrido ante objetivos paralelos.

## 3.2. Cotejar la coherencia lógica del enlace.

- 3.2.1. Contrastar el orden secuencial entre origen y destino.

- 3.2.2. Descartar enlaces incompatibles entre etapas.


## 3.3. Recorrer la secuencia completa desde el origen hasta las salidas.

- 3.3.1. Localizar componentes aislados sin conexión.

- 3.3.2. Ordenar la disposición visual de la arquitectura.

## 4. Consolidar el diseño arquitectónico final.

Plan 4: Ejecutar 4.1; al completar la cobertura, ejecutar 4.2 y 4.3 en cualquier orden.

## 4.1. Cotejar la arquitectura completa frente al problema inicial.

- 4.1.1. Tachar cada necesidad de 1.2 ya presente en el diseño.

- 4.1.2. Contar las etapas con aprobación frente al total de necesidades.

- 4.2. Generar el diagrama visual de la arquitectura.

- 4.3. Recopilar la especificación técnica final para el equipo.

Excepciones (qué puede salir mal): El usuario omite restricciones clave al redactar una etapa (generando rondas extra de corrección), traza enlaces entre etapas con datos incompatibles o cierra el diseño dejando necesidades sin cubrir.

## 2.2. Desglose HTA — Tarea 2: Refinar un componente específico de un diseño arquitectónico previo

| Ficha de la Tarea 2 |   |
| --- | --- |
| Objetivo | Ajustar parámetros o decisiones técnicas de un único componente dentro de un |
|   | borrador arquitectónico ya existente, resolviendo observaciones o cuellos de |
|   | botella de forma directa sin rehacer toda la arquitectura ni repetir consultas |
|   | extensas. |
| Pre-condiciones | Contar con un borrador arquitectónico previo (propio, de un compañero de |
|   | equipo o de una sesión anterior) junto con una observación docente, una duda |
|   | técnica o un cambio en el volumen de carga. |
| Frecuencia de uso | De forma independiente durante revisiones grupales, asesorías o pruebas de |
|   | carga (3 a 6 veces por proyecto). |
| Restricciones de | 5 a 12 minutos por componente en revisión. |
| tiempo |   |
| Plan 0 (Flujo general) | Ejecutar 1 → 2 (opcional si el problema ya es conocido) → 3 → 4. Si en 4 el |
|   | cambio perjudica el diseño, ejecutar 4.2.2 o volver únicamente a 3. Repetir el |
|   | ciclo solo para otros componentes con observaciones. |

## Sub-tareas (Niveles 1 a 4):

## 1. Aislar el componente bajo revisión.

Plan 1: Ejecutar 1.1 → 1.2 en orden. Ante dudas conceptuales en 1.2, ejecutar 1.3.


- 1.1. Localizar el componente con observaciones dentro del diseño previo.

## 1.2. Leer la especificación vigente del componente.

- 1.2.1. Listar sus parámetros operativos actuales.

- 1.2.2. Leer el fragmento técnico de configuración de referencia.

- 1.3. Consultar la función de los parámetros desconocidos.

## 2. Probar el límite operativo del componente.

Plan 2 (Bucle de prueba): Repetir 2.1 → 2.2 con distintos niveles de volumen hasta completar 2.3.

- 2.1. Fijar distintos niveles teóricos de carga de entrada.

- 2.1.1. Establecer un volumen de demanda moderada.

- 2.1.2. Establecer un volumen de demanda crítica.

## 2.2. Registrar las métricas resultantes bajo la carga actual.

- 2.2.1. Comparar el tiempo de respuesta frente al límite aceptable.

- 2.2.2. Estimar el consumo de capacidad y almacenamiento.

- 2.3. Anotar el cuello de botella principal del componente.

## 3. Ajustar la configuración del componente en forma directa.

Plan 3 (Reducción de iteraciones): Elegir 3.1 ante un cambio puntual de parámetros sin reescribir la intención; elegir 3.2 ante un cambio de enfoque técnico en una sola corrección focalizada; o ejecutar ambos en secuencia.

## 3.1. Modificar parámetros operativos puntuales.

- 3.1.1. Escribir el parámetro técnico nuevo sobre la lista vigente.

- 3.1.2. Cotejar el cambio dentro del fragmento de configuración de referencia.

## 3.2. Redefinir el enfoque técnico del componente.

- 3.2.1. Seleccionar una alternativa técnica concreta para el problema.

- 3.2.2. Contrastar la formulación inicial frente a la especificación nueva.

- 3.2.3. Leer la justificación técnica del ajuste sobre el requerimiento original.

## 4. Confirmar la integración del ajuste en el diseño.

Plan 4: Ejecutar 4.1; luego elegir 4.2.1 (si resuelve el problema) o 4.2.2 (si degrada el diseño). Tras 4.2.1, finalizar con 4.3.

## 4.1. Cotejar el efecto del cambio sobre los componentes adyacentes.

- 4.1.1. Comparar la salida nueva con la entrada del componente posterior.

- 4.1.2. Comparar la entrada nueva con la salida del componente anterior.

- 4.1.3. Repetir la prueba de 2.1 sobre la configuración nueva.

## 4.2. Decidir la permanencia definitiva del cambio.

- 4.2.1. Aprobar la versión nueva del componente.

- 4.2.2. Restaurar la configuración original ante resultados adversos.

- 4.3. Actualizar la especificación y el diagrama del diseño.


Excepciones (qué puede salir mal): El usuario intenta corregir un síntoma sin aislar el componente correcto, fija parámetros insuficientes para la carga crítica o introduce un cambio incompatible con etapas adyacentes que obliga a restaurar la versión original.

## Anexo · Caso de ejemplo ilustrativo

Con fines estrictamente ilustrativos, se presenta un ejemplo real de consigna académica («PIPELINE DE DATOS», curso BigData 2025 — Pregrado 2025A) sobre el cual puede aplicarse el modelo HTA general descrito en la Sección 2, sin limitar el análisis a una tecnología ni a una arquitectura particular.


Consigna académica de ejemplo Pipeline de Datos del curso BigData 2025


*Figura 1. Ejemplo ilustrativo de enunciado académico («PIPELINE DE DATOS», BigData 2025) aplicable al análisis de tareas propuesto.*

## Síntesis de requisitos del caso de ejemplo:

- Incorporar diferentes productores y consumidores de datos dentro de una plataforma distribuida.

- Integrar un mecanismo de procesamiento continuo (streaming) junto con almacenamiento distribuido en HDFS.

- Presentar resultados de análisis tanto en tiempo real como en procesamiento histórico (batch).

- Criterios de referencia del ejemplo: procesamiento y almacenamiento distribuido, resultados en tiempo real y en batch, trabajo en grupos de hasta 5 personas, implementaciones y configuraciones.
